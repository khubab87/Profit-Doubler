import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, users } from "@workspace/db";
import {
  GetMeResponse,
  SetWithdrawalPasswordBody,
  SetWithdrawalPasswordResponse,
} from "@workspace/api-zod";
import { requireAuth } from "../middlewares/auth";
import { getUserOrThrow, publicUser } from "../lib/wallet";
import {
  hashWithdrawalPassword,
  verifyWithdrawalPassword,
} from "../lib/withdrawalPassword";

const router: IRouter = Router();

router.get("/me", requireAuth, async (req, res): Promise<void> => {
  const u = await getUserOrThrow(req.userId!);
  res.json(GetMeResponse.parse(publicUser(u)));
});

router.post("/me/withdrawal-password", requireAuth, async (req, res): Promise<void> => {
  const parsed = SetWithdrawalPasswordBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { currentPassword, newPassword } = parsed.data;
  if (newPassword.length < 4) {
    res.status(400).json({ error: "Password must be at least 4 characters" });
    return;
  }
  const u = await getUserOrThrow(req.userId!);
  if (u.withdrawalPasswordHash) {
    if (!currentPassword) {
      res.status(400).json({ error: "Current withdrawal password is required" });
      return;
    }
    const ok = await verifyWithdrawalPassword(currentPassword, u.withdrawalPasswordHash);
    if (!ok) {
      res.status(400).json({ error: "Current withdrawal password is incorrect" });
      return;
    }
  }
  const hash = await hashWithdrawalPassword(newPassword);
  await db
    .update(users)
    .set({ withdrawalPasswordHash: hash })
    .where(eq(users.id, req.userId!));
  res.json(SetWithdrawalPasswordResponse.parse({ ok: true }));
});

export default router;
