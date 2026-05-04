import { Router, type IRouter } from "express";
import { and, desc, eq } from "drizzle-orm";
import { db, notifications } from "@workspace/db";
import { requireAuth } from "../middlewares/auth";

const router: IRouter = Router();

router.get("/notifications", requireAuth, async (req, res): Promise<void> => {
  const rows = await db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, req.userId!))
    .orderBy(desc(notifications.createdAt))
    .limit(50);

  res.json(
    rows.map((r) => ({
      id: r.id,
      type: r.type,
      title: r.title,
      body: r.body,
      read: r.read,
      createdAt: r.createdAt,
    })),
  );
});

router.patch("/notifications/read-all", requireAuth, async (req, res): Promise<void> => {
  await db
    .update(notifications)
    .set({ read: true })
    .where(
      and(
        eq(notifications.userId, req.userId!),
        eq(notifications.read, false),
      ),
    );
  res.json({ ok: true });
});

router.patch("/notifications/:id/read", requireAuth, async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  if (!rawId) {
    res.status(400).json({ error: "Missing id" });
    return;
  }
  await db
    .update(notifications)
    .set({ read: true })
    .where(
      and(
        eq(notifications.id, rawId),
        eq(notifications.userId, req.userId!),
      ),
    );
  res.json({ ok: true });
});

export default router;
