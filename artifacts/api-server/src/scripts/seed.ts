import {
  db,
  plans,
  paymentMethods,
  promotions,
  platformSettings,
} from "@workspace/db";
import { sql } from "drizzle-orm";

async function main() {
  // Platform settings singleton
  await db
    .insert(platformSettings)
    .values({
      id: 1,
      siteName: "InvestPro",
      supportEmail: "support@investpro.local",
      dailyCheckinAmount: "0.50",
      minWithdrawal: "10",
      withdrawalNotice:
        "Withdrawals are reviewed by our team and processed within 24 hours.",
    })
    .onConflictDoNothing();

  // Default plan (we only seed if no plans exist)
  const existingPlans = await db.select({ c: sql<number>`COUNT(*)::int` }).from(plans);
  if ((existingPlans[0]?.c ?? 0) === 0) {
    await db.insert(plans).values([
      {
        name: "Starter",
        description:
          "Hourly returns for new investors. Earn around the clock with a low entry point.",
        hourlyRatePercent: "0.5",
        durationHours: 48,
        minAmount: "1",
        maxAmount: null,
        active: true,
        badge: "Default",
        sortOrder: 0,
      },
      {
        name: "Growth",
        description:
          "Higher hourly rate over a 5-day cycle for committed members.",
        hourlyRatePercent: "0.75",
        durationHours: 120,
        minAmount: "50",
        maxAmount: null,
        active: true,
        badge: "Popular",
        sortOrder: 1,
      },
      {
        name: "Premium",
        description:
          "Top-tier hourly yield with a one-week contract for serious investors.",
        hourlyRatePercent: "1.0",
        durationHours: 168,
        minAmount: "500",
        maxAmount: null,
        active: true,
        badge: "Top Yield",
        sortOrder: 2,
      },
    ]);
  }

  const existingMethods = await db
    .select({ c: sql<number>`COUNT(*)::int` })
    .from(paymentMethods);
  if ((existingMethods[0]?.c ?? 0) === 0) {
    await db.insert(paymentMethods).values([
      {
        label: "USDT (TRC-20)",
        kind: "crypto",
        address: "TXLAQ63Xg1NAzckPwKHvzw7CSEmLMEqcdj",
        instructions:
          "Send the exact USD amount in USDT on the TRON (TRC-20) network. Paste the transaction hash below.",
        active: true,
      },
      {
        label: "Bitcoin (BTC)",
        kind: "crypto",
        address: "bc1qexamplexampleexampleexampleexampleexample",
        instructions:
          "Send the BTC equivalent of your USD amount. Paste the BTC transaction ID below.",
        active: true,
      },
    ]);
  }

  const existingPromos = await db
    .select({ c: sql<number>`COUNT(*)::int` })
    .from(promotions);
  if ((existingPromos[0]?.c ?? 0) === 0) {
    await db.insert(promotions).values([
      {
        title: "Welcome to InvestPro",
        body: "Start with as little as $1 and earn hourly returns the moment you invest.",
        ctaLabel: "Explore plans",
        accent: "primary",
        active: true,
        sortOrder: 0,
      },
      {
        title: "Daily check-in bonus",
        body: "Open the app every day and claim a free credit straight to your wallet.",
        ctaLabel: "Claim today",
        accent: "secondary",
        active: true,
        sortOrder: 1,
      },
      {
        title: "24/7 support",
        body: "Our team replies to every ticket within hours. We are here whenever you need us.",
        ctaLabel: "Contact support",
        accent: "muted",
        active: true,
        sortOrder: 2,
      },
    ]);
  }

  console.log("Seed complete.");
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
