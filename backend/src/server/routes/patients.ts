import { Router } from "express";
import type { AuthService } from "../services/authService.js";
import type { PatientService } from "../services/patientService.js";
import type { EncounterService } from "../services/encounterService.js";
import { requireAuth, type AuthedRequest } from "../middleware/auth.js";
import { requirePermission } from "../middleware/rbac.js";

function routeId(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export function patientsRouter(
  auth: AuthService,
  patients: PatientService,
  encounters: EncounterService,
): Router {
  const router = Router();
  router.use(requireAuth(auth));

  router.get("/", requirePermission("patients.read"), async (req, res, next) => {
    try {
      const result = await patients.search({
        hn: req.query.hn,
        name: req.query.name,
        page: req.query.page,
        pageSize: req.query.pageSize,
      });
      res.json(result);
    } catch (error) {
      next(error);
    }
  });

  router.post("/", requirePermission("patients.write"), async (req: AuthedRequest, res, next) => {
    try {
      const created = await patients.create(req.body ?? {}, req.user!.id);
      res.status(201).json({ patient: created });
    } catch (error) {
      next(error);
    }
  });

  router.get("/:id", requirePermission("patients.read"), async (req, res, next) => {
    try {
      const patient = await patients.getById(routeId(req.params.id));
      res.json({ patient });
    } catch (error) {
      next(error);
    }
  });

  router.patch("/:id", requirePermission("patients.write"), async (req: AuthedRequest, res, next) => {
    try {
      const patient = await patients.update(routeId(req.params.id), req.body ?? {}, req.user!.id);
      res.json({ patient });
    } catch (error) {
      next(error);
    }
  });

  router.get(
    "/:id/encounters",
    requirePermission("encounters.read"),
    async (req, res, next) => {
      try {
        const items = await encounters.listForPatient(routeId(req.params.id));
        res.json({ items });
      } catch (error) {
        next(error);
      }
    },
  );

  router.post(
    "/:id/encounters",
    requirePermission("encounters.write"),
    async (req: AuthedRequest, res, next) => {
      try {
        const encounter = await encounters.createForPatient(
          routeId(req.params.id),
          req.body ?? {},
          req.user!.id,
        );
        res.status(201).json({ encounter });
      } catch (error) {
        next(error);
      }
    },
  );

  router.get(
    "/:id/medication-history",
    requirePermission("medication_history.read"),
    async (req, res, next) => {
      try {
        const items = await patients.listMedicationHistory(routeId(req.params.id));
        res.json({
          items,
          writable: false,
          message: "การบันทึก Medication History จะเปิดในระยะที่ 3",
        });
      } catch (error) {
        next(error);
      }
    },
  );

  return router;
}
