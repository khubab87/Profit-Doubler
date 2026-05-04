import { Router, type IRouter } from "express";
import { asc, eq } from "drizzle-orm";
import { db, popups, users } from "@workspace/db";
import { requireAuth } from "../middlewares/auth";

const router: IRouter = Router();

router.get("/popups", async (_req, res): Promise<void> => {
  const rows = await db
    .select()
    .from(popups)
    .where(eq(popups.enabled, true))
    .orderBy(asc(popups.sortOrder));
  res.json(
    rows.map((p) => ({
      id: p.id,
      title: p.title,
      message: p.message,
      ctaLabel: p.ctaLabel,
      ctaUrl: p.ctaUrl,
    })),
  );
});

router.post("/me/welcome-seen", requireAuth, async (req, res): Promise<void> => {
  await db
    .update(users)
    .set({ hasSeenWelcome: true })
    .where(eq(users.id, req.userId!));
  res.json({ ok: true });
});

export default router;
