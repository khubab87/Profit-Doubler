import { db, platformSettings } from "@workspace/db";
import { eq } from "drizzle-orm";

export type SettingsRow = typeof platformSettings.$inferSelect;

export async function getSettings(): Promise<SettingsRow> {
  const [row] = await db
    .select()
    .from(platformSettings)
    .where(eq(platformSettings.id, 1));
  if (row) return row;
  const [created] = await db
    .insert(platformSettings)
    .values({ id: 1 })
    .onConflictDoNothing()
    .returning();
  if (created) return created;
  const [again] = await db
    .select()
    .from(platformSettings)
    .where(eq(platformSettings.id, 1));
  return again;
}
