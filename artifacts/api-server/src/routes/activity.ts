import { Router, type IRouter } from "express";
import { eq, desc, or } from "drizzle-orm";
import { db, users, deposits, withdrawals } from "@workspace/db";
import { n } from "../lib/money";

const router: IRouter = Router();

function maskUsername(username: string | null | undefined): string {
  const u = (username ?? "user").trim();
  if (u.length <= 4) return u.padEnd(u.length + 4, "*");
  const first = u.slice(0, 2);
  const last = u.slice(-2);
  return `${first}****${last}`;
}

router.get("/activity", async (req, res): Promise<void> => {
  try {
    const [recentDeposits, recentWithdrawals] = await Promise.all([
      db
        .select({
          id: deposits.id,
          amount: deposits.amount,
          createdAt: deposits.createdAt,
          username: users.username,
          action: deposits.status,
        })
        .from(deposits)
        .innerJoin(users, eq(users.id, deposits.userId))
        .where(eq(deposits.status, "approved"))
        .orderBy(desc(deposits.createdAt))
        .limit(20),

      db
        .select({
          id: withdrawals.id,
          amount: withdrawals.amount,
          createdAt: withdrawals.createdAt,
          username: users.username,
          action: withdrawals.status,
        })
        .from(withdrawals)
        .innerJoin(users, eq(users.id, withdrawals.userId))
        .where(eq(withdrawals.status, "approved"))
        .orderBy(desc(withdrawals.createdAt))
        .limit(20),
    ]);

    const depositItems = recentDeposits.map((d) => ({
      id: `d-${d.id}`,
      maskedUser: maskUsername(d.username),
      action: "deposited",
      amount: n(d.amount),
      currency: "USDT",
      createdAt: d.createdAt,
    }));

    const withdrawalItems = recentWithdrawals.map((w) => ({
      id: `w-${w.id}`,
      maskedUser: maskUsername(w.username),
      action: "withdrew",
      amount: n(w.amount),
      currency: "USDT",
      createdAt: w.createdAt,
    }));

    let combined = [...depositItems, ...withdrawalItems]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 15);

    // If real data is sparse, supplement with anonymized placeholders derived from real users
    if (combined.length < 5) {
      const realUsers = await db
        .select({ username: users.username })
        .from(users)
        .limit(20);

      const actions = ["deposited", "withdrew", "invested"] as const;
      const amounts = [100, 200, 250, 300, 500, 750, 1000, 1500, 2000];

      const seed = realUsers.length > 0
        ? realUsers.map((u, i) => ({
            id: `gen-${i}`,
            maskedUser: maskUsername(u.username),
            action: actions[i % actions.length],
            amount: amounts[i % amounts.length],
            currency: "USDT",
            createdAt: new Date(Date.now() - i * 300_000),
          }))
        : Array.from({ length: 8 }, (_, i) => ({
            id: `gen-${i}`,
            maskedUser: `us****${String(1000 + i).slice(-2)}`,
            action: actions[i % actions.length],
            amount: amounts[i % amounts.length],
            currency: "USDT",
            createdAt: new Date(Date.now() - i * 300_000),
          }));

      combined = [...combined, ...seed].slice(0, 15);
    }

    res.json(combined);
  } catch (err) {
    req.log.error({ err }, "Failed to fetch activity");
    res.status(500).json({ error: "Failed to fetch activity" });
  }
});

export default router;
