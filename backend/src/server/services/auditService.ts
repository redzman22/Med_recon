import type { GoogleSheetsService } from "./googleSheetsService.js";

export class AuditService {
  constructor(private readonly sheets: GoogleSheetsService) {}

  async loginSuccess(userId: string): Promise<void> {
    await this.sheets.appendAuditLog({
      user_id: userId,
      action: "Login",
      entity_type: "Users",
      entity_id: userId,
      new_values: { event: "login_success" },
    });
  }

  async loginFailed(userId: string | undefined, username: string): Promise<void> {
    await this.sheets.appendAuditLog({
      user_id: userId || "anonymous",
      action: "Login Failed",
      entity_type: "Users",
      entity_id: userId ?? "",
      new_values: { event: "login_failed", username },
    });
  }

  async recordChange(input: {
    userId: string;
    action: "Create" | "Update" | "Soft Delete";
    entityType: string;
    entityId: string;
    oldValues?: unknown;
    newValues?: unknown;
  }): Promise<void> {
    await this.sheets.appendAuditLog({
      user_id: input.userId,
      action: input.action,
      entity_type: input.entityType,
      entity_id: input.entityId,
      old_values: input.oldValues,
      new_values: input.newValues,
    });
  }
}
