import type { NextFunction, Response } from "express";
import type { Role } from "@med-recon/shared";
import type { AuthedRequest } from "./auth.js";

export type Permission =
  | "auth.me"
  | "admin.ping"
  | "health.read"
  | "patients.read"
  | "patients.write"
  | "encounters.read"
  | "encounters.write"
  | "departments.read"
  | "medication_history.read"
  | "medication_history.write"
  | "medication_master.read"
  | "medication_master.write"
  | "medication_sources.read";

const CLINICAL_READ: Permission[] = [
  "auth.me",
  "health.read",
  "patients.read",
  "encounters.read",
  "departments.read",
  "medication_history.read",
  "medication_master.read",
  "medication_sources.read",
];

const CLINICAL_WRITE: Permission[] = [
  ...CLINICAL_READ,
  "patients.write",
  "encounters.write",
  "medication_history.write",
  "medication_master.write",
];

const MATRIX: Record<Role, ReadonlySet<Permission | "*">> = {
  Administrator: new Set(["*"]),
  Pharmacist: new Set(CLINICAL_WRITE),
  Physician: new Set(CLINICAL_WRITE),
  Nurse: new Set(CLINICAL_WRITE),
  Viewer: new Set(CLINICAL_READ),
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
