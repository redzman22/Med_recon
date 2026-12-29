import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";
import type { GoogleSheetsService } from "./googleSheetsService.js";
import type { SheetsTransport } from "./sheetsTransport.js";
import {
  SHEET_CREATE_ORDER,
  SHEET_HEADERS,
  type SheetName,
} from "../sheets/schema.js";
import { nowIso } from "../sheets/serialize.js";

export const SYNTHETIC_DEPARTMENTS = [
  {
    department_code: "PHARM",
    department_name: "เภสัชกรรม",
    department_type: "Pharmacy",
  },
  {
    department_code: "MED",
    department_name: "อายุรกรรม",
    department_type: "Clinical",
  },
  {
    department_code: "ER",
    department_name: "ฉุกเฉิน",
    department_type: "Clinical",
  },
  {
    department_code: "ADMIN",
    department_name: "ธุรการ",
    department_type: "Administrative",
  },
] as const;

export const SYNTHETIC_MEDICATIONS = [
  {
    medication_code: "SYN-MED-001",
    generic_name: "Amlodipine",
    brand_name: "Norvasc",
    strength: "5 mg",
    dosage_form: "Tablet",
    route: "Oral",
    unit: "tablet",
  },
  {
    medication_code: "SYN-MED-002",
    generic_name: "Metformin",
    brand_name: "Glucophage",
    strength: "500 mg",
    dosage_form: "Tablet",
    route: "Oral",
    unit: "tablet",
  },
  {
    medication_code: "SYN-MED-003",
    generic_name: "Paracetamol",
    brand_name: "Tylenol",
    strength: "500 mg",
    dosage_form: "Tablet",
    route: "Oral",
    unit: "tablet",
  },
] as const;

export const SYNTHETIC_SOURCES = [
  {
    source_name: "Patient Interview",
    source_type: "Patient Interview",
    description: "Synthetic default source",
  },
  {
    source_name: "Family",
    source_type: "Family",
    description: "Synthetic default source",
  },
  {
    source_name: "Previous Hospital",
    source_type: "Previous Hospital",
    description: "Synthetic default source",
  },
  {
    source_name: "Pharmacy Record",
    source_type: "Pharmacy Record",
    description: "Synthetic default source",
  },
  {
    source_name: "Medical Record",
    source_type: "Medical Record",
    description: "Synthetic default source",
  },
  {
    source_name: "Other",
    source_type: "Other",
    description: "Synthetic default source",
  },
] as const;

export interface BootstrapOptions {
  adminUsername: string;
  adminPassword: string;
}

export async function ensureWorksheets(transport: SheetsTransport): Promise<void> {
  for (const sheetName of SHEET_CREATE_ORDER) {
    await transport.ensureSheet(sheetName);
    const batch = await transport.batchGet([sheetName]);
    const rows = batch[sheetName] ?? [];
    const headers = SHEET_HEADERS[sheetName as SheetName];
    if (rows.length === 0 || (rows[0] ?? []).every((cell) => !cell)) {
      await transport.writeHeaders(sheetName, headers);
      continue;
    }
    const existing = (rows[0] ?? []).map((header) => header.trim());
    const missing = headers.filter((header) => !existing.includes(header));
    if (missing.length > 0) {
      await transport.writeHeaders(sheetName, [...existing, ...missing]);
    }
  }
}

export async function seedSyntheticData(
  sheets: GoogleSheetsService,
  options: BootstrapOptions,
): Promise<{ adminId: string; createdAdmin: boolean }> {
  if (!options.adminUsername || !options.adminPassword) {
    throw new Error("BOOTSTRAP_ADMIN_USERNAME and BOOTSTRAP_ADMIN_PASSWORD are required to seed");
  }

  const departments = await sheets.getAllRecords("Departments");
  for (const dept of SYNTHETIC_DEPARTMENTS) {
    const exists = departments.find((row) => row.department_code === dept.department_code);
    if (!exists) {
      await sheets.createRecord("Departments", {
        ...dept,
        is_active: "TRUE",
        created_at: nowIso(),
        version: "1",
      });
    }
  }

  const medications = await sheets.getAllRecords("Medication_Master");
  for (const medication of SYNTHETIC_MEDICATIONS) {
    const exists = medications.find((row) => row.medication_code === medication.medication_code);
    if (!exists) {
      await sheets.createRecord("Medication_Master", {
        ...medication,
        is_active: "TRUE",
      });
    }
  }

  const sources = await sheets.getAllRecords("Medication_Sources");
  for (const source of SYNTHETIC_SOURCES) {
    const exists = sources.find((row) => row.source_name === source.source_name);
    if (!exists) {
      await sheets.createRecord("Medication_Sources", {
        ...source,
        is_active: "TRUE",
        version: "1",
      });
    }
  }

  const users = await sheets.getAllRecords("Users");
  const existingAdmin = users.find((row) => row.username === options.adminUsername);
  if (existingAdmin) {
    return { adminId: existingAdmin.id, createdAdmin: false };
  }

  const pharmacy = (await sheets.findRecords("Departments", { department_code: "PHARM" }))[0];
  const password_hash = await bcrypt.hash(options.adminPassword, 12);
  const admin = await sheets.createRecord("Users", {
    id: randomUUID(),
    username: options.adminUsername.trim(),
    password_hash,
    full_name: "ผู้ดูแลระบบ (สังเคราะห์)",
    email: `${options.adminUsername.trim()}@example.invalid`,
    department_id: pharmacy?.id ?? "",
    role: "Administrator",
    is_active: "TRUE",
    version: "1",
  });

  return { adminId: admin.id, createdAdmin: true };
}

export async function bootstrapSpreadsheet(
  transport: SheetsTransport,
  sheets: GoogleSheetsService,
  options: BootstrapOptions,
): Promise<{ adminId: string; createdAdmin: boolean }> {
  await ensureWorksheets(transport);
  sheets.invalidate();
  await sheets.verifyWorkbook();
  return seedSyntheticData(sheets, options);
}
