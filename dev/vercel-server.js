import express from "express";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import handler from "../api/[...path].js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");
const PORT = Number(process.env.PORT || 3100);

const app = express();
app.use(express.json({ limit: "6mb" }));
app.use(express.urlencoded({ extended: true }));

app.all("/api/*", async (req, res) => {
  const segments = req.path.replace(/^\/api\/?/, "").split("/").filter(Boolean);
  req.query = { ...req.query, path: segments };
  try {
    await handler(req, res);
  } catch (error) {
    console.error(error);
    if (!res.headersSent) res.status(500).json({ error: error.message });
  }
});

app.use(express.static(path.join(ROOT, "public")));
app.use(express.static(path.join(ROOT, "dist")));
app.get("*", (_req, res) => res.sendFile(path.join(ROOT, "dist", "index.html")));

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Vercel-local en http://localhost:${PORT}`);
});
