import type { NextFunction, Response } from "express";
import type { Role } from "@med-recon/shared";
import type { AuthedRequest } from "./auth.js";

export type Permission =
  | "auth.me"
  | "admin.ping"
  | "health.read";

const MATRIX: Record<Role, ReadonlySet<Permission | "*">> = {
  Administrator: new Set(["*"]),
  Pharmacist: new Set(["auth.me", "health.read"]),
  Physician: new Set(["auth.me", "health.read"]),
  Nurse: new Set(["auth.me", "health.read"]),
  Viewer: new Set(["auth.me", "health.read"]),
};

export function roleAllows(role: Role, permission: Permission): boolean {
  const granted = MATRIX[role];
  if (!granted) return false;
  return granted.has("*") || granted.has(permission);
}

export function requirePermission(permission: Permission) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    const user = req.user;
    if (!user) {
      res.status(401).json({ error: "กรุณาเข้าสู่ระบบ", code: "UNAUTHENTICATED" });
      return;
    }
    if (!roleAllows(user.role, permission)) {
      res.status(403).json({ error: "ไม่มีสิทธิ์เข้าถึง", code: "FORBIDDEN" });
      return;
    }
    next();
  };
}
