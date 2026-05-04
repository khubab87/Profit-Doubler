import { Router, type IRouter } from "express";
import { asc, eq } from "drizzle-orm";
import { db, paymentMethods } from "@workspace/db";
import {
  AdminListPaymentMethodsResponse,
  AdminCreatePaymentMethodBody,
  AdminCreatePaymentMethodResponse,
  AdminUpdatePaymentMethodBody,
  AdminUpdatePaymentMethodResponse,
} from "@workspace/api-zod";
import { requireAdmin } from "../../middlewares/auth";

const router: IRouter = Router();

router.get("/admin/payment-methods", requireAdmin, async (_req, res): Promise<void> => {
  const rows = await db
    .select()
    .from(paymentMethods)
    .orderBy(asc(paymentMethods.label));
  res.json(AdminListPaymentMethodsResponse.parse(rows));
});

router.post("/admin/payment-methods", requireAdmin, async (req, res): Promise<void> => {
  const parsed = AdminCreatePaymentMethodBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [created] = await db
    .insert(paymentMethods)
    .values(parsed.data)
    .returning();
  res.json(AdminCreatePaymentMethodResponse.parse(created));
});

router.delete("/admin/payment-methods/:id", requireAdmin, async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  if (!rawId) {
    res.status(400).json({ error: "Missing id" });
    return;
  }
  const deleted = await db
    .delete(paymentMethods)
    .where(eq(paymentMethods.id, rawId))
    .returning();
  if (!deleted.length) {
    res.status(404).json({ error: "Payment method not found" });
    return;
  }
  res.json({ success: true });
});

router.patch("/admin/payment-methods/:id", requireAdmin, async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  if (!rawId) {
    res.status(400).json({ error: "Missing id" });
    return;
  }
  const parsed = AdminUpdatePaymentMethodBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [updated] = await db
    .update(paymentMethods)
    .set(parsed.data)
    .where(eq(paymentMethods.id, rawId))
    .returning();
  if (!updated) {
    res.status(404).json({ error: "Payment method not found" });
    return;
  }
  res.json(AdminUpdatePaymentMethodResponse.parse(updated));
});

export default router;
