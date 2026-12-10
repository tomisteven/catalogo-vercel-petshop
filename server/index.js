import express from "express";
import multer from "multer";
import path from "node:path";
import fs from "node:fs";
import os from "node:os";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import {
  db, now, getSettings, getCategories, getActiveProducts, getProduct,
} from "./db.js";
import { generateCatalogPdf } from "./pdf.js";
import { UPLOADS_DIR, PDFS_DIR } from "./paths.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");
const PUBLIC = path.join(ROOT, "public");
const DIST = path.join(ROOT, "dist");
const UPLOADS = UPLOADS_DIR;
const PDFS = PDFS_DIR;
const PUBLIC_BASE = (process.env.PUBLIC_BASE_URL || process.env.RENDER_EXTERNAL_URL || "").replace(/\/$/, "");

const PORT = Number(process.env.PORT || 3001);
const HOST = process.env.HOST || "0.0.0.0";

const app = express();
const CORS_ORIGIN = (process.env.CORS_ORIGIN || "*").replace(/\/$/, "");
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", CORS_ORIGIN);
  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,DELETE,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});
app.use(express.json({ limit: "4mb" }));
app.use(express.urlencoded({ extended: true }));

const assetUrl = (url) => (url && url.startsWith("/") && PUBLIC_BASE ? PUBLIC_BASE + url : url);

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOADS),
    filename: (_req, file, cb) => {
      const map = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp" };
      cb(null, `${Date.now()}-${randomUUID().slice(0, 8)}${map[file.mimetype] || ".jpg"}`);
    },
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) cb(null, true);
    else cb(new Error("Formato de imagen no permitido (usá JPG, PNG o WEBP)."));
  },
});

const mapProduct = (p) => p && ({
  id: p.id,
  code: p.code,
  name: p.name,
  priceCents: p.price_cents,
  inStock: !!p.in_stock,
  categoryId: p.category_id,
  image: assetUrl(p.image),
  sortOrder: p.sort_order,
  updatedAt: p.updated_at,
});

const mapCategory = (c) => ({
  id: c.id, name: c.name, description: c.description, sortOrder: c.sort_order,
});

const mapSettings = (s) => ({
  businessName: s.business_name,
  instagram: s.instagram,
  whatsapp: s.whatsapp,
  edition: s.edition,
  coverTitle: s.cover_title,
  coverText: s.cover_text,
  coverBadge: s.cover_badge,
});

const mapItem = (i) => ({
  id: i.id,
  orderId: i.order_id,
  productId: i.product_id,
  code: i.code,
  name: i.name,
  image: assetUrl(i.image),
  qty: i.qty,
  unitPriceCents: i.unit_price_cents,
  checked: !!i.checked,
  note: i.note,
  sortOrder: i.sort_order,
});

function getOrder(id) {
  const o = db.prepare("SELECT * FROM orders WHERE id=?").get(id);
  if (!o) return null;
  const items = db.prepare("SELECT * FROM order_items WHERE order_id=? ORDER BY sort_order ASC, id ASC").all(id);
  const total = items.reduce((a, i) => a + i.qty * (i.unit_price_cents || 0), 0);
  return {
    id: o.id,
    title: o.title,
    supplier: o.supplier,
    status: o.status,
    notes: o.notes,
    createdAt: o.created_at,
    updatedAt: o.updated_at,
    totalCents: total,
    checkedCount: items.filter((i) => i.checked).length,
    itemCount: items.length,
    items: items.map(mapItem),
  };
}

// ---------- bootstrap ----------
app.get("/api/bootstrap", (_req, res) => {
  const products = getActiveProducts().map(mapProduct);
  const categories = getCategories().map(mapCategory);
  const settings = mapSettings(getSettings());
  res.json({ products, categories, settings });
});

app.get("/api/health", (_req, res) => res.json({ ok: true }));

// ---------- products ----------
app.patch("/api/products/:id", (req, res) => {
  const id = Number(req.params.id);
  const current = getProduct(id);
  if (!current) return res.status(404).json({ error: "Producto no encontrado" });

  const b = req.body || {};
  const fields = [];
  const values = {};
  if (typeof b.name === "string" && b.name.trim()) { fields.push("name=@name"); values.name = b.name.trim(); }
  if (typeof b.code === "string" && b.code.trim()) { fields.push("code=@code"); values.code = b.code.trim(); }
  if ("priceCents" in b) {
    fields.push("price_cents=@price");
    values.price = b.priceCents === null || b.priceCents === "" ? null : Math.max(0, Math.round(Number(b.priceCents)));
  }
  if ("inStock" in b) { fields.push("in_stock=@stock"); values.stock = b.inStock ? 1 : 0; }
  if ("categoryId" in b && Number.isFinite(Number(b.categoryId))) {
    fields.push("category_id=@cat"); values.cat = Number(b.categoryId);
  }
  if (!fields.length) return res.status(400).json({ error: "Sin cambios" });
  fields.push("updated_at=@updated");
  values.updated = now();
  values.id = id;
  db.prepare(`UPDATE products SET ${fields.join(", ")} WHERE id=@id`).run(values);
  res.json(mapProduct(getProduct(id)));
});

function nextCode() {
  const rows = db.prepare("SELECT code FROM products WHERE active=1").all();
  let max = 0;
  for (const r of rows) {
    const n = parseInt(String(r.code).replace(/\D/g, ""), 10);
    if (Number.isFinite(n) && n > max) max = n;
  }
  return String(max + 1);
}

app.post("/api/products", upload.single("image"), (req, res) => {
  const b = req.body || {};
  const name = String(b.name || "").trim();
  if (!name) return res.status(400).json({ error: "El nombre es obligatorio" });
  const categories = getCategories();
  const categoryId = Number(b.categoryId) || categories[0]?.id || 1;
  const code = String(b.code || "").trim() || nextCode();
  const priceCents = b.priceCents === "" || b.priceCents == null ? null : Math.max(0, Math.round(Number(b.priceCents)));
  const inStock = b.inStock === "false" || b.inStock === false ? 0 : 1;
  const maxSort = db.prepare("SELECT COALESCE(MAX(sort_order),0) AS m FROM products").get().m;
  const image = req.file ? `/uploads/${req.file.filename}` : null;
  const t = now();
  const info = db.prepare(`
    INSERT INTO products (code, name, price_cents, in_stock, category_id, image, sort_order, active, created_at, updated_at)
    VALUES (?,?,?,?,?,?,?,1,?,?)
  `).run(code, name, priceCents, inStock, categoryId, image, maxSort + 1, t, t);
  res.status(201).json(mapProduct(getProduct(info.lastInsertRowid)));
});

app.post("/api/products/:id/image", upload.single("image"), (req, res) => {
  const id = Number(req.params.id);
  const current = getProduct(id);
  if (!current) return res.status(404).json({ error: "Producto no encontrado" });
  if (!req.file) return res.status(400).json({ error: "Adjuntá una imagen" });
  if (current.image && current.image.startsWith("/uploads/")) {
    const old = path.join(UPLOADS, path.basename(current.image));
    fs.rm(old, { force: true }, () => {});
  }
  const image = `/uploads/${req.file.filename}`;
  db.prepare("UPDATE products SET image=?, updated_at=? WHERE id=?").run(image, now(), id);
  res.json(mapProduct(getProduct(id)));
});

app.delete("/api/products/:id", (req, res) => {
  const id = Number(req.params.id);
  const current = getProduct(id);
  if (current?.image && current.image.startsWith("/uploads/")) {
    fs.rm(path.join(UPLOADS, path.basename(current.image)), { force: true }, () => {});
  }
  db.prepare("UPDATE products SET active=0, updated_at=? WHERE id=?").run(now(), id);
  res.json({ ok: true });
});

// ---------- orders ----------
app.get("/api/orders", (_req, res) => {
  const rows = db.prepare(`
    SELECT o.*,
      (SELECT COUNT(*) FROM order_items i WHERE i.order_id=o.id) AS item_count,
      (SELECT COUNT(*) FROM order_items i WHERE i.order_id=o.id AND i.checked=1) AS checked_count,
      (SELECT COALESCE(SUM(i.qty * COALESCE(i.unit_price_cents, 0)), 0) FROM order_items i WHERE i.order_id=o.id) AS total_cents
    FROM orders o ORDER BY o.updated_at DESC, o.id DESC
  `).all();
  res.json(rows.map((o) => ({
    id: o.id, title: o.title, supplier: o.supplier, status: o.status, notes: o.notes,
    createdAt: o.created_at, updatedAt: o.updated_at, itemCount: o.item_count,
    checkedCount: o.checked_count, totalCents: o.total_cents,
  })));
});

app.post("/api/orders", (req, res) => {
  const title = String(req.body?.title || "").trim();
  if (!title) return res.status(400).json({ error: "Ponele un nombre al pedido" });
  const supplier = String(req.body?.supplier || "").trim();
  const notes = String(req.body?.notes || "").trim();
  const t = now();
  const info = db.prepare("INSERT INTO orders (title, supplier, status, notes, created_at, updated_at) VALUES (?,?,'draft',?,?,?)")
    .run(title, supplier, notes, t, t);
  res.status(201).json(getOrder(info.lastInsertRowid));
});

app.get("/api/orders/:id", (req, res) => {
  const order = getOrder(Number(req.params.id));
  if (!order) return res.status(404).json({ error: "Pedido no encontrado" });
  res.json(order);
});

app.patch("/api/orders/:id", (req, res) => {
  const id = Number(req.params.id);
  const current = db.prepare("SELECT * FROM orders WHERE id=?").get(id);
  if (!current) return res.status(404).json({ error: "Pedido no encontrado" });
  const b = req.body || {};
  const fields = [];
  const values = { id };
  if (typeof b.title === "string" && b.title.trim()) { fields.push("title=@title"); values.title = b.title.trim(); }
  if (typeof b.supplier === "string") { fields.push("supplier=@supplier"); values.supplier = b.supplier.trim(); }
  if (typeof b.notes === "string") { fields.push("notes=@notes"); values.notes = b.notes; }
  if (["draft", "ready", "bought", "received"].includes(b.status)) { fields.push("status=@status"); values.status = b.status; }
  if (!fields.length) return res.status(400).json({ error: "Sin cambios" });
  fields.push("updated_at=@updated");
  values.updated = now();
  db.prepare(`UPDATE orders SET ${fields.join(", ")} WHERE id=@id`).run(values);
  res.json(getOrder(id));
});

app.delete("/api/orders/:id", (req, res) => {
  db.prepare("DELETE FROM orders WHERE id=?").run(Number(req.params.id));
  res.json({ ok: true });
});

app.post("/api/orders/:id/items", (req, res) => {
  const orderId = Number(req.params.id);
  const order = db.prepare("SELECT * FROM orders WHERE id=?").get(orderId);
  if (!order) return res.status(404).json({ error: "Pedido no encontrado" });
  const product = getProduct(Number(req.body?.productId));
  if (!product) return res.status(404).json({ error: "Producto no encontrado" });
  const qty = Math.max(1, Number(req.body?.qty) || 1);
  const existing = db.prepare("SELECT * FROM order_items WHERE order_id=? AND product_id=?").get(orderId, product.id);
  if (existing) {
    db.prepare("UPDATE order_items SET qty=qty+? WHERE id=?").run(qty, existing.id);
  } else {
    const maxSort = db.prepare("SELECT COALESCE(MAX(sort_order),0) AS m FROM order_items WHERE order_id=?").get(orderId).m;
    db.prepare(`
      INSERT INTO order_items (order_id, product_id, code, name, image, qty, unit_price_cents, checked, note, sort_order)
      VALUES (?,?,?,?,?,?,?,0,'',?)
    `).run(orderId, product.id, product.code, product.name, product.image, qty, product.price_cents, maxSort + 1);
  }
  db.prepare("UPDATE orders SET updated_at=? WHERE id=?").run(now(), orderId);
  res.status(201).json(getOrder(orderId));
});

app.patch("/api/orders/:orderId/items/:itemId", (req, res) => {
  const orderId = Number(req.params.orderId);
  const itemId = Number(req.params.itemId);
  const item = db.prepare("SELECT * FROM order_items WHERE id=? AND order_id=?").get(itemId, orderId);
  if (!item) return res.status(404).json({ error: "Ítem no encontrado" });
  const b = req.body || {};
  const fields = [];
  const values = { id: itemId };
  if ("qty" in b) { fields.push("qty=@qty"); values.qty = Math.max(1, Math.round(Number(b.qty) || 1)); }
  if ("checked" in b) { fields.push("checked=@checked"); values.checked = b.checked ? 1 : 0; }
  if ("note" in b) { fields.push("note=@note"); values.note = String(b.note || ""); }
  if ("unitPriceCents" in b) {
    fields.push("unit_price_cents=@price");
    values.price = b.unitPriceCents === null || b.unitPriceCents === "" ? null : Math.max(0, Math.round(Number(b.unitPriceCents)));
  }
  if (fields.length) db.prepare(`UPDATE order_items SET ${fields.join(", ")} WHERE id=@id`).run(values);
  db.prepare("UPDATE orders SET updated_at=? WHERE id=?").run(now(), orderId);
  res.json(getOrder(orderId));
});

app.delete("/api/orders/:orderId/items/:itemId", (req, res) => {
  const orderId = Number(req.params.orderId);
  db.prepare("DELETE FROM order_items WHERE id=? AND order_id=?").run(Number(req.params.itemId), orderId);
  db.prepare("UPDATE orders SET updated_at=? WHERE id=?").run(now(), orderId);
  res.json(getOrder(orderId));
});

// ---------- settings ----------
app.patch("/api/settings", (req, res) => {
  const b = req.body || {};
  const fields = [];
  const values = {};
  const map = {
    businessName: "business_name", instagram: "instagram", whatsapp: "whatsapp",
    edition: "edition", coverTitle: "cover_title", coverText: "cover_text", coverBadge: "cover_badge",
  };
  for (const [k, col] of Object.entries(map)) {
    if (typeof b[k] === "string") { fields.push(`${col}=@${k}`); values[k] = b[k].trim(); }
  }
  if (!fields.length) return res.status(400).json({ error: "Sin cambios" });
  db.prepare(`UPDATE settings SET ${fields.join(", ")} WHERE id=1`).run(values);
  res.json(mapSettings(getSettings()));
});

// ---------- PDF ----------
let pdfRunning = false;
app.post("/api/pdf", async (req, res) => {
  if (pdfRunning) return res.status(409).json({ error: "Ya se está generando un PDF. Esperá unos segundos." });
  pdfRunning = true;
  try {
    const includeOutOfStock = req.body?.includeOutOfStock !== false;
    const settings = mapSettings(getSettings());
    const categories = getCategories().map(mapCategory);
    const products = getActiveProducts().map((row) => {
      const p = mapProduct(row);
      return { ...p, image: row.image }; // local paths so Chrome can load them server-side
    }).filter((p) => p.image);
    const file = await generateCatalogPdf({
      settings, categories, products, includeOutOfStock,
      baseUrl: `http://127.0.0.1:${PORT}/`,
    });
    // keep the PDF folder tidy: last 8 catalogs
    const pdfs = fs.readdirSync(PDFS)
      .filter((f) => f.toLowerCase().endsWith(".pdf"))
      .map((f) => ({ f, t: fs.statSync(path.join(PDFS, f)).mtimeMs }))
      .sort((a, b) => b.t - a.t);
    for (const old of pdfs.slice(8)) fs.rmSync(path.join(PDFS, old.f), { force: true });
    res.json({ url: assetUrl(`/pdfs/${file}`), name: file });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message || "No se pudo generar el PDF" });
  } finally {
    pdfRunning = false;
  }
});

app.get("/api/pdfs", (_req, res) => {
  const files = fs.readdirSync(PDFS)
    .filter((f) => f.toLowerCase().endsWith(".pdf"))
    .map((f) => {
      const st = fs.statSync(path.join(PDFS, f));
      return { name: f, url: assetUrl(`/pdfs/${f}`), size: st.size, createdAt: st.mtime.toISOString() };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json(files);
});

// ---------- backup ----------
app.get("/api/backup", (_req, res) => {
  const data = {
    exportedAt: now(),
    settings: mapSettings(getSettings()),
    categories: getCategories().map(mapCategory),
    products: db.prepare("SELECT * FROM products ORDER BY id").all().map(mapProduct),
    orders: db.prepare("SELECT id FROM orders ORDER BY id").all().map((r) => getOrder(r.id)),
  };
  res.setHeader("Content-Disposition", `attachment; filename="poroto-backup-${new Date().toISOString().slice(0, 10)}.json"`);
  res.json(data);
});

// ---------- static ----------
app.use("/fonts", express.static(path.join(PUBLIC, "fonts"), {
  setHeaders: (res) => res.setHeader("Access-Control-Allow-Origin", "*"),
}));
app.use("/uploads", express.static(UPLOADS, { maxAge: "7d" }));
app.use("/pdfs", express.static(PDFS));
app.use(express.static(PUBLIC));
if (fs.existsSync(DIST)) {
  app.use(express.static(DIST));
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api/")) return next();
    res.sendFile(path.join(DIST, "index.html"));
  });
}

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: err.message || "Error del servidor" });
});

app.listen(PORT, HOST, () => {
  console.log(`\nPoroto Mayorista escuchando en http://localhost:${PORT}`);
  const nets = os.networkInterfaces();
  for (const list of Object.values(nets)) {
    for (const net of list || []) {
      if (net.family === "IPv4" && !net.internal) {
        console.log(`  En tu red: http://${net.address}:${PORT}`);
      }
    }
  }
});
