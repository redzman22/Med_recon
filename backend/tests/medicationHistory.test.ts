import { describe, expect, it } from "vitest";
import request from "supertest";
import { createTestContext, TEST_ADMIN } from "./helpers.js";

const SYNTHETIC_PATIENT = {
  hn: "SYN-HN-0301",
  first_name: "มาลี",
  last_name: "ทดสอบยา",
  date_of_birth: "1985-06-18",
  gender: "Female",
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

describe("medication history", () => {
  it("adds multiple medications, keeps Unverified, and records source and dates", async () => {
    const { app, sheets } = await createTestContext();
    const agent = await loginAdmin(app);
    const patient = await agent.post("/api/patients").send(SYNTHETIC_PATIENT);
    const patientId = patient.body.patient.id as string;
    const departments = await agent.get("/api/departments");
    const encounter = await agent.post(`/api/patients/${patientId}/encounters`).send({
      encounter_type: "OPD",
      admission_date: "2026-12-20",
      department_id: departments.body.items[0].id,
      encounter_status: "Active",
    });
    const sources = await agent.get("/api/medication-sources");
    expect(sources.status).toBe(200);
    const sourceId = sources.body.items[0].id as string;
    const masters = await agent.get("/api/medication-master").query({ q: "Amlodipine" });
    const masterId = masters.body.items[0].id as string;

    const batch = await agent.post(`/api/patients/${patientId}/medication-history/batch`).send({
      items: [
        {
          medication_master_id: masterId,
          medication_name: "Amlodipine",
          dose: "1",
          dose_unit: "tablet",
          frequency: "once daily",
          medication_status: "Currently Taking",
          start_date: "2026-01-01",
          source_id: sourceId,
          information_provider: "Synthetic patient",
          information_date: "2026-12-20",
          encounter_id: encounter.body.encounter.id,
        },
        {
          medication_name: "Unknown herbal product",
          medication_status: "Unknown",
        },
      ],
    });
    expect(batch.status).toBe(201);
    expect(batch.body.items).toHaveLength(2);
    expect(batch.body.items.every((row: { verification_status: string }) => row.verification_status === "Unverified")).toBe(
      true,
    );
    expect(batch.body.items[0].source_id).toBe(sourceId);
    expect(batch.body.items[0].start_date).toBe("2026-01-01");
    expect(batch.body.items[1].medication_name).toBe("Unknown herbal product");

    const listed = await agent.get(`/api/patients/${patientId}/medication-history`);
    expect(listed.status).toBe(200);
    expect(listed.body.items).toHaveLength(2);
    expect(listed.body.writable).toBe(true);

    const search = await agent.get("/api/medication-history").query({ q: "Amlodipine" });
    expect(search.status).toBe(200);
    expect(search.body.total).toBeGreaterThanOrEqual(1);

    const logs = await sheets.findRecords("Audit_Logs", {
      action: "Create",
      entity_type: "Medication_History",
    });
    expect(logs.length).toBeGreaterThanOrEqual(2);
  });

  it("rejects Verified on create, orphan references, and invalid stop dates", async () => {
    const { app } = await createTestContext();
    const agent = await loginAdmin(app);
    const patient = await agent.post("/api/patients").send(SYNTHETIC_PATIENT);
    const patientId = patient.body.patient.id as string;

    const verified = await agent.post(`/api/patients/${patientId}/medication-history`).send({
      medication_name: "Metformin",
      verification_status: "Verified",
    });
    expect(verified.status).toBe(400);
    expect(verified.body.error).toMatch(/Verified/);

    const orphanMaster = await agent.post(`/api/patients/${patientId}/medication-history`).send({
      medication_name: "Missing master",
      medication_master_id: "11111111-1111-4111-8111-111111111111",
    });
    expect(orphanMaster.status).toBe(400);

    const otherPatient = await agent.post("/api/patients").send({
      ...SYNTHETIC_PATIENT,
      hn: "SYN-HN-0302",
    });
    const departments = await agent.get("/api/departments");
    const foreignEncounter = await agent
      .post(`/api/patients/${otherPatient.body.patient.id}/encounters`)
      .send({
        encounter_type: "OPD",
        admission_date: "2026-12-21",
        department_id: departments.body.items[0].id,
        encounter_status: "Active",
      });
    const mismatched = await agent.post(`/api/patients/${patientId}/medication-history`).send({
      medication_name: "Paracetamol",
      encounter_id: foreignEncounter.body.encounter.id,
    });
    expect(mismatched.status).toBe(400);

    const badDates = await agent.post(`/api/patients/${patientId}/medication-history`).send({
      medication_name: "Paracetamol",
      start_date: "2026-12-10",
      stop_date: "2026-12-01",
    });
    expect(badDates.status).toBe(400);

    const missingPatient = await agent.post("/api/medication-history").send({
      patient_id: "11111111-1111-4111-8111-111111111111",
      medication_name: "Paracetamol",
    });
    expect(missingPatient.status).toBe(404);
  });

  it("edits with version checks, filters by status, and soft-deletes", async () => {
    const { app, sheets } = await createTestContext();
    const agent = await loginAdmin(app);
    const patient = await agent.post("/api/patients").send(SYNTHETIC_PATIENT);
    const patientId = patient.body.patient.id as string;
    const created = await agent.post(`/api/patients/${patientId}/medication-history`).send({
      medication_name: "Metformin",
      medication_status: "Currently Taking",
      start_date: "2026-02-01",
    });
    expect(created.status).toBe(201);
    expect(created.body.item.verification_status).toBe("Unverified");
    const id = created.body.item.id as string;

    const updated = await agent.patch(`/api/medication-history/${id}`).send({
      medication_name: "Metformin",
      medication_status: "Discontinued",
      start_date: "2026-02-01",
      stop_date: "2026-12-01",
      information_provider: "Family",
      version: 1,
    });
    expect(updated.status).toBe(200);
    expect(updated.body.item.medication_status).toBe("Discontinued");
    expect(updated.body.item.stop_date).toBe("2026-12-01");
    expect(updated.body.item.verification_status).toBe("Unverified");
    expect(updated.body.item.version).toBe(2);

    const conflict = await agent.patch(`/api/medication-history/${id}`).send({
      medication_name: "Metformin",
      version: 1,
    });
    expect(conflict.status).toBe(409);

    const filtered = await agent.get("/api/medication-history").query({
      patientId,
      medicationStatus: "Discontinued",
    });
    expect(filtered.status).toBe(200);
    expect(filtered.body.total).toBe(1);

    const deleted = await agent.post(`/api/medication-history/${id}/soft-delete`).send({ version: 2 });
    expect(deleted.status).toBe(200);
    expect(deleted.body.item.is_deleted).toBe(true);

    const listed = await agent.get(`/api/patients/${patientId}/medication-history`);
    expect(listed.body.items).toHaveLength(0);
    const stored = await sheets.getRecordById("Medication_History", id);
    expect(stored?.is_deleted).toBe("TRUE");

    const logs = await sheets.findRecords("Audit_Logs", {
      entity_type: "Medication_History",
      entity_id: id,
    });
    expect(logs.some((row) => row.action === "Update")).toBe(true);
    expect(logs.some((row) => row.action === "Soft Delete")).toBe(true);
  });

  it("lets a Viewer read history and forbids writes", async () => {
    const { app, sheets } = await createTestContext();
    const admin = await loginAdmin(app);
    const patient = await admin.post("/api/patients").send(SYNTHETIC_PATIENT);
    const created = await admin.post(`/api/patients/${patient.body.patient.id}/medication-history`).send({
      medication_name: "Paracetamol",
      medication_status: "Not Taking",
    });
    expect(created.status).toBe(201);

    const password = await createViewer(sheets);
    const viewer = request.agent(app);
    await viewer.post("/api/auth/login").send({ username: "synth.viewer", password });
    const read = await viewer.get("/api/medication-history");
    expect(read.status).toBe(200);
    const write = await viewer.post(`/api/patients/${patient.body.patient.id}/medication-history`).send({
      medication_name: "Amlodipine",
    });
    expect(write.status).toBe(403);
  });
});
