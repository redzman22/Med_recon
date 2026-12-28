import { google, sheets_v4 } from "googleapis";
import type { SheetsTransport, SpreadsheetInfo } from "./sheetsTransport.js";
import { withRetry } from "./retry.js";
import { columnLetter } from "../sheets/serialize.js";

export interface GoogleSheetsConfig {
  clientEmail: string;
  privateKey: string;
  spreadsheetId: string;
}

function normalizePrivateKey(privateKey: string): string {
  return privateKey.replace(/\\n/g, "\n");
}

export class GoogleSheetsTransport implements SheetsTransport {
  private readonly sheets: sheets_v4.Sheets;
  private readonly spreadsheetId: string;

  constructor(config: GoogleSheetsConfig) {
    const auth = new google.auth.JWT({
      email: config.clientEmail,
      key: normalizePrivateKey(config.privateKey),
      scopes: ["https://www.googleapis.com/auth/spreadsheets"],
    });
    this.sheets = google.sheets({ version: "v4", auth });
    this.spreadsheetId = config.spreadsheetId;
  }

  async getSpreadsheetInfo(): Promise<SpreadsheetInfo> {
    const response = await withRetry(() =>
      this.sheets.spreadsheets.get({
        spreadsheetId: this.spreadsheetId,
        fields: "sheets.properties.title",
      }),
    );
    const sheetTitles =
      response.data.sheets
        ?.map((sheet) => sheet.properties?.title)
        .filter((title): title is string => Boolean(title)) ?? [];
    return { sheetTitles };
  }

  async batchGet(sheetNames: string[]): Promise<Record<string, string[][]>> {
    if (sheetNames.length === 0) return {};
    const response = await withRetry(() =>
      this.sheets.spreadsheets.values.batchGet({
        spreadsheetId: this.spreadsheetId,
        ranges: sheetNames.map((name) => `'${name.replace(/'/g, "''")}'`),
        majorDimension: "ROWS",
      }),
    );
    const out: Record<string, string[][]> = {};
    const valueRanges = response.data.valueRanges ?? [];
    sheetNames.forEach((name, index) => {
      const values = valueRanges[index]?.values ?? [];
      out[name] = values.map((row) => row.map((cell) => String(cell ?? "")));
    });
    return out;
  }

  async appendRows(sheetName: string, rows: string[][]): Promise<void> {
    if (rows.length === 0) return;
    await withRetry(() =>
      this.sheets.spreadsheets.values.append({
        spreadsheetId: this.spreadsheetId,
        range: `'${sheetName.replace(/'/g, "''")}'!A1`,
        valueInputOption: "RAW",
        insertDataOption: "INSERT_ROWS",
        requestBody: { values: rows },
      }),
    );
  }

  async updateRow(sheetName: string, rowNumber: number, values: string[]): Promise<void> {
    const lastCol = columnLetter(Math.max(values.length, 1));
    await withRetry(() =>
      this.sheets.spreadsheets.values.update({
        spreadsheetId: this.spreadsheetId,
        range: `'${sheetName.replace(/'/g, "''")}'!A${rowNumber}:${lastCol}${rowNumber}`,
        valueInputOption: "RAW",
        requestBody: { values: [values] },
      }),
    );
  }

  async ensureSheet(sheetName: string): Promise<void> {
    const info = await this.getSpreadsheetInfo();
    if (info.sheetTitles.includes(sheetName)) return;
    await withRetry(() =>
      this.sheets.spreadsheets.batchUpdate({
        spreadsheetId: this.spreadsheetId,
        requestBody: {
          requests: [{ addSheet: { properties: { title: sheetName } } }],
        },
      }),
    );
  }

  async writeHeaders(sheetName: string, headers: string[]): Promise<void> {
    await this.ensureSheet(sheetName);
    const lastCol = columnLetter(headers.length);
    await withRetry(() =>
      this.sheets.spreadsheets.values.update({
        spreadsheetId: this.spreadsheetId,
        range: `'${sheetName.replace(/'/g, "''")}'!A1:${lastCol}1`,
        valueInputOption: "RAW",
        requestBody: { values: [headers] },
      }),
    );
  }
}

export async function createSpreadsheetIfNeeded(config: {
  clientEmail: string;
  privateKey: string;
  title: string;
}): Promise<string> {
  const auth = new google.auth.JWT({
    email: config.clientEmail,
    key: normalizePrivateKey(config.privateKey),
    scopes: [
      "https://www.googleapis.com/auth/spreadsheets",
      "https://www.googleapis.com/auth/drive.file",
    ],
  });
  const sheets = google.sheets({ version: "v4", auth });
  const created = await withRetry(() =>
    sheets.spreadsheets.create({
      requestBody: {
        properties: { title: config.title },
        sheets: [{ properties: { title: "Departments" } }],
      },
    }),
  );
  const id = created.data.spreadsheetId;
  if (!id) {
    throw new Error("Google Sheets did not return a spreadsheet id");
  }
  return id;
}
