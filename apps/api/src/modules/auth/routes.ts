// HTTP layer only: validate, call the service, shape the response.
import { loginSchema, registerSchema } from "@educenter/shared";
import { Router, type CookieOptions } from "express";
import { rateLimit } from "express-rate-limit";
import { env } from "../../lib/env";
import { AppError } from "../../lib/errors";
import { requireAuth } from "../../middleware/auth";
import * as auth from "./service";

const COOKIE = "refreshToken";
const cookieOptions: CookieOptions = {
  httpOnly: true, sameSite: "lax", secure: env.NODE_ENV === "production", path: "/api/v1/auth",
};
// Throttle password guessing and mass sign-up: 5 attempts per 15 minutes per IP.
const throttle = () => rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  skipSuccessfulRequests: true,
  handler: (_req, _res, next) => next(new AppError("TOO_MANY_ATTEMPTS", 429, "Try again later.")),
});

export const authRouter = Router();

authRouter.post("/register", throttle(), async (req, res) => {
  res.status(201).json({ data: await auth.register(registerSchema.parse(req.body)) });
});
authRouter.post("/login", throttle(), async (req, res) => {
  const { refreshToken, ...data } = await auth.login(loginSchema.parse(req.body));
  res.cookie(COOKIE, refreshToken, { ...cookieOptions, maxAge: auth.REFRESH_TTL_MS }).json({ data });
});
authRouter.post("/refresh", async (req, res) => {
  const { refreshToken, ...data } = await auth.refresh(req.cookies[COOKIE]);
  res.cookie(COOKIE, refreshToken, { ...cookieOptions, maxAge: auth.REFRESH_TTL_MS }).json({ data });
});
authRouter.post("/logout", async (req, res) => {
  await auth.logout(req.cookies[COOKIE]);
  res.clearCookie(COOKIE, cookieOptions).status(204).end();
});
authRouter.get("/me", requireAuth, async (req, res) => {
  res.json({ data: await auth.getMe(req.user!.id) });
});
