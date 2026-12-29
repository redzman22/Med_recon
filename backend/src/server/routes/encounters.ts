import { Router } from "express";
import type { AuthService } from "../services/authService.js";
import type { EncounterService } from "../services/encounterService.js";
import { requireAuth } from "../middleware/auth.js";
import { requirePermission } from "../middleware/rbac.js";

function routeId(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export function encountersRouter(auth: AuthService, encounters: EncounterService): Router {
  const router = Router();
  router.use(requireAuth(auth));

  router.get("/:id", requirePermission("encounters.read"), async (req, res, next) => {
    try {
      const encounter = await encounters.getById(routeId(req.params.id));
      res.json({ encounter });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
