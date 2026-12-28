import { describe, expect, it } from "vitest";
import { isGoogleConfigured, loadConfig, missingGoogleEnv } from "../src/config.js";
import { GoogleSheetsTransport } from "../src/server/services/googleSheetsTransport.js";
import { GoogleSheetsService } from "../src/server/services/googleSheetsService.js";

const live = isGoogleConfigured();

describe.skipIf(!live)("live Google Sheets", () => {
  it("authenticates and reads worksheet headers", async () => {
    const config = loadConfig();
    const transport = new GoogleSheetsTransport({
      clientEmail: config.google.clientEmail,
      privateKey: config.google.privateKey,
      spreadsheetId: config.google.spreadsheetId,
    });
    const sheets = new GoogleSheetsService(transport);
    await sheets.ping();
    const verified = await sheets.verifyWorkbook();
    expect(verified.headersOk).toBe(true);
  });
});

describe.skipIf(live)("live Google Sheets skipped", () => {
  it("documents missing credentials instead of inventing them", () => {
    expect(missingGoogleEnv().length).toBeGreaterThan(0);
  });
});
