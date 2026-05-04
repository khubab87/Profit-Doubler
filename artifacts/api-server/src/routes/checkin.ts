import { Router, type IRouter } from "express";
import { and, desc, eq, gte } from "drizzle-orm";
import { db, dailyCheckins } from "@workspace/db";
import {
  GetCheckinStatusResponse,
  ClaimCheckinResponse,
} from "@workspace/api-zod";
import { requireAuth } from "../middlewares/auth";
import { applyWalletDelta } from "../lib/wallet";
import { getSettings } from "../lib/settings";
import { n } from "../lib/money";

const router: IRouter = Router();

function startOfUtcDay(d = new Date()): Date {
  const s = new Date(d);
  s.setUTCHours(0, 0, 0, 0);
  return s;
}

function nextUtcReset(d = new Date()): Date {
  const next = startOfUtcDay(d);
  next.setUTCDate(next.getUTCDate() + 1);
  return next;
}

async function readCheckinState(userId: string) {
  const todayStart = startOfUtcDay();
  const yesterdayStart = new Date(todayStart);
  yesterdayStart.setUTCDate(yesterdayStart.getUTCDate() - 1);

  const [latest] = await db
    .select()
    .from(dailyCheckins)
    .where(eq(dailyCheckins.userId, userId))
    .orderBy(desc(dailyCheckins.claimedAt))
    .limit(1);

  const claimedToday = latest ? latest.claimedAt >= todayStart : false;
  const claimedYesterday = latest
    ? latest.claimedAt >= yesterdayStart && latest.claimedAt < todayStart
    : false;

  return { latest, claimedToday, claimedYesterday };
}

router.get("/checkin", requireAuth, async (req, res): Promise<void> => {
  const settings = await getSettings();
  const { latest, claimedToday } = await readCheckinState(req.userId!);
  res.json(
    GetCheckinStatusResponse.parse({
      canClaim: !claimedToday,
      currentStreak: latest?.streak ?? 0,
      nextResetAt: nextUtcReset(),
      dailyAmount: n(settings.dailyCheckinAmount),
      lastClaimAt: latest?.claimedAt ?? null,
    }),
  );
});

router.post("/checkin", requireAuth, async (req, res): Promise<void> => {
  const settings = await getSettings();
  const amount = n(settings.dailyCheckinAmount);
  const todayStart = startOfUtcDay();
  const existing = await db
    .select()
    .from(dailyCheckins)
    .where(
      and(
        eq(dailyCheckins.userId, req.userId!),
        gte(dailyCheckins.claimedAt, todayStart),
      ),
    );
  if (existing.length > 0) {
    res.status(400).json({ error: "Already claimed today" });
    return;
  }
  const { latest, claimedYesterday } = await readCheckinState(req.userId!);
  const nextStreak = claimedYesterday ? (latest?.streak ?? 0) + 1 : 1;
  const result = await applyWalletDelta({
    userId: req.userId!,
    delta: amount,
    type: "checkin",
    note: `Daily check-in (streak ${nextStreak})`,
  });
  await db.insert(dailyCheckins).values({
    userId: req.userId!,
    amount: String(amount),
    streak: nextStreak,
  });
  res.json(
    ClaimCheckinResponse.parse({
      claimed: amount,
      newBalance: result.balanceAfter,
      currentStreak: nextStreak,
    }),
  );
});

export default router;
