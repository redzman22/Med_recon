import type {
  MedicationMaster,
  MedicationMasterWriteInput,
  Paginated,
} from "@med-recon/shared";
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

function toMaster(record: Record<string, string>): MedicationMaster {
  return {
    id: record.id,
    medication_code: record.medication_code ?? "",
    generic_name: record.generic_name ?? "",
    brand_name: record.brand_name ?? "",
    strength: record.strength ?? "",
    dosage_form: record.dosage_form ?? "",
    route: record.route ?? "",
    unit: record.unit ?? "",
    is_active: record.is_active === "TRUE",
    created_at: record.created_at ?? "",
    updated_at: record.updated_at ?? "",
    version: Number(record.version || "1"),
  };
}

export class MedicationMasterService {
  constructor(
    private readonly sheets: GoogleSheetsService,
    private readonly audit: AuditService,
  ) {}

  private normalizeWrite(input: MedicationMasterWriteInput): {
    medication_code: string;
    generic_name: string;
    brand_name: string;
    strength: string;
    dosage_form: string;
    route: string;
    unit: string;
  } {
    const medication_code = trim(input.medication_code);
    const generic_name = trim(input.generic_name);
    if (!medication_code || !generic_name) {
      throw new ValidationError("กรุณากรอก medication code และ generic name");
    }
    return {
      medication_code,
      generic_name,
      brand_name: trim(input.brand_name),
      strength: trim(input.strength),
      dosage_form: trim(input.dosage_form),
      route: trim(input.route),
      unit: trim(input.unit),
    };
  }

  private async assertCodeAvailable(code: string, ignoreId?: string): Promise<void> {
    const records = await this.sheets.getAllRecords("Medication_Master");
    const clash = records.find((row) => {
      if (ignoreId && row.id === ignoreId) return false;
      if (row.is_active !== "TRUE") return false;
      return (row.medication_code ?? "").trim().toLowerCase() === code.trim().toLowerCase();
    });
    if (clash) {
      throw new ValidationError("medication code นี้มีในระบบแล้ว กรุณาใช้รหัสอื่น");
    }
  }

  async search(query: {
    q?: unknown;
    includeInactive?: unknown;
    page?: unknown;
    pageSize?: unknown;
  }): Promise<Paginated<MedicationMaster>> {
    const q = trim(query.q).toLowerCase();
    const includeInactive = String(query.includeInactive ?? "") === "true";
    const page = parsePage(query.page, 1);
    const pageSize = parsePageSize(query.pageSize);
    const records = await this.sheets.getAllRecords("Medication_Master");
    const filtered = records
      .filter((row) => includeInactive || row.is_active === "TRUE")
      .filter((row) => {
        if (!q) return true;
        const haystack = [
          row.medication_code,
          row.generic_name,
          row.brand_name,
          row.strength,
          row.dosage_form,
          row.route,
        ]
          .join(" ")
          .toLowerCase();
        return haystack.includes(q);
      })
      .sort((a, b) => (a.generic_name ?? "").localeCompare(b.generic_name ?? "", "en"));

    const start = (page - 1) * pageSize;
    return {
      items: filtered.slice(start, start + pageSize).map(toMaster),
      page,
      pageSize,
      total: filtered.length,
    };
  }

  async getById(id: string): Promise<MedicationMaster> {
    if (!isUuid(id)) {
      throw new ValidationError("รหัส medication master ไม่ถูกต้อง");
    }
    const record = await this.sheets.getRecordById("Medication_Master", id);
    if (!record) {
      throw new NotFoundError("ไม่พบ medication master");
    }
    return toMaster(record);
  }

  async create(input: MedicationMasterWriteInput, actorId: string): Promise<MedicationMaster> {
    const data = this.normalizeWrite(input);
    await this.assertCodeAvailable(data.medication_code);
    const created = await this.sheets.createRecord("Medication_Master", {
      ...data,
      is_active: "TRUE",
    });
    await this.audit.recordChange({
      userId: actorId,
      action: "Create",
      entityType: "Medication_Master",
      entityId: created.id,
      newValues: created,
    });
    return toMaster(created);
  }

  async update(
    id: string,
    input: MedicationMasterWriteInput,
    actorId: string,
  ): Promise<MedicationMaster> {
    const current = await this.getById(id);
    if (!current.is_active) {
      throw new ValidationError("ไม่สามารถแก้ไข medication master ที่ถูกปิดใช้งาน");
    }
    if (typeof input.version !== "number" || !Number.isInteger(input.version)) {
      throw new ValidationError("ต้องส่ง version ล่าสุดของระเบียน");
    }
    const data = this.normalizeWrite(input);
    await this.assertCodeAvailable(data.medication_code, id);
    const updated = await this.sheets.updateRecord("Medication_Master", id, data, input.version);
    await this.audit.recordChange({
      userId: actorId,
      action: "Update",
      entityType: "Medication_Master",
      entityId: id,
      oldValues: current,
      newValues: updated,
    });
    return toMaster(updated);
  }

  async deactivate(id: string, version: unknown, actorId: string): Promise<MedicationMaster> {
    const current = await this.getById(id);
    if (!current.is_active) {
      throw new ValidationError("medication master นี้ถูกปิดใช้งานแล้ว");
    }
    if (typeof version !== "number" || !Number.isInteger(version)) {
      throw new ValidationError("ต้องส่ง version ล่าสุดของระเบียน");
    }
    const deleted = await this.sheets.softDeleteRecord(
      "Medication_Master",
      id,
      actorId,
      version,
    );
    await this.audit.recordChange({
      userId: actorId,
      action: "Soft Delete",
      entityType: "Medication_Master",
      entityId: id,
      oldValues: current,
      newValues: deleted,
    });
    return toMaster(deleted);
  }
}
