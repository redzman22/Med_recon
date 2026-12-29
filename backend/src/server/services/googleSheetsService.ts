import { randomUUID } from "node:crypto";
import type { SheetsTransport } from "./sheetsTransport.js";
import {
  ALL_SHEETS,
  APPEND_ONLY_SHEETS,
  FOREIGN_KEYS,
  REQUIRED_HEADERS,
  REQUIRED_SHEETS,
  SHEET_HEADERS,
  SOFT_DELETE_IS_ACTIVE,
  SOFT_DELETE_IS_DELETED,
  UNIQUE_ACTIVE_KEYS,
  isSheetName,
  sheetHasVersion,
  type SheetName,
} from "../sheets/schema.js";
import {
  ConflictError,
  HeaderIntegrityError,
  NotFoundError,
  SheetsError,
  ValidationError,
} from "../sheets/errors.js";
import { validateRecord } from "../sheets/validation.js";
import {
  cellToString,
  mapRowByHeader,
  nowIso,
  recordToRow,
  toSheetBoolean,
} from "../sheets/serialize.js";

export interface AuditLogInput {
  user_id: string;
  action: string;
  entity_type: string;
  entity_id?: string;
  old_values?: unknown;
  new_values?: unknown;
}

interface CachedSheet {
  headers: string[];
  rows: string[][];
  expiresAt: number;
}

interface LocatedRecord {
  record: Record<string, string>;
  rowNumber: number;
  headers: string[];
}

const SECRET_KEYS = new Set([
  "password_hash",
  "password",
  "session_secret",
  "private_key",
  "GOOGLE_PRIVATE_KEY",
]);

function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
      out[key] = SECRET_KEYS.has(key) ? "[REDACTED]" : redact(nested);
    }
    return out;
  }
  return value;
}

function isInactiveParent(record: Record<string, string>): boolean {
  if (record.is_deleted === "TRUE") return true;
  if (record.is_active === "FALSE") return true;
  return false;
}

export class GoogleSheetsService {
  private readonly cache = new Map<string, CachedSheet>();
  private writeChain: Promise<unknown> = Promise.resolve();
  private readonly cacheTtlMs: number;

  constructor(
    private readonly transport: SheetsTransport,
    options: { cacheTtlMs?: number } = {},
  ) {
    this.cacheTtlMs = options.cacheTtlMs ?? 5000;
  }

  private enqueueWrite<T>(work: () => Promise<T>): Promise<T> {
    const run = this.writeChain.then(work, work);
    this.writeChain = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  invalidate(sheetName?: string): void {
    if (sheetName) {
      this.cache.delete(sheetName);
      return;
    }
    this.cache.clear();
  }

  private assertSheet(sheetName: string): asserts sheetName is SheetName {
    if (!isSheetName(sheetName)) {
      throw new ValidationError(`Unknown worksheet: ${sheetName}`);
    }
  }

  private async loadSheet(sheetName: SheetName, bypassCache = false): Promise<CachedSheet> {
    const cached = this.cache.get(sheetName);
    if (!bypassCache && cached && cached.expiresAt > Date.now()) {
      return cached;
    }
    const batch = await this.transport.batchGet([sheetName]);
    const values = batch[sheetName] ?? [];
    const headers = (values[0] ?? []).map((header) => header.trim());
    this.assertHeaders(sheetName, headers);
    const entry: CachedSheet = {
      headers,
      rows: values,
      expiresAt: Date.now() + this.cacheTtlMs,
    };
    this.cache.set(sheetName, entry);
    return entry;
  }

  assertHeaders(sheetName: SheetName, headers: string[]): void {
    if (headers.length === 0 || headers.every((header) => header === "")) {
      throw new HeaderIntegrityError(`Worksheet ${sheetName} is missing a header row`);
    }
    const required =
      sheetName in REQUIRED_HEADERS
        ? REQUIRED_HEADERS[sheetName as keyof typeof REQUIRED_HEADERS]
        : SHEET_HEADERS[sheetName];
    const expected = SHEET_HEADERS[sheetName];
    const missingRequired = required.filter((header) => !headers.includes(header));
    const missingApproved = expected.filter((header) => !headers.includes(header));
    if (missingRequired.length > 0) {
      throw new HeaderIntegrityError(
        `Worksheet ${sheetName} is missing required headers: ${missingRequired.join(", ")}`,
      );
    }
    if (missingApproved.length > 0) {
      throw new HeaderIntegrityError(
        `Worksheet ${sheetName} is missing approved headers: ${missingApproved.join(", ")}`,
      );
    }
  }

  async verifyWorkbook(): Promise<{ sheets: string[]; headersOk: true }> {
    const info = await this.transport.getSpreadsheetInfo();
    const missingSheets = ALL_SHEETS.filter((name) => !info.sheetTitles.includes(name));
    if (missingSheets.length > 0) {
      throw new HeaderIntegrityError(
        `Spreadsheet is missing worksheets: ${missingSheets.join(", ")}`,
      );
    }
    const batch = await this.transport.batchGet([...ALL_SHEETS]);
    for (const sheetName of ALL_SHEETS) {
      const headers = (batch[sheetName]?.[0] ?? []).map((header) => header.trim());
      this.assertHeaders(sheetName, headers);
    }
    this.invalidate();
    return { sheets: [...ALL_SHEETS], headersOk: true };
  }

  async getAllRecords(sheetName: string): Promise<Record<string, string>[]> {
    this.assertSheet(sheetName);
    const sheet = await this.loadSheet(sheetName);
    return sheet.rows.slice(1).map((row) => mapRowByHeader(sheet.headers, row));
  }

  async getRecordById(
    sheetName: string,
    id: string,
  ): Promise<Record<string, string> | null> {
    this.assertSheet(sheetName);
    const located = await this.locate(sheetName, id);
    return located?.record ?? null;
  }

  async findRecords(
    sheetName: string,
    filters: Record<string, string>,
  ): Promise<Record<string, string>[]> {
    const records = await this.getAllRecords(sheetName);
    return records.filter((record) =>
      Object.entries(filters).every(([key, value]) => (record[key] ?? "") === value),
    );
  }

  private async locate(
    sheetName: SheetName,
    id: string,
    bypassCache = false,
  ): Promise<LocatedRecord | null> {
    const sheet = await this.loadSheet(sheetName, bypassCache);
    for (let i = 1; i < sheet.rows.length; i += 1) {
      const record = mapRowByHeader(sheet.headers, sheet.rows[i] ?? []);
      if (record.id === id) {
        return { record, rowNumber: i + 1, headers: sheet.headers };
      }
    }
    return null;
  }

  private normalizeInput(data: Record<string, unknown>): Record<string, string> {
    const out: Record<string, string> = {};
    for (const [key, value] of Object.entries(data)) {
      if (typeof value === "boolean") {
        out[key] = toSheetBoolean(value);
      } else {
        out[key] = cellToString(value);
      }
    }
    return out;
  }

  private applyCreateDefaults(
    sheetName: SheetName,
    data: Record<string, string>,
  ): Record<string, string> {
    const headers = SHEET_HEADERS[sheetName];
    const record: Record<string, string> = {};
    for (const header of headers) {
      record[header] = data[header] ?? "";
    }
    if (!record.id) record.id = randomUUID();
    const timestamp = nowIso();
    if (headers.includes("created_at") && !record.created_at) record.created_at = timestamp;
    if (headers.includes("updated_at") && !record.updated_at) record.updated_at = timestamp;
    if (headers.includes("is_active") && !record.is_active) record.is_active = "TRUE";
    if (headers.includes("is_deleted") && !record.is_deleted) record.is_deleted = "FALSE";
    if (sheetHasVersion(sheetName) && !record.version) record.version = "1";
    return record;
  }

  private async assertUnique(
    sheetName: SheetName,
    record: Record<string, string>,
    ignoreId?: string,
  ): Promise<void> {
    const rules = UNIQUE_ACTIVE_KEYS[sheetName] ?? [];
    if (rules.length === 0) return;
    const existing = await this.getAllRecords(sheetName);
    for (const rule of rules) {
      const value = record[rule.field];
      if (!value) continue;
      const clash = existing.find((row) => {
        if (ignoreId && row.id === ignoreId) return false;
        const existingValue = row[rule.field] ?? "";
        const matches =
          sheetName === "Patients" && rule.field === "hn"
            ? existingValue.trim().toLowerCase() === value.trim().toLowerCase()
            : existingValue === value;
        if (!matches) return false;
        if (rule.activeField && (row[rule.activeField] ?? "") !== (rule.activeValue ?? "TRUE")) {
          return false;
        }
        if (row.is_deleted === "TRUE") return false;
        return true;
      });
      if (clash) {
        throw new ValidationError(
          `${sheetName}.${rule.field} must be unique (conflict with ${clash.id})`,
        );
      }
    }
    const idClash = existing.find((row) => row.id === record.id && row.id !== ignoreId);
    if (idClash) {
      throw new ValidationError(`${sheetName}.id must be unique`);
    }
  }

  private async assertForeignKeys(
    sheetName: SheetName,
    record: Record<string, string>,
    options: { allowInactiveParents?: boolean } = {},
  ): Promise<void> {
    const rules = FOREIGN_KEYS[sheetName] ?? [];
    for (const rule of rules) {
      const value = record[rule.field];
      if (!value) {
        if (rule.required) {
          throw new ValidationError(`${sheetName}.${rule.field} is required`);
        }
        continue;
      }
      if (sheetName === "Audit_Logs" && rule.field === "user_id" && value === "anonymous") {
        continue;
      }
      const parent = await this.getRecordById(rule.parentSheet, value);
      if (!parent) {
        throw new ValidationError(
          `${sheetName}.${rule.field} references missing ${rule.parentSheet} ${value}`,
        );
      }
      if (!options.allowInactiveParents && isInactiveParent(parent)) {
        throw new ValidationError(
          `${sheetName}.${rule.field} references inactive ${rule.parentSheet} ${value}`,
        );
      }
    }

    if (sheetName === "Medication_History" && record.encounter_id && record.patient_id) {
      const encounter = await this.getRecordById("Encounters", record.encounter_id);
      if (encounter && encounter.patient_id !== record.patient_id) {
        throw new ValidationError("Medication_History encounter does not belong to patient");
      }
    }
  }

  async createRecord(
    sheetName: string,
    data: Record<string, unknown>,
  ): Promise<Record<string, string>> {
    this.assertSheet(sheetName);
    return this.enqueueWrite(async () => {
      this.invalidate(sheetName);
      const record = this.applyCreateDefaults(sheetName, this.normalizeInput(data));
      validateRecord(sheetName, record);
      await this.assertUnique(sheetName, record);
      await this.assertForeignKeys(sheetName, record, {
        allowInactiveParents: sheetName === "Audit_Logs",
      });
      const sheet = await this.loadSheet(sheetName, true);
      await this.transport.appendRows(sheetName, [recordToRow(sheet.headers, record)]);
      this.invalidate(sheetName);
      return record;
    });
  }

  async batchCreateRecords(
    sheetName: string,
    records: Record<string, unknown>[],
  ): Promise<Record<string, string>[]> {
    this.assertSheet(sheetName);
    return this.enqueueWrite(async () => {
      this.invalidate(sheetName);
      const prepared: Record<string, string>[] = [];
      for (const data of records) {
        const record = this.applyCreateDefaults(sheetName, this.normalizeInput(data));
        validateRecord(sheetName, record);
        await this.assertUnique(sheetName, record);
        await this.assertForeignKeys(sheetName, record);
        prepared.push(record);
      }
      const sheet = await this.loadSheet(sheetName, true);
      await this.transport.appendRows(
        sheetName,
        prepared.map((record) => recordToRow(sheet.headers, record)),
      );
      this.invalidate(sheetName);
      return prepared;
    });
  }

  async updateRecord(
    sheetName: string,
    id: string,
    data: Record<string, unknown>,
    expectedVersion?: number,
  ): Promise<Record<string, string>> {
    this.assertSheet(sheetName);
    if (APPEND_ONLY_SHEETS.has(sheetName)) {
      throw new ValidationError(`${sheetName} is append-only`);
    }
    return this.enqueueWrite(async () => {
      this.invalidate(sheetName);
      const located = await this.locate(sheetName, id, true);
      if (!located) {
        throw new NotFoundError(`${sheetName} record ${id} was not found`);
      }
      if (sheetHasVersion(sheetName)) {
        const currentVersion = Number(located.record.version || "1");
        if (expectedVersion === undefined) {
          throw new ValidationError(`${sheetName} update requires the last-read version`);
        }
        if (currentVersion !== expectedVersion) {
          throw new ConflictError("Record version mismatch", located.record);
        }
      }
      const patch = this.normalizeInput(data);
      delete patch.id;
      const next: Record<string, string> = { ...located.record, ...patch };
      if (located.headers.includes("updated_at")) next.updated_at = nowIso();
      if (sheetHasVersion(sheetName)) {
        next.version = String(Number(located.record.version || "1") + 1);
      }
      validateRecord(sheetName, next);
      await this.assertUnique(sheetName, next, id);
      await this.assertForeignKeys(sheetName, next, {
        allowInactiveParents: true,
      });
      await this.transport.updateRow(
        sheetName,
        located.rowNumber,
        recordToRow(located.headers, next),
      );
      this.invalidate(sheetName);
      const confirmed = await this.locate(sheetName, id, true);
      if (
        confirmed &&
        sheetHasVersion(sheetName) &&
        confirmed.record.version !== next.version
      ) {
        throw new ConflictError("Record version mismatch after write", confirmed.record);
      }
      return confirmed?.record ?? next;
    });
  }

  async softDeleteRecord(
    sheetName: string,
    id: string,
    actorId?: string,
    expectedVersion?: number,
  ): Promise<Record<string, string>> {
    this.assertSheet(sheetName);
    if (sheetName === "Audit_Logs") {
      throw new ValidationError("Audit_Logs cannot be deleted");
    }
    if (APPEND_ONLY_SHEETS.has(sheetName)) {
      throw new ValidationError(`${sheetName} is append-only`);
    }
    const patch: Record<string, unknown> = {};
    if (SOFT_DELETE_IS_DELETED.has(sheetName) || SHEET_HEADERS[sheetName].includes("is_deleted")) {
      patch.is_deleted = "TRUE";
    } else if (
      SOFT_DELETE_IS_ACTIVE.has(sheetName) ||
      SHEET_HEADERS[sheetName].includes("is_active")
    ) {
      patch.is_active = "FALSE";
    } else if (sheetName === "Sessions") {
      patch.revoked_at = nowIso();
    } else {
      throw new ValidationError(`${sheetName} does not support soft delete`);
    }
    if (actorId && SHEET_HEADERS[sheetName].includes("updated_by")) {
      patch.updated_by = actorId;
    }
    return this.updateRecord(sheetName, id, patch, expectedVersion);
  }

  async appendAuditLog(data: AuditLogInput): Promise<Record<string, string>> {
    const payload = {
      user_id: data.user_id,
      action: data.action,
      entity_type: data.entity_type,
      entity_id: data.entity_id ?? "",
      old_values: data.old_values === undefined ? "" : JSON.stringify(redact(data.old_values)),
      new_values: data.new_values === undefined ? "" : JSON.stringify(redact(data.new_values)),
    };
    return this.createRecord("Audit_Logs", payload);
  }

  async ping(): Promise<boolean> {
    await this.transport.getSpreadsheetInfo();
    return true;
  }
}

export function requiredSheetNames(): readonly string[] {
  return REQUIRED_SHEETS;
}

export { SheetsError };
