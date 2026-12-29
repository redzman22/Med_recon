import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import type { AppConfig } from "./config.js";
import type { GoogleSheetsService } from "./server/services/googleSheetsService.js";
import { AuthService } from "./server/services/authService.js";
import { AuditService } from "./server/services/auditService.js";
import { PatientService } from "./server/services/patientService.js";
import { EncounterService } from "./server/services/encounterService.js";
import { MedicationMasterService } from "./server/services/medicationMasterService.js";
import { MedicationHistoryService } from "./server/services/medicationHistoryService.js";
import { healthRouter } from "./server/routes/health.js";
import { authRouter } from "./server/routes/auth.js";
import { adminRouter } from "./server/routes/admin.js";
import { patientsRouter } from "./server/routes/patients.js";
import { encountersRouter } from "./server/routes/encounters.js";
import { departmentsRouter } from "./server/routes/departments.js";
import { medicationMasterRouter } from "./server/routes/medicationMaster.js";
import {
  medicationHistoryRouter,
  medicationSourcesRouter,
} from "./server/routes/medicationHistory.js";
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
    const patients = new PatientService(sheets, audit);
    const encounters = new EncounterService(sheets, audit);
    const medicationMaster = new MedicationMasterService(sheets, audit);
    const medicationHistory = new MedicationHistoryService(sheets, audit);
    app.use("/api/auth", authRouter(auth, deps.config));
    app.use("/api/admin", adminRouter(auth));
    app.use("/api/patients", patientsRouter(auth, patients, encounters, medicationHistory));
    app.use("/api/encounters", encountersRouter(auth, encounters));
    app.use("/api/departments", departmentsRouter(auth, encounters));
    app.use("/api/medication-master", medicationMasterRouter(auth, medicationMaster));
    app.use("/api/medication-history", medicationHistoryRouter(auth, medicationHistory));
    app.use("/api/medication-sources", medicationSourcesRouter(auth, medicationHistory));
  } else {
    const unavailable = (
      _req: express.Request,
      res: express.Response,
    ) => {
      res.status(503).json({
        error: "ยังไม่ได้ตั้งค่า Google Sheets",
        code: "SHEETS_NOT_CONFIGURED",
      });
    };
    app.use("/api/auth", unavailable);
    app.use("/api/admin", unavailable);
    app.use("/api/patients", unavailable);
    app.use("/api/encounters", unavailable);
    app.use("/api/departments", unavailable);
    app.use("/api/medication-master", unavailable);
    app.use("/api/medication-history", unavailable);
    app.use("/api/medication-sources", unavailable);
  }

  app.use(errorHandler);
  return app;
}
