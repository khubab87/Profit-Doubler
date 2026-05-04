import { Router, type IRouter } from "express";
import { asc, eq } from "drizzle-orm";
import { db, plans } from "@workspace/db";
import { ListPlansResponse } from "@workspace/api-zod";
import { n } from "../lib/money";

const router: IRouter = Router();

router.get("/plans", async (_req, res): Promise<void> => {
  const rows = await db
    .select()
    .from(plans)
    .where(eq(plans.active, true))
    .orderBy(asc(plans.sortOrder));
  res.json(
    ListPlansResponse.parse(
      rows.map((p) => ({
        ...p,
        hourlyRatePercent: n(p.hourlyRatePercent),
        minAmount: n(p.minAmount),
        maxAmount: p.maxAmount == null ? null : n(p.maxAmount),
      })),
    ),
  );
});

export default router;
