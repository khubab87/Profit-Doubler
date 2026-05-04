import { Router, type IRouter } from "express";
import multer from "multer";
import path from "path";
import { randomUUID } from "crypto";
import { mkdirSync } from "fs";
import { requireAuth } from "../middlewares/auth";

const router: IRouter = Router();

const uploadsDir = path.resolve(process.cwd(), "uploads");
try { mkdirSync(uploadsDir, { recursive: true }); } catch { /* ignore */ }

const ALLOWED_TYPES = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase().replace(/[^.a-z0-9]/g, "") || ".jpg";
    cb(null, `${randomUUID()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_TYPES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Only JPEG, PNG and WebP images are allowed"));
    }
  },
});

router.post("/upload", requireAuth, (req, res, next) => {
  const contentType = req.headers["content-type"] ?? "";

  if (contentType.includes("multipart/form-data")) {
    upload.single("file")(req, res, (err) => {
      if (err instanceof multer.MulterError) {
        res.status(400).json({ error: err.code === "LIMIT_FILE_SIZE" ? "File too large (max 10 MB)" : err.message });
        return;
      }
      if (err) {
        res.status(400).json({ error: err.message });
        return;
      }
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: "No file uploaded" });
        return;
      }
      res.json({ url: `/api/uploads/${file.filename}` });
    });
  } else {
    // Legacy base64 JSON fallback
    const { data, name } = req.body as { data?: string; name?: string };
    if (!data || typeof data !== "string") {
      res.status(400).json({ error: "Missing file data" });
      return;
    }
    const matches = data.match(/^data:([^;]+);base64,(.+)$/);
    if (!matches) {
      res.status(400).json({ error: "Invalid base64 data URI" });
      return;
    }
    const mimeType = matches[1].toLowerCase();
    if (!ALLOWED_TYPES.has(mimeType) && !mimeType.startsWith("image/")) {
      res.status(400).json({ error: "Only image files are allowed" });
      return;
    }
    import("fs/promises").then(({ writeFile }) => {
      const ext = (name ?? "file").split(".").pop()?.toLowerCase()?.replace(/[^a-z0-9]/g, "") ?? "jpg";
      const safeName = `${randomUUID()}.${ext}`;
      const buffer = Buffer.from(matches[2], "base64");
      if (buffer.length > 10 * 1024 * 1024) {
        res.status(400).json({ error: "File too large (max 10 MB)" });
        return;
      }
      writeFile(path.join(uploadsDir, safeName), buffer).then(() => {
        res.json({ url: `/api/uploads/${safeName}` });
      }).catch(() => {
        res.status(500).json({ error: "Upload failed" });
      });
    }).catch(next);
  }
});

export default router;
