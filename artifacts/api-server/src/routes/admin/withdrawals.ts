import { Router, type IRouter } from "express";
import { desc, eq } from "drizzle-orm";
import { db, withdrawals, withdrawalMethods, users } from "@workspace/db";
import {
  AdminListWithdrawalsResponse,
  AdminUpdateWithdrawalBody,
  AdminUpdateWithdrawalResponse,
} from "@workspace/api-zod";
import { requireAdmin } from "../../middlewares/auth";
import { applyWalletDelta } from "../../lib/wallet";
import { n } from "../../lib/money";

const router: IRouter = Router();

router.get("/admin/withdrawals", requireAdmin, async (_req, res): Promise<void> => {
  const rows = await db
    .select({
      w: withdrawals,
      email: users.email,
      displayId: users.displayId,
      accountName: withdrawalMethods.accountName,
      methodNotes: withdrawalMethods.notes,
      methodLocked: withdrawalMethods.locked,
    })
    .from(withdrawals)
    .innerJoin(users, eq(users.id, withdrawals.userId))
    .leftJoin(withdrawalMethods, eq(withdrawalMethods.id, withdrawals.methodId))
    .orderBy(desc(withdrawals.createdAt));
  res.json(
    AdminListWithdrawalsResponse.parse(
      rows.map(({ w, email, displayId, accountName, methodNotes, methodLocked }) => ({
        id: w.id,
        userId: w.userId,
        userEmail: email,
        userDisplayId: displayId,
        amount: n(w.amount),
        fee: n(w.fee),
        netAmount: n(w.netAmount),
        methodId: w.methodId,
        destination: w.destination,
        method: w.method,
        network: w.network,
        accountName: accountName ?? "",
        methodNotes: methodNotes ?? "",
        methodLocked: methodLocked ?? false,
        status: w.status,
        adminNote: w.adminNote,
        createdAt: w.createdAt,
        reviewedAt: w.reviewedAt,
      })),
    ),
  );
});

router.patch("/admin/withdrawals/:id", requireAdmin, async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  if (!rawId) {
    res.status(400).json({ error: "Missing id" });
    return;
  }
  const parsed = AdminUpdateWithdrawalBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [existing] = await db
    .select()
    .from(withdrawals)
    .where(eq(withdrawals.id, rawId));
  if (!existing) {
    res.status(404).json({ error: "Withdrawal not found" });
    return;
  }
  if (existing.status !== "pending") {
    res.status(400).json({ error: `Withdrawal is already ${existing.status}` });
    return;
  }
  const newStatus = parsed.data.status;
  if (newStatus !== "approved" && newStatus !== "rejected") {
    res.status(400).json({ error: "Status must be approved or rejected" });
    return;
  }
  if (newStatus === "rejected") {
    // Refund the full held amount (fee included) back to the user.
    await applyWalletDelta({
      userId: existing.userId,
      delta: n(existing.amount),
      type: "refund",
      note: `Withdrawal rejected: refunded ${existing.amount}`,
    });
  }
  const [updated] = await db
    .update(withdrawals)
    .set({
      status: newStatus,
      adminNote: parsed.data.adminNote ?? existing.adminNote,
      reviewedAt: new Date(),
    })
    .where(eq(withdrawals.id, rawId))
    .returning();

  if (newStatus === "approved") {
    // Bump totalWithdrawn by the net payout amount (amount minus fee).
    const { sql } = await import("drizzle-orm");
    await db
      .update(users)
      .set({
        totalWithdrawn: sql`${users.totalWithdrawn} + ${existing.amount}`,
      })
      .where(eq(users.id, existing.userId));

    // Lock the withdrawal method on first approved use.
    if (existing.methodId) {
      await db
        .update(withdrawalMethods)
        .set({ locked: true })
        .where(eq(withdrawalMethods.id, existing.methodId));
    }
  }

  const [u] = await db.select().from(users).where(eq(users.id, updated.userId));
  const [m] = updated.methodId
    ? await db
        .select()
        .from(withdrawalMethods)
        .where(eq(withdrawalMethods.id, updated.methodId))
    : [null as typeof withdrawalMethods.$inferSelect | null];
  res.json(
    AdminUpdateWithdrawalResponse.parse({
      id: updated.id,
      userId: updated.userId,
      userEmail: u?.email ?? "",
      userDisplayId: u?.displayId ?? "",
      amount: n(updated.amount),
      fee: n(updated.fee),
      netAmount: n(updated.netAmount),
      methodId: updated.methodId,
      destination: updated.destination,
      method: updated.method,
      network: updated.network,
      accountName: m?.accountName ?? "",
      methodNotes: m?.notes ?? "",
      methodLocked: m?.locked ?? false,
      status: updated.status,
      adminNote: updated.adminNote,
      createdAt: updated.createdAt,
      reviewedAt: updated.reviewedAt,
    }),
  );
});

export default router;
