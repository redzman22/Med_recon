import { describe, expect, it } from "vitest";
import request from "supertest";
import { createTestContext, TEST_ADMIN } from "./helpers.js";

const SYNTHETIC_PATIENT = {
  hn: "SYN-HN-0001",
  first_name: "สมชาย",
  last_name: "ทดสอบ",
  date_of_birth: "1988-04-12",
  gender: "Male",
  phone: "0800000001",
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

describe("patient management", () => {
  it("registers a synthetic patient, writes UUID fields, and audits Create", async () => {
    const { app, sheets } = await createTestContext();
    const agent = await loginAdmin(app);
    const created = await agent.post("/api/patients").send(SYNTHETIC_PATIENT);
    expect(created.status).toBe(201);
    expect(created.body.patient.hn).toBe(SYNTHETIC_PATIENT.hn);
    expect(created.body.patient.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    expect(created.body.patient.version).toBe(1);
    expect(created.body.patient.is_active).toBe(true);

    const logs = await sheets.findRecords("Audit_Logs", {
      action: "Create",
      entity_type: "Patients",
    });
    expect(logs.some((row) => row.entity_id === created.body.patient.id)).toBe(true);
  });

  it("rejects a duplicate HN, including a different letter case", async () => {
    const { app } = await createTestContext();
    const agent = await loginAdmin(app);
    const first = await agent.post("/api/patients").send(SYNTHETIC_PATIENT);
    expect(first.status).toBe(201);
    const duplicate = await agent.post("/api/patients").send({
      ...SYNTHETIC_PATIENT,
      hn: "syn-hn-0001",
      first_name: "สมหญิง",
    });
    expect(duplicate.status).toBe(400);
    expect(duplicate.body.error).toMatch(/HN/);
  });

  it("searches by HN and by patient name", async () => {
    const { app } = await createTestContext();
    const agent = await loginAdmin(app);
    await agent.post("/api/patients").send(SYNTHETIC_PATIENT);
    await agent.post("/api/patients").send({
      hn: "SYN-HN-0002",
      first_name: "สมหญิง",
      last_name: "ตัวอย่าง",
      date_of_birth: "1992-09-01",
      gender: "Female",
    });

    const byHn = await agent.get("/api/patients").query({ hn: "SYN-HN-0001" });
    expect(byHn.status).toBe(200);
    expect(byHn.body.total).toBe(1);
    expect(byHn.body.items[0].hn).toBe("SYN-HN-0001");

    const byName = await agent.get("/api/patients").query({ name: "สมหญิง" });
    expect(byName.status).toBe(200);
    expect(byName.body.total).toBe(1);
    expect(byName.body.items[0].last_name).toBe("ตัวอย่าง");
  });

  it("edits a patient and rejects a stale version", async () => {
    const { app, sheets } = await createTestContext();
    const agent = await loginAdmin(app);
    const created = await agent.post("/api/patients").send(SYNTHETIC_PATIENT);
    const id = created.body.patient.id as string;

    const updated = await agent.patch(`/api/patients/${id}`).send({
      ...SYNTHETIC_PATIENT,
      phone: "0800000099",
      version: 1,
    });
    expect(updated.status).toBe(200);
    expect(updated.body.patient.phone).toBe("0800000099");
    expect(updated.body.patient.version).toBe(2);

    const conflict = await agent.patch(`/api/patients/${id}`).send({
      ...SYNTHETIC_PATIENT,
      phone: "0800000088",
      version: 1,
    });
    expect(conflict.status).toBe(409);
    expect(conflict.body.code).toBe("VERSION_CONFLICT");
    expect(conflict.body.current.phone).toBe("0800000099");

    const logs = await sheets.findRecords("Audit_Logs", {
      action: "Update",
      entity_type: "Patients",
    });
    expect(logs.some((row) => row.entity_id === id)).toBe(true);
  });

  it("returns a patient profile and an empty medication history placeholder list", async () => {
    const { app } = await createTestContext();
    const agent = await loginAdmin(app);
    const created = await agent.post("/api/patients").send(SYNTHETIC_PATIENT);
    const id = created.body.patient.id as string;

    const profile = await agent.get(`/api/patients/${id}`);
    expect(profile.status).toBe(200);
    expect(profile.body.patient.first_name).toBe("สมชาย");

    const history = await agent.get(`/api/patients/${id}/medication-history`);
    expect(history.status).toBe(200);
    expect(history.body.items).toEqual([]);
    expect(history.body.writable).toBe(false);
  });

  it("rejects unauthenticated patient access", async () => {
    const { app } = await createTestContext();
    const list = await request(app).get("/api/patients");
    expect(list.status).toBe(401);
    const create = await request(app).post("/api/patients").send(SYNTHETIC_PATIENT);
    expect(create.status).toBe(401);
  });

  it("lets a Viewer read patients and forbids writes on the backend", async () => {
    const { app, sheets } = await createTestContext();
    const admin = await loginAdmin(app);
    const created = await admin.post("/api/patients").send(SYNTHETIC_PATIENT);
    const password = await createViewer(sheets);

    const viewer = request.agent(app);
    const login = await viewer
      .post("/api/auth/login")
      .send({ username: "synth.viewer", password });
    expect(login.status).toBe(200);

    const list = await viewer.get("/api/patients");
    expect(list.status).toBe(200);
    expect(list.body.total).toBe(1);

    const write = await viewer.post("/api/patients").send({
      ...SYNTHETIC_PATIENT,
      hn: "SYN-HN-0099",
    });
    expect(write.status).toBe(403);

    const edit = await viewer.patch(`/api/patients/${created.body.patient.id}`).send({
      ...SYNTHETIC_PATIENT,
      phone: "0800000077",
      version: 1,
    });
    expect(edit.status).toBe(403);
  });
});
