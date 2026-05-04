import { Router, type IRouter } from "express";
import { asc, eq } from "drizzle-orm";
import { db, popups } from "@workspace/db";
import { requireAdmin } from "../../middlewares/auth";
import { z } from "zod";

const router: IRouter = Router();

const PopupBody = z.object({
  title: z.string().min(1).optional(),
  message: z.string().min(1).optional(),
  ctaLabel: z.string().optional(),
  ctaUrl: z.string().optional(),
  enabled: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
});

function view(p: typeof popups.$inferSelect) {
  return {
    id: p.id,
    title: p.title,
    message: p.message,
    ctaLabel: p.ctaLabel,
    ctaUrl: p.ctaUrl,
    enabled: p.enabled,
    sortOrder: p.sortOrder,
    createdAt: p.createdAt,
  };
}

router.get("/admin/popups", requireAdmin, async (_req, res): Promise<void> => {
  const rows = await db.select().from(popups).orderBy(asc(popups.sortOrder));
  res.json(rows.map(view));
});

router.post("/admin/popups", requireAdmin, async (req, res): Promise<void> => {
  const parsed = PopupBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const { title, message, ctaLabel = "", ctaUrl = "", enabled = true, sortOrder = 0 } = parsed.data;
  if (!title || !message) { res.status(400).json({ error: "title and message are required" }); return; }
  const [created] = await db.insert(popups).values({ title, message, ctaLabel, ctaUrl, enabled, sortOrder }).returning();
  res.json(view(created));
});

router.patch("/admin/popups/:id", requireAdmin, async (req, res): Promise<void> => {
  const { id } = req.params;
  const parsed = PopupBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const updates: Record<string, unknown> = {};
  if (parsed.data.title !== undefined) updates.title = parsed.data.title;
  if (parsed.data.message !== undefined) updates.message = parsed.data.message;
  if (parsed.data.ctaLabel !== undefined) updates.ctaLabel = parsed.data.ctaLabel;
  if (parsed.data.ctaUrl !== undefined) updates.ctaUrl = parsed.data.ctaUrl;
  if (parsed.data.enabled !== undefined) updates.enabled = parsed.data.enabled;
  if (parsed.data.sortOrder !== undefined) updates.sortOrder = parsed.data.sortOrder;
  const [updated] = await db.update(popups).set(updates).where(eq(popups.id, id as string)).returning();
  if (!updated) { res.status(404).json({ error: "Popup not found" }); return; }
  res.json(view(updated));
});

router.delete("/admin/popups/:id", requireAdmin, async (req, res): Promise<void> => {
  const { id } = req.params;
  await db.delete(popups).where(eq(popups.id, id as string));
  res.json({ ok: true });
});

export default router;
