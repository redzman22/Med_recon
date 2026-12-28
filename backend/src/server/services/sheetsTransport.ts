export interface SpreadsheetInfo {
  sheetTitles: string[];
}

export interface SheetsTransport {
  getSpreadsheetInfo(): Promise<SpreadsheetInfo>;
  batchGet(sheetNames: string[]): Promise<Record<string, string[][]>>;
  appendRows(sheetName: string, rows: string[][]): Promise<void>;
  updateRow(sheetName: string, rowNumber: number, values: string[]): Promise<void>;
  ensureSheet(sheetName: string): Promise<void>;
  writeHeaders(sheetName: string, headers: string[]): Promise<void>;
}
