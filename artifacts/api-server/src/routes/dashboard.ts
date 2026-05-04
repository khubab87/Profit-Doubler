import { Router, type IRouter } from "express";
import { eq, and, gte, sql } from "drizzle-orm";
import {
  db,
  investments,
  transactions,
  dailyCheckins,
} from "@workspace/db";
import { GetDashboardSummaryResponse } from "@workspace/api-zod";
import { requireAuth } from "../middlewares/auth";
import { getUserOrThrow } from "../lib/wallet";
import { computeInvestmentView } from "../lib/investment";
import { n } from "../lib/money";

const router: IRouter = Router();

router.get("/dashboard/summary", requireAuth, async (req, res): Promise<void> => {
  const userId = req.userId!;
  const u = await getUserOrThrow(userId);
  const myInvestments = await db
    .select()
    .from(investments)
    .where(and(eq(investments.userId, userId), eq(investments.status, "active")));
  const now = new Date();
  let pendingClaim = 0;
  let nextClaimAt: Date | null = null;
  for (const inv of myInvestments) {
    const view = computeInvestmentView(inv, now);
    pendingClaim += view.pendingEarnings;
    const last = inv.lastClaimAt ?? inv.startedAt;
    const next = new Date(last.getTime() + 60 * 60 * 1000);
    if (!nextClaimAt || next < nextClaimAt) nextClaimAt = next;
  }
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const todayEarn = await db
    .select({
      total: sql<string>`COALESCE(SUM(${transactions.amount}), 0)`,
    })
    .from(transactions)
    .where(
      and(
        eq(transactions.userId, userId),
        eq(transactions.type, "earn"),
        gte(transactions.createdAt, startOfDay),
      ),
    );
  const todayEarned = n(todayEarn[0]?.total);

  const startOfDayUtc = new Date();
  startOfDayUtc.setUTCHours(0, 0, 0, 0);
  const checkinsToday = await db
    .select()
    .from(dailyCheckins)
    .where(
      and(
        eq(dailyCheckins.userId, userId),
        gte(dailyCheckins.claimedAt, startOfDayUtc),
      ),
    );
  const canCheckinToday = checkinsToday.length === 0;
  const recentCheckins = await db
    .select()
    .from(dailyCheckins)
    .where(eq(dailyCheckins.userId, userId))
    .orderBy(sql`${dailyCheckins.claimedAt} DESC`)
    .limit(1);
  const currentStreak = recentCheckins[0]?.streak ?? 0;

  res.json(
    GetDashboardSummaryResponse.parse({
      balance: n(u.balance),
      activeInvestments: myInvestments.length,
      pendingClaim,
      totalInvested: n(u.totalInvested),
      totalEarned: n(u.totalEarned),
      todayEarned,
      nextClaimAt,
      canCheckinToday,
      currentStreak,
    }),
  );
});

export default router;
