import { Router } from "express";
import type { HealthResponse } from "@med-recon/shared";
import type { GoogleSheetsService } from "../services/googleSheetsService.js";
import { missingGoogleEnv } from "../../config.js";

export function healthRouter(options: {
  sheets: GoogleSheetsService | null;
  googleConfigured: boolean;
}): Router {
  const router = Router();

  router.get("/health", async (_req, res, next) => {
    try {
      const missingEnv = options.googleConfigured ? [] : missingGoogleEnv();
      let connected = false;
      let headersOk = false;
      if (options.sheets) {
        try {
          await options.sheets.ping();
          connected = true;
          await options.sheets.verifyWorkbook();
          headersOk = true;
        } catch {
          connected = connected || false;
        }
      }
      const body: HealthResponse = {
        status: connected && headersOk ? "ok" : "degraded",
        process: "up",
        sheets: {
          configured: options.googleConfigured || Boolean(options.sheets),
          connected,
          headersOk,
          missingEnv,
        },
      };
      res.json(body);
    } catch (error) {
      next(error);
    }
  });

  return router;
}
