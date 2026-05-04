import { Router, type IRouter } from "express";
import { desc, eq } from "drizzle-orm";
import { db, kycSubmissions } from "@workspace/db";
import { requireAuth } from "../middlewares/auth";
import { z } from "zod/v4";

const router: IRouter = Router();

const KycSubmitBody = z.object({
  fullName: z.string().min(1).max(200).optional(),
  country: z.string().min(1).max(100).optional(),
  idType: z.string().min(1).max(50).optional(),
  idNumber: z.string().min(1).max(100).optional(),
  idFrontPath: z.string().min(1),
  idBackPath: z.string().min(1),
  selfiePath: z.string().min(1),
});

function kycView(row: typeof kycSubmissions.$inferSelect | null) {
  if (!row) {
    return {
      status: "not_submitted" as const,
      id: null,
      fullName: null,
      country: null,
      idType: null,
      idNumber: null,
      idFrontPath: null,
      idBackPath: null,
      selfiePath: null,
      rejectionReason: null,
      submittedAt: null,
      reviewedAt: null,
    };
  }
  return {
    status: row.status as "pending" | "approved" | "rejected",
    id: row.id,
    fullName: row.fullName ?? null,
    country: row.country ?? null,
    idType: row.idType ?? null,
    idNumber: row.idNumber ?? null,
    idFrontPath: row.idFrontPath,
    idBackPath: row.idBackPath,
    selfiePath: row.selfiePath,
    rejectionReason: row.rejectionReason ?? null,
    submittedAt: row.createdAt,
    reviewedAt: row.reviewedAt ?? null,
  };
}

router.get("/kyc/status", requireAuth, async (req, res): Promise<void> => {
  const [latest] = await db
    .select()
    .from(kycSubmissions)
    .where(eq(kycSubmissions.userId, req.userId!))
    .orderBy(desc(kycSubmissions.createdAt))
    .limit(1);
  res.json(kycView(latest ?? null));
});

router.post("/kyc/submit", requireAuth, async (req, res): Promise<void> => {
  const parsed = KycSubmitBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Missing required image paths" });
    return;
  }

  // Check for existing active submission (pending or approved)
  const [existing] = await db
    .select()
    .from(kycSubmissions)
    .where(eq(kycSubmissions.userId, req.userId!))
    .orderBy(desc(kycSubmissions.createdAt))
    .limit(1);

  if (existing && (existing.status === "pending" || existing.status === "approved")) {
    res.status(400).json({
      error:
        existing.status === "approved"
          ? "Your identity is already verified."
          : "You already have a pending KYC submission. Please wait for review.",
    });
    return;
  }

  const [created] = await db
    .insert(kycSubmissions)
    .values({
      userId: req.userId!,
      fullName: parsed.data.fullName ?? null,
      country: parsed.data.country ?? null,
      idType: parsed.data.idType ?? null,
      idNumber: parsed.data.idNumber ?? null,
      idFrontPath: parsed.data.idFrontPath,
      idBackPath: parsed.data.idBackPath,
      selfiePath: parsed.data.selfiePath,
    })
    .returning();

  res.json(kycView(created));
});

export default router;
