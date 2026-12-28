import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import type { AppConfig } from "../../config.js";
import { SESSION_COOKIE, type AuthService } from "../services/authService.js";
import { requireAuth, type AuthedRequest } from "../middleware/auth.js";
import { requirePermission } from "../middleware/rbac.js";

export function authRouter(auth: AuthService, config: AppConfig): Router {
  const router = Router();

  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: config.nodeEnv === "test" ? 1000 : 8,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "พยายามเข้าสู่ระบบบ่อยเกินไป กรุณาลองใหม่ภายหลัง", code: "RATE_LIMITED" },
  });

  router.post("/login", loginLimiter, async (req, res, next) => {
    try {
      const username = typeof req.body?.username === "string" ? req.body.username : "";
      const password = typeof req.body?.password === "string" ? req.body.password : "";
      if (!username || !password) {
        res.status(400).json({ error: "กรุณากรอกชื่อผู้ใช้และรหัสผ่าน", code: "VALIDATION_ERROR" });
        return;
      }
      const result = await auth.login({
        username,
        password,
        ip: req.ip,
        userAgent: req.get("user-agent") ?? "",
      });
      res.cookie(SESSION_COOKIE, result.cookieValue, {
        httpOnly: true,
        secure: config.cookieSecure,
        sameSite: "lax",
        path: "/",
        maxAge: config.sessionTtlMinutes * 60_000,
      });
      res.json({ user: result.user });
    } catch (error) {
      next(error);
    }
  });

  router.post("/logout", requireAuth(auth), async (req, res, next) => {
    try {
      await auth.logout(req.cookies?.[SESSION_COOKIE]);
      res.clearCookie(SESSION_COOKIE, {
        httpOnly: true,
        secure: config.cookieSecure,
        sameSite: "lax",
        path: "/",
      });
      res.json({ ok: true });
    } catch (error) {
      next(error);
    }
  });

  router.get(
    "/me",
    requireAuth(auth),
    requirePermission("auth.me"),
    (req: AuthedRequest, res) => {
      res.json({ user: req.user });
    },
  );

  return router;
}
