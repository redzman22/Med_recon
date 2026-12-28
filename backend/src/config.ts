import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(here, "../../.env"), quiet: true });
dotenv.config({ path: path.resolve(here, "../.env"), quiet: true });

export interface AppConfig {
  nodeEnv: string;
  port: number;
  corsOrigin: string;
  sessionSecret: string;
  sessionTtlMinutes: number;
  cookieSecure: boolean;
  google: {
    clientEmail: string;
    privateKey: string;
    spreadsheetId: string;
    backupFolderId: string;
  };
  bootstrapAdmin: {
    username: string;
    password: string;
  };
}

function read(name: string): string {
  return (process.env[name] ?? "").trim();
}

export function missingGoogleEnv(): string[] {
  const missing: string[] = [];
  if (!read("GOOGLE_SERVICE_ACCOUNT_EMAIL")) missing.push("GOOGLE_SERVICE_ACCOUNT_EMAIL");
  if (!read("GOOGLE_PRIVATE_KEY")) missing.push("GOOGLE_PRIVATE_KEY");
  if (!read("GOOGLE_SPREADSHEET_ID")) missing.push("GOOGLE_SPREADSHEET_ID");
  return missing;
}

export function isGoogleConfigured(): boolean {
  return missingGoogleEnv().length === 0;
}

export function loadConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  const nodeEnv = overrides.nodeEnv ?? (read("NODE_ENV") || "development");
  const sessionTtl = Number(overrides.sessionTtlMinutes ?? (read("SESSION_TTL_MINUTES") || "60"));
  const config: AppConfig = {
    nodeEnv,
    port: overrides.port ?? Number(read("PORT") || "3001"),
    corsOrigin: overrides.corsOrigin ?? (read("CORS_ORIGIN") || "http://localhost:5173"),
    sessionSecret: overrides.sessionSecret ?? read("SESSION_SECRET"),
    sessionTtlMinutes: Number.isFinite(sessionTtl) && sessionTtl > 0 ? sessionTtl : 60,
    cookieSecure: overrides.cookieSecure ?? nodeEnv === "production",
    google: {
      clientEmail: overrides.google?.clientEmail ?? read("GOOGLE_SERVICE_ACCOUNT_EMAIL"),
      privateKey: overrides.google?.privateKey ?? read("GOOGLE_PRIVATE_KEY"),
      spreadsheetId: overrides.google?.spreadsheetId ?? read("GOOGLE_SPREADSHEET_ID"),
      backupFolderId: overrides.google?.backupFolderId ?? read("GOOGLE_BACKUP_FOLDER_ID"),
    },
    bootstrapAdmin: {
      username: overrides.bootstrapAdmin?.username ?? read("BOOTSTRAP_ADMIN_USERNAME"),
      password: overrides.bootstrapAdmin?.password ?? read("BOOTSTRAP_ADMIN_PASSWORD"),
    },
  };
  return config;
}

export function assertRuntimeSecrets(config: AppConfig): void {
  if (!config.sessionSecret) {
    throw new Error("SESSION_SECRET is required");
  }
}
