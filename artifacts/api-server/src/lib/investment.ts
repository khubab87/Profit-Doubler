import type { Investment } from "@workspace/db";
import { n, round2 } from "./money";

const HOUR_MS = 60 * 60 * 1000;

export interface InvestmentView {
  id: string;
  planId: string;
  planName: string;
  amount: number;
  hourlyRatePercent: number;
  durationHours: number;
  startedAt: Date;
  endsAt: Date;
  lastClaimAt: Date | null;
  totalEarned: number;
  pendingEarnings: number;
  /** Hours fully accrued and ready to claim (integer, floored). */
  accruableHours: number;
  /** Timestamp when the next full hour will be claimable. */
  nextClaimAt: Date;
  status: "active" | "completed";
}

/**
 * Hourly cycle: only complete hours since the last claim are credited.
 * Within an hour the user must wait — no fractional payouts.
 */
export function computeInvestmentView(inv: Investment, now: Date = new Date()): InvestmentView {
  const amount = n(inv.amount);
  const ratePct = n(inv.hourlyRatePercent); // e.g. 0.5 means 0.5% per hour
  const totalEarned = n(inv.totalEarned);
  const startMs = inv.startedAt.getTime();
  const endMs = inv.endsAt.getTime();
  const lastClaimMs = inv.lastClaimAt ? inv.lastClaimAt.getTime() : startMs;
  const accrueFromMs = Math.max(lastClaimMs, startMs);
  const cappedNowMs = Math.min(now.getTime(), endMs);

  const elapsedHoursRaw = Math.max(0, (cappedNowMs - accrueFromMs) / HOUR_MS);
  // Only complete hours pay. Fractional hours are locked until the cycle closes.
  const accruableHours = Math.floor(elapsedHoursRaw);
  const pendingEarnings = round2(amount * (ratePct / 100) * accruableHours);

  const nextClaimAt = new Date(accrueFromMs + (accruableHours + 1) * HOUR_MS);
  const isCompleted = inv.status === "completed" || now.getTime() >= endMs;

  return {
    id: inv.id,
    planId: inv.planId,
    planName: inv.planName,
    amount,
    hourlyRatePercent: ratePct,
    durationHours: inv.durationHours,
    startedAt: inv.startedAt,
    endsAt: inv.endsAt,
    lastClaimAt: inv.lastClaimAt,
    totalEarned,
    pendingEarnings,
    accruableHours,
    nextClaimAt,
    status: isCompleted ? "completed" : "active",
  };
}

/**
 * When committing a claim, advance lastClaimAt by exactly the accrued whole
 * hours so the next cycle is anchored to the previous boundary, not "now".
 */
export function advanceLastClaim(prevAnchor: Date, accruableHours: number): Date {
  return new Date(prevAnchor.getTime() + accruableHours * HOUR_MS);
}
