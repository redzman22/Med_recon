import { Router } from "express";
import type { AuthService } from "../services/authService.js";
import { requireAuth } from "../middleware/auth.js";
import { requirePermission } from "../middleware/rbac.js";

export function adminRouter(auth: AuthService): Router {
  const router = Router();
  router.get(
    "/ping",
    requireAuth(auth),
    requirePermission("admin.ping"),
    (_req, res) => {
      res.json({ ok: true, scope: "administrator" });
    },
  );
  return router;
}
