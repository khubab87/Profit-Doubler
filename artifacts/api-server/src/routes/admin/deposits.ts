import { Router, type IRouter } from "express";
import { desc, eq, count } from "drizzle-orm";
import { db, deposits, users, referralEvents } from "@workspace/db";
import {
  AdminListDepositsResponse,
  AdminUpdateDepositBody,
  AdminUpdateDepositResponse,
} from "@workspace/api-zod";
import { requireAdmin } from "../../middlewares/auth";
import { applyWalletDelta, creditReferralBalance } from "../../lib/wallet";
import { n, round2, toMoneyString } from "../../lib/money";
import { getSettings } from "../../lib/settings";
import { createNotification } from "../../lib/notify";

const router: IRouter = Router();

router.get("/admin/deposits", requireAdmin, async (_req, res): Promise<void> => {
  const rows = await db
    .select({
      d: deposits,
      email: users.email,
      displayId: users.displayId,
    })
    .from(deposits)
    .innerJoin(users, eq(users.id, deposits.userId))
    .orderBy(desc(deposits.createdAt));
  res.json(
    AdminListDepositsResponse.parse(
      rows.map(({ d, email, displayId }) => ({
        id: d.id,
        userId: d.userId,
        userEmail: email,
        userDisplayId: displayId,
        amount: n(d.amount),
        methodLabel: d.methodLabel,
        txReference: d.txReference,
        screenshotUrl: d.screenshotUrl,
        status: d.status,
        adminNote: d.adminNote,
        createdAt: d.createdAt,
        reviewedAt: d.reviewedAt,
      })),
    ),
  );
});

router.patch("/admin/deposits/:id", requireAdmin, async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  if (!rawId) {
    res.status(400).json({ error: "Missing id" });
    return;
  }
  const parsed = AdminUpdateDepositBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [existing] = await db.select().from(deposits).where(eq(deposits.id, rawId));
  if (!existing) {
    res.status(404).json({ error: "Deposit not found" });
    return;
  }
  if (existing.status !== "pending") {
    res.status(400).json({ error: `Deposit is already ${existing.status}` });
    return;
  }
  const newStatus = parsed.data.status;
  if (newStatus !== "approved" && newStatus !== "rejected") {
    res.status(400).json({ error: "Status must be approved or rejected" });
    return;
  }
  if (newStatus === "approved") {
    await applyWalletDelta({
      userId: existing.userId,
      delta: n(existing.amount),
      type: "deposit",
      note: `Deposit approved (${existing.methodLabel})`,
      totalsField: "totalDeposited",
    });

    // Notify user their deposit was approved
    void createNotification({
      userId: existing.userId,
      type: "deposit_approved",
      title: "✅ Deposit Approved",
      body: `Your deposit of $${Number(existing.amount).toFixed(2)} USDT has been approved and credited to your balance.`,
    });

    // Credit deposit referral bonus to referrer's referralBalance (NOT main balance)
    // Applied on EVERY approved deposit, not just first
    const [depositor] = await db.select().from(users).where(eq(users.id, existing.userId));
    if (depositor?.referredBy) {
      const settings = await getSettings();
      if (settings.referralEnabled) {
        const bonusPct = n(settings.depositReferralBonusPercent);
        const bonusAmount = round2((n(existing.amount) * bonusPct) / 100);
        if (bonusAmount > 0) {
          await creditReferralBalance(
            depositor.referredBy,
            bonusAmount,
            `Deposit referral bonus ${bonusPct}% of $${n(existing.amount).toFixed(2)}`,
          );
          await db.insert(referralEvents).values({
            earnerId: depositor.referredBy,
            referredUserId: depositor.id,
            type: "deposit_bonus",
            amount: String(bonusAmount),
            referenceId: existing.id,
          });
        }
      }
    }
  } else {
    // Notify user their deposit was rejected
    void createNotification({
      userId: existing.userId,
      type: "deposit_rejected",
      title: "❌ Deposit Rejected",
      body: parsed.data.adminNote
        ? `Your deposit of $${Number(existing.amount).toFixed(2)} USDT was not approved. Note: ${parsed.data.adminNote}`
        : `Your deposit of $${Number(existing.amount).toFixed(2)} USDT was not approved. Please contact support for assistance.`,
    });
  }

  const [updated] = await db
    .update(deposits)
    .set({
      status: newStatus,
      adminNote: parsed.data.adminNote ?? existing.adminNote,
      reviewedAt: new Date(),
    })
    .where(eq(deposits.id, rawId))
    .returning();
  const [u] = await db.select().from(users).where(eq(users.id, updated.userId));
  res.json(
    AdminUpdateDepositResponse.parse({
      id: updated.id,
      userId: updated.userId,
      userEmail: u?.email ?? "",
      userDisplayId: u?.displayId ?? "",
      amount: n(updated.amount),
      methodLabel: updated.methodLabel,
      txReference: updated.txReference,
      screenshotUrl: updated.screenshotUrl,
      status: updated.status,
      adminNote: updated.adminNote,
      createdAt: updated.createdAt,
      reviewedAt: updated.reviewedAt,
    }),
  );
});

export default router;
