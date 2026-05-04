import type { Request, Response, NextFunction, RequestHandler } from "express";
import crypto from "crypto";
import { db, users } from "@workspace/db";
import { eq } from "drizzle-orm";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      userId?: string;
      adminUsername?: string;
    }
  }
}

const ADMIN_COOKIE_NAME = "investpro_admin";
const USER_COOKIE_NAME = "investpro_user";
const ADMIN_SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours
const USER_SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret) {
    throw new Error("SESSION_SECRET is not set");
  }
  return secret;
}

function sign(payload: string): string {
  return crypto
    .createHmac("sha256", getSessionSecret())
    .update(payload)
    .digest("base64url");
}

// ─── Admin session ────────────────────────────────────────────────────────────

export function issueAdminCookie(res: Response, username: string): void {
  const expiresAt = Math.floor(Date.now() / 1000) + ADMIN_SESSION_TTL_SECONDS;
  const payload = `${username}.${expiresAt}`;
  const sig = sign(payload);
  const value = `${payload}.${sig}`;
  res.cookie(ADMIN_COOKIE_NAME, value, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: ADMIN_SESSION_TTL_SECONDS * 1000,
    path: "/",
  });
}

export function clearAdminCookie(res: Response): void {
  res.clearCookie(ADMIN_COOKIE_NAME, { path: "/" });
}

export function readAdminCookie(req: Request): string | null {
  const raw = req.cookies?.[ADMIN_COOKIE_NAME];
  if (typeof raw !== "string") return null;
  const parts = raw.split(".");
  if (parts.length !== 3) return null;
  const [username, expiresAtStr, sig] = parts;
  const payload = `${username}.${expiresAtStr}`;
  const expected = sign(payload);
  if (
    expected.length !== sig.length ||
    !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig))
  ) {
    return null;
  }
  const expiresAt = Number(expiresAtStr);
  if (!Number.isFinite(expiresAt) || expiresAt * 1000 < Date.now()) {
    return null;
  }
  return username;
}

export const requireAdmin: RequestHandler = (req, res, next) => {
  const username = readAdminCookie(req);
  if (!username) {
    res.status(401).json({ error: "Admin authentication required" });
    return;
  }
  req.adminUsername = username;
  next();
};

// ─── User session ─────────────────────────────────────────────────────────────

export function issueUserCookie(res: Response, userId: string): void {
  const expiresAt = Math.floor(Date.now() / 1000) + USER_SESSION_TTL_SECONDS;
  const payload = `${userId}.${expiresAt}`;
  const sig = sign(payload);
  const value = `${payload}.${sig}`;
  res.cookie(USER_COOKIE_NAME, value, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: USER_SESSION_TTL_SECONDS * 1000,
    path: "/",
  });
}

export function clearUserCookie(res: Response): void {
  res.clearCookie(USER_COOKIE_NAME, { path: "/" });
}

export function readUserCookie(req: Request): string | null {
  const raw = req.cookies?.[USER_COOKIE_NAME];
  if (typeof raw !== "string") return null;
  // userId may contain dots (e.g. UUIDs don't, but be safe): last two segments are expiresAt + sig
  const lastDot2 = raw.lastIndexOf(".");
  if (lastDot2 === -1) return null;
  const sig = raw.slice(lastDot2 + 1);
  const withoutSig = raw.slice(0, lastDot2);
  const lastDot1 = withoutSig.lastIndexOf(".");
  if (lastDot1 === -1) return null;
  const expiresAtStr = withoutSig.slice(lastDot1 + 1);
  const userId = withoutSig.slice(0, lastDot1);

  const payload = `${userId}.${expiresAtStr}`;
  const expected = sign(payload);
  if (
    expected.length !== sig.length ||
    !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig))
  ) {
    return null;
  }
  const expiresAt = Number(expiresAtStr);
  if (!Number.isFinite(expiresAt) || expiresAt * 1000 < Date.now()) {
    return null;
  }
  return userId;
}

export const requireAuth: RequestHandler = async (req, res, next) => {
  try {
    const userId = readUserCookie(req);
    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    // Verify user still exists and is active
    const [user] = await db
      .select({ id: users.id, status: users.status })
      .from(users)
      .where(eq(users.id, userId));
    if (!user || user.status === "suspended") {
      clearUserCookie(res);
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    req.userId = userId;
    next();
  } catch (err) {
    next(err);
  }
};
