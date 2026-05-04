import { Router, type IRouter } from "express";
import { asc, eq } from "drizzle-orm";
import { db, withdrawalNetworks } from "@workspace/db";
import { requireAdmin } from "../../middlewares/auth";

const router: IRouter = Router();

function view(n: typeof withdrawalNetworks.$inferSelect) {
  return {
    id: n.id,
    name: n.name,
    network: n.network,
    enabled: n.enabled,
    sortOrder: n.sortOrder,
    feeType: n.feeType,
    feeValue: parseFloat(n.feeValue ?? "0"),
    feeMin: n.feeMin != null ? parseFloat(n.feeMin) : null,
    feeMax: n.feeMax != null ? parseFloat(n.feeMax) : null,
    minAmount: n.minAmount != null ? parseFloat(n.minAmount) : null,
    maxAmount: n.maxAmount != null ? parseFloat(n.maxAmount) : null,
  };
}

router.get("/admin/withdrawal-networks", requireAdmin, async (_req, res): Promise<void> => {
  const rows = await db
    .select()
    .from(withdrawalNetworks)
    .orderBy(asc(withdrawalNetworks.sortOrder), asc(withdrawalNetworks.createdAt));
  res.json(rows.map(view));
});

router.post("/admin/withdrawal-networks", requireAdmin, async (req, res): Promise<void> => {
  const { name, network, enabled, sortOrder, feeType, feeValue, feeMin, feeMax, minAmount, maxAmount } = req.body as {
    name: string;
    network: string;
    enabled: boolean;
    sortOrder?: number;
    feeType?: string;
    feeValue?: number;
    feeMin?: number | null;
    feeMax?: number | null;
    minAmount?: number | null;
    maxAmount?: number | null;
  };
  if (!name || !network) {
    res.status(400).json({ error: "name and network are required" });
    return;
  }
  const [created] = await db
    .insert(withdrawalNetworks)
    .values({
      name: name.trim(),
      network: network.trim().toUpperCase(),
      enabled: enabled ?? true,
      sortOrder: sortOrder ?? 0,
      feeType: feeType ?? "fixed",
      feeValue: String(feeValue ?? 0),
      feeMin: feeMin != null ? String(feeMin) : null,
      feeMax: feeMax != null ? String(feeMax) : null,
      minAmount: minAmount != null ? String(minAmount) : null,
      maxAmount: maxAmount != null ? String(maxAmount) : null,
    })
    .returning();
  res.json(view(created));
});

router.patch("/admin/withdrawal-networks/:id", requireAdmin, async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  if (!rawId) { res.status(400).json({ error: "Missing id" }); return; }
  const { name, network, enabled, sortOrder, feeType, feeValue, feeMin, feeMax, minAmount, maxAmount } = req.body as Partial<{
    name: string; network: string; enabled: boolean; sortOrder: number;
    feeType: string; feeValue: number; feeMin: number | null; feeMax: number | null;
    minAmount: number | null; maxAmount: number | null;
  }>;
  const updates: Partial<typeof withdrawalNetworks.$inferInsert> = {};
  if (name !== undefined) updates.name = name.trim();
  if (network !== undefined) updates.network = network.trim().toUpperCase();
  if (enabled !== undefined) updates.enabled = enabled;
  if (sortOrder !== undefined) updates.sortOrder = sortOrder;
  if (feeType !== undefined) updates.feeType = feeType;
  if (feeValue !== undefined) updates.feeValue = String(feeValue);
  if ("feeMin" in req.body) updates.feeMin = feeMin != null ? String(feeMin) : null;
  if ("feeMax" in req.body) updates.feeMax = feeMax != null ? String(feeMax) : null;
  if ("minAmount" in req.body) updates.minAmount = minAmount != null ? String(minAmount) : null;
  if ("maxAmount" in req.body) updates.maxAmount = maxAmount != null ? String(maxAmount) : null;
  const [updated] = await db
    .update(withdrawalNetworks)
    .set(updates)
    .where(eq(withdrawalNetworks.id, rawId))
    .returning();
  if (!updated) { res.status(404).json({ error: "Network not found" }); return; }
  res.json(view(updated));
});

router.delete("/admin/withdrawal-networks/:id", requireAdmin, async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  if (!rawId) { res.status(400).json({ error: "Missing id" }); return; }
  const deleted = await db
    .delete(withdrawalNetworks)
    .where(eq(withdrawalNetworks.id, rawId))
    .returning();
  if (!deleted.length) { res.status(404).json({ error: "Network not found" }); return; }
  res.json({ success: true });
});

export default router;
