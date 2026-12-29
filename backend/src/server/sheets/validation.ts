import {
  BOOLEAN_FIELDS,
  DATE_FIELDS,
  DATETIME_FIELDS,
  ENUM_FIELDS,
  INTEGER_FIELDS,
  REQUIRED_ON_WRITE,
  SHEET_HEADERS,
  UUID_FIELDS,
  type SheetName,
} from "./schema.js";
import { ValidationError } from "./errors.js";
import { isIsoDate, isIsoTimestamp, isUuid } from "./serialize.js";

export function validateRecord(
  sheetName: SheetName,
  record: Record<string, string>,
  options: { partial?: boolean } = {},
): void {
  const headers = SHEET_HEADERS[sheetName];
  for (const key of Object.keys(record)) {
    if (!headers.includes(key)) {
      throw new ValidationError(`Unknown field "${key}" on ${sheetName}`);
    }
  }

  if (!options.partial) {
    const required = REQUIRED_ON_WRITE[sheetName] ?? [];
    for (const field of required) {
      if (!record[field] || record[field].trim() === "") {
        throw new ValidationError(`${sheetName}.${field} is required`);
      }
    }
    if (!record.id) {
      throw new ValidationError(`${sheetName}.id is required`);
    }
  }

  for (const field of UUID_FIELDS[sheetName] ?? []) {
    const value = record[field];
    if (!value) continue;
    if (sheetName === "Audit_Logs" && field === "user_id") {
      if (value !== "anonymous" && !isUuid(value)) {
        throw new ValidationError(`${sheetName}.${field} must be a UUID`);
      }
      continue;
    }
    if (!isUuid(value)) {
      throw new ValidationError(`${sheetName}.${field} must be a UUID`);
    }
  }

  for (const field of BOOLEAN_FIELDS[sheetName] ?? []) {
    const value = record[field];
    if (!value) continue;
    if (value !== "TRUE" && value !== "FALSE") {
      throw new ValidationError(`${sheetName}.${field} must be TRUE or FALSE`);
    }
  }

  for (const field of DATETIME_FIELDS[sheetName] ?? []) {
    const value = record[field];
    if (!value) continue;
    if (!isIsoTimestamp(value)) {
      throw new ValidationError(`${sheetName}.${field} must be an ISO 8601 timestamp`);
    }
  }

  for (const field of DATE_FIELDS[sheetName] ?? []) {
    const value = record[field];
    if (!value) continue;
    if (!isIsoDate(value)) {
      throw new ValidationError(`${sheetName}.${field} must be YYYY-MM-DD`);
    }
  }

  for (const field of INTEGER_FIELDS[sheetName] ?? []) {
    const value = record[field];
    if (!value) continue;
    if (!/^-?\d+$/.test(value)) {
      throw new ValidationError(`${sheetName}.${field} must be an integer`);
    }
  }

  const enums = ENUM_FIELDS[sheetName] ?? {};
  for (const [field, allowed] of Object.entries(enums)) {
    const value = record[field];
    if (!value) continue;
    if (!allowed.includes(value)) {
      throw new ValidationError(
        `${sheetName}.${field} must be one of: ${allowed.join(", ")}`,
      );
    }
  }

  if (sheetName === "Users" && record.email) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(record.email)) {
      throw new ValidationError("Users.email format is invalid");
    }
  }

  if (sheetName === "Patients" && record.date_of_birth) {
    const today = new Date().toISOString().slice(0, 10);
    if (record.date_of_birth > today) {
      throw new ValidationError("วันเกิดต้องไม่เป็นวันในอนาคต");
    }
  }

  if (sheetName === "Encounters" && record.admission_date && record.discharge_date) {
    if (record.discharge_date < record.admission_date) {
      throw new ValidationError("discharge date ต้องไม่ก่อน admission date");
    }
  }

  if (sheetName === "Medication_History" && record.start_date && record.stop_date) {
    if (record.stop_date < record.start_date) {
      throw new ValidationError("stop date ต้องไม่ก่อน start date");
    }
  }
}
