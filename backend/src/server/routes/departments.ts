import { Router } from "express";
import type { AuthService } from "../services/authService.js";
import type { EncounterService } from "../services/encounterService.js";
import { requireAuth } from "../middleware/auth.js";
import { requirePermission } from "../middleware/rbac.js";

export function departmentsRouter(auth: AuthService, encounters: EncounterService): Router {
  const router = Router();
  router.use(requireAuth(auth));

  router.get("/", requirePermission("departments.read"), async (_req, res, next) => {
    try {
      const items = await encounters.listDepartments();
      res.json({ items });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
