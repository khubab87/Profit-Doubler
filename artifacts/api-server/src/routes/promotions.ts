import { Router, type IRouter } from "express";
import { asc, eq } from "drizzle-orm";
import { db, promotions } from "@workspace/db";
import { ListPromotionsResponse } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/promotions", async (_req, res): Promise<void> => {
  const rows = await db
    .select()
    .from(promotions)
    .where(eq(promotions.active, true))
    .orderBy(asc(promotions.sortOrder));
  res.json(ListPromotionsResponse.parse(rows));
});

export default router;
