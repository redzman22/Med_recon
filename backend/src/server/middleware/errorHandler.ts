import type { NextFunction, Request, Response } from "express";
import { ConflictError, SheetsError } from "../sheets/errors.js";

export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (error instanceof ConflictError) {
    res.status(409).json({
      error: "ข้อมูลถูกแก้ไขโดยผู้ใช้อื่น กรุณาโหลดข้อมูลล่าสุดแล้วลองใหม่",
      code: error.code,
      current: sanitizeRecord(error.current),
    });
    return;
  }
  if (error instanceof SheetsError) {
    res.status(error.status).json({ error: error.message, code: error.code });
    return;
  }
  const err = error as { status?: number; code?: string; message?: string };
  const status = typeof err.status === "number" ? err.status : 500;
  const message =
    status >= 500 ? "เกิดข้อผิดพลาดภายในระบบ" : err.message || "คำขอไม่ถูกต้อง";
  res.status(status).json({ error: message, code: err.code });
}

function sanitizeRecord(record: Record<string, string>): Record<string, string> {
  const out = { ...record };
  delete out.password_hash;
  return out;
}
