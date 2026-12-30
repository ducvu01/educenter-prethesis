import type { Role } from "@prisma/client";
import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import { env } from "../lib/env";
import { AppError } from "../lib/errors";

declare global {
  namespace Express {
    interface Request { user?: { id: string; role: Role } }
  }
}

/** Requires a valid Bearer access token and attaches the caller to the request. */
export const requireAuth: RequestHandler = (req, _res, next) => {
  const [scheme, token] = req.headers.authorization?.split(" ") ?? [];
  try {
    if (scheme !== "Bearer" || !token) throw new Error("missing token");
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET, { algorithms: ["HS256"] }) as jwt.JwtPayload;
    req.user = { id: payload.sub!, role: payload.role };
  } catch {
    throw new AppError("UNAUTHENTICATED", 401, "Please log in.");
  }
  next();
};

/** F-02 role guard. Use after requireAuth, e.g. requireRole("ADMIN", "MANAGER"). */
export const requireRole = (...roles: Role[]): RequestHandler => (req, _res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    throw new AppError("FORBIDDEN", 403, "You are not allowed to do this.");
  }
  next();
};
