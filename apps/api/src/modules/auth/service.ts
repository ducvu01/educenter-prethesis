// Business logic for authentication (F-01). No HTTP objects in this file.
import { createHash, randomBytes } from "node:crypto";
import { Prisma, type User } from "@prisma/client";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import type { LoginInput, RegisterInput } from "@educenter/shared";
import { env } from "../../lib/env";
import { AppError } from "../../lib/errors";
import { prisma } from "../../lib/prisma";

export const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");
// Compared when the email is unknown, so response time does not reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync("dummy-password", 12);
const unauthenticated = () => new AppError("UNAUTHENTICATED", 401, "Invalid credentials or session.");

/** Strips private columns before a user leaves the API. */
export const toPublicUser = ({ id, email, fullName, phone, role }: User) =>
  ({ id, email, fullName, phone, role });

/** Creates a short-lived access token plus a stored, revocable refresh token. */
async function issueTokens(user: User) {
  const accessToken = jwt.sign({ role: user.role }, env.JWT_ACCESS_SECRET, { subject: user.id, expiresIn: "15m" });
  const refreshToken = randomBytes(32).toString("hex");
  await prisma.refreshToken.create({
    data: { userId: user.id, tokenHash: sha256(refreshToken), expiresAt: new Date(Date.now() + REFRESH_TTL_MS) },
  });
  return { accessToken, refreshToken, user: toPublicUser(user) };
}

/** Self-registration always creates a STUDENT; the role is never taken from input. */
export async function register({ password, ...data }: RegisterInput) {
  const passwordHash = await bcrypt.hash(password, 12);
  try {
    return toPublicUser(await prisma.user.create({ data: { ...data, passwordHash } }));
  } catch (e) {
    // Rely on the unique index (not check-then-insert) so concurrent requests are safe.
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      throw new AppError("VALIDATION_ERROR", 422, "Email or phone is already registered.");
    }
    throw e;
  }
}

export async function login({ email, password }: LoginInput) {
  const user = await prisma.user.findUnique({ where: { email } });
  const valid = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !valid || !user.isActive) throw unauthenticated(); // BR-STD-01
  return issueTokens(user);
}

/** Rotation: each refresh token works exactly once. */
export async function refresh(token: string | undefined) {
  if (!token) throw unauthenticated();
  const tokenHash = sha256(token);
  // Conditional update: of two parallel requests, only one can revoke the token.
  const { count } = await prisma.refreshToken.updateMany({
    where: { tokenHash, revokedAt: null, expiresAt: { gt: new Date() } },
    data: { revokedAt: new Date() },
  });
  if (count !== 1) throw unauthenticated();
  const { user } = await prisma.refreshToken.findUniqueOrThrow({ where: { tokenHash }, include: { user: true } });
  if (!user.isActive) throw unauthenticated();
  return issueTokens(user);
}

export async function logout(token: string | undefined) {
  if (!token) return;
  await prisma.refreshToken.updateMany({
    where: { tokenHash: sha256(token), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function getMe(id: string) {
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user?.isActive) throw unauthenticated();
  return toPublicUser(user);
}
