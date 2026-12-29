import { Router } from "express";
import type { AuthService } from "../services/authService.js";
import type { MedicationHistoryService } from "../services/medicationHistoryService.js";
import { requireAuth, type AuthedRequest } from "../middleware/auth.js";
import { requirePermission } from "../middleware/rbac.js";

function routeId(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export function medicationHistoryRouter(
  auth: AuthService,
  history: MedicationHistoryService,
): Router {
  const router = Router();
  router.use(requireAuth(auth));

  router.get("/", requirePermission("medication_history.read"), async (req, res, next) => {
    try {
      const result = await history.search({
        q: req.query.q,
        patientId: req.query.patientId,
        medicationStatus: req.query.medicationStatus,
        page: req.query.page,
        pageSize: req.query.pageSize,
      });
      res.json(result);
    } catch (error) {
      next(error);
    }
  });

  router.post("/", requirePermission("medication_history.write"), async (req: AuthedRequest, res, next) => {
    try {
      const patientId = typeof req.body?.patient_id === "string" ? req.body.patient_id : "";
      const item = await history.create(patientId, req.body ?? {}, req.user!.id);
      res.status(201).json({ item });
    } catch (error) {
      next(error);
    }
  });

  router.get("/:id", requirePermission("medication_history.read"), async (req, res, next) => {
    try {
      const item = await history.getById(routeId(req.params.id));
      res.json({ item });
    } catch (error) {
      next(error);
    }
  });

  router.patch(
    "/:id",
    requirePermission("medication_history.write"),
    async (req: AuthedRequest, res, next) => {
      try {
        const item = await history.update(routeId(req.params.id), req.body ?? {}, req.user!.id);
        res.json({ item });
      } catch (error) {
        next(error);
      }
    },
  );

  router.post(
    "/:id/soft-delete",
    requirePermission("medication_history.write"),
    async (req: AuthedRequest, res, next) => {
      try {
        const item = await history.softDelete(
          routeId(req.params.id),
          req.body?.version,
          req.user!.id,
        );
        res.json({ item });
      } catch (error) {
        next(error);
      }
    },
  );

  return router;
}

export function medicationSourcesRouter(
  auth: AuthService,
  history: MedicationHistoryService,
): Router {
  const router = Router();
  router.use(requireAuth(auth));
  router.get("/", requirePermission("medication_sources.read"), async (_req, res, next) => {
    try {
      const items = await history.listSources();
      res.json({ items });
    } catch (error) {
      next(error);
    }
  });
  return router;
}
