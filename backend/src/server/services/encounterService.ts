import { randomUUID } from "node:crypto";
import type { Department, Encounter, EncounterWriteInput } from "@med-recon/shared";
import { ENCOUNTER_STATUSES, ENCOUNTER_TYPES } from "@med-recon/shared";
import type { GoogleSheetsService } from "./googleSheetsService.js";
import type { AuditService } from "./auditService.js";
import { NotFoundError, ValidationError } from "../sheets/errors.js";
import { isUuid } from "../sheets/serialize.js";

function trim(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function toDepartment(record: Record<string, string>): Department {
  return {
    id: record.id,
    department_code: record.department_code ?? "",
    department_name: record.department_name ?? "",
    department_type: record.department_type ?? "",
    is_active: record.is_active === "TRUE",
  };
}

function toEncounter(
  record: Record<string, string>,
  departmentName: string,
): Encounter {
  return {
    id: record.id,
    patient_id: record.patient_id ?? "",
    encounter_number: record.encounter_number ?? "",
    encounter_type: record.encounter_type ?? "",
    admission_date: record.admission_date ?? "",
    discharge_date: record.discharge_date ?? "",
    department_id: record.department_id ?? "",
    department_name: departmentName,
    ward: record.ward ?? "",
    diagnosis: record.diagnosis ?? "",
    encounter_status: record.encounter_status ?? "",
    created_at: record.created_at ?? "",
    updated_at: record.updated_at ?? "",
    created_by: record.created_by ?? "",
    version: Number(record.version || "1"),
  };
}

export class EncounterService {
  constructor(
    private readonly sheets: GoogleSheetsService,
    private readonly audit: AuditService,
  ) {}

  private async departmentNameMap(): Promise<Map<string, string>> {
    const departments = await this.sheets.getAllRecords("Departments");
    return new Map(departments.map((row) => [row.id, row.department_name ?? ""]));
  }

  async listDepartments(): Promise<Department[]> {
    const records = await this.sheets.getAllRecords("Departments");
    return records
      .filter((row) => row.is_active === "TRUE")
      .map(toDepartment)
      .sort((a, b) => a.department_code.localeCompare(b.department_code));
  }

  async listForPatient(patientId: string): Promise<Encounter[]> {
    if (!isUuid(patientId)) {
      throw new ValidationError("รหัสผู้ป่วยไม่ถูกต้อง");
    }
    const patient = await this.sheets.getRecordById("Patients", patientId);
    if (!patient) {
      throw new NotFoundError("ไม่พบผู้ป่วย");
    }
    const names = await this.departmentNameMap();
    const records = await this.sheets.findRecords("Encounters", { patient_id: patientId });
    return records
      .map((row) => toEncounter(row, names.get(row.department_id) ?? ""))
      .sort((a, b) => b.admission_date.localeCompare(a.admission_date) || b.created_at.localeCompare(a.created_at));
  }

  async getById(id: string): Promise<Encounter> {
    if (!isUuid(id)) {
      throw new ValidationError("รหัส encounter ไม่ถูกต้อง");
    }
    const record = await this.sheets.getRecordById("Encounters", id);
    if (!record) {
      throw new NotFoundError("ไม่พบ encounter");
    }
    const department = record.department_id
      ? await this.sheets.getRecordById("Departments", record.department_id)
      : null;
    return toEncounter(record, department?.department_name ?? "");
  }

  async createForPatient(
    patientId: string,
    input: EncounterWriteInput,
    actorId: string,
  ): Promise<Encounter> {
    if (!isUuid(patientId)) {
      throw new ValidationError("รหัสผู้ป่วยไม่ถูกต้อง");
    }
    const patient = await this.sheets.getRecordById("Patients", patientId);
    if (!patient) {
      throw new NotFoundError("ไม่พบผู้ป่วย");
    }
    if (patient.is_active !== "TRUE") {
      throw new ValidationError("ไม่สามารถสร้าง encounter ให้ผู้ป่วยที่ถูกปิดใช้งาน");
    }

    const encounter_type = trim(input.encounter_type);
    const admission_date = trim(input.admission_date);
    const discharge_date = trim(input.discharge_date);
    const department_id = trim(input.department_id);
    const ward = trim(input.ward);
    const diagnosis = trim(input.diagnosis);
    const encounter_status = trim(input.encounter_status) || "Active";
    let encounter_number = trim(input.encounter_number);

    if (!encounter_type || !admission_date || !department_id) {
      throw new ValidationError("กรุณากรอก encounter type, admission date และแผนก");
    }
    if (!(ENCOUNTER_TYPES as readonly string[]).includes(encounter_type)) {
      throw new ValidationError("encounter type ต้องเป็น OPD, IPD, ER หรือ Other");
    }
    if (!(ENCOUNTER_STATUSES as readonly string[]).includes(encounter_status)) {
      throw new ValidationError("encounter status ไม่ถูกต้อง");
    }
    if (!isUuid(department_id)) {
      throw new ValidationError("รหัสแผนกไม่ถูกต้อง");
    }

    const department = await this.sheets.getRecordById("Departments", department_id);
    if (!department) {
      throw new ValidationError("ไม่พบแผนกที่อ้างอิง");
    }
    if (department.is_active !== "TRUE") {
      throw new ValidationError("แผนกนี้ถูกปิดใช้งาน");
    }

    if (!encounter_number) {
      encounter_number = `ENC-${admission_date.replaceAll("-", "")}-${randomUUID().slice(0, 8).toUpperCase()}`;
    }

    const existing = await this.sheets.getAllRecords("Encounters");
    if (existing.some((row) => (row.encounter_number ?? "") === encounter_number)) {
      throw new ValidationError("encounter number นี้มีในระบบแล้ว");
    }

    const created = await this.sheets.createRecord("Encounters", {
      patient_id: patientId,
      encounter_number,
      encounter_type,
      admission_date,
      discharge_date,
      department_id,
      ward,
      diagnosis,
      encounter_status,
      created_by: actorId,
    });
    await this.audit.recordChange({
      userId: actorId,
      action: "Create",
      entityType: "Encounters",
      entityId: created.id,
      newValues: created,
    });
    return toEncounter(created, department.department_name ?? "");
  }
}
