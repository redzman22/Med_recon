export const ROLES = [
  "Administrator",
  "Pharmacist",
  "Physician",
  "Nurse",
  "Viewer",
] as const;

export type Role = (typeof ROLES)[number];

export interface PublicUser {
  id: string;
  username: string;
  full_name: string;
  email: string;
  department_id: string;
  role: Role;
  is_active: boolean;
  last_login: string;
}

export interface HealthResponse {
  status: "ok" | "degraded";
  process: "up";
  sheets: {
    configured: boolean;
    connected: boolean;
    headersOk: boolean;
    missingEnv: string[];
  };
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface AuthMeResponse {
  user: PublicUser;
}

export interface ApiErrorBody {
  error: string;
  code?: string;
}
