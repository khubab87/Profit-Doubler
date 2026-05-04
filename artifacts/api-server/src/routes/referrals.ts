import { Router, type IRouter } from "express";
import { eq, count, desc, sum, sql } from "drizzle-orm";
import { db, users, referralEvents } from "@workspace/db";
import {
  GetReferralStatsResponse,
  ClaimReferralEarningsResponse,
  GetReferralHistoryResponseItem,
} from "@workspace/api-zod";
import { requireAuth } from "../middlewares/auth";
import { n } from "../lib/money";
import { getSettings } from "../lib/settings";
import { claimReferralBalance } from "../lib/wallet";

const router: IRouter = Router();

router.get("/referrals", requireAuth, async (req, res): Promise<void> => {
  const userId = req.userId!;
  const [u] = await db.select().from(users).where(eq(users.id, userId));
  if (!u) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  const settings = await getSettings();
  const bonusPercent = n(settings.referralBonusPercent);
  const depositBonusPercent = n(settings.depositReferralBonusPercent);
  const referralEnabled = settings.referralEnabled;

  const [{ value: totalReferrals }] = await db
    .select({ value: count() })
    .from(users)
    .where(eq(users.referredBy, userId));

  const events = await db
    .select()
    .from(referralEvents)
    .where(eq(referralEvents.earnerId, userId));

  const totalDepositBonusEarned = events
    .filter((e) => e.type === "deposit_bonus")
    .reduce((sum, e) => sum + n(e.amount), 0);
  const totalInvestmentCommissionEarned = events
    .filter((e) => e.type === "investment_commission")
    .reduce((sum, e) => sum + n(e.amount), 0);

  const origin = req.headers.origin ?? `https://${req.headers.host}`;
  const basePath = process.env.BASE_PATH ?? "";
  const referralUrl = `${origin}${basePath}/sign-up?ref=${u.referralCode}`;

  res.json(
    GetReferralStatsResponse.parse({
      referralCode: u.referralCode,
      referralUrl,
      totalReferrals: Number(totalReferrals),
      totalBonusEarned: n(u.referralBonusEarned),
      bonusPercent,
      referralBalance: n(u.referralBalance),
      totalDepositBonusEarned,
      totalInvestmentCommissionEarned,
      depositBonusPercent,
      referralEnabled,
    }),
  );
});

router.post("/referrals/claim", requireAuth, async (req, res): Promise<void> => {
  const userId = req.userId!;
  const [u] = await db.select().from(users).where(eq(users.id, userId));
  if (!u) { res.status(404).json({ error: "User not found" }); return; }
  if (n(u.referralBalance) <= 0) {
    res.status(400).json({ error: "No referral earnings to claim" });
    return;
  }
  const result = await claimReferralBalance(userId);
  res.json(ClaimReferralEarningsResponse.parse(result));
});

router.get("/referrals/users", requireAuth, async (req, res): Promise<void> => {
  const userId = req.userId!;

  const referredUsers = await db
    .select({ id: users.id, username: users.username, email: users.email, joinedAt: users.joinedAt })
    .from(users)
    .where(eq(users.referredBy, userId))
    .orderBy(desc(users.joinedAt));

  const events = await db
    .select()
    .from(referralEvents)
    .where(eq(referralEvents.earnerId, userId));

  const result = referredUsers.map((u) => {
    const userEvents = events.filter((e) => e.referredUserId === u.id);
    const depositEarned = userEvents
      .filter((e) => e.type === "deposit_bonus")
      .reduce((s, e) => s + Number(e.amount ?? 0), 0);
    const investmentEarned = userEvents
      .filter((e) => e.type === "investment_commission")
      .reduce((s, e) => s + Number(e.amount ?? 0), 0);
    return {
      userId: u.id,
      username: u.username ?? u.email.split("@")[0],
      totalEarned: depositEarned + investmentEarned,
      depositEarned,
      investmentEarned,
      joinedAt: u.joinedAt,
    };
  });

  res.json(result);
});

router.get("/referrals/history", requireAuth, async (req, res): Promise<void> => {
  const userId = req.userId!;
  const rows = await db
    .select({ ev: referralEvents, email: users.email })
    .from(referralEvents)
    .innerJoin(users, eq(users.id, referralEvents.referredUserId))
    .where(eq(referralEvents.earnerId, userId))
    .orderBy(desc(referralEvents.createdAt))
    .limit(200);

  res.json(
    rows.map(({ ev, email }) =>
      GetReferralHistoryResponseItem.parse({
        id: ev.id,
        referredUserEmail: email,
        type: ev.type,
        amount: n(ev.amount),
        createdAt: ev.createdAt,
      }),
    ),
  );
});

export default router;
