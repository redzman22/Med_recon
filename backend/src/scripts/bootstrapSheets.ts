import {
  loadConfig,
  missingGoogleEnv,
  isGoogleConfigured,
} from "../config.js";
import { GoogleSheetsService } from "../server/services/googleSheetsService.js";
import {
  GoogleSheetsTransport,
  createSpreadsheetIfNeeded,
} from "../server/services/googleSheetsTransport.js";
import { bootstrapSpreadsheet } from "../server/services/bootstrapService.js";

async function main() {
  const config = loadConfig();
  const missing = missingGoogleEnv().filter((name) => name !== "GOOGLE_SPREADSHEET_ID");
  if (!config.google.clientEmail || !config.google.privateKey) {
    console.error(
      "Cannot bootstrap Google Sheets. Missing environment variables:",
      missingGoogleEnv().join(", "),
    );
    console.error("Copy .env.example to .env and fill in server-side values. Do not invent credentials.");
    process.exit(1);
  }
  if (!config.bootstrapAdmin.username || !config.bootstrapAdmin.password) {
    console.error("BOOTSTRAP_ADMIN_USERNAME and BOOTSTRAP_ADMIN_PASSWORD are required.");
    process.exit(1);
  }

  let spreadsheetId = config.google.spreadsheetId;
  if (!spreadsheetId) {
    spreadsheetId = await createSpreadsheetIfNeeded({
      clientEmail: config.google.clientEmail,
      privateKey: config.google.privateKey,
      title: "Med_recon synthetic development",
    });
    console.log("Created spreadsheet. Set GOOGLE_SPREADSHEET_ID to:");
    console.log(spreadsheetId);
  }

  if (!isGoogleConfigured() && !spreadsheetId) {
    process.exit(1);
  }

  const transport = new GoogleSheetsTransport({
    clientEmail: config.google.clientEmail,
    privateKey: config.google.privateKey,
    spreadsheetId,
  });
  const sheets = new GoogleSheetsService(transport);
  const result = await bootstrapSpreadsheet(transport, sheets, {
    adminUsername: config.bootstrapAdmin.username,
    adminPassword: config.bootstrapAdmin.password,
  });
  console.log(
    result.createdAdmin
      ? "Seeded synthetic bootstrap Administrator, departments, and medication sources."
      : "Worksheets verified. Bootstrap Administrator already exists.",
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
