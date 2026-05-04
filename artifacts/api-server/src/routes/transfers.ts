import { Router, type IRouter } from "express";
import { eq, or, desc, and } from "drizzle-orm";
import { db, users, transactions } from "@workspace/db";
import { requireAuth } from "../middlewares/auth";
import { applyWalletDelta } from "../lib/wallet";
import { getSettings } from "../lib/settings";
import { n, round2 } from "../lib/money";
import { createNotification } from "../lib/notify";
import { z } from "zod/v4";

const router: IRouter = Router();

const TransferBody = z.object({
  recipientDisplayId: z.string().min(1),
  amount: z.number().positive(),
  note: z.string().max(200).optional(),
});

router.get("/transfers/lookup/:displayId", requireAuth, async (req, res): Promise<void> => {
  const displayId = Array.isArray(req.params.displayId) ? req.params.displayId[0]! : req.params.displayId;
  if (!displayId) { res.status(400).json({ error: "Missing displayId" }); return; }
  const [recipient] = await db
    .select({ id: users.id, displayId: users.displayId, firstName: users.firstName, lastName: users.lastName, email: users.email })
    .from(users)
    .where(eq(users.displayId, displayId));

  if (!recipient) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  if (recipient.id === req.userId) {
    res.status(400).json({ error: "Cannot transfer to yourself" });
    return;
  }

  const displayName = [recipient.firstName, recipient.lastName].filter(Boolean).join(" ") || recipient.email.split("@")[0];
  res.json({ id: recipient.id, displayId: recipient.displayId, displayName });
});

router.post("/transfers", requireAuth, async (req, res): Promise<void> => {
  const parsed = TransferBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { recipientDisplayId, amount, note } = parsed.data;

  const [recipient] = await db
    .select({ id: users.id, displayId: users.displayId, firstName: users.firstName, lastName: users.lastName, email: users.email })
    .from(users)
    .where(eq(users.displayId, recipientDisplayId));

  if (!recipient) {
    res.status(404).json({ error: "Recipient not found" });
    return;
  }
  if (recipient.id === req.userId) {
    res.status(400).json({ error: "Cannot transfer to yourself" });
    return;
  }

  const [sender] = await db.select().from(users).where(eq(users.id, req.userId!));
  if (!sender) {
    res.status(404).json({ error: "Sender not found" });
    return;
  }

  // --- Global + user lock checks ---
  const settings = await getSettings();
  if (!settings.transfersEnabled) {
    res.status(403).json({
      error: "This feature is temporarily unavailable. Please try again later.",
    });
    return;
  }
  if (sender.transfersLocked) {
    res.status(403).json({
      error: "Your account is restricted from this action. Contact support.",
    });
    return;
  }

  if (round2(n(sender.balance)) < round2(amount)) {
    res.status(400).json({ error: "Insufficient balance" });
    return;
  }

  const recipientName = [recipient.firstName, recipient.lastName].filter(Boolean).join(" ") || recipient.email.split("@")[0];
  const senderName = [sender.firstName, sender.lastName].filter(Boolean).join(" ") || sender.email.split("@")[0];
  const memo = note ? ` — ${note}` : "";

  const senderResult = await applyWalletDelta({
    userId: req.userId!,
    delta: -amount,
    type: "transfer_out",
    note: `Transfer to ${recipientName} (#${recipientDisplayId})${memo}`,
  });

  const recipientResult = await applyWalletDelta({
    userId: recipient.id,
    delta: amount,
    type: "transfer_in",
    note: `Transfer from ${senderName} (#${sender.displayId})${memo}`,
  });

  void createNotification({
    userId: req.userId!,
    type: "transfer_sent",
    title: "💸 Transfer Sent",
    body: `You sent $${amount.toFixed(2)} USDT to ${recipientName} (#${recipientDisplayId}). New balance: $${senderResult.balanceAfter.toFixed(2)} USDT.`,
  });
  void createNotification({
    userId: recipient.id,
    type: "transfer_received",
    title: "💰 Transfer Received",
    body: `You received $${amount.toFixed(2)} USDT from ${senderName} (#${sender.displayId}).`,
  });

  res.json({
    ok: true,
    amount,
    newBalance: senderResult.balanceAfter,
    recipientDisplayId,
    recipientName,
  });
});

router.get("/transfers/history", requireAuth, async (req, res): Promise<void> => {
  const rows = await db
    .select()
    .from(transactions)
    .where(
      and(
        eq(transactions.userId, req.userId!),
        or(
          eq(transactions.type, "transfer_out"),
          eq(transactions.type, "transfer_in"),
        ),
      ),
    )
    .orderBy(desc(transactions.createdAt))
    .limit(50);

  res.json(
    rows.map((r) => ({
      id: r.id,
      type: r.type,
      amount: Math.abs(n(r.amount)),
      balanceAfter: n(r.balanceAfter),
      note: r.note,
      createdAt: r.createdAt,
    })),
  );
});

export default router;
