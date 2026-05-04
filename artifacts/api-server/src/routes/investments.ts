import { Router, type IRouter } from "express";
import { and, desc, eq } from "drizzle-orm";
import { db, investments, plans, users, referralEvents } from "@workspace/db";
import {
  CreateInvestmentBody,
  CreateInvestmentResponse,
  ListInvestmentsResponse,
  ClaimInvestmentEarningsResponse,
} from "@workspace/api-zod";
import { requireAuth } from "../middlewares/auth";
import { applyWalletDelta, creditReferralBalance } from "../lib/wallet";
import { advanceLastClaim, computeInvestmentView } from "../lib/investment";
import { n, round2, toMoneyString } from "../lib/money";
import { createNotification } from "../lib/notify";
import { getSettings } from "../lib/settings";

const router: IRouter = Router();

router.get("/investments", requireAuth, async (req, res): Promise<void> => {
  const rows = await db
    .select()
    .from(investments)
    .where(eq(investments.userId, req.userId!))
    .orderBy(desc(investments.startedAt));
  const views = rows.map((r) => computeInvestmentView(r));
  res.json(ListInvestmentsResponse.parse(views));
});

router.post("/investments", requireAuth, async (req, res): Promise<void> => {
  const parsed = CreateInvestmentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { planId, amount } = parsed.data;
  const [plan] = await db.select().from(plans).where(eq(plans.id, planId));
  if (!plan || !plan.active) {
    res.status(404).json({ error: "Plan not available" });
    return;
  }
  const minAmt = n(plan.minAmount);
  const maxAmt = plan.maxAmount == null ? null : n(plan.maxAmount);
  if (amount < minAmt) {
    res.status(400).json({ error: `Minimum investment is ${minAmt}` });
    return;
  }
  if (maxAmt != null && amount > maxAmt) {
    res.status(400).json({ error: `Maximum investment is ${maxAmt}` });
    return;
  }

  try {
    await applyWalletDelta({
      userId: req.userId!,
      delta: -amount,
      type: "invest",
      note: `Invested in ${plan.name}`,
      totalsField: "totalInvested",
    });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
    return;
  }

  const startedAt = new Date();
  const endsAt = new Date(startedAt.getTime() + plan.durationHours * 3_600_000);
  const [created] = await db
    .insert(investments)
    .values({
      userId: req.userId!,
      planId: plan.id,
      planName: plan.name,
      amount: toMoneyString(amount),
      hourlyRatePercent: String(n(plan.hourlyRatePercent)),
      durationHours: plan.durationHours,
      startedAt,
      endsAt,
    })
    .returning();

  // Credit investment referral commission to referrer (fire-and-forget)
  void (async () => {
    try {
      const [investor] = await db.select().from(users).where(eq(users.id, req.userId!));
      if (investor?.referredBy) {
        const settings = await getSettings();
        if (settings.referralEnabled) {
          const bonusPct = n(settings.referralBonusPercent);
          const commission = round2((amount * bonusPct) / 100);
          if (commission > 0) {
            await creditReferralBalance(
              investor.referredBy,
              commission,
              `Investment commission ${bonusPct}% of $${amount.toFixed(2)}`,
            );
            await db.insert(referralEvents).values({
              earnerId: investor.referredBy,
              referredUserId: investor.id,
              type: "investment_commission",
              amount: String(commission),
              referenceId: created.id,
            });
          }
        }
      }
    } catch {
      // Never fail the investment due to referral processing errors
    }
  })();

  res.json(CreateInvestmentResponse.parse(computeInvestmentView(created)));
});

router.post("/investments/:id/claim", requireAuth, async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  if (!rawId) {
    res.status(400).json({ error: "Missing id" });
    return;
  }
  const [inv] = await db
    .select()
    .from(investments)
    .where(and(eq(investments.id, rawId), eq(investments.userId, req.userId!)));
  if (!inv) {
    res.status(404).json({ error: "Investment not found" });
    return;
  }
  const now = new Date();
  const view = computeInvestmentView(inv, now);
  const claimable = view.pendingEarnings;
  if (view.accruableHours <= 0 || claimable <= 0) {
    res.status(400).json({
      error: "Hourly cycle is still locked. Wait until the next full hour to claim.",
    });
    return;
  }
  const result = await applyWalletDelta({
    userId: req.userId!,
    delta: claimable,
    type: "earn",
    note: `Earnings from ${inv.planName}`,
    totalsField: "totalEarned",
  });
  const newTotalEarned = round2(n(inv.totalEarned) + claimable);
  const prevAnchor = inv.lastClaimAt ?? inv.startedAt;
  const newAnchor = advanceLastClaim(prevAnchor, view.accruableHours);
  const isDone = now.getTime() >= inv.endsAt.getTime();
  const [updated] = await db
    .update(investments)
    .set({
      lastClaimAt: newAnchor,
      totalEarned: toMoneyString(newTotalEarned),
      status: isDone ? "completed" : "active",
    })
    .where(eq(investments.id, inv.id))
    .returning();

  // Send notification: profit claimed, and separately if investment completed
  void createNotification({
    userId: req.userId!,
    type: "profit_claimed",
    title: "💰 Profit Claimed",
    body: `You claimed $${claimable.toFixed(2)} USDT from ${inv.planName}. New balance: $${result.balanceAfter.toFixed(2)} USDT.`,
  });
  if (isDone) {
    void createNotification({
      userId: req.userId!,
      type: "investment_completed",
      title: "🎉 Investment Completed",
      body: `Your ${inv.planName} investment has finished. All earnings have been credited to your wallet.`,
    });
  }

  res.json(
    ClaimInvestmentEarningsResponse.parse({
      claimed: claimable,
      newBalance: result.balanceAfter,
      investment: computeInvestmentView(updated, now),
    }),
  );
});

export default router;
