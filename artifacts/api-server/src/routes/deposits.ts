import { Router, type IRouter } from "express";
import { asc, desc, eq } from "drizzle-orm";
import { db, deposits, paymentMethods } from "@workspace/db";
import {
  CreateDepositBody,
  CreateDepositResponse,
  ListMyDepositsResponse,
  ListPaymentMethodsResponse,
} from "@workspace/api-zod";
import { requireAuth } from "../middlewares/auth";
import { n } from "../lib/money";

const router: IRouter = Router();

router.get("/payment-methods", async (_req, res): Promise<void> => {
  const rows = await db
    .select()
    .from(paymentMethods)
    .where(eq(paymentMethods.active, true))
    .orderBy(asc(paymentMethods.label));
  res.json(ListPaymentMethodsResponse.parse(rows));
});

router.get("/deposits", requireAuth, async (req, res): Promise<void> => {
  const rows = await db
    .select()
    .from(deposits)
    .where(eq(deposits.userId, req.userId!))
    .orderBy(desc(deposits.createdAt));
  res.json(
    ListMyDepositsResponse.parse(
      rows.map((r) => ({
        id: r.id,
        amount: n(r.amount),
        methodLabel: r.methodLabel,
        txReference: r.txReference,
        screenshotUrl: r.screenshotUrl,
        status: r.status,
        adminNote: r.adminNote,
        createdAt: r.createdAt,
        reviewedAt: r.reviewedAt,
      })),
    ),
  );
});

router.post("/deposits", requireAuth, async (req, res): Promise<void> => {
  const parsed = CreateDepositBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { amount, methodId, txReference, screenshotUrl } = parsed.data;
  if (!txReference.trim()) {
    res.status(400).json({ error: "Transaction reference is required" });
    return;
  }
  if (!screenshotUrl.trim()) {
    res.status(400).json({ error: "A payment screenshot is required" });
    return;
  }
  const [method] = await db
    .select()
    .from(paymentMethods)
    .where(eq(paymentMethods.id, methodId));
  if (!method || !method.active) {
    res.status(404).json({ error: "Payment method not available" });
    return;
  }
  const [created] = await db
    .insert(deposits)
    .values({
      userId: req.userId!,
      methodId: method.id,
      methodLabel: method.label,
      amount: String(amount),
      txReference,
      screenshotUrl,
    })
    .returning();
  res.json(
    CreateDepositResponse.parse({
      id: created.id,
      amount: n(created.amount),
      methodLabel: created.methodLabel,
      txReference: created.txReference,
      screenshotUrl: created.screenshotUrl,
      status: created.status,
      adminNote: created.adminNote,
      createdAt: created.createdAt,
      reviewedAt: created.reviewedAt,
    }),
  );
});

export default router;
