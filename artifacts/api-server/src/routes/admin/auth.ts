import { Router, type IRouter } from "express";
import {
  AdminLoginBody,
  AdminLoginResponse,
  AdminLogoutResponse,
  GetAdminSessionResponse,
} from "@workspace/api-zod";
import {
  clearAdminCookie,
  issueAdminCookie,
  readAdminCookie,
} from "../../middlewares/auth";

const router: IRouter = Router();

router.post("/admin/login", async (req, res): Promise<void> => {
  const parsed = AdminLoginBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const expectedUser = process.env.ADMIN_USERNAME;
  const expectedPass = process.env.ADMIN_PASSWORD;
  if (!expectedUser || !expectedPass) {
    res.status(500).json({ error: "Admin credentials not configured" });
    return;
  }
  if (
    parsed.data.username !== expectedUser ||
    parsed.data.password !== expectedPass
  ) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }
  issueAdminCookie(res, parsed.data.username);
  res.json(
    AdminLoginResponse.parse({
      authenticated: true,
      username: parsed.data.username,
    }),
  );
});

router.post("/admin/logout", async (_req, res): Promise<void> => {
  clearAdminCookie(res);
  res.json(AdminLogoutResponse.parse({ ok: true }));
});

router.get("/admin/me", async (req, res): Promise<void> => {
  const username = readAdminCookie(req);
  res.json(
    GetAdminSessionResponse.parse({
      authenticated: !!username,
      username: username ?? null,
    }),
  );
});

export default router;
