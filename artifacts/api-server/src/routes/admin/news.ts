import { Router, type IRouter } from "express";
import { desc, eq } from "drizzle-orm";
import { db, newsItems } from "@workspace/db";
import {
  AdminListNewsResponse,
  AdminCreateNewsItemResponse,
  AdminUpdateNewsItemResponse,
  AdminDeleteNewsItemResponse,
} from "@workspace/api-zod";
import { requireAdmin } from "../../middlewares/auth";

const router: IRouter = Router();

router.get("/admin/news", requireAdmin, async (req, res): Promise<void> => {
  const rows = await db
    .select()
    .from(newsItems)
    .orderBy(desc(newsItems.publishedAt));
  res.json(AdminListNewsResponse.parse(rows));
});

router.post("/admin/news", requireAdmin, async (req, res): Promise<void> => {
  const { title, description, publishedAt } = req.body as {
    title: string;
    description: string;
    publishedAt?: string | null;
  };
  if (!title?.trim() || !description?.trim()) {
    res.status(400).json({ error: "Title and description are required" });
    return;
  }
  const [created] = await db
    .insert(newsItems)
    .values({
      title: title.trim(),
      description: description.trim(),
      publishedAt: publishedAt ? new Date(publishedAt) : new Date(),
    })
    .returning();
  res.json(AdminCreateNewsItemResponse.parse(created));
});

router.patch("/admin/news/:id", requireAdmin, async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const { title, description, publishedAt } = req.body as {
    title?: string;
    description?: string;
    publishedAt?: string | null;
  };
  const setValues: Partial<{ title: string; description: string; publishedAt: Date }> = {};
  if (title !== undefined) setValues.title = title.trim();
  if (description !== undefined) setValues.description = description.trim();
  if (publishedAt !== undefined) setValues.publishedAt = publishedAt ? new Date(publishedAt) : new Date();

  const [updated] = await db
    .update(newsItems)
    .set(setValues)
    .where(eq(newsItems.id, rawId))
    .returning();
  if (!updated) {
    res.status(404).json({ error: "News item not found" });
    return;
  }
  res.json(AdminUpdateNewsItemResponse.parse(updated));
});

router.delete("/admin/news/:id", requireAdmin, async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  await db.delete(newsItems).where(eq(newsItems.id, rawId));
  res.json(AdminDeleteNewsItemResponse.parse({ ok: true }));
});

export default router;
