import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, users } from "@workspace/db";
import {
  Setup2faResponse,
  Enable2faBody,
  Enable2faResponse,
  Disable2faBody,
  Disable2faResponse,
} from "@workspace/api-zod";
import { requireAuth } from "../middlewares/auth";
import { getUserOrThrow } from "../lib/wallet";
import { generateSecret, generateURI, verifySync } from "otplib";

const router: IRouter = Router();

// Allow ±30 s (1 full period) of epoch tolerance so minor phone-clock skew never rejects valid codes
const EPOCH_TOLERANCE = 30;

// ──────────────────────────────────────────────
// POST /auth/2fa/setup  — generate secret + QR URI
// ──────────────────────────────────────────────
router.post("/auth/2fa/setup", requireAuth, async (req, res): Promise<void> => {
  const u = await getUserOrThrow(req.userId!);

  // generateSecret returns a base-32 encoded string ready for TOTP
  const secret = generateSecret({ length: 20 });

  // generateURI produces a standard otpauth:// URL recognised by Google Authenticator
  const otpAuthUri = generateURI({
    strategy: "totp",
    issuer: "InvestPro",
    label: u.email,
    secret,
  });

  // Persist the new secret (not yet active — enabled=false until the user verifies)
  await db.update(users)
    .set({ totpSecret: secret, totpEnabled: false })
    .where(eq(users.id, u.id));

  res.json(Setup2faResponse.parse({ secret, otpAuthUri }));
});

// ──────────────────────────────────────────────
// POST /auth/2fa/enable  — verify token and activate 2FA
// ──────────────────────────────────────────────
router.post("/auth/2fa/enable", requireAuth, async (req, res): Promise<void> => {
  const parsed = Enable2faBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const u = await getUserOrThrow(req.userId!);
  if (!u.totpSecret) {
    res.status(400).json({ error: "No 2FA setup in progress. Call /auth/2fa/setup first." });
    return;
  }

  const result = verifySync({
    strategy: "totp",
    token: parsed.data.token,
    secret: u.totpSecret,
    epochTolerance: EPOCH_TOLERANCE,
  });

  if (!result.valid) {
    res.status(400).json({ error: "Invalid verification code. Make sure your phone clock is synced and try again." });
    return;
  }

  await db.update(users)
    .set({ totpEnabled: true })
    .where(eq(users.id, u.id));

  res.json(Enable2faResponse.parse({ ok: true }));
});

// ──────────────────────────────────────────────
// POST /auth/2fa/disable  — verify token and remove 2FA
// ──────────────────────────────────────────────
router.post("/auth/2fa/disable", requireAuth, async (req, res): Promise<void> => {
  const parsed = Disable2faBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const u = await getUserOrThrow(req.userId!);
  if (!u.totpEnabled || !u.totpSecret) {
    res.status(400).json({ error: "2FA is not currently enabled on this account." });
    return;
  }

  const result = verifySync({
    strategy: "totp",
    token: parsed.data.token,
    secret: u.totpSecret,
    epochTolerance: EPOCH_TOLERANCE,
  });

  if (!result.valid) {
    res.status(400).json({ error: "Invalid verification code." });
    return;
  }

  await db.update(users)
    .set({ totpEnabled: false, totpSecret: null })
    .where(eq(users.id, u.id));

  res.json(Disable2faResponse.parse({ ok: true }));
});

export default router;
