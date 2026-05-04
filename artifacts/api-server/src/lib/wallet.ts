import { db, users, transactions } from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import { n, round2, toMoneyString } from "./money";

type TxType =
  | "deposit"
  | "withdrawal"
  | "invest"
  | "earn"
  | "checkin"
  | "refund"
  | "adjust"
  | "referral"
  | "transfer_out"
  | "transfer_in"
  | "referral_deposit"
  | "referral_claim";

interface ApplyArgs {
  userId: string;
  delta: number; // positive = credit, negative = debit
  type: TxType;
  note?: string;
  totalsField?: "totalDeposited" | "totalWithdrawn" | "totalInvested" | "totalEarned" | "referralBonusEarned";
}

export async function applyWalletDelta(args: ApplyArgs): Promise<{ balanceAfter: number }> {
  const { userId, delta, type, note = "", totalsField } = args;
  return await db.transaction(async (tx) => {
    const [current] = await tx
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .for("update");
    if (!current) throw new Error("User not found");
    const newBalance = round2(n(current.balance) + delta);
    if (newBalance < -0.0001) {
      throw new Error("Insufficient balance");
    }
    const updates: Record<string, unknown> = { balance: toMoneyString(newBalance) };
    if (totalsField) {
      const prev = n(current[totalsField] as string);
      updates[totalsField] = toMoneyString(round2(prev + Math.abs(delta)));
    }
    await tx.update(users).set(updates).where(eq(users.id, userId));
    await tx.insert(transactions).values({
      userId,
      type,
      amount: toMoneyString(delta),
      balanceAfter: toMoneyString(newBalance),
      note,
    });
    return { balanceAfter: newBalance };
  });
}

export async function getUserOrThrow(userId: string) {
  const [u] = await db.select().from(users).where(eq(users.id, userId));
  if (!u) throw new Error("User not found");
  return u;
}

export function publicUser(u: typeof users.$inferSelect) {
  return {
    id: u.id,
    displayId: u.displayId,
    referralCode: u.referralCode,
    email: u.email,
    firstName: u.firstName,
    lastName: u.lastName,
    imageUrl: u.imageUrl,
    balance: n(u.balance),
    totalInvested: n(u.totalInvested),
    totalEarned: n(u.totalEarned),
    totalDeposited: n(u.totalDeposited),
    totalWithdrawn: n(u.totalWithdrawn),
    hasWithdrawalPassword: !!u.withdrawalPasswordHash,
    twoFaEnabled: u.totpEnabled,
    hasSeenWelcome: u.hasSeenWelcome,
    joinedAt: u.joinedAt,
  };
}

/**
 * Generate a unique 6-digit display id for a new user. Retries on collision.
 */
export async function generateUniqueDisplayId(maxAttempts = 12): Promise<string> {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const candidate = String(Math.floor(100000 + Math.random() * 900000));
    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.displayId, candidate));
    if (existing.length === 0) return candidate;
  }
  throw new Error("Unable to generate a unique display id");
}

const REFERRAL_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/**
 * Generate a unique 6-char alphanumeric referral code. Retries on collision.
 */
export async function generateUniqueReferralCode(maxAttempts = 20): Promise<string> {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    let code = "";
    for (let i = 0; i < 6; i++) {
      code += REFERRAL_CODE_CHARS[Math.floor(Math.random() * REFERRAL_CODE_CHARS.length)];
    }
    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.referralCode, code));
    if (existing.length === 0) return code;
  }
  throw new Error("Unable to generate a unique referral code");
}

/**
 * Credit referral earnings to a user's separate referralBalance (not main balance).
 * Also increments referralBonusEarned lifetime total.
 */
export async function creditReferralBalance(
  userId: string,
  amount: number,
  note?: string,
): Promise<void> {
  const amt = round2(Math.abs(amount));
  if (amt <= 0) return;
  await db.transaction(async (tx) => {
    const [u] = await tx.select().from(users).where(eq(users.id, userId)).for("update");
    if (!u) throw new Error("User not found");
    const newReferralBalance = round2(n(u.referralBalance) + amt);
    const newLifetime = round2(n(u.referralBonusEarned) + amt);
    await tx.update(users).set({
      referralBalance: toMoneyString(newReferralBalance),
      referralBonusEarned: toMoneyString(newLifetime),
    }).where(eq(users.id, userId));
  });
}

/**
 * Claim referral balance: transfer referralBalance → main balance.
 * Returns the amount claimed and new main balance.
 */
export async function claimReferralBalance(userId: string): Promise<{ claimed: number; newBalance: number }> {
  return await db.transaction(async (tx) => {
    const [u] = await tx.select().from(users).where(eq(users.id, userId)).for("update");
    if (!u) throw new Error("User not found");
    const claimed = round2(n(u.referralBalance));
    if (claimed <= 0) return { claimed: 0, newBalance: n(u.balance) };
    const newBalance = round2(n(u.balance) + claimed);
    await tx.update(users).set({
      balance: toMoneyString(newBalance),
      referralBalance: "0.00",
    }).where(eq(users.id, userId));
    await tx.insert(transactions).values({
      userId,
      type: "referral_claim",
      amount: toMoneyString(claimed),
      balanceAfter: toMoneyString(newBalance),
      note: `Referral earnings claimed`,
    });
    return { claimed, newBalance };
  });
}

export { sql };
