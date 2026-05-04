import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, platformSettings } from "@workspace/db";
import {
  AdminGetSettingsResponse,
  AdminUpdateSettingsBody,
  AdminUpdateSettingsResponse,
} from "@workspace/api-zod";
import { requireAdmin } from "../../middlewares/auth";
import { getSettings } from "../../lib/settings";
import { n, toMoneyString } from "../../lib/money";

const router: IRouter = Router();

function view(s: typeof platformSettings.$inferSelect) {
  return {
    siteName: s.siteName,
    supportEmail: s.supportEmail,
    telegramUrl: s.telegramUrl,
    whatsappUrl: s.whatsappUrl,
    telegramGroupUrl: s.telegramGroupUrl,
    dailyCheckinAmount: n(s.dailyCheckinAmount),
    minDeposit: n(s.minDeposit),
    minWithdrawal: n(s.minWithdrawal),
    withdrawalNotice: s.withdrawalNotice,
    depositRules: s.depositRules,
    withdrawalRules: s.withdrawalRules,
    referralBonusPercent: n(s.referralBonusPercent),
    kycRequired: s.kycRequired,
    withdrawalsEnabled: s.withdrawalsEnabled,
    transfersEnabled: s.transfersEnabled,
    withdrawalWindowStart: s.withdrawalWindowStart,
    withdrawalWindowEnd: s.withdrawalWindowEnd,
    depositReferralBonusPercent: n(s.depositReferralBonusPercent),
    referralEnabled: s.referralEnabled,
  };
}

router.get("/admin/settings", requireAdmin, async (_req, res): Promise<void> => {
  const s = await getSettings();
  res.json(AdminGetSettingsResponse.parse(view(s)));
});

router.patch("/admin/settings", requireAdmin, async (req, res): Promise<void> => {
  const parsed = AdminUpdateSettingsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  await getSettings(); // ensure singleton row exists
  const updates: Record<string, unknown> = { updatedAt: new Date() };
  if (parsed.data.siteName !== undefined) updates.siteName = parsed.data.siteName;
  if (parsed.data.supportEmail !== undefined)
    updates.supportEmail = parsed.data.supportEmail;
  if (parsed.data.telegramUrl !== undefined)
    updates.telegramUrl = parsed.data.telegramUrl;
  if (parsed.data.whatsappUrl !== undefined)
    updates.whatsappUrl = parsed.data.whatsappUrl;
  if (parsed.data.dailyCheckinAmount !== undefined)
    updates.dailyCheckinAmount = toMoneyString(parsed.data.dailyCheckinAmount);
  if (parsed.data.minDeposit !== undefined)
    updates.minDeposit = toMoneyString(parsed.data.minDeposit);
  if (parsed.data.minWithdrawal !== undefined)
    updates.minWithdrawal = toMoneyString(parsed.data.minWithdrawal);
  if (parsed.data.withdrawalNotice !== undefined)
    updates.withdrawalNotice = parsed.data.withdrawalNotice;
  if (parsed.data.depositRules !== undefined)
    updates.depositRules = parsed.data.depositRules;
  if (parsed.data.withdrawalRules !== undefined)
    updates.withdrawalRules = parsed.data.withdrawalRules;
  if (parsed.data.referralBonusPercent !== undefined)
    updates.referralBonusPercent = toMoneyString(parsed.data.referralBonusPercent);
  if (parsed.data.telegramGroupUrl !== undefined)
    updates.telegramGroupUrl = parsed.data.telegramGroupUrl;
  if (parsed.data.kycRequired !== undefined)
    updates.kycRequired = parsed.data.kycRequired;
  if (parsed.data.withdrawalsEnabled !== undefined)
    updates.withdrawalsEnabled = parsed.data.withdrawalsEnabled;
  if (parsed.data.transfersEnabled !== undefined)
    updates.transfersEnabled = parsed.data.transfersEnabled;
  if (parsed.data.withdrawalWindowStart !== undefined)
    updates.withdrawalWindowStart = parsed.data.withdrawalWindowStart;
  if (parsed.data.withdrawalWindowEnd !== undefined)
    updates.withdrawalWindowEnd = parsed.data.withdrawalWindowEnd;
  if (parsed.data.depositReferralBonusPercent !== undefined)
    updates.depositReferralBonusPercent = toMoneyString(parsed.data.depositReferralBonusPercent);
  if (parsed.data.referralEnabled !== undefined)
    updates.referralEnabled = parsed.data.referralEnabled;
  const [updated] = await db
    .update(platformSettings)
    .set(updates)
    .where(eq(platformSettings.id, 1))
    .returning();
  res.json(AdminUpdateSettingsResponse.parse(view(updated)));
});

export default router;
