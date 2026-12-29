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
  current?: Record<string, string>;
}

export const GENDERS = ["Male", "Female", "Other", "Unknown"] as const;
export type Gender = (typeof GENDERS)[number];

export const ENCOUNTER_TYPES = ["OPD", "IPD", "ER", "Other"] as const;
export type EncounterType = (typeof ENCOUNTER_TYPES)[number];

export const ENCOUNTER_STATUSES = ["Planned", "Active", "Discharged", "Cancelled"] as const;
export type EncounterStatus = (typeof ENCOUNTER_STATUSES)[number];

export interface Patient {
  id: string;
  hn: string;
  first_name: string;
  last_name: string;
  date_of_birth: string;
  gender: string;
  phone: string;
  created_at: string;
  updated_at: string;
  created_by: string;
  updated_by: string;
  is_active: boolean;
  version: number;
}

export interface PatientWriteInput {
  hn: string;
  first_name: string;
  last_name: string;
  date_of_birth: string;
  gender: string;
  phone?: string;
  version?: number;
}

export interface Encounter {
  id: string;
  patient_id: string;
  encounter_number: string;
  encounter_type: string;
  admission_date: string;
  discharge_date: string;
  department_id: string;
  department_name: string;
  ward: string;
  diagnosis: string;
  encounter_status: string;
  created_at: string;
  updated_at: string;
  created_by: string;
  version: number;
}

export interface EncounterWriteInput {
  encounter_number?: string;
  encounter_type: string;
  admission_date: string;
  discharge_date?: string;
  department_id: string;
  ward?: string;
  diagnosis?: string;
  encounter_status: string;
}

export interface Department {
  id: string;
  department_code: string;
  department_name: string;
  department_type: string;
  is_active: boolean;
}

export const MEDICATION_STATUSES = [
  "Currently Taking",
  "Discontinued",
  "Not Taking",
  "Unknown",
] as const;
export type MedicationStatus = (typeof MEDICATION_STATUSES)[number];

export const VERIFICATION_STATUSES = [
  "Unverified",
  "Pending Verification",
  "Verified",
  "Unable to Verify",
] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export interface MedicationMaster {
  id: string;
  medication_code: string;
  generic_name: string;
  brand_name: string;
  strength: string;
  dosage_form: string;
  route: string;
  unit: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  version: number;
}

export interface MedicationMasterWriteInput {
  medication_code: string;
  generic_name: string;
  brand_name?: string;
  strength?: string;
  dosage_form?: string;
  route?: string;
  unit?: string;
  version?: number;
}

export interface MedicationSource {
  id: string;
  source_name: string;
  source_type: string;
  description: string;
  is_active: boolean;
}

export interface MedicationHistoryItem {
  id: string;
  patient_id: string;
  patient_hn: string;
  patient_name: string;
  encounter_id: string;
  encounter_number: string;
  medication_master_id: string;
  medication_name: string;
  generic_name: string;
  brand_name: string;
  strength: string;
  dosage_form: string;
  dose: string;
  dose_unit: string;
  route: string;
  frequency: string;
  frequency_details: string;
  start_date: string;
  stop_date: string;
  medication_status: string;
  indication: string;
  source_id: string;
  source_name: string;
  source_description: string;
  information_provider: string;
  information_date: string;
  verification_status: string;
  remarks: string;
  created_at: string;
  updated_at: string;
  created_by: string;
  updated_by: string;
  version: number;
  is_deleted: boolean;
}

export interface MedicationHistoryWriteInput {
  patient_id?: string;
  encounter_id?: string;
  medication_master_id?: string;
  medication_name: string;
  generic_name?: string;
  brand_name?: string;
  strength?: string;
  dosage_form?: string;
  dose?: string;
  dose_unit?: string;
  route?: string;
  frequency?: string;
  frequency_details?: string;
  start_date?: string;
  stop_date?: string;
  medication_status?: string;
  indication?: string;
  source_id?: string;
  source_description?: string;
  information_provider?: string;
  information_date?: string;
  verification_status?: string;
  remarks?: string;
  version?: number;
}

export interface Paginated<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}

export interface PatientSearchQuery {
  hn?: string;
  name?: string;
  page?: number;
  pageSize?: number;
}
