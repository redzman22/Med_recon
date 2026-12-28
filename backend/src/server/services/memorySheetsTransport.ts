import type { SheetsTransport, SpreadsheetInfo } from "./sheetsTransport.js";

export class MemorySheetsTransport implements SheetsTransport {
  private sheets = new Map<string, string[][]>();

  constructor(initial?: Record<string, string[][]>) {
    if (initial) {
      for (const [name, rows] of Object.entries(initial)) {
        this.sheets.set(
          name,
          rows.map((row) => [...row]),
        );
      }
    }
  }

  snapshot(): Record<string, string[][]> {
    const out: Record<string, string[][]> = {};
    for (const [name, rows] of this.sheets.entries()) {
      out[name] = rows.map((row) => [...row]);
    }
    return out;
  }

  async getSpreadsheetInfo(): Promise<SpreadsheetInfo> {
    return { sheetTitles: [...this.sheets.keys()] };
  }

  async batchGet(sheetNames: string[]): Promise<Record<string, string[][]>> {
    const out: Record<string, string[][]> = {};
    for (const name of sheetNames) {
      const rows = this.sheets.get(name);
      if (!rows) {
        throw Object.assign(new Error(`Worksheet not found: ${name}`), { status: 404 });
      }
      out[name] = rows.map((row) => [...row]);
    }
    return out;
  }

  async appendRows(sheetName: string, rows: string[][]): Promise<void> {
    const existing = this.sheets.get(sheetName);
    if (!existing) {
      throw Object.assign(new Error(`Worksheet not found: ${sheetName}`), { status: 404 });
    }
    for (const row of rows) {
      existing.push([...row]);
    }
  }

  async updateRow(sheetName: string, rowNumber: number, values: string[]): Promise<void> {
    const existing = this.sheets.get(sheetName);
    if (!existing) {
      throw Object.assign(new Error(`Worksheet not found: ${sheetName}`), { status: 404 });
    }
    if (rowNumber < 1 || rowNumber > existing.length) {
      throw new Error(`Row ${rowNumber} is out of range for ${sheetName}`);
    }
    existing[rowNumber - 1] = [...values];
  }

  async ensureSheet(sheetName: string): Promise<void> {
    if (!this.sheets.has(sheetName)) {
      this.sheets.set(sheetName, []);
    }
  }

  async writeHeaders(sheetName: string, headers: string[]): Promise<void> {
    await this.ensureSheet(sheetName);
    const rows = this.sheets.get(sheetName)!;
    if (rows.length === 0) {
      rows.push([...headers]);
      return;
    }
    rows[0] = [...headers];
  }
}
