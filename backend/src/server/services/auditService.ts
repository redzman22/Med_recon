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
}
