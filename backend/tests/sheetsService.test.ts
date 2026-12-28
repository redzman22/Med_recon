import { describe, expect, it } from "vitest";
import { createTestContext } from "./helpers.js";
import { REQUIRED_HEADERS, REQUIRED_SHEETS, SHEET_HEADERS } from "../src/server/sheets/schema.js";
import { MemorySheetsTransport } from "../src/server/services/memorySheetsTransport.js";
import { GoogleSheetsService } from "../src/server/services/googleSheetsService.js";
import { HeaderIntegrityError } from "../src/server/sheets/errors.js";

describe("googleSheetsService", () => {
  it("creates required worksheets and headers, including approved extras", async () => {
    const { sheets, transport } = await createTestContext();
    const verified = await sheets.verifyWorkbook();
    expect(verified.headersOk).toBe(true);
    const info = await transport.getSpreadsheetInfo();
    for (const sheet of REQUIRED_SHEETS) {
      expect(info.sheetTitles).toContain(sheet);
      const records = await sheets.getAllRecords(sheet);
      expect(Array.isArray(records)).toBe(true);
      const headers = transport.snapshot()[sheet][0];
      for (const header of REQUIRED_HEADERS[sheet]) {
        expect(headers).toContain(header);
      }
      for (const header of SHEET_HEADERS[sheet]) {
        expect(headers).toContain(header);
      }
    }
    expect(info.sheetTitles).toContain("Sessions");
    expect(info.sheetTitles).toContain("Backup_History");
  });

  it("creates, reads, updates, and soft-deletes a non-clinical department row", async () => {
    const { sheets } = await createTestContext();
    const created = await sheets.createRecord("Departments", {
      department_code: "TEST",
      department_name: "หน่วยทดสอบสังเคราะห์",
      department_type: "Other",
    });
    expect(created.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    expect(created.version).toBe("1");
    expect(created.created_at).toMatch(/Z$/);

    const read = await sheets.getRecordById("Departments", created.id);
    expect(read?.department_code).toBe("TEST");

    const found = await sheets.findRecords("Departments", { department_code: "TEST" });
    expect(found).toHaveLength(1);

    const updated = await sheets.updateRecord(
      "Departments",
      created.id,
      { department_name: "หน่วยทดสอบสังเคราะห์ แก้ไข" },
      1,
    );
    expect(updated.department_name).toBe("หน่วยทดสอบสังเคราะห์ แก้ไข");
    expect(updated.version).toBe("2");

    const deleted = await sheets.softDeleteRecord("Departments", created.id, undefined, 2);
    expect(deleted.is_active).toBe("FALSE");
    expect(deleted.version).toBe("3");
    const stillThere = await sheets.getRecordById("Departments", created.id);
    expect(stillThere?.is_active).toBe("FALSE");
  });

  it("maps fields by header name even if column order changes", async () => {
    const transport = new MemorySheetsTransport({
      Departments: [
        ["department_name", "id", "department_code", "is_active", "department_type", "created_at", "version"],
        ["ทดสอบ", "11111111-1111-4111-8111-111111111111", "ORD", "TRUE", "Other", "2026-12-28T00:00:00.000Z", "1"],
      ],
    });
    const sheets = new GoogleSheetsService(transport, { cacheTtlMs: 1 });
    const record = await sheets.getRecordById(
      "Departments",
      "11111111-1111-4111-8111-111111111111",
    );
    expect(record?.department_code).toBe("ORD");
    expect(record?.department_name).toBe("ทดสอบ");
  });

  it("fails closed when a required header is missing", async () => {
    const transport = new MemorySheetsTransport({
      Departments: [["id", "department_code"]],
    });
    const sheets = new GoogleSheetsService(transport);
    await expect(sheets.getAllRecords("Departments")).rejects.toBeInstanceOf(HeaderIntegrityError);
  });

  it("rejects a stale version instead of overwriting", async () => {
    const { sheets } = await createTestContext();
    const created = await sheets.createRecord("Departments", {
      department_code: "VER",
      department_name: "เวอร์ชัน",
      department_type: "Other",
    });
    await sheets.updateRecord("Departments", created.id, { department_name: "ใหม่" }, 1);
    await expect(
      sheets.updateRecord("Departments", created.id, { department_name: "ชนกัน" }, 1),
    ).rejects.toMatchObject({ status: 409 });
  });

  it("appends audit logs and refuses to update them", async () => {
    const { sheets } = await createTestContext();
    const users = await sheets.getAllRecords("Users");
    const log = await sheets.appendAuditLog({
      user_id: users[0].id,
      action: "Create",
      entity_type: "Departments",
      entity_id: "demo",
      new_values: { password_hash: "should-not-store" },
    });
    expect(log.action).toBe("Create");
    expect(log.new_values).toContain("[REDACTED]");
    expect(log.new_values).not.toContain("should-not-store");
    await expect(
      sheets.updateRecord("Audit_Logs", log.id, { action: "Update" }, 1),
    ).rejects.toMatchObject({ status: 400 });
  });
});
