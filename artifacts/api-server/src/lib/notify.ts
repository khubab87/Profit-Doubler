import { db, notifications } from "@workspace/db";

type NotifyType =
  | "deposit_approved"
  | "deposit_rejected"
  | "investment_completed"
  | "profit_claimed"
  | "welcome"
  | "kyc_approved"
  | "kyc_rejected"
  | "transfer_sent"
  | "transfer_received";

export async function createNotification({
  userId,
  type,
  title,
  body,
}: {
  userId: string;
  type: NotifyType;
  title: string;
  body: string;
}): Promise<void> {
  try {
    await db.insert(notifications).values({ userId, type, title, body });
  } catch {
    // Notifications are non-critical; never block the main request flow
  }
}
