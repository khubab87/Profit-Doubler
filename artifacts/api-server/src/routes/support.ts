import { Router, type IRouter } from "express";
import { desc, eq } from "drizzle-orm";
import { db, supportTickets } from "@workspace/db";
import {
  CreateTicketBody,
  CreateTicketResponse,
  ListMyTicketsResponse,
  GetSupportContactResponse,
  GetPlatformSettingsResponse,
} from "@workspace/api-zod";
import { requireAuth } from "../middlewares/auth";
import { getSettings } from "../lib/settings";

const router: IRouter = Router();

router.get("/support/contact", async (_req, res): Promise<void> => {
  const s = await getSettings();
  res.json(
    GetSupportContactResponse.parse({
      telegramUrl: s.telegramUrl,
      whatsappUrl: s.whatsappUrl,
      supportEmail: s.supportEmail,
      telegramGroupUrl: s.telegramGroupUrl,
    }),
  );
});

router.get("/platform-settings", async (_req, res): Promise<void> => {
  const s = await getSettings();
  res.json(
    GetPlatformSettingsResponse.parse({
      siteName: s.siteName,
      dailyCheckinAmount: Number(s.dailyCheckinAmount ?? 0),
      minDeposit: Number(s.minDeposit ?? 10),
      minWithdrawal: Number(s.minWithdrawal ?? 0),
      depositRules: s.depositRules ?? "",
      withdrawalRules: s.withdrawalRules ?? "",
      withdrawalNotice: s.withdrawalNotice ?? "",
      referralBonusPercent: Number(s.referralBonusPercent ?? 5),
      kycRequired: s.kycRequired ?? false,
      withdrawalsEnabled: s.withdrawalsEnabled ?? true,
      transfersEnabled: s.transfersEnabled ?? true,
      withdrawalWindowStart: s.withdrawalWindowStart ?? "",
      withdrawalWindowEnd: s.withdrawalWindowEnd ?? "",
      depositReferralBonusPercent: Number(s.depositReferralBonusPercent ?? 4),
      referralEnabled: s.referralEnabled ?? true,
      supportEmail: s.supportEmail ?? "",
      telegramUrl: s.telegramUrl ?? "",
      whatsappUrl: s.whatsappUrl ?? "",
      telegramGroupUrl: s.telegramGroupUrl ?? "",
    }),
  );
});

router.get("/support/tickets", requireAuth, async (req, res): Promise<void> => {
  const rows = await db
    .select()
    .from(supportTickets)
    .where(eq(supportTickets.userId, req.userId!))
    .orderBy(desc(supportTickets.createdAt));
  res.json(ListMyTicketsResponse.parse(rows));
});

router.post("/support/tickets", requireAuth, async (req, res): Promise<void> => {
  const parsed = CreateTicketBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  if (!parsed.data.subject.trim() || !parsed.data.message.trim()) {
    res.status(400).json({ error: "Subject and message are required" });
    return;
  }
  const [created] = await db
    .insert(supportTickets)
    .values({
      userId: req.userId!,
      subject: parsed.data.subject,
      message: parsed.data.message,
    })
    .returning();
  res.json(CreateTicketResponse.parse(created));
});

export default router;
