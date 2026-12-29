import type {
  MedicationHistoryItem,
  MedicationHistoryWriteInput,
  MedicationSource,
  Paginated,
} from "@med-recon/shared";
import { MEDICATION_STATUSES } from "@med-recon/shared";
import type { GoogleSheetsService } from "./googleSheetsService.js";
import type { AuditService } from "./auditService.js";
import { NotFoundError, ValidationError } from "../sheets/errors.js";
import { isUuid } from "../sheets/serialize.js";

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

function trim(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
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

function optionalUuid(value: unknown, label: string): string {
  const trimmed = trim(value);
  if (!trimmed) return "";
  if (!isUuid(trimmed)) {
    throw new ValidationError(`${label} ไม่ถูกต้อง`);
  }
  return trimmed;
}

interface LookupMaps {
  patients: Map<string, Record<string, string>>;
  encounters: Map<string, Record<string, string>>;
  sources: Map<string, Record<string, string>>;
}

export class MedicationHistoryService {
  constructor(
    private readonly sheets: GoogleSheetsService,
    private readonly audit: AuditService,
  ) {}

  private async loadLookups(): Promise<LookupMaps> {
    const [patients, encounters, sources] = await Promise.all([
      this.sheets.getAllRecords("Patients"),
      this.sheets.getAllRecords("Encounters"),
      this.sheets.getAllRecords("Medication_Sources"),
    ]);
    return {
      patients: new Map(patients.map((row) => [row.id, row])),
      encounters: new Map(encounters.map((row) => [row.id, row])),
      sources: new Map(sources.map((row) => [row.id, row])),
    };
  }

  private toItem(record: Record<string, string>, lookups: LookupMaps): MedicationHistoryItem {
    const patient = lookups.patients.get(record.patient_id ?? "");
    const encounter = lookups.encounters.get(record.encounter_id ?? "");
    const source = lookups.sources.get(record.source_id ?? "");
    const patientName = patient
      ? `${patient.first_name ?? ""} ${patient.last_name ?? ""}`.trim()
      : "";
    return {
      id: record.id,
      patient_id: record.patient_id ?? "",
      patient_hn: patient?.hn ?? "",
      patient_name: patientName,
      encounter_id: record.encounter_id ?? "",
      encounter_number: encounter?.encounter_number ?? "",
      medication_master_id: record.medication_master_id ?? "",
      medication_name: record.medication_name ?? "",
      generic_name: record.generic_name ?? "",
      brand_name: record.brand_name ?? "",
      strength: record.strength ?? "",
      dosage_form: record.dosage_form ?? "",
      dose: record.dose ?? "",
      dose_unit: record.dose_unit ?? "",
      route: record.route ?? "",
      frequency: record.frequency ?? "",
      frequency_details: record.frequency_details ?? "",
      start_date: record.start_date ?? "",
      stop_date: record.stop_date ?? "",
      medication_status: record.medication_status ?? "",
      indication: record.indication ?? "",
      source_id: record.source_id ?? "",
      source_name: source?.source_name ?? "",
      source_description: record.source_description ?? "",
      information_provider: record.information_provider ?? "",
      information_date: record.information_date ?? "",
      verification_status: record.verification_status ?? "",
      remarks: record.remarks ?? "",
      created_at: record.created_at ?? "",
      updated_at: record.updated_at ?? "",
      created_by: record.created_by ?? "",
      updated_by: record.updated_by ?? "",
      version: Number(record.version || "1"),
      is_deleted: record.is_deleted === "TRUE",
    };
  }

  private rejectVerifiedWrite(input: MedicationHistoryWriteInput): void {
    const requested = trim(input.verification_status);
    if (!requested) return;
    if (requested === "Verified") {
      throw new ValidationError("ห้ามตั้ง verification status เป็น Verified โดยอัตโนมัติ");
    }
    if (requested !== "Unverified") {
      throw new ValidationError(
        "ระยะที่ 3 บันทึก verification status เป็น Unverified เท่านั้น การยืนยันยาจะเปิดในระยะที่ 5",
      );
    }
  }

  private async applyMasterDefaults(
    input: MedicationHistoryWriteInput,
    options: { allowInactiveMasterId?: string } = {},
  ): Promise<MedicationHistoryWriteInput> {
    const masterId = optionalUuid(input.medication_master_id, "รหัส medication master");
    if (!masterId) return input;
    const master = await this.sheets.getRecordById("Medication_Master", masterId);
    if (!master) {
      throw new ValidationError("ไม่พบ medication master ที่อ้างอิง");
    }
    if (master.is_active !== "TRUE" && masterId !== options.allowInactiveMasterId) {
      throw new ValidationError("medication master นี้ถูกปิดใช้งาน");
    }
    return {
      ...input,
      medication_master_id: masterId,
      medication_name: trim(input.medication_name) || master.generic_name || "",
      generic_name: trim(input.generic_name) || master.generic_name || "",
      brand_name: trim(input.brand_name) || master.brand_name || "",
      strength: trim(input.strength) || master.strength || "",
      dosage_form: trim(input.dosage_form) || master.dosage_form || "",
      route: trim(input.route) || master.route || "",
      dose_unit: trim(input.dose_unit) || master.unit || "",
    };
  }

  private normalizeWrite(
    input: MedicationHistoryWriteInput,
    patientId: string,
  ): Record<string, string> {
    const medication_name = trim(input.medication_name);
    if (!medication_name) {
      throw new ValidationError("กรุณากรอกชื่อยา แม้ระเบียนจะยังไม่ครบ");
    }
    const medication_status = trim(input.medication_status);
    if (medication_status && !(MEDICATION_STATUSES as readonly string[]).includes(medication_status)) {
      throw new ValidationError(
        "medication status ต้องเป็น Currently Taking, Discontinued, Not Taking หรือ Unknown",
      );
    }
    const start_date = trim(input.start_date);
    const stop_date = trim(input.stop_date);
    if (start_date && stop_date && stop_date < start_date) {
      throw new ValidationError("stop date ต้องไม่ก่อน start date");
    }
    return {
      patient_id: patientId,
      encounter_id: optionalUuid(input.encounter_id, "รหัส encounter"),
      medication_master_id: optionalUuid(input.medication_master_id, "รหัส medication master"),
      medication_name,
      generic_name: trim(input.generic_name),
      brand_name: trim(input.brand_name),
      strength: trim(input.strength),
      dosage_form: trim(input.dosage_form),
      dose: trim(input.dose),
      dose_unit: trim(input.dose_unit),
      route: trim(input.route),
      frequency: trim(input.frequency),
      frequency_details: trim(input.frequency_details),
      start_date,
      stop_date,
      medication_status,
      indication: trim(input.indication),
      source_id: optionalUuid(input.source_id, "รหัสแหล่งข้อมูลยา"),
      source_description: trim(input.source_description),
      information_provider: trim(input.information_provider),
      information_date: trim(input.information_date),
      remarks: trim(input.remarks),
    };
  }

  private async assertPatientWritable(patientId: string): Promise<void> {
    if (!isUuid(patientId)) {
      throw new ValidationError("รหัสผู้ป่วยไม่ถูกต้อง");
    }
    const patient = await this.sheets.getRecordById("Patients", patientId);
    if (!patient) {
      throw new NotFoundError("ไม่พบผู้ป่วย");
    }
    if (patient.is_active !== "TRUE") {
      throw new ValidationError("ไม่สามารถบันทึกยาให้ผู้ป่วยที่ถูกปิดใช้งาน");
    }
  }

  async listSources(): Promise<MedicationSource[]> {
    const records = await this.sheets.getAllRecords("Medication_Sources");
    return records
      .filter((row) => row.is_active === "TRUE")
      .map((row) => ({
        id: row.id,
        source_name: row.source_name ?? "",
        source_type: row.source_type ?? "",
        description: row.description ?? "",
        is_active: true,
      }))
      .sort((a, b) => a.source_name.localeCompare(b.source_name, "en"));
  }

  async search(query: {
    q?: unknown;
    patientId?: unknown;
    medicationStatus?: unknown;
    page?: unknown;
    pageSize?: unknown;
  }): Promise<Paginated<MedicationHistoryItem>> {
    const q = trim(query.q).toLowerCase();
    const patientId = trim(query.patientId);
    const medicationStatus = trim(query.medicationStatus);
    const page = parsePage(query.page, 1);
    const pageSize = parsePageSize(query.pageSize);
    if (patientId && !isUuid(patientId)) {
      throw new ValidationError("รหัสผู้ป่วยไม่ถูกต้อง");
    }
    if (
      medicationStatus &&
      !(MEDICATION_STATUSES as readonly string[]).includes(medicationStatus)
    ) {
      throw new ValidationError("medication status ไม่ถูกต้อง");
    }

    const lookups = await this.loadLookups();
    const records = await this.sheets.getAllRecords("Medication_History");
    const filtered = records
      .filter((row) => row.is_deleted !== "TRUE")
      .filter((row) => (patientId ? row.patient_id === patientId : true))
      .filter((row) => (medicationStatus ? row.medication_status === medicationStatus : true))
      .map((row) => this.toItem(row, lookups))
      .filter((item) => {
        if (!q) return true;
        const haystack = [
          item.medication_name,
          item.generic_name,
          item.brand_name,
          item.patient_hn,
          item.patient_name,
          item.indication,
          item.information_provider,
          item.source_name,
        ]
          .join(" ")
          .toLowerCase();
        return haystack.includes(q);
      })
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at) || a.medication_name.localeCompare(b.medication_name));

    const start = (page - 1) * pageSize;
    return {
      items: filtered.slice(start, start + pageSize),
      page,
      pageSize,
      total: filtered.length,
    };
  }

  async listForPatient(patientId: string): Promise<MedicationHistoryItem[]> {
    if (!isUuid(patientId)) {
      throw new ValidationError("รหัสผู้ป่วยไม่ถูกต้อง");
    }
    const patient = await this.sheets.getRecordById("Patients", patientId);
    if (!patient) {
      throw new NotFoundError("ไม่พบผู้ป่วย");
    }
    const lookups = await this.loadLookups();
    const records = await this.sheets.findRecords("Medication_History", { patient_id: patientId });
    return records
      .filter((row) => row.is_deleted !== "TRUE")
      .map((row) => this.toItem(row, lookups))
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  }

  async getById(id: string): Promise<MedicationHistoryItem> {
    if (!isUuid(id)) {
      throw new ValidationError("รหัสรายการยาไม่ถูกต้อง");
    }
    const record = await this.sheets.getRecordById("Medication_History", id);
    if (!record || record.is_deleted === "TRUE") {
      throw new NotFoundError("ไม่พบรายการยา");
    }
    const lookups = await this.loadLookups();
    return this.toItem(record, lookups);
  }

  async create(
    patientId: string,
    input: MedicationHistoryWriteInput,
    actorId: string,
  ): Promise<MedicationHistoryItem> {
    this.rejectVerifiedWrite(input);
    await this.assertPatientWritable(patientId);
    const withMaster = await this.applyMasterDefaults(input);
    const data = this.normalizeWrite(withMaster, patientId);
    const created = await this.sheets.createRecord("Medication_History", {
      ...data,
      verification_status: "Unverified",
      created_by: actorId,
      updated_by: actorId,
      is_deleted: "FALSE",
    });
    await this.audit.recordChange({
      userId: actorId,
      action: "Create",
      entityType: "Medication_History",
      entityId: created.id,
      newValues: created,
    });
    const lookups = await this.loadLookups();
    return this.toItem(created, lookups);
  }

  async createMany(
    patientId: string,
    items: MedicationHistoryWriteInput[],
    actorId: string,
  ): Promise<MedicationHistoryItem[]> {
    if (!Array.isArray(items) || items.length === 0) {
      throw new ValidationError("กรุณาส่งรายการยาอย่างน้อย 1 รายการ");
    }
    if (items.length > 50) {
      throw new ValidationError("บันทึกได้ครั้งละไม่เกิน 50 รายการ");
    }
    await this.assertPatientWritable(patientId);
    const prepared: Record<string, string>[] = [];
    for (const item of items) {
      this.rejectVerifiedWrite(item);
      const withMaster = await this.applyMasterDefaults(item);
      const data = this.normalizeWrite(withMaster, patientId);
      prepared.push({
        ...data,
        verification_status: "Unverified",
        created_by: actorId,
        updated_by: actorId,
        is_deleted: "FALSE",
      });
    }
    const created = await this.sheets.batchCreateRecords("Medication_History", prepared);
    for (const row of created) {
      await this.audit.recordChange({
        userId: actorId,
        action: "Create",
        entityType: "Medication_History",
        entityId: row.id,
        newValues: row,
      });
    }
    const lookups = await this.loadLookups();
    return created.map((row) => this.toItem(row, lookups));
  }

  async update(
    id: string,
    input: MedicationHistoryWriteInput,
    actorId: string,
  ): Promise<MedicationHistoryItem> {
    this.rejectVerifiedWrite(input);
    const current = await this.getById(id);
    if (typeof input.version !== "number" || !Number.isInteger(input.version)) {
      throw new ValidationError("ต้องส่ง version ล่าสุดของระเบียน");
    }
    await this.assertPatientWritable(current.patient_id);
    const withMaster = await this.applyMasterDefaults(
      {
        ...input,
        medication_master_id:
          input.medication_master_id === undefined
            ? current.medication_master_id
            : input.medication_master_id,
      },
      { allowInactiveMasterId: current.medication_master_id },
    );
    const data = this.normalizeWrite(withMaster, current.patient_id);
    const updated = await this.sheets.updateRecord(
      "Medication_History",
      id,
      {
        ...data,
        verification_status: current.verification_status || "Unverified",
        updated_by: actorId,
      },
      input.version,
    );
    await this.audit.recordChange({
      userId: actorId,
      action: "Update",
      entityType: "Medication_History",
      entityId: id,
      oldValues: current,
      newValues: updated,
    });
    const lookups = await this.loadLookups();
    return this.toItem(updated, lookups);
  }

  async softDelete(id: string, version: unknown, actorId: string): Promise<MedicationHistoryItem> {
    const current = await this.getById(id);
    if (typeof version !== "number" || !Number.isInteger(version)) {
      throw new ValidationError("ต้องส่ง version ล่าสุดของระเบียน");
    }
    const deleted = await this.sheets.softDeleteRecord(
      "Medication_History",
      id,
      actorId,
      version,
    );
    await this.audit.recordChange({
      userId: actorId,
      action: "Soft Delete",
      entityType: "Medication_History",
      entityId: id,
      oldValues: current,
      newValues: deleted,
    });
    const lookups = await this.loadLookups();
    return this.toItem(deleted, lookups);
  }
}
