import { Router, type IRouter } from "express";
import crypto from "crypto";
import { promisify } from "util";
import { db, users } from "@workspace/db";
import { eq, or } from "drizzle-orm";
import { z } from "zod";
import { issueUserCookie, clearUserCookie, requireAuth } from "../middlewares/auth";
import { generateUniqueDisplayId, generateUniqueReferralCode, publicUser } from "../lib/wallet";

const scrypt = promisify(crypto.scrypt) as (
  password: string | Buffer,
  salt: string | Buffer,
  keylen: number,
) => Promise<Buffer>;

const KEYLEN = 32;
const SALT_BYTES = 16;

async function hashPassword(plain: string): Promise<string> {
  const salt = crypto.randomBytes(SALT_BYTES);
  const derived = await scrypt(plain, salt, KEYLEN);
  return `scrypt$${salt.toString("hex")}$${derived.toString("hex")}`;
}

async function verifyPassword(plain: string, stored: string): Promise<boolean> {
  const parts = stored.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const salt = Buffer.from(parts[1], "hex");
  const expected = Buffer.from(parts[2], "hex");
  const derived = await scrypt(plain, salt, expected.length);
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

const SignupBody = z.object({
  username: z.string().min(3).max(32).regex(/^[a-zA-Z0-9_]+$/, "Letters, numbers, underscores only"),
  email: z.string().email(),
  phone: z.string().min(7).max(20),
  password: z.string().min(8),
  referralCode: z.string().optional(),
});

const LoginBody = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const ChangePasswordBody = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8),
});

const router: IRouter = Router();

// ── POST /auth/signup ─────────────────────────────────────────────────────────
router.post("/auth/signup", async (req, res): Promise<void> => {
  const parsed = SignupBody.safeParse(req.body);
  if (!parsed.success) {
    const msg = parsed.error.errors[0]?.message || "Invalid input";
    res.status(400).json({ error: msg });
    return;
  }

  const { username, email, phone, password, referralCode } = parsed.data;

  // Check duplicate email or username
  const existing = await db
    .select({ id: users.id, email: users.email, username: users.username })
    .from(users)
    .where(
      or(
        eq(users.email, email.toLowerCase().trim()),
        eq(users.username, username.toLowerCase().trim()),
      ),
    );

  if (existing.length > 0) {
    const dup = existing[0];
    if (dup.email === email.toLowerCase().trim()) {
      res.status(409).json({ error: "An account with this email already exists." });
      return;
    }
    res.status(409).json({ error: "This username is already taken." });
    return;
  }

  // Resolve referrer
  let referredBy: string | undefined;
  if (referralCode && referralCode.trim().length > 0) {
    const code = referralCode.trim().toUpperCase();
    const [referrer] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.referralCode, code));
    if (referrer) {
      referredBy = referrer.id;
    }
  }

  const passwordHash = await hashPassword(password);
  const displayId = await generateUniqueDisplayId();
  const userReferralCode = await generateUniqueReferralCode();
  const id = crypto.randomUUID();

  await db.insert(users).values({
    id,
    displayId,
    referralCode: userReferralCode,
    referredBy,
    email: email.toLowerCase().trim(),
    username: username.toLowerCase().trim(),
    phone: phone.trim(),
    firstName: username.trim(),
    passwordHash,
  });

  const [newUser] = await db.select().from(users).where(eq(users.id, id));
  if (!newUser) {
    res.status(500).json({ error: "Failed to create account" });
    return;
  }

  issueUserCookie(res, id);
  res.status(201).json(publicUser(newUser));
});

// ── POST /auth/login ──────────────────────────────────────────────────────────
router.post("/auth/login", async (req, res): Promise<void> => {
  const parsed = LoginBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Email and password are required." });
    return;
  }

  const { email, password } = parsed.data;

  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, email.toLowerCase().trim()));

  if (!user || !user.passwordHash) {
    res.status(401).json({ error: "Invalid email or password." });
    return;
  }

  if (user.status === "suspended") {
    res.status(403).json({ error: "Your account has been suspended. Please contact support." });
    return;
  }

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: "Invalid email or password." });
    return;
  }

  issueUserCookie(res, user.id);
  res.json(publicUser(user));
});

// ── POST /auth/logout ─────────────────────────────────────────────────────────
router.post("/auth/logout", async (_req, res): Promise<void> => {
  clearUserCookie(res);
  res.json({ ok: true });
});

// ── POST /me/password ─────────────────────────────────────────────────────────
router.post("/me/password", requireAuth, async (req, res): Promise<void> => {
  const parsed = ChangePasswordBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Current and new password are required." });
    return;
  }

  const { currentPassword, newPassword } = parsed.data;

  const [user] = await db.select().from(users).where(eq(users.id, req.userId!));
  if (!user) {
    res.status(404).json({ error: "User not found." });
    return;
  }

  if (user.passwordHash) {
    const valid = await verifyPassword(currentPassword, user.passwordHash);
    if (!valid) {
      res.status(400).json({ error: "Current password is incorrect." });
      return;
    }
  }

  const newHash = await hashPassword(newPassword);
  await db.update(users).set({ passwordHash: newHash }).where(eq(users.id, req.userId!));
  res.json({ ok: true });
});

export default router;
