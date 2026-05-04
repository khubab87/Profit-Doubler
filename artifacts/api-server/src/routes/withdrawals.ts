import { Router, type IRouter } from "express";
import { and, desc, eq } from "drizzle-orm";
import { db, withdrawals, withdrawalMethods, withdrawalNetworks } from "@workspace/db";
import {
  CreateWithdrawalResponse,
  ListMyWithdrawalsResponse,
  ListMyWithdrawalMethodsResponse,
  CreateWithdrawalMethodBody,
  CreateWithdrawalMethodResponse,
  UpdateWithdrawalMethodBody,
  UpdateWithdrawalMethodResponse,
  DeleteWithdrawalMethodResponse,
} from "@workspace/api-zod";
import { z } from "zod/v4";
import { requireAuth } from "../middlewares/auth";
import { applyWalletDelta, getUserOrThrow } from "../lib/wallet";
import { getSettings } from "../lib/settings";
import { n, toMoneyString } from "../lib/money";
import { verifyWithdrawalPassword } from "../lib/withdrawalPassword";

const CreateWithdrawalBody = z.object({
  amount: z.number().positive(),
  networkId: z.string().min(1),
  walletAddress: z.string().min(1),
  withdrawalPassword: z.string().min(1),
  methodId: z.string().optional(),
});

function isWithinWindow(start: string, end: string): boolean {
  if (!start || !end) return true;
  const now = new Date();
  const hh = now.getHours().toString().padStart(2, "0");
  const mm = now.getMinutes().toString().padStart(2, "0");
  const current = `${hh}:${mm}`;
  if (start <= end) {
    return current >= start && current <= end;
  }
  return current >= start || current <= end;
}

/** Validate wallet address format per network code */
function validateWalletAddress(address: string, networkCode: string): string | null {
  const code = networkCode.toUpperCase();
  if (code === "TRC20") {
    if (!address.startsWith("T")) return "TRC20 addresses must start with 'T'";
    if (address.length < 30 || address.length > 36) return "Invalid TRC20 address length";
  } else if (code === "BEP20" || code === "ERC20") {
    if (!address.startsWith("0x")) return `${code} addresses must start with '0x'`;
    if (address.length !== 42) return `Invalid ${code} address length`;
  } else if (code === "SOL") {
    // Base58 characters only, 32-44 chars
    if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address)) return "Invalid Solana address format";
  }
  return null;
}

/** Calculate the fee for a withdrawal given network config */
function calculateFee(amount: number, feeType: string, feeValue: number, feeMin: number | null, feeMax: number | null): number {
  let fee = 0;
  if (feeType === "fixed") {
    fee = feeValue;
  } else if (feeType === "percentage") {
    fee = amount * (feeValue / 100);
  } else if (feeType === "hybrid") {
    fee = amount * (feeValue / 100);
    if (feeMin != null && fee < feeMin) fee = feeMin;
    if (feeMax != null && fee > feeMax) fee = feeMax;
  }
  return Math.round(fee * 10000) / 10000;
}

const router: IRouter = Router();

function methodView(m: typeof withdrawalMethods.$inferSelect) {
  return {
    id: m.id,
    label: m.label,
    kind: m.kind,
    address: m.address,
    accountName: m.accountName,
    notes: m.notes,
    locked: m.locked,
    createdAt: m.createdAt,
  };
}

// ----- withdrawal methods (user-owned) -----

router.get("/me/withdrawal-methods", requireAuth, async (req, res): Promise<void> => {
  const rows = await db
    .select()
    .from(withdrawalMethods)
    .where(eq(withdrawalMethods.userId, req.userId!))
    .orderBy(desc(withdrawalMethods.createdAt));
  res.json(ListMyWithdrawalMethodsResponse.parse(rows.map(methodView)));
});

router.post("/me/withdrawal-methods", requireAuth, async (req, res): Promise<void> => {
  const parsed = CreateWithdrawalMethodBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [created] = await db
    .insert(withdrawalMethods)
    .values({
      userId: req.userId!,
      label: parsed.data.label.trim(),
      kind: parsed.data.kind || "crypto",
      address: parsed.data.address.trim(),
      accountName: parsed.data.accountName?.trim() ?? "",
      notes: parsed.data.notes?.trim() ?? "",
    })
    .returning();
  res.json(CreateWithdrawalMethodResponse.parse(methodView(created)));
});

router.patch("/me/withdrawal-methods/:id", requireAuth, async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  if (!rawId) {
    res.status(400).json({ error: "Missing id" });
    return;
  }
  const parsed = UpdateWithdrawalMethodBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [existing] = await db
    .select()
    .from(withdrawalMethods)
    .where(
      and(
        eq(withdrawalMethods.id, rawId),
        eq(withdrawalMethods.userId, req.userId!),
      ),
    );
  if (!existing) {
    res.status(404).json({ error: "Withdrawal method not found" });
    return;
  }
  if (existing.locked) {
    res.status(403).json({
      error: "This method has been used for an approved withdrawal and is locked. Contact support to update it.",
    });
    return;
  }
  const [updated] = await db
    .update(withdrawalMethods)
    .set({
      label: parsed.data.label.trim(),
      kind: parsed.data.kind || existing.kind,
      address: parsed.data.address.trim(),
      accountName: parsed.data.accountName?.trim() ?? existing.accountName,
      notes: parsed.data.notes?.trim() ?? existing.notes,
    })
    .where(eq(withdrawalMethods.id, rawId))
    .returning();
  res.json(UpdateWithdrawalMethodResponse.parse(methodView(updated)));
});

router.delete("/me/withdrawal-methods/:id", requireAuth, async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  if (!rawId) {
    res.status(400).json({ error: "Missing id" });
    return;
  }
  const [existing] = await db
    .select()
    .from(withdrawalMethods)
    .where(
      and(
        eq(withdrawalMethods.id, rawId),
        eq(withdrawalMethods.userId, req.userId!),
      ),
    );
  if (!existing) {
    res.status(404).json({ error: "Withdrawal method not found" });
    return;
  }
  if (existing.locked) {
    res.status(403).json({
      error: "Locked methods cannot be deleted. Contact support if you need to remove it.",
    });
    return;
  }
  await db.delete(withdrawalMethods).where(eq(withdrawalMethods.id, rawId));
  res.json(DeleteWithdrawalMethodResponse.parse({ ok: true }));
});

// ----- withdrawals -----

router.get("/withdrawals", requireAuth, async (req, res): Promise<void> => {
  const rows = await db
    .select()
    .from(withdrawals)
    .where(eq(withdrawals.userId, req.userId!))
    .orderBy(desc(withdrawals.createdAt));
  res.json(
    ListMyWithdrawalsResponse.parse(
      rows.map((r) => ({
        id: r.id,
        amount: n(r.amount),
        fee: n(r.fee),
        netAmount: n(r.netAmount),
        methodId: r.methodId,
        destination: r.destination,
        method: r.method,
        network: r.network,
        status: r.status,
        adminNote: r.adminNote,
        createdAt: r.createdAt,
        reviewedAt: r.reviewedAt,
      })),
    ),
  );
});

router.post("/withdrawals", requireAuth, async (req, res): Promise<void> => {
  const parsed = CreateWithdrawalBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request data" });
    return;
  }
  const { amount, networkId, walletAddress, withdrawalPassword } = parsed.data;

  const u = await getUserOrThrow(req.userId!);

  // --- Global lock check ---
  const settings = await getSettings();
  if (!settings.withdrawalsEnabled) {
    res.status(403).json({
      error: "This feature is temporarily unavailable. Please try again later.",
    });
    return;
  }

  // --- User lock check ---
  if (u.withdrawalsLocked) {
    res.status(403).json({
      error: "Your account is restricted from this action. Contact support.",
    });
    return;
  }

  // --- Time window check ---
  const winStart = settings.withdrawalWindowStart ?? "";
  const winEnd = settings.withdrawalWindowEnd ?? "";
  if (winStart && winEnd && !isWithinWindow(winStart, winEnd)) {
    res.status(403).json({
      error: `Withdrawals are only available between ${winStart} and ${winEnd}`,
    });
    return;
  }

  // --- Withdrawal password check ---
  if (!u.withdrawalPasswordHash) {
    res.status(400).json({
      error: "Set a withdrawal password in account settings before requesting a payout.",
    });
    return;
  }
  const ok = await verifyWithdrawalPassword(withdrawalPassword, u.withdrawalPasswordHash);
  if (!ok) {
    res.status(400).json({ error: "Withdrawal password is incorrect" });
    return;
  }

  // --- Network check ---
  const [network] = await db
    .select()
    .from(withdrawalNetworks)
    .where(eq(withdrawalNetworks.id, networkId));
  if (!network) {
    res.status(404).json({ error: "Selected withdrawal network not found" });
    return;
  }
  if (!network.enabled) {
    res.status(400).json({ error: `The ${network.name} network is currently unavailable` });
    return;
  }

  // --- Wallet address format validation ---
  const addrError = validateWalletAddress(walletAddress, network.network);
  if (addrError) {
    res.status(400).json({ error: addrError });
    return;
  }

  // --- Per-network min/max checks ---
  const netMin = network.minAmount != null ? parseFloat(network.minAmount) : null;
  const netMax = network.maxAmount != null ? parseFloat(network.maxAmount) : null;
  const globalMin = n(settings.minWithdrawal);
  const effectiveMin = netMin != null ? Math.max(netMin, globalMin) : globalMin;
  if (amount < effectiveMin) {
    res.status(400).json({ error: `Minimum withdrawal on ${network.name} is $${effectiveMin.toFixed(2)}` });
    return;
  }
  if (netMax != null && amount > netMax) {
    res.status(400).json({ error: `Maximum withdrawal on ${network.name} is $${netMax.toFixed(2)}` });
    return;
  }

  // --- Fee calculation ---
  const feeValue = parseFloat(network.feeValue ?? "0");
  const feeMin = network.feeMin != null ? parseFloat(network.feeMin) : null;
  const feeMax = network.feeMax != null ? parseFloat(network.feeMax) : null;
  const fee = calculateFee(amount, network.feeType, feeValue, feeMin, feeMax);

  if (fee >= amount) {
    res.status(400).json({ error: "Withdrawal amount is too small to cover the network fee" });
    return;
  }

  const netAmount = Math.round((amount - fee) * 100) / 100;

  // --- Balance check ---
  if (n(u.balance) < amount) {
    res.status(400).json({ error: "Insufficient balance" });
    return;
  }

  // Hold the funds immediately by debiting; refund on rejection.
  try {
    await applyWalletDelta({
      userId: req.userId!,
      delta: -amount,
      type: "withdrawal",
      note: `Withdrawal via ${network.name} to ${walletAddress.slice(0, 12)}… (fee: $${fee.toFixed(4)})`,
    });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
    return;
  }

  const [created] = await db
    .insert(withdrawals)
    .values({
      userId: req.userId!,
      networkId: network.id,
      amount: toMoneyString(amount),
      fee: String(fee),
      netAmount: toMoneyString(netAmount),
      destination: walletAddress,
      method: network.name,
      network: network.network,
    })
    .returning();

  res.json(
    CreateWithdrawalResponse.parse({
      id: created.id,
      amount: n(created.amount),
      fee: n(created.fee),
      netAmount: n(created.netAmount),
      methodId: created.methodId,
      destination: created.destination,
      method: created.method,
      network: created.network,
      status: created.status,
      adminNote: created.adminNote,
      createdAt: created.createdAt,
      reviewedAt: created.reviewedAt,
    }),
  );
});

export default router;
