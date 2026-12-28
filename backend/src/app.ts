import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import type { AppConfig } from "./config.js";
import type { GoogleSheetsService } from "./server/services/googleSheetsService.js";
import { AuthService } from "./server/services/authService.js";
import { AuditService } from "./server/services/auditService.js";
import { healthRouter } from "./server/routes/health.js";
import { authRouter } from "./server/routes/auth.js";
import { adminRouter } from "./server/routes/admin.js";
import { errorHandler } from "./server/middleware/errorHandler.js";

export interface AppDependencies {
  config: AppConfig;
  sheets: GoogleSheetsService | null;
  googleConfigured: boolean;
}

export function createApp(deps: AppDependencies) {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  app.use(
    helmet({
      contentSecurityPolicy: false,
    }),
  );
  app.use(
    cors({
      origin: deps.config.corsOrigin,
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());

  const sheets = deps.sheets;
  app.use("/api", healthRouter({ sheets, googleConfigured: deps.googleConfigured }));

  if (sheets) {
    const audit = new AuditService(sheets);
    const auth = new AuthService(
      sheets,
      audit,
      deps.config.sessionSecret,
      deps.config.sessionTtlMinutes,
    );
    app.use("/api/auth", authRouter(auth, deps.config));
    app.use("/api/admin", adminRouter(auth));
  } else {
    app.use("/api/auth", (_req, res) => {
      res.status(503).json({
        error: "ยังไม่ได้ตั้งค่า Google Sheets",
        code: "SHEETS_NOT_CONFIGURED",
      });
    });
    app.use("/api/admin", (_req, res) => {
      res.status(503).json({
        error: "ยังไม่ได้ตั้งค่า Google Sheets",
        code: "SHEETS_NOT_CONFIGURED",
      });
    });
  }

  app.use(errorHandler);
  return app;
}
