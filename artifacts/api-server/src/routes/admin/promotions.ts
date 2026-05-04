import { Router, type IRouter } from "express";
import { asc, eq } from "drizzle-orm";
import { db, promotions } from "@workspace/db";
import {
  AdminListPromotionsResponse,
  AdminCreatePromotionBody,
  AdminCreatePromotionResponse,
  AdminUpdatePromotionBody,
  AdminUpdatePromotionResponse,
} from "@workspace/api-zod";
import { requireAdmin } from "../../middlewares/auth";

const router: IRouter = Router();

router.get("/admin/promotions", requireAdmin, async (_req, res): Promise<void> => {
  const rows = await db
    .select()
    .from(promotions)
    .orderBy(asc(promotions.sortOrder));
  res.json(AdminListPromotionsResponse.parse(rows));
});

router.post("/admin/promotions", requireAdmin, async (req, res): Promise<void> => {
  const parsed = AdminCreatePromotionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [created] = await db.insert(promotions).values(parsed.data).returning();
  res.json(AdminCreatePromotionResponse.parse(created));
});

router.patch("/admin/promotions/:id", requireAdmin, async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  if (!rawId) {
    res.status(400).json({ error: "Missing id" });
    return;
  }
  const parsed = AdminUpdatePromotionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [updated] = await db
    .update(promotions)
    .set(parsed.data)
    .where(eq(promotions.id, rawId))
    .returning();
  if (!updated) {
    res.status(404).json({ error: "Promotion not found" });
    return;
  }
  res.json(AdminUpdatePromotionResponse.parse(updated));
});

export default router;
