import type {
  MedicationHistoryItem,
  Paginated,
  Patient,
  PatientWriteInput,
} from "@med-recon/shared";
import { GENDERS } from "@med-recon/shared";
import type { GoogleSheetsService } from "./googleSheetsService.js";
import type { AuditService } from "./auditService.js";
import { NotFoundError, ValidationError } from "../sheets/errors.js";
import { isUuid } from "../sheets/serialize.js";

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

function trim(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function toPatient(record: Record<string, string>): Patient {
  return {
    id: record.id,
    hn: record.hn ?? "",
    first_name: record.first_name ?? "",
    last_name: record.last_name ?? "",
    date_of_birth: record.date_of_birth ?? "",
    gender: record.gender ?? "",
    phone: record.phone ?? "",
    created_at: record.created_at ?? "",
    updated_at: record.updated_at ?? "",
    created_by: record.created_by ?? "",
    updated_by: record.updated_by ?? "",
    is_active: record.is_active === "TRUE",
    version: Number(record.version || "1"),
  };
}

function toMedicationHistoryItem(record: Record<string, string>): MedicationHistoryItem {
  return {
    id: record.id,
    patient_id: record.patient_id ?? "",
    encounter_id: record.encounter_id ?? "",
    medication_name: record.medication_name ?? "",
    generic_name: record.generic_name ?? "",
    brand_name: record.brand_name ?? "",
    strength: record.strength ?? "",
    dosage_form: record.dosage_form ?? "",
    dose: record.dose ?? "",
    dose_unit: record.dose_unit ?? "",
    route: record.route ?? "",
    frequency: record.frequency ?? "",
    medication_status: record.medication_status ?? "",
    verification_status: record.verification_status ?? "",
    start_date: record.start_date ?? "",
    stop_date: record.stop_date ?? "",
    remarks: record.remarks ?? "",
  };
}

function parsePage(value: unknown, fallback: number): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) return fallback;
  return parsed;
}

function parsePageSize(value: unknown): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) return DEFAULT_PAGE_SIZE;
  return Math.min(parsed, MAX_PAGE_SIZE);
}

export class PatientService {
  constructor(
    private readonly sheets: GoogleSheetsService,
    private readonly audit: AuditService,
  ) {}

  private normalizeWrite(input: PatientWriteInput): {
    hn: string;
    first_name: string;
    last_name: string;
    date_of_birth: string;
    gender: string;
    phone: string;
  } {
    const hn = trim(input.hn);
    const first_name = trim(input.first_name);
    const last_name = trim(input.last_name);
    const date_of_birth = trim(input.date_of_birth);
    const gender = trim(input.gender);
    const phone = trim(input.phone);
    if (!hn || !first_name || !last_name || !date_of_birth || !gender) {
      throw new ValidationError("กรุณากรอก HN ชื่อ นามสกุล วันเกิด และเพศ");
    }
    if (!(GENDERS as readonly string[]).includes(gender)) {
      throw new ValidationError("เพศต้องเป็น Male, Female, Other หรือ Unknown");
    }
    return { hn, first_name, last_name, date_of_birth, gender, phone };
  }

  private async assertHnAvailable(hn: string, ignoreId?: string): Promise<void> {
    const patients = await this.sheets.getAllRecords("Patients");
    const clash = patients.find((row) => {
      if (ignoreId && row.id === ignoreId) return false;
      return (row.hn ?? "").trim().toLowerCase() === hn.trim().toLowerCase();
    });
    if (clash) {
      throw new ValidationError("HN นี้มีในระบบแล้ว กรุณาใช้ HN อื่น");
    }
  }

  async search(query: {
    hn?: unknown;
    name?: unknown;
    page?: unknown;
    pageSize?: unknown;
  }): Promise<Paginated<Patient>> {
    const hn = trim(query.hn).toLowerCase();
    const name = trim(query.name).toLowerCase();
    const page = parsePage(query.page, 1);
    const pageSize = parsePageSize(query.pageSize);
    const records = await this.sheets.getAllRecords("Patients");
    const filtered = records
      .filter((row) => row.is_active === "TRUE")
      .filter((row) => {
        if (hn && !(row.hn ?? "").toLowerCase().includes(hn)) return false;
        if (name) {
          const full = `${row.first_name ?? ""} ${row.last_name ?? ""}`.toLowerCase();
          const matchesName =
            (row.first_name ?? "").toLowerCase().includes(name) ||
            (row.last_name ?? "").toLowerCase().includes(name) ||
            full.includes(name);
          if (!matchesName) return false;
        }
        return true;
      })
      .sort((a, b) => (a.hn ?? "").localeCompare(b.hn ?? "", "th"));

    const start = (page - 1) * pageSize;
    return {
      items: filtered.slice(start, start + pageSize).map(toPatient),
      page,
      pageSize,
      total: filtered.length,
    };
  }

  async getById(id: string): Promise<Patient> {
    if (!isUuid(id)) {
      throw new ValidationError("รหัสผู้ป่วยไม่ถูกต้อง");
    }
    const record = await this.sheets.getRecordById("Patients", id);
    if (!record) {
      throw new NotFoundError("ไม่พบผู้ป่วย");
    }
    return toPatient(record);
  }

  async create(input: PatientWriteInput, actorId: string): Promise<Patient> {
    const data = this.normalizeWrite(input);
    await this.assertHnAvailable(data.hn);
    const created = await this.sheets.createRecord("Patients", {
      ...data,
      created_by: actorId,
      updated_by: actorId,
      is_active: "TRUE",
    });
    await this.audit.recordChange({
      userId: actorId,
      action: "Create",
      entityType: "Patients",
      entityId: created.id,
      newValues: created,
    });
    return toPatient(created);
  }

  async update(id: string, input: PatientWriteInput, actorId: string): Promise<Patient> {
    const current = await this.getById(id);
    if (!current.is_active) {
      throw new ValidationError("ไม่สามารถแก้ไขผู้ป่วยที่ถูกปิดใช้งาน");
    }
    if (typeof input.version !== "number" || !Number.isInteger(input.version)) {
      throw new ValidationError("ต้องส่ง version ล่าสุดของระเบียน");
    }
    const data = this.normalizeWrite(input);
    await this.assertHnAvailable(data.hn, id);
    const updated = await this.sheets.updateRecord(
      "Patients",
      id,
      {
        ...data,
        updated_by: actorId,
      },
      input.version,
    );
    await this.audit.recordChange({
      userId: actorId,
      action: "Update",
      entityType: "Patients",
      entityId: id,
      oldValues: current,
      newValues: updated,
    });
    return toPatient(updated);
  }

  async listMedicationHistory(patientId: string): Promise<MedicationHistoryItem[]> {
    await this.getById(patientId);
    const records = await this.sheets.findRecords("Medication_History", {
      patient_id: patientId,
    });
    return records
      .filter((row) => row.is_deleted !== "TRUE")
      .map(toMedicationHistoryItem);
  }
}
