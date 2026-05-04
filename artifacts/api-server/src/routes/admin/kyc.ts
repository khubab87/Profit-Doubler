import { Router, type IRouter } from "express";
import { desc, eq } from "drizzle-orm";
import { db, kycSubmissions, users } from "@workspace/db";
import { requireAdmin } from "../../middlewares/auth";
import { createNotification } from "../../lib/notify";
import { z } from "zod";

const router: IRouter = Router();

const RejectBody = z.object({
  reason: z.string().min(1),
});

function adminKycView(
  row: typeof kycSubmissions.$inferSelect,
  user: { email: string; displayId: string },
) {
  return {
    id: row.id,
    userId: row.userId,
    userEmail: user.email,
    userDisplayId: user.displayId,
    idFrontPath: row.idFrontPath,
    idBackPath: row.idBackPath,
    selfiePath: row.selfiePath,
    status: row.status,
    rejectionReason: row.rejectionReason ?? null,
    submittedAt: row.createdAt,
    reviewedAt: row.reviewedAt ?? null,
  };
}

router.get("/admin/kyc", requireAdmin, async (_req, res): Promise<void> => {
  const rows = await db
    .select({
      kyc: kycSubmissions,
      email: users.email,
      displayId: users.displayId,
    })
    .from(kycSubmissions)
    .innerJoin(users, eq(users.id, kycSubmissions.userId))
    .orderBy(desc(kycSubmissions.createdAt));

  res.json(
    rows.map(({ kyc, email, displayId }) =>
      adminKycView(kyc, { email, displayId }),
    ),
  );
});

router.post(
  "/admin/kyc/:id/approve",
  requireAdmin,
  async (req, res): Promise<void> => {
    const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    if (!rawId) {
      res.status(400).json({ error: "Missing id" });
      return;
    }

    const [existing] = await db
      .select()
      .from(kycSubmissions)
      .where(eq(kycSubmissions.id, rawId));

    if (!existing) {
      res.status(404).json({ error: "KYC submission not found" });
      return;
    }
    if (existing.status === "approved") {
      res.status(400).json({ error: "Already approved" });
      return;
    }

    const [updated] = await db
      .update(kycSubmissions)
      .set({ status: "approved", reviewedAt: new Date(), updatedAt: new Date() })
      .where(eq(kycSubmissions.id, rawId))
      .returning();

    const [user] = await db
      .select({ email: users.email, displayId: users.displayId })
      .from(users)
      .where(eq(users.id, updated.userId));

    void createNotification({
      userId: updated.userId,
      type: "kyc_approved",
      title: "✅ KYC Verified",
      body: "Your identity has been successfully verified. You can now withdraw funds without restrictions.",
    });

    res.json(adminKycView(updated, user ?? { email: "", displayId: "" }));
  },
);

router.post(
  "/admin/kyc/:id/reject",
  requireAdmin,
  async (req, res): Promise<void> => {
    const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    if (!rawId) {
      res.status(400).json({ error: "Missing id" });
      return;
    }

    const parsed = RejectBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Rejection reason is required" });
      return;
    }

    const [existing] = await db
      .select()
      .from(kycSubmissions)
      .where(eq(kycSubmissions.id, rawId));

    if (!existing) {
      res.status(404).json({ error: "KYC submission not found" });
      return;
    }

    const [updated] = await db
      .update(kycSubmissions)
      .set({
        status: "rejected",
        rejectionReason: parsed.data.reason,
        reviewedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(kycSubmissions.id, rawId))
      .returning();

    const [user] = await db
      .select({ email: users.email, displayId: users.displayId })
      .from(users)
      .where(eq(users.id, updated.userId));

    void createNotification({
      userId: updated.userId,
      type: "kyc_rejected",
      title: "❌ KYC Not Approved",
      body: `Your identity verification was not approved. Reason: ${parsed.data.reason}. Please re-submit with clearer documents.`,
    });

    res.json(adminKycView(updated, user ?? { email: "", displayId: "" }));
  },
);

export default router;
