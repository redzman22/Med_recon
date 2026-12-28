import type { NextFunction, Request, Response } from "express";
import type { PublicUser } from "@med-recon/shared";
import { SESSION_COOKIE, type AuthService } from "../services/authService.js";

export interface AuthedRequest extends Request {
  user?: PublicUser;
}

export function requireAuth(auth: AuthService) {
  return async (req: AuthedRequest, res: Response, next: NextFunction) => {
    try {
      const user = await auth.getUserFromCookie(req.cookies?.[SESSION_COOKIE]);
      if (!user) {
        res.status(401).json({ error: "กรุณาเข้าสู่ระบบ", code: "UNAUTHENTICATED" });
        return;
      }
      req.user = user;
      next();
    } catch (error) {
      next(error);
    }
  };
}
