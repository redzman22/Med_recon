import type { AuthMeResponse, HealthResponse, PublicUser } from "@med-recon/shared";

async function parseJson<T>(response: Response): Promise<T> {
  const data = (await response.json()) as T & { error?: string };
  if (!response.ok) {
    throw new Error(data.error || "คำขอไม่สำเร็จ");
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
