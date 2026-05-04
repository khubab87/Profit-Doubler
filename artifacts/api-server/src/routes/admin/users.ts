import { Router, type IRouter } from "express";
import { desc, eq } from "drizzle-orm";
import { db, users, kycSubmissions } from "@workspace/db";
import {
  AdminListUsersResponse,
  AdminUpdateUserBody,
  AdminUpdateUserResponse,
  AdminResetUserPasswordBody,
  AdminResetUserPasswordResponse,
} from "@workspace/api-zod";
import { requireAdmin } from "../../middlewares/auth";
import { applyWalletDelta } from "../../lib/wallet";
import { n } from "../../lib/money";
import crypto from "crypto";
import { promisify } from "util";

const scrypt = promisify(crypto.scrypt) as (p: string | Buffer, s: string | Buffer, kl: number) => Promise<Buffer>;
async function hashPassword(plain: string): Promise<string> {
  const salt = crypto.randomBytes(16);
  const derived = await scrypt(plain, salt, 32);
  return `scrypt$${salt.toString("hex")}$${derived.toString("hex")}`;
}

const router: IRouter = Router();

function toAdminUser(
  u: typeof users.$inferSelect,
  kycStatus: string | null,
) {
  return {
    id: u.id,
    displayId: u.displayId,
    email: u.email,
    username: u.username ?? null,
    phone: u.phone ?? null,
    firstName: u.firstName ?? null,
    lastName: u.lastName ?? null,
    balance: n(u.balance),
    totalInvested: n(u.totalInvested),
    totalEarned: n(u.totalEarned),
    totalDeposited: n(u.totalDeposited),
    totalWithdrawn: n(u.totalWithdrawn),
    referralCode: u.referralCode,
    referralBalance: n(u.referralBalance),
    referredBy: u.referredBy ?? null,
    status: u.status,
    kycStatus: kycStatus ?? "not_submitted",
    withdrawalsLocked: u.withdrawalsLocked,
    transfersLocked: u.transfersLocked,
    joinedAt: u.joinedAt,
  };
}

router.get("/admin/users", requireAdmin, async (_req, res): Promise<void> => {
  const rows = await db.select().from(users).orderBy(desc(users.joinedAt));

  const kycRows = await db
    .select({ userId: kycSubmissions.userId, status: kycSubmissions.status })
    .from(kycSubmissions)
    .orderBy(kycSubmissions.userId, desc(kycSubmissions.createdAt));

  const kycByUser = new Map<string, string>();
  for (const k of kycRows) {
    if (!kycByUser.has(k.userId)) kycByUser.set(k.userId, k.status);
  }

  res.json(
    AdminListUsersResponse.parse(
      rows.map((u) => toAdminUser(u, kycByUser.get(u.id) ?? null)),
    ),
  );
});

router.patch("/admin/users/:id", requireAdmin, async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  if (!rawId) { res.status(400).json({ error: "Missing id" }); return; }

  const parsed = AdminUpdateUserBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const [existing] = await db.select().from(users).where(eq(users.id, rawId));
  if (!existing) { res.status(404).json({ error: "User not found" }); return; }

  if (typeof parsed.data.balanceDelta === "number" && parsed.data.balanceDelta !== 0) {
    await applyWalletDelta({
      userId: rawId,
      delta: parsed.data.balanceDelta,
      type: "adjust",
      note: parsed.data.note ?? "Admin adjustment",
    });
  }

  const userUpdates: Partial<typeof users.$inferInsert> = {};
  if (parsed.data.status === "active" || parsed.data.status === "suspended") userUpdates.status = parsed.data.status;
  if (typeof parsed.data.withdrawalsLocked === "boolean") userUpdates.withdrawalsLocked = parsed.data.withdrawalsLocked;
  if (typeof parsed.data.transfersLocked === "boolean") userUpdates.transfersLocked = parsed.data.transfersLocked;
  if (typeof parsed.data.username === "string") userUpdates.username = parsed.data.username.trim() || null;
  if (typeof parsed.data.email === "string" && parsed.data.email.trim()) userUpdates.email = parsed.data.email.trim();
  if (typeof parsed.data.phone === "string") userUpdates.phone = parsed.data.phone.trim() || null;

  if (Object.keys(userUpdates).length > 0) {
    await db.update(users).set(userUpdates).where(eq(users.id, rawId));
  }

  const [updated] = await db.select().from(users).where(eq(users.id, rawId));
  const [latestKyc] = await db
    .select({ status: kycSubmissions.status })
    .from(kycSubmissions)
    .where(eq(kycSubmissions.userId, rawId))
    .orderBy(desc(kycSubmissions.createdAt))
    .limit(1);

  res.json(AdminUpdateUserResponse.parse(toAdminUser(updated, latestKyc?.status ?? null)));
});

router.post("/admin/users/:id/reset-password", requireAdmin, async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  if (!rawId) { res.status(400).json({ error: "Missing id" }); return; }

  const parsed = AdminResetUserPasswordBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.id, rawId));
  if (!existing) { res.status(404).json({ error: "User not found" }); return; }

  try {
    const newHash = await hashPassword(parsed.data.newPassword);
    await db.update(users).set({ passwordHash: newHash }).where(eq(users.id, rawId));
    res.json(AdminResetUserPasswordResponse.parse({ ok: true }));
  } catch (err: any) {
    res.status(500).json({ error: err?.message ?? "Failed to reset password" });
  }
});

export default router;
