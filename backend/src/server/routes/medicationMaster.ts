import { Router } from "express";
import type { AuthService } from "../services/authService.js";
import type { MedicationMasterService } from "../services/medicationMasterService.js";
import { requireAuth, type AuthedRequest } from "../middleware/auth.js";
import { requirePermission } from "../middleware/rbac.js";

function routeId(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export function medicationMasterRouter(
  auth: AuthService,
  masters: MedicationMasterService,
): Router {
  const router = Router();
  router.use(requireAuth(auth));

  router.get("/", requirePermission("medication_master.read"), async (req, res, next) => {
    try {
      const result = await masters.search({
        q: req.query.q,
        includeInactive: req.query.includeInactive,
        page: req.query.page,
        pageSize: req.query.pageSize,
      });
      res.json(result);
    } catch (error) {
      next(error);
    }
  });

  router.post("/", requirePermission("medication_master.write"), async (req: AuthedRequest, res, next) => {
    try {
      const medication = await masters.create(req.body ?? {}, req.user!.id);
      res.status(201).json({ medication });
    } catch (error) {
      next(error);
    }
  });

  router.get("/:id", requirePermission("medication_master.read"), async (req, res, next) => {
    try {
      const medication = await masters.getById(routeId(req.params.id));
      res.json({ medication });
    } catch (error) {
      next(error);
    }
  });

  router.patch(
    "/:id",
    requirePermission("medication_master.write"),
    async (req: AuthedRequest, res, next) => {
      try {
        const medication = await masters.update(routeId(req.params.id), req.body ?? {}, req.user!.id);
        res.json({ medication });
      } catch (error) {
        next(error);
      }
    },
  );

  router.post(
    "/:id/deactivate",
    requirePermission("medication_master.write"),
    async (req: AuthedRequest, res, next) => {
      try {
        const medication = await masters.deactivate(
          routeId(req.params.id),
          req.body?.version,
          req.user!.id,
        );
        res.json({ medication });
      } catch (error) {
        next(error);
      }
    },
  );

  return router;
}
