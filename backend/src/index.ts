import { loadConfig, assertRuntimeSecrets, isGoogleConfigured, missingGoogleEnv } from "./config.js";
import { createApp } from "./app.js";
import { GoogleSheetsService } from "./server/services/googleSheetsService.js";
import { GoogleSheetsTransport } from "./server/services/googleSheetsTransport.js";
import { bootstrapSpreadsheet } from "./server/services/bootstrapService.js";

async function main() {
  const config = loadConfig();
  assertRuntimeSecrets(config);

  let sheets: GoogleSheetsService | null = null;
  const googleConfigured = isGoogleConfigured();

  if (googleConfigured) {
    const transport = new GoogleSheetsTransport({
      clientEmail: config.google.clientEmail,
      privateKey: config.google.privateKey,
      spreadsheetId: config.google.spreadsheetId,
    });
    sheets = new GoogleSheetsService(transport);
    if (config.bootstrapAdmin.username && config.bootstrapAdmin.password) {
      await bootstrapSpreadsheet(transport, sheets, {
        adminUsername: config.bootstrapAdmin.username,
        adminPassword: config.bootstrapAdmin.password,
      });
    } else {
      await sheets.verifyWorkbook();
    }
  } else {
    console.warn(
      `Google Sheets is not configured. Missing: ${missingGoogleEnv().join(", ") || "unknown"}. API will start in degraded mode.`,
    );
  }

  const app = createApp({ config, sheets, googleConfigured });
  app.listen(config.port, () => {
    console.log(`Med_recon API listening on port ${config.port}`);
  });
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
