import { describe, expect, it } from "vitest";
import request from "supertest";
import { createTestContext, TEST_ADMIN } from "./helpers.js";

const SYNTHETIC_MASTER = {
  medication_code: "SYN-MED-101",
  generic_name: "Enalapril",
  brand_name: "Renitec",
  strength: "5 mg",
  dosage_form: "Tablet",
  route: "Oral",
  unit: "tablet",
};

async function loginAdmin(app: Parameters<typeof request.agent>[0]) {
  const agent = request.agent(app);
  const login = await agent
    .post("/api/auth/login")
    .send({ username: TEST_ADMIN.username, password: TEST_ADMIN.password });
  expect(login.status).toBe(200);
  return agent;
}

async function createViewer(sheets: Awaited<ReturnType<typeof createTestContext>>["sheets"]) {
  const password = "ViewerPass!234";
  const hash = await (await import("bcryptjs")).default.hash(password, 4);
  await sheets.createRecord("Users", {
    username: "synth.viewer",
    password_hash: hash,
    full_name: "ผู้ชมสังเคราะห์",
    email: "synth.viewer@example.invalid",
    role: "Viewer",
    is_active: "TRUE",
  });
  return password;
}

describe("medication master", () => {
  it("creates, searches, views, and edits a synthetic medication", async () => {
    const { app, sheets } = await createTestContext();
    const agent = await loginAdmin(app);

    const created = await agent.post("/api/medication-master").send(SYNTHETIC_MASTER);
    expect(created.status).toBe(201);
    expect(created.body.medication.generic_name).toBe("Enalapril");
    expect(created.body.medication.version).toBe(1);
    expect(created.body.medication.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );

    const search = await agent.get("/api/medication-master").query({ q: "Enalapril" });
    expect(search.status).toBe(200);
    expect(search.body.items.some((row: { medication_code: string }) => row.medication_code === "SYN-MED-101")).toBe(
      true,
    );

    const detail = await agent.get(`/api/medication-master/${created.body.medication.id}`);
    expect(detail.status).toBe(200);
    expect(detail.body.medication.brand_name).toBe("Renitec");

    const updated = await agent.patch(`/api/medication-master/${created.body.medication.id}`).send({
      ...SYNTHETIC_MASTER,
      strength: "10 mg",
      version: 1,
    });
    expect(updated.status).toBe(200);
    expect(updated.body.medication.strength).toBe("10 mg");
    expect(updated.body.medication.version).toBe(2);

    const logs = await sheets.findRecords("Audit_Logs", {
      entity_type: "Medication_Master",
    });
    expect(logs.some((row) => row.action === "Create" && row.entity_id === created.body.medication.id)).toBe(
      true,
    );
    expect(logs.some((row) => row.action === "Update" && row.entity_id === created.body.medication.id)).toBe(
      true,
    );
  });

  it("rejects a duplicate active medication code and a stale version", async () => {
    const { app } = await createTestContext();
    const agent = await loginAdmin(app);
    const created = await agent.post("/api/medication-master").send(SYNTHETIC_MASTER);
    expect(created.status).toBe(201);

    const duplicate = await agent.post("/api/medication-master").send({
      ...SYNTHETIC_MASTER,
      medication_code: "syn-med-101",
      generic_name: "Enalapril duplicate",
    });
    expect(duplicate.status).toBe(400);

    const conflict = await agent.patch(`/api/medication-master/${created.body.medication.id}`).send({
      ...SYNTHETIC_MASTER,
      strength: "20 mg",
      version: 99,
    });
    expect(conflict.status).toBe(409);
    expect(conflict.body.code).toBe("VERSION_CONFLICT");
  });

  it("soft-deletes a master row and forbids a Viewer write", async () => {
    const { app, sheets } = await createTestContext();
    const admin = await loginAdmin(app);
    const created = await admin.post("/api/medication-master").send(SYNTHETIC_MASTER);
    const deactivated = await admin
      .post(`/api/medication-master/${created.body.medication.id}/deactivate`)
      .send({ version: 1 });
    expect(deactivated.status).toBe(200);
    expect(deactivated.body.medication.is_active).toBe(false);

    const listed = await admin.get("/api/medication-master").query({ q: "SYN-MED-101" });
    expect(listed.body.items).toHaveLength(0);

    const stillThere = await sheets.getRecordById("Medication_Master", created.body.medication.id);
    expect(stillThere?.is_active).toBe("FALSE");

    const password = await createViewer(sheets);
    const viewer = request.agent(app);
    await viewer.post("/api/auth/login").send({ username: "synth.viewer", password });
    const read = await viewer.get("/api/medication-master");
    expect(read.status).toBe(200);
    const write = await viewer.post("/api/medication-master").send({
      ...SYNTHETIC_MASTER,
      medication_code: "SYN-MED-199",
    });
    expect(write.status).toBe(403);
  });
});
