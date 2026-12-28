import { createHmac, randomUUID, timingSafeEqual, createHash } from "node:crypto";
import bcrypt from "bcryptjs";
import type { PublicUser, Role } from "@med-recon/shared";
import { ROLES } from "@med-recon/shared";
import type { GoogleSheetsService } from "./googleSheetsService.js";
import type { AuditService } from "./auditService.js";
import { nowIso } from "../sheets/serialize.js";

export const SESSION_COOKIE = "med_recon_session";

export interface SessionRecord {
  id: string;
  user_id: string;
  created_at: string;
  expires_at: string;
  last_seen_at: string;
  revoked_at: string;
}

function hashValue(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function toPublicUser(record: Record<string, string>): PublicUser {
  const role = ROLES.includes(record.role as Role) ? (record.role as Role) : "Viewer";
  return {
    id: record.id,
    username: record.username,
    full_name: record.full_name,
    email: record.email,
    department_id: record.department_id ?? "",
    role,
    is_active: record.is_active === "TRUE",
    last_login: record.last_login ?? "",
  };
}

export class AuthService {
  private readonly lastSeenWrites = new Map<string, number>();

  constructor(
    private readonly sheets: GoogleSheetsService,
    private readonly audit: AuditService,
    private readonly sessionSecret: string,
    private readonly sessionTtlMinutes: number,
  ) {}

  signSessionId(sessionId: string): string {
    const sig = createHmac("sha256", this.sessionSecret).update(sessionId).digest("base64url");
    return `${sessionId}.${sig}`;
  }

  readSessionId(cookieValue: string | undefined): string | null {
    if (!cookieValue) return null;
    const dot = cookieValue.lastIndexOf(".");
    if (dot <= 0) return null;
    const sessionId = cookieValue.slice(0, dot);
    const signature = cookieValue.slice(dot + 1);
    const expected = createHmac("sha256", this.sessionSecret)
      .update(sessionId)
      .digest("base64url");
    const a = Buffer.from(signature);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    return sessionId;
  }

  async hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, 12);
  }

  async login(input: {
    username: string;
    password: string;
    ip?: string;
    userAgent?: string;
  }): Promise<{ user: PublicUser; cookieValue: string }> {
    const username = input.username.trim();
    const users = await this.sheets.findRecords("Users", { username });
    const user = users[0];
    const passwordOk = user
      ? await bcrypt.compare(input.password, user.password_hash)
      : false;

    if (!user || !passwordOk) {
      await this.audit.loginFailed(user?.id, username);
      throw Object.assign(new Error("ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง"), {
        status: 401,
        code: "INVALID_CREDENTIALS",
      });
    }

    if (user.is_active !== "TRUE") {
      await this.audit.loginFailed(user.id, username);
      throw Object.assign(new Error("บัญชีนี้ถูกระงับการใช้งาน"), {
        status: 403,
        code: "INACTIVE_USER",
      });
    }

    const now = new Date();
    const expires = new Date(now.getTime() + this.sessionTtlMinutes * 60_000);
    const sessionId = randomUUID();
    await this.sheets.createRecord("Sessions", {
      id: sessionId,
      user_id: user.id,
      created_at: now.toISOString(),
      expires_at: expires.toISOString(),
      last_seen_at: now.toISOString(),
      revoked_at: "",
      ip_hash: input.ip ? hashValue(input.ip) : "",
      user_agent_hash: input.userAgent ? hashValue(input.userAgent) : "",
    });

    const version = Number(user.version || "1");
    await this.sheets.updateRecord(
      "Users",
      user.id,
      { last_login: nowIso() },
      version,
    );

    await this.audit.loginSuccess(user.id);
    const refreshed = await this.sheets.getRecordById("Users", user.id);
    return {
      user: toPublicUser(refreshed ?? user),
      cookieValue: this.signSessionId(sessionId),
    };
  }

  async logout(cookieValue: string | undefined): Promise<void> {
    const sessionId = this.readSessionId(cookieValue);
    if (!sessionId) return;
    const session = await this.sheets.getRecordById("Sessions", sessionId);
    if (!session || session.revoked_at) return;
    await this.sheets.updateRecord(
      "Sessions",
      sessionId,
      { revoked_at: nowIso() },
      undefined,
    );
  }

  async getUserFromCookie(cookieValue: string | undefined): Promise<PublicUser | null> {
    const sessionId = this.readSessionId(cookieValue);
    if (!sessionId) return null;
    const session = await this.sheets.getRecordById("Sessions", sessionId);
    if (!session) return null;
    if (session.revoked_at) return null;
    const now = Date.now();
    if (Date.parse(session.expires_at) <= now) return null;
    const idleMs = this.sessionTtlMinutes * 60_000;
    if (session.last_seen_at && now - Date.parse(session.last_seen_at) > idleMs) {
      return null;
    }

    const user = await this.sheets.getRecordById("Users", session.user_id);
    if (!user || user.is_active !== "TRUE") return null;

    const lastWrite = this.lastSeenWrites.get(sessionId) ?? 0;
    if (now - lastWrite > 60_000) {
      this.lastSeenWrites.set(sessionId, now);
      try {
        await this.sheets.updateRecord(
          "Sessions",
          sessionId,
          { last_seen_at: nowIso() },
          undefined,
        );
      } catch {
        // Session remains valid even if last_seen_at write fails.
      }
    }

    return toPublicUser(user);
  }
}

export function publicUserFromRecord(record: Record<string, string>): PublicUser {
  return toPublicUser(record);
}
