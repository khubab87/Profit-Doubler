import { Router, type IRouter } from "express";
import { eq, sql } from "drizzle-orm";
import {
  db,
  users,
  deposits,
  withdrawals,
  supportTickets,
  investments,
} from "@workspace/db";
import { GetAdminStatsResponse } from "@workspace/api-zod";
import { requireAdmin } from "../../middlewares/auth";
import { n } from "../../lib/money";

const router: IRouter = Router();

router.get("/admin/stats", requireAdmin, async (_req, res): Promise<void> => {
  const [userAgg] = await db
    .select({
      count: sql<number>`COUNT(*)::int`,
      balance: sql<string>`COALESCE(SUM(${users.balance}), 0)`,
      invested: sql<string>`COALESCE(SUM(${users.totalInvested}), 0)`,
    })
    .from(users);
  const [depositsAgg] = await db
    .select({
      total: sql<string>`COALESCE(SUM(${deposits.amount}), 0)`,
    })
    .from(deposits)
    .where(eq(deposits.status, "approved"));
  const [withdrawalsAgg] = await db
    .select({
      total: sql<string>`COALESCE(SUM(${withdrawals.amount}), 0)`,
    })
    .from(withdrawals)
    .where(eq(withdrawals.status, "approved"));
  const [pendingDepAgg] = await db
    .select({ count: sql<number>`COUNT(*)::int` })
    .from(deposits)
    .where(eq(deposits.status, "pending"));
  const [pendingWdAgg] = await db
    .select({ count: sql<number>`COUNT(*)::int` })
    .from(withdrawals)
    .where(eq(withdrawals.status, "pending"));
  const [openTicketsAgg] = await db
    .select({ count: sql<number>`COUNT(*)::int` })
    .from(supportTickets)
    .where(eq(supportTickets.status, "open"));
  const [activeInvAgg] = await db
    .select({ count: sql<number>`COUNT(*)::int` })
    .from(investments)
    .where(eq(investments.status, "active"));

  res.json(
    GetAdminStatsResponse.parse({
      totalUsers: userAgg?.count ?? 0,
      totalBalance: n(userAgg?.balance),
      totalInvested: n(userAgg?.invested),
      totalDeposits: n(depositsAgg?.total),
      totalWithdrawals: n(withdrawalsAgg?.total),
      pendingDeposits: pendingDepAgg?.count ?? 0,
      pendingWithdrawals: pendingWdAgg?.count ?? 0,
      openTickets: openTicketsAgg?.count ?? 0,
      activeInvestments: activeInvAgg?.count ?? 0,
    }),
  );
});

export default router;
