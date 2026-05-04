import { Router, type IRouter } from "express";
import { asc, eq } from "drizzle-orm";
import { db, plans } from "@workspace/db";
import {
  AdminListPlansResponse,
  AdminCreatePlanBody,
  AdminCreatePlanResponse,
  AdminUpdatePlanBody,
  AdminUpdatePlanResponse,
} from "@workspace/api-zod";
import { requireAdmin } from "../../middlewares/auth";
import { n, toMoneyString } from "../../lib/money";

const router: IRouter = Router();

function toPlanView(p: typeof plans.$inferSelect) {
  return {
    id: p.id,
    name: p.name,
    description: p.description,
    hourlyRatePercent: n(p.hourlyRatePercent),
    durationHours: p.durationHours,
    minAmount: n(p.minAmount),
    maxAmount: p.maxAmount == null ? null : n(p.maxAmount),
    active: p.active,
    badge: p.badge,
    sortOrder: p.sortOrder,
  };
}

router.get("/admin/plans", requireAdmin, async (_req, res): Promise<void> => {
  const rows = await db.select().from(plans).orderBy(asc(plans.sortOrder));
  res.json(AdminListPlansResponse.parse(rows.map(toPlanView)));
});

router.post("/admin/plans", requireAdmin, async (req, res): Promise<void> => {
  const parsed = AdminCreatePlanBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const d = parsed.data;
  const [created] = await db
    .insert(plans)
    .values({
      name: d.name,
      description: d.description,
      hourlyRatePercent: String(d.hourlyRatePercent),
      durationHours: d.durationHours,
      minAmount: toMoneyString(d.minAmount),
      maxAmount: d.maxAmount == null ? null : toMoneyString(d.maxAmount),
      active: d.active,
      badge: d.badge ?? null,
      sortOrder: d.sortOrder ?? 0,
    })
    .returning();
  res.json(AdminCreatePlanResponse.parse(toPlanView(created)));
});

router.patch("/admin/plans/:id", requireAdmin, async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  if (!rawId) {
    res.status(400).json({ error: "Missing id" });
    return;
  }
  const parsed = AdminUpdatePlanBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const d = parsed.data;
  const [updated] = await db
    .update(plans)
    .set({
      name: d.name,
      description: d.description,
      hourlyRatePercent: String(d.hourlyRatePercent),
      durationHours: d.durationHours,
      minAmount: toMoneyString(d.minAmount),
      maxAmount: d.maxAmount == null ? null : toMoneyString(d.maxAmount),
      active: d.active,
      badge: d.badge ?? null,
      sortOrder: d.sortOrder ?? 0,
    })
    .where(eq(plans.id, rawId))
    .returning();
  if (!updated) {
    res.status(404).json({ error: "Plan not found" });
    return;
  }
  res.json(AdminUpdatePlanResponse.parse(toPlanView(updated)));
});

export default router;
