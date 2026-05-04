import {
  pgTable,
  text,
  uuid,
  timestamp,
  numeric,
  integer,
  boolean,
  index,
  uniqueIndex,
  pgEnum,
} from "drizzle-orm/pg-core";

const cents = (name: string) => numeric(name, { precision: 18, scale: 2 }).notNull().default("0");
const optCents = (name: string) => numeric(name, { precision: 18, scale: 2 });

export const userStatus = pgEnum("user_status", ["active", "suspended"]);
export const depositStatus = pgEnum("deposit_status", ["pending", "approved", "rejected"]);
export const withdrawalStatus = pgEnum("withdrawal_status", ["pending", "approved", "rejected"]);
export const investmentStatus = pgEnum("investment_status", ["active", "completed"]);
export const ticketStatus = pgEnum("ticket_status", ["open", "replied", "closed"]);
export const kycStatus = pgEnum("kyc_status", ["pending", "approved", "rejected"]);
export const txType = pgEnum("tx_type", [
  "deposit",
  "withdrawal",
  "invest",
  "earn",
  "checkin",
  "refund",
  "adjust",
  "referral",
  "transfer_out",
  "transfer_in",
  "referral_deposit",
  "referral_claim",
]);

export const users = pgTable(
  "users",
  {
    id: text("id").primaryKey(),
    displayId: text("display_id").notNull(),
    referralCode: text("referral_code").notNull().default(""),
    referredBy: text("referred_by"),
    email: text("email").notNull(),
    username: text("username"),
    phone: text("phone"),
    firstName: text("first_name"),
    lastName: text("last_name"),
    imageUrl: text("image_url"),
    passwordHash: text("password_hash"),
    withdrawalPasswordHash: text("withdrawal_password_hash"),
    balance: cents("balance"),
    totalInvested: cents("total_invested"),
    totalEarned: cents("total_earned"),
    totalDeposited: cents("total_deposited"),
    totalWithdrawn: cents("total_withdrawn"),
    referralBonusEarned: cents("referral_bonus_earned"),
    referralBalance: cents("referral_balance"),
    hasSeenWelcome: boolean("has_seen_welcome").notNull().default(false),
    totpSecret: text("totp_secret"),
    totpEnabled: boolean("totp_enabled").notNull().default(false),
    status: userStatus("status").notNull().default("active"),
    withdrawalsLocked: boolean("withdrawals_locked").notNull().default(false),
    transfersLocked: boolean("transfers_locked").notNull().default(false),
    joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    displayIdUnique: uniqueIndex("users_display_id_unique").on(t.displayId),
    referralCodeUnique: uniqueIndex("users_referral_code_unique").on(t.referralCode),
    emailUnique: uniqueIndex("users_email_unique").on(t.email),
    usernameUnique: uniqueIndex("users_username_unique").on(t.username),
  }),
);

export const plans = pgTable(
  "plans",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    description: text("description").notNull(),
    hourlyRatePercent: numeric("hourly_rate_percent", { precision: 8, scale: 4 }).notNull(),
    durationHours: integer("duration_hours").notNull(),
    minAmount: numeric("min_amount", { precision: 18, scale: 2 }).notNull().default("1"),
    maxAmount: optCents("max_amount"),
    active: boolean("active").notNull().default(true),
    badge: text("badge"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    activeIdx: index("plans_active_sort_idx").on(t.active, t.sortOrder),
  }),
);

export const investments = pgTable(
  "investments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    planId: uuid("plan_id").notNull().references(() => plans.id),
    planName: text("plan_name").notNull(),
    amount: numeric("amount", { precision: 18, scale: 2 }).notNull(),
    hourlyRatePercent: numeric("hourly_rate_percent", { precision: 8, scale: 4 }).notNull(),
    durationHours: integer("duration_hours").notNull(),
    totalEarned: cents("total_earned"),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    lastClaimAt: timestamp("last_claim_at", { withTimezone: true }),
    status: investmentStatus("status").notNull().default("active"),
  },
  (t) => ({
    userIdx: index("investments_user_idx").on(t.userId, t.status),
  }),
);

export const transactions = pgTable(
  "transactions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    type: txType("type").notNull(),
    amount: numeric("amount", { precision: 18, scale: 2 }).notNull(),
    balanceAfter: numeric("balance_after", { precision: 18, scale: 2 }).notNull(),
    note: text("note").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    userIdx: index("transactions_user_created_idx").on(t.userId, t.createdAt),
  }),
);

export const paymentMethods = pgTable("payment_methods", {
  id: uuid("id").primaryKey().defaultRandom(),
  label: text("label").notNull(),
  kind: text("kind").notNull().default("crypto"),
  network: text("network").notNull().default(""),
  address: text("address").notNull(),
  instructions: text("instructions").notNull().default(""),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const deposits = pgTable(
  "deposits",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    methodId: uuid("method_id").references(() => paymentMethods.id),
    methodLabel: text("method_label").notNull(),
    amount: numeric("amount", { precision: 18, scale: 2 }).notNull(),
    txReference: text("tx_reference").notNull(),
    screenshotUrl: text("screenshot_url").notNull().default(""),
    status: depositStatus("status").notNull().default("pending"),
    adminNote: text("admin_note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  },
  (t) => ({
    userIdx: index("deposits_user_idx").on(t.userId, t.createdAt),
    statusIdx: index("deposits_status_idx").on(t.status, t.createdAt),
  }),
);

// User-owned withdrawal methods. Once used in an approved withdrawal,
// the method is locked and only an admin may modify it.
export const withdrawalMethods = pgTable(
  "withdrawal_methods",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    label: text("label").notNull(), // e.g. "USDT TRC20", "Bank Transfer"
    kind: text("kind").notNull().default("crypto"),
    address: text("address").notNull(), // wallet address / account number
    accountName: text("account_name").notNull().default(""),
    notes: text("notes").notNull().default(""),
    locked: boolean("locked").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    userIdx: index("withdrawal_methods_user_idx").on(t.userId),
  }),
);

export const withdrawals = pgTable(
  "withdrawals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    methodId: uuid("method_id").references(() => withdrawalMethods.id),
    networkId: uuid("network_id").references(() => withdrawalNetworks.id),
    amount: numeric("amount", { precision: 18, scale: 2 }).notNull(),
    fee: numeric("fee", { precision: 18, scale: 4 }).notNull().default("0"),
    netAmount: numeric("net_amount", { precision: 18, scale: 2 }).notNull().default("0"),
    method: text("method").notNull().default(""),
    network: text("network").notNull().default(""),
    destination: text("destination").notNull(),
    status: withdrawalStatus("status").notNull().default("pending"),
    adminNote: text("admin_note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  },
  (t) => ({
    userIdx: index("withdrawals_user_idx").on(t.userId, t.createdAt),
    statusIdx: index("withdrawals_status_idx").on(t.status, t.createdAt),
  }),
);

export const promotions = pgTable("promotions", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  ctaLabel: text("cta_label"),
  accent: text("accent").notNull().default("primary"),
  active: boolean("active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const supportTickets = pgTable(
  "support_tickets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    subject: text("subject").notNull(),
    message: text("message").notNull(),
    reply: text("reply"),
    status: ticketStatus("status").notNull().default("open"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    repliedAt: timestamp("replied_at", { withTimezone: true }),
  },
  (t) => ({
    userIdx: index("tickets_user_idx").on(t.userId, t.createdAt),
    statusIdx: index("tickets_status_idx").on(t.status, t.createdAt),
  }),
);

export const dailyCheckins = pgTable(
  "daily_checkins",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    amount: numeric("amount", { precision: 18, scale: 2 }).notNull(),
    streak: integer("streak").notNull().default(1),
    claimedAt: timestamp("claimed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    userIdx: index("checkins_user_idx").on(t.userId, t.claimedAt),
  }),
);

export const platformSettings = pgTable("platform_settings", {
  id: integer("id").primaryKey().default(1),
  siteName: text("site_name").notNull().default("InvestPro"),
  supportEmail: text("support_email").notNull().default("support@investpro.local"),
  telegramUrl: text("telegram_url").notNull().default(""),
  whatsappUrl: text("whatsapp_url").notNull().default(""),
  dailyCheckinAmount: numeric("daily_checkin_amount", { precision: 18, scale: 2 })
    .notNull()
    .default("0.50"),
  minDeposit: numeric("min_deposit", { precision: 18, scale: 2 }).notNull().default("10"),
  minWithdrawal: numeric("min_withdrawal", { precision: 18, scale: 2 }).notNull().default("10"),
  withdrawalNotice: text("withdrawal_notice").notNull().default(
    "Withdrawals are processed within 24 hours.",
  ),
  depositRules: text("deposit_rules").notNull().default(
    "Send the exact amount, then upload a clear screenshot of your transaction. Approval typically takes 5-30 minutes.",
  ),
  withdrawalRules: text("withdrawal_rules").notNull().default(
    "Withdrawals are reviewed manually. Make sure your withdrawal method details are correct — the first approved withdrawal will lock the method for your security.",
  ),
  referralBonusPercent: numeric("referral_bonus_percent", { precision: 8, scale: 2 })
    .notNull()
    .default("5.00"),
  telegramGroupUrl: text("telegram_group_url").notNull().default(""),
  depositReferralBonusPercent: numeric("deposit_referral_bonus_percent", { precision: 8, scale: 2 }).notNull().default("4.00"),
  referralEnabled: boolean("referral_enabled").notNull().default(true),
  kycRequired: boolean("kyc_required").notNull().default(false),
  withdrawalsEnabled: boolean("withdrawals_enabled").notNull().default(true),
  transfersEnabled: boolean("transfers_enabled").notNull().default(true),
  withdrawalWindowStart: text("withdrawal_window_start").notNull().default(""),
  withdrawalWindowEnd: text("withdrawal_window_end").notNull().default(""),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const referralEvents = pgTable(
  "referral_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    earnerId: text("earner_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    referredUserId: text("referred_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    type: text("type").notNull(), // "deposit_bonus" | "investment_commission"
    amount: numeric("amount", { precision: 18, scale: 2 }).notNull(),
    referenceId: text("reference_id"), // deposit id or investment id that triggered this
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    earnerIdx: index("referral_events_earner_idx").on(t.earnerId, t.createdAt),
  }),
);

export const popups = pgTable("popups", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  message: text("message").notNull(),
  ctaLabel: text("cta_label").notNull().default(""),
  ctaUrl: text("cta_url").notNull().default(""),
  enabled: boolean("enabled").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const withdrawalNetworks = pgTable("withdrawal_networks", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  network: text("network").notNull(),
  enabled: boolean("enabled").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  // Fee config: "fixed" | "percentage" | "hybrid"
  feeType: text("fee_type").notNull().default("fixed"),
  feeValue: numeric("fee_value", { precision: 18, scale: 4 }).notNull().default("0"),
  feeMin: numeric("fee_min", { precision: 18, scale: 4 }),
  feeMax: numeric("fee_max", { precision: 18, scale: 4 }),
  // Per-network withdrawal limits
  minAmount: numeric("min_amount", { precision: 18, scale: 2 }),
  maxAmount: numeric("max_amount", { precision: 18, scale: 2 }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const newsItems = pgTable(
  "news_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    publishedAt: timestamp("published_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    publishedIdx: index("news_items_published_idx").on(t.publishedAt),
  }),
);

export const notificationType = pgEnum("notification_type", [
  "deposit_approved",
  "deposit_rejected",
  "investment_completed",
  "profit_claimed",
  "welcome",
  "kyc_approved",
  "kyc_rejected",
  "transfer_sent",
  "transfer_received",
]);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: notificationType("type").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    read: boolean("read").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    userIdx: index("notifications_user_idx").on(t.userId),
  }),
);

export const kycSubmissions = pgTable(
  "kyc_submissions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    fullName: text("full_name"),
    country: text("country"),
    idType: text("id_type"),
    idNumber: text("id_number"),
    idFrontPath: text("id_front_path").notNull(),
    idBackPath: text("id_back_path").notNull(),
    selfiePath: text("selfie_path").notNull(),
    status: kycStatus("status").notNull().default("pending"),
    rejectionReason: text("rejection_reason"),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    reviewedBy: text("reviewed_by"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    userIdx: index("kyc_submissions_user_idx").on(t.userId, t.createdAt),
    statusIdx: index("kyc_submissions_status_idx").on(t.status, t.createdAt),
  }),
);

export type User = typeof users.$inferSelect;
export type Plan = typeof plans.$inferSelect;
export type Investment = typeof investments.$inferSelect;
export type Transaction = typeof transactions.$inferSelect;
export type PaymentMethod = typeof paymentMethods.$inferSelect;
export type Deposit = typeof deposits.$inferSelect;
export type WithdrawalMethod = typeof withdrawalMethods.$inferSelect;
export type Withdrawal = typeof withdrawals.$inferSelect;
export type Promotion = typeof promotions.$inferSelect;
export type SupportTicket = typeof supportTickets.$inferSelect;
export type DailyCheckin = typeof dailyCheckins.$inferSelect;
export type PlatformSettings = typeof platformSettings.$inferSelect;
export type Notification = typeof notifications.$inferSelect;
export type KycSubmission = typeof kycSubmissions.$inferSelect;
export type WithdrawalNetwork = typeof withdrawalNetworks.$inferSelect;
export type ReferralEvent = typeof referralEvents.$inferSelect;
export type Popup = typeof popups.$inferSelect;
export type NewsItem = typeof newsItems.$inferSelect;
