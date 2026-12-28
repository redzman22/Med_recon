import { MemorySheetsTransport } from "../src/server/services/memorySheetsTransport.js";
import { GoogleSheetsService } from "../src/server/services/googleSheetsService.js";
import { bootstrapSpreadsheet } from "../src/server/services/bootstrapService.js";
import { createApp } from "../src/app.js";
import type { AppConfig } from "../src/config.js";

export const TEST_ADMIN = {
  username: "synth.admin",
  password: "SynthAdmin!234",
};

export function testConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  return {
    nodeEnv: "test",
    port: 0,
    corsOrigin: "http://localhost:5173",
    sessionSecret: "test-session-secret-value",
    sessionTtlMinutes: 60,
    cookieSecure: false,
    google: {
      clientEmail: "",
      privateKey: "",
      spreadsheetId: "",
      backupFolderId: "",
    },
    bootstrapAdmin: TEST_ADMIN,
    ...overrides,
  };
}

export async function createTestContext() {
  const transport = new MemorySheetsTransport();
  const sheets = new GoogleSheetsService(transport, { cacheTtlMs: 1 });
  await bootstrapSpreadsheet(transport, sheets, {
    adminUsername: TEST_ADMIN.username,
    adminPassword: TEST_ADMIN.password,
  });
  const config = testConfig();
  const app = createApp({ config, sheets, googleConfigured: true });
  return { transport, sheets, config, app };
}
