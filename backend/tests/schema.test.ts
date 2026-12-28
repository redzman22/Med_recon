import { describe, expect, it } from "vitest";
import {
  ALL_SHEETS,
  APPROVED_EXTRA_SHEETS,
  REQUIRED_HEADERS,
  REQUIRED_SHEETS,
  SHEET_HEADERS,
} from "../src/server/sheets/schema.js";

describe("worksheet schema", () => {
  it("keeps the 13 required worksheets and approved extras", () => {
    expect(REQUIRED_SHEETS).toHaveLength(13);
    expect(APPROVED_EXTRA_SHEETS).toEqual(["Sessions", "Backup_History"]);
    expect(ALL_SHEETS).toHaveLength(15);
  });

  it("never drops a required header", () => {
    for (const sheet of REQUIRED_SHEETS) {
      for (const header of REQUIRED_HEADERS[sheet]) {
        expect(SHEET_HEADERS[sheet]).toContain(header);
      }
    }
  });

  it("adds version to editable records", () => {
    const editable = [
      "Patients",
      "Encounters",
      "Departments",
      "Medication_Master",
      "Medication_History",
      "Medication_Sources",
      "Medication_Orders",
      "Reconciliation",
      "Transmissions",
      "Users",
      "Import_Batches",
    ] as const;
    for (const sheet of editable) {
      expect(SHEET_HEADERS[sheet]).toContain("version");
    }
    expect(SHEET_HEADERS.Audit_Logs).not.toContain("version");
  });
});
