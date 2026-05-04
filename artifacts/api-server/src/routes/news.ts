import { Router, type IRouter } from "express";
import { desc, eq } from "drizzle-orm";
import { db, newsItems } from "@workspace/db";
import { ListNewsResponse, GetNewsItemResponse } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/news", async (req, res): Promise<void> => {
  const rows = await db
    .select()
    .from(newsItems)
    .orderBy(desc(newsItems.publishedAt));
  res.json(ListNewsResponse.parse(rows));
});

router.get("/news/:id", async (req, res): Promise<void> => {
  const { id } = req.params;
  const [row] = await db.select().from(newsItems).where(eq(newsItems.id, id));
  if (!row) {
    res.status(404).json({ error: "News item not found" });
    return;
  }
  res.json(GetNewsItemResponse.parse(row));
});

export default router;
