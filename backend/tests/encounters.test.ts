import { describe, expect, it } from "vitest";
import request from "supertest";
import { createTestContext, TEST_ADMIN } from "./helpers.js";

const SYNTHETIC_PATIENT = {
  hn: "SYN-HN-0101",
  first_name: "วิชัย",
  last_name: "ทดสอบ",
  date_of_birth: "1979-01-20",
  gender: "Male",
};

async function loginAdmin(app: Parameters<typeof request.agent>[0]) {
  const agent = request.agent(app);
  const login = await agent
    .post("/api/auth/login")
    .send({ username: TEST_ADMIN.username, password: TEST_ADMIN.password });
  expect(login.status).toBe(200);
  return agent;
}

describe("encounter management", () => {
  it("creates multiple encounters for one patient and lists history", async () => {
    const { app, sheets } = await createTestContext();
    const agent = await loginAdmin(app);
    const patient = await agent.post("/api/patients").send(SYNTHETIC_PATIENT);
    const patientId = patient.body.patient.id as string;
    const departments = await agent.get("/api/departments");
    expect(departments.status).toBe(200);
    const departmentId = departments.body.items.find(
      (row: { department_code: string }) => row.department_code === "MED",
    ).id as string;

    const first = await agent.post(`/api/patients/${patientId}/encounters`).send({
      encounter_type: "OPD",
      admission_date: "2026-12-01",
      department_id: departmentId,
      diagnosis: "Hypertension",
      encounter_status: "Discharged",
      discharge_date: "2026-12-01",
    });
    expect(first.status).toBe(201);
    expect(first.body.encounter.patient_id).toBe(patientId);
    expect(first.body.encounter.department_name).toBe("อายุรกรรม");
    expect(first.body.encounter.encounter_number).toMatch(/^ENC-/);

    const second = await agent.post(`/api/patients/${patientId}/encounters`).send({
      encounter_number: "SYN-ENC-0002",
      encounter_type: "IPD",
      admission_date: "2026-12-10",
      department_id: departmentId,
      ward: "อายุรกรรมชาย",
      diagnosis: "Community-acquired pneumonia",
      encounter_status: "Active",
    });
    expect(second.status).toBe(201);

    const history = await agent.get(`/api/patients/${patientId}/encounters`);
    expect(history.status).toBe(200);
    expect(history.body.items).toHaveLength(2);
    expect(history.body.items.map((row: { encounter_type: string }) => row.encounter_type)).toEqual(
      expect.arrayContaining(["OPD", "IPD"]),
    );

    const detail = await agent.get(`/api/encounters/${second.body.encounter.id}`);
    expect(detail.status).toBe(200);
    expect(detail.body.encounter.diagnosis).toBe("Community-acquired pneumonia");

    const logs = await sheets.findRecords("Audit_Logs", {
      action: "Create",
      entity_type: "Encounters",
    });
    expect(logs.length).toBeGreaterThanOrEqual(2);
  });

  it("rejects an encounter for a missing patient or missing department", async () => {
    const { app } = await createTestContext();
    const agent = await loginAdmin(app);
    const missingPatient = await agent
      .post("/api/patients/11111111-1111-4111-8111-111111111111/encounters")
      .send({
        encounter_type: "ER",
        admission_date: "2026-12-11",
        department_id: "22222222-2222-4222-8222-222222222222",
        encounter_status: "Active",
      });
    expect(missingPatient.status).toBe(404);

    const patient = await agent.post("/api/patients").send(SYNTHETIC_PATIENT);
    const missingDepartment = await agent
      .post(`/api/patients/${patient.body.patient.id}/encounters`)
      .send({
        encounter_type: "ER",
        admission_date: "2026-12-11",
        department_id: "22222222-2222-4222-8222-222222222222",
        encounter_status: "Active",
      });
    expect(missingDepartment.status).toBe(400);
  });

  it("rejects a discharge date before admission date", async () => {
    const { app } = await createTestContext();
    const agent = await loginAdmin(app);
    const patient = await agent.post("/api/patients").send(SYNTHETIC_PATIENT);
    const departments = await agent.get("/api/departments");
    const departmentId = departments.body.items[0].id as string;
    const response = await agent.post(`/api/patients/${patient.body.patient.id}/encounters`).send({
      encounter_type: "IPD",
      admission_date: "2026-12-10",
      discharge_date: "2026-12-09",
      department_id: departmentId,
      encounter_status: "Discharged",
    });
    expect(response.status).toBe(400);
  });

  it("forbids a Viewer from creating an encounter", async () => {
    const { app, sheets } = await createTestContext();
    const admin = await loginAdmin(app);
    const patient = await admin.post("/api/patients").send(SYNTHETIC_PATIENT);
    const departments = await admin.get("/api/departments");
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
    const viewer = request.agent(app);
    await viewer.post("/api/auth/login").send({ username: "synth.viewer", password });
    const write = await viewer.post(`/api/patients/${patient.body.patient.id}/encounters`).send({
      encounter_type: "OPD",
      admission_date: "2026-12-12",
      department_id: departments.body.items[0].id,
      encounter_status: "Active",
    });
    expect(write.status).toBe(403);
    const read = await viewer.get(`/api/patients/${patient.body.patient.id}/encounters`);
    expect(read.status).toBe(200);
  });
});
