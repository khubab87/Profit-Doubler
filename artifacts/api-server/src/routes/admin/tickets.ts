import { Router, type IRouter } from "express";
import { desc, eq } from "drizzle-orm";
import { db, supportTickets, users } from "@workspace/db";
import {
  AdminListTicketsResponse,
  AdminUpdateTicketBody,
  AdminUpdateTicketResponse,
} from "@workspace/api-zod";
import { requireAdmin } from "../../middlewares/auth";

const router: IRouter = Router();

router.get("/admin/tickets", requireAdmin, async (_req, res): Promise<void> => {
  const rows = await db
    .select({ t: supportTickets, email: users.email })
    .from(supportTickets)
    .innerJoin(users, eq(users.id, supportTickets.userId))
    .orderBy(desc(supportTickets.createdAt));
  res.json(
    AdminListTicketsResponse.parse(
      rows.map(({ t, email }) => ({
        id: t.id,
        userId: t.userId,
        userEmail: email,
        subject: t.subject,
        message: t.message,
        reply: t.reply,
        status: t.status,
        createdAt: t.createdAt,
        repliedAt: t.repliedAt,
      })),
    ),
  );
});

router.patch("/admin/tickets/:id", requireAdmin, async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  if (!rawId) {
    res.status(400).json({ error: "Missing id" });
    return;
  }
  const parsed = AdminUpdateTicketBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [existing] = await db
    .select()
    .from(supportTickets)
    .where(eq(supportTickets.id, rawId));
  if (!existing) {
    res.status(404).json({ error: "Ticket not found" });
    return;
  }
  const replyText = parsed.data.reply;
  let nextStatus = existing.status;
  if (parsed.data.status === "open" || parsed.data.status === "replied" || parsed.data.status === "closed") {
    nextStatus = parsed.data.status;
  } else if (typeof replyText === "string" && replyText.trim().length > 0) {
    nextStatus = "replied";
  }
  const [updated] = await db
    .update(supportTickets)
    .set({
      reply: replyText ?? existing.reply,
      status: nextStatus,
      repliedAt: replyText ? new Date() : existing.repliedAt,
    })
    .where(eq(supportTickets.id, rawId))
    .returning();
  const [u] = await db.select().from(users).where(eq(users.id, updated.userId));
  res.json(
    AdminUpdateTicketResponse.parse({
      id: updated.id,
      userId: updated.userId,
      userEmail: u?.email ?? "",
      subject: updated.subject,
      message: updated.message,
      reply: updated.reply,
      status: updated.status,
      createdAt: updated.createdAt,
      repliedAt: updated.repliedAt,
    }),
  );
});

export default router;
