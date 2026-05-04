import { Router, type IRouter } from "express";
import { asc, eq } from "drizzle-orm";
import { db, withdrawalNetworks } from "@workspace/db";

const router: IRouter = Router();

function view(n: typeof withdrawalNetworks.$inferSelect) {
  return {
    id: n.id,
    name: n.name,
    network: n.network,
    enabled: n.enabled,
    sortOrder: n.sortOrder,
    feeType: n.feeType,
    feeValue: parseFloat(n.feeValue ?? "0"),
    feeMin: n.feeMin != null ? parseFloat(n.feeMin) : null,
    feeMax: n.feeMax != null ? parseFloat(n.feeMax) : null,
    minAmount: n.minAmount != null ? parseFloat(n.minAmount) : null,
    maxAmount: n.maxAmount != null ? parseFloat(n.maxAmount) : null,
  };
}

router.get("/withdrawal-networks", async (_req, res): Promise<void> => {
  const rows = await db
    .select()
    .from(withdrawalNetworks)
    .where(eq(withdrawalNetworks.enabled, true))
    .orderBy(asc(withdrawalNetworks.sortOrder), asc(withdrawalNetworks.createdAt));
  res.json(rows.map(view));
});

export default router;
