import { Router, type IRouter } from "express";
import { desc, eq } from "drizzle-orm";
import { db, transactions } from "@workspace/db";
import { GetWalletResponse, ListTransactionsResponse } from "@workspace/api-zod";
import { requireAuth } from "../middlewares/auth";
import { getUserOrThrow } from "../lib/wallet";
import { n } from "../lib/money";

const router: IRouter = Router();

router.get("/wallet", requireAuth, async (req, res): Promise<void> => {
  const u = await getUserOrThrow(req.userId!);
  res.json(
    GetWalletResponse.parse({
      balance: n(u.balance),
      totalInvested: n(u.totalInvested),
      totalEarned: n(u.totalEarned),
      totalDeposited: n(u.totalDeposited),
      totalWithdrawn: n(u.totalWithdrawn),
    }),
  );
});

router.get("/wallet/transactions", requireAuth, async (req, res): Promise<void> => {
  const rows = await db
    .select()
    .from(transactions)
    .where(eq(transactions.userId, req.userId!))
    .orderBy(desc(transactions.createdAt))
    .limit(200);
  res.json(
    ListTransactionsResponse.parse(
      rows.map((r) => ({
        id: r.id,
        type: r.type,
        amount: n(r.amount),
        balanceAfter: n(r.balanceAfter),
        note: r.note,
        createdAt: r.createdAt,
      })),
    ),
  );
});

export default router;
