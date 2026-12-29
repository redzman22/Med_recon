import type {
  AuthMeResponse,
  Department,
  Encounter,
  EncounterWriteInput,
  HealthResponse,
  MedicationHistoryItem,
  MedicationHistoryWriteInput,
  MedicationMaster,
  MedicationMasterWriteInput,
  MedicationSource,
  Paginated,
  Patient,
  PatientWriteInput,
  PublicUser,
} from "@med-recon/shared";

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly current?: Record<string, string>;

  constructor(message: string, status: number, code?: string, current?: Record<string, string>) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.current = current;
  }
}

async function parseJson<T>(response: Response): Promise<T> {
  const data = (await response.json()) as T & {
    error?: string;
    code?: string;
    current?: Record<string, string>;
  };
  if (!response.ok) {
    throw new ApiError(data.error || "คำขอไม่สำเร็จ", response.status, data.code, data.current);
  }
  return data;
}

export async function fetchHealth(): Promise<HealthResponse> {
  const response = await fetch("/api/health", { credentials: "include" });
  return parseJson<HealthResponse>(response);
}

export async function login(username: string, password: string): Promise<PublicUser> {
  const response = await fetch("/api/auth/login", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  const data = await parseJson<{ user: PublicUser }>(response);
  return data.user;
}

export async function fetchMe(): Promise<PublicUser | null> {
  const response = await fetch("/api/auth/me", { credentials: "include" });
  if (response.status === 401) return null;
  const data = await parseJson<AuthMeResponse>(response);
  return data.user;
}

export async function logout(): Promise<void> {
  const response = await fetch("/api/auth/logout", {
    method: "POST",
    credentials: "include",
  });
  await parseJson<{ ok: boolean }>(response);
}

export async function searchPatients(params: {
  hn?: string;
  name?: string;
  page?: number;
  pageSize?: number;
}): Promise<Paginated<Patient>> {
  const query = new URLSearchParams();
  if (params.hn) query.set("hn", params.hn);
  if (params.name) query.set("name", params.name);
  if (params.page) query.set("page", String(params.page));
  if (params.pageSize) query.set("pageSize", String(params.pageSize));
  const response = await fetch(`/api/patients?${query.toString()}`, { credentials: "include" });
  return parseJson<Paginated<Patient>>(response);
}

export async function createPatient(input: PatientWriteInput): Promise<Patient> {
  const response = await fetch("/api/patients", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await parseJson<{ patient: Patient }>(response);
  return data.patient;
}

export async function fetchPatient(id: string): Promise<Patient> {
  const response = await fetch(`/api/patients/${id}`, { credentials: "include" });
  const data = await parseJson<{ patient: Patient }>(response);
  return data.patient;
}

export async function updatePatient(id: string, input: PatientWriteInput): Promise<Patient> {
  const response = await fetch(`/api/patients/${id}`, {
    method: "PATCH",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await parseJson<{ patient: Patient }>(response);
  return data.patient;
}

export async function fetchDepartments(): Promise<Department[]> {
  const response = await fetch("/api/departments", { credentials: "include" });
  const data = await parseJson<{ items: Department[] }>(response);
  return data.items;
}

export async function fetchEncounters(patientId: string): Promise<Encounter[]> {
  const response = await fetch(`/api/patients/${patientId}/encounters`, {
    credentials: "include",
  });
  const data = await parseJson<{ items: Encounter[] }>(response);
  return data.items;
}

export async function createEncounter(
  patientId: string,
  input: EncounterWriteInput,
): Promise<Encounter> {
  const response = await fetch(`/api/patients/${patientId}/encounters`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await parseJson<{ encounter: Encounter }>(response);
  return data.encounter;
}

export async function fetchMedicationHistory(patientId: string): Promise<{
  items: MedicationHistoryItem[];
  writable: boolean;
}> {
  const response = await fetch(`/api/patients/${patientId}/medication-history`, {
    credentials: "include",
  });
  return parseJson(response);
}

export async function searchMedicationMaster(params: {
  q?: string;
  includeInactive?: boolean;
  page?: number;
  pageSize?: number;
}): Promise<Paginated<MedicationMaster>> {
  const query = new URLSearchParams();
  if (params.q) query.set("q", params.q);
  if (params.includeInactive) query.set("includeInactive", "true");
  if (params.page) query.set("page", String(params.page));
  if (params.pageSize) query.set("pageSize", String(params.pageSize));
  const response = await fetch(`/api/medication-master?${query.toString()}`, {
    credentials: "include",
  });
  return parseJson<Paginated<MedicationMaster>>(response);
}

export async function fetchMedicationMaster(id: string): Promise<MedicationMaster> {
  const response = await fetch(`/api/medication-master/${id}`, { credentials: "include" });
  const data = await parseJson<{ medication: MedicationMaster }>(response);
  return data.medication;
}

export async function createMedicationMaster(
  input: MedicationMasterWriteInput,
): Promise<MedicationMaster> {
  const response = await fetch("/api/medication-master", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await parseJson<{ medication: MedicationMaster }>(response);
  return data.medication;
}

export async function updateMedicationMaster(
  id: string,
  input: MedicationMasterWriteInput,
): Promise<MedicationMaster> {
  const response = await fetch(`/api/medication-master/${id}`, {
    method: "PATCH",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await parseJson<{ medication: MedicationMaster }>(response);
  return data.medication;
}

export async function deactivateMedicationMaster(
  id: string,
  version: number,
): Promise<MedicationMaster> {
  const response = await fetch(`/api/medication-master/${id}/deactivate`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ version }),
  });
  const data = await parseJson<{ medication: MedicationMaster }>(response);
  return data.medication;
}

export async function fetchMedicationSources(): Promise<MedicationSource[]> {
  const response = await fetch("/api/medication-sources", { credentials: "include" });
  const data = await parseJson<{ items: MedicationSource[] }>(response);
  return data.items;
}

export async function searchMedicationHistory(params: {
  q?: string;
  patientId?: string;
  medicationStatus?: string;
  page?: number;
  pageSize?: number;
}): Promise<Paginated<MedicationHistoryItem>> {
  const query = new URLSearchParams();
  if (params.q) query.set("q", params.q);
  if (params.patientId) query.set("patientId", params.patientId);
  if (params.medicationStatus) query.set("medicationStatus", params.medicationStatus);
  if (params.page) query.set("page", String(params.page));
  if (params.pageSize) query.set("pageSize", String(params.pageSize));
  const response = await fetch(`/api/medication-history?${query.toString()}`, {
    credentials: "include",
  });
  return parseJson<Paginated<MedicationHistoryItem>>(response);
}

export async function fetchMedicationHistoryItem(id: string): Promise<MedicationHistoryItem> {
  const response = await fetch(`/api/medication-history/${id}`, { credentials: "include" });
  const data = await parseJson<{ item: MedicationHistoryItem }>(response);
  return data.item;
}

export async function createMedicationHistory(
  patientId: string,
  input: MedicationHistoryWriteInput,
): Promise<MedicationHistoryItem> {
  const response = await fetch(`/api/patients/${patientId}/medication-history`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await parseJson<{ item: MedicationHistoryItem }>(response);
  return data.item;
}

export async function createMedicationHistoryBatch(
  patientId: string,
  items: MedicationHistoryWriteInput[],
): Promise<MedicationHistoryItem[]> {
  const response = await fetch(`/api/patients/${patientId}/medication-history/batch`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ items }),
  });
  const data = await parseJson<{ items: MedicationHistoryItem[] }>(response);
  return data.items;
}

export async function updateMedicationHistory(
  id: string,
  input: MedicationHistoryWriteInput,
): Promise<MedicationHistoryItem> {
  const response = await fetch(`/api/medication-history/${id}`, {
    method: "PATCH",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await parseJson<{ item: MedicationHistoryItem }>(response);
  return data.item;
}

export async function softDeleteMedicationHistory(
  id: string,
  version: number,
): Promise<MedicationHistoryItem> {
  const response = await fetch(`/api/medication-history/${id}/soft-delete`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ version }),
  });
  const data = await parseJson<{ item: MedicationHistoryItem }>(response);
  return data.item;
}

export function canWriteClinical(role: PublicUser["role"]): boolean {
  return role !== "Viewer";
}
