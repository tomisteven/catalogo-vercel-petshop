import fs from "node:fs";
import path from "node:path";
import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { put, get, del } from "@vercel/blob";
import seed from "../server/seed/catalog.js";

const USE_BLOB = Boolean(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN);
const ON_VERCEL = Boolean(process.env.VERCEL);
if (ON_VERCEL && !USE_BLOB) {
  console.error("Falta conectar un Vercel Blob store privado (BLOB_STORE_ID).");
}
const STATE_PATH = "poroto/state.json";
const LOCAL_DIR = path.join(process.cwd(), "server", "data", "vercel");
const LOCAL_STATE = path.join(LOCAL_DIR, "state.json");
const LOCAL_IMAGES = path.join(LOCAL_DIR, "images");
if (!USE_BLOB && !ON_VERCEL) fs.mkdirSync(LOCAL_IMAGES, { recursive: true });

const nowIso = () => new Date().toISOString();
const clone = (v) => structuredClone(v);

export const storageKind = () => (USE_BLOB ? "blob" : "local");
export const authRequired = () => Boolean(process.env.APP_PIN);

function seedState() {
  const now = nowIso();
  const products = seed.products.map((p, i) => ({
    id: i + 1,
    code: p.code,
    name: p.name,
    priceCents: p.price_cents,
    inStock: Boolean(p.in_stock),
    categoryId: p.category_id,
    image: p.image,
    sortOrder: p.sort_order,
    active: true,
    updatedAt: now,
  }));
  return {
    version: 1,
    settings: {
      businessName: seed.settings.business_name,
      instagram: seed.settings.instagram,
      whatsapp: seed.settings.whatsapp,
      edition: seed.settings.edition,
      coverTitle: seed.settings.cover_title,
      coverText: seed.settings.cover_text,
      coverBadge: seed.settings.cover_badge,
    },
    categories: seed.categories.map((c) => ({
      id: c.id,
      name: c.name,
      description: c.description,
      sortOrder: c.sort_order,
    })),
    products,
    orders: [],
    counters: { productId: products.length + 1, orderId: 1, itemId: 1 },
    updatedAt: now,
  };
}

export async function readState() {
  if (USE_BLOB) {
    const result = await get(STATE_PATH, { access: "private", useCache: false });
    if (!result || result.statusCode !== 200 || !result.stream) return null;
    const text = await new Response(result.stream).text();
    return { state: JSON.parse(text), etag: result.blob.etag };
  }
  if (!fs.existsSync(LOCAL_STATE)) return null;
  const text = fs.readFileSync(LOCAL_STATE, "utf8");
  return { state: JSON.parse(text), etag: createHash("sha1").update(text).digest("hex") };
}

export async function writeState(state, etag) {
  const text = JSON.stringify(state);
  if (USE_BLOB) {
    const result = await put(STATE_PATH, text, {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: "application/json",
      cacheControlMaxAge: 60,
      ...(etag ? { ifMatch: etag } : {}),
    });
    return { etag: result.etag };
  }
  fs.mkdirSync(LOCAL_DIR, { recursive: true });
  const tmp = LOCAL_STATE + ".tmp";
  fs.writeFileSync(tmp, text, "utf8");
  fs.renameSync(tmp, LOCAL_STATE);
  return { etag: createHash("sha1").update(text).digest("hex") };
}

export async function loadState() {
  if (ON_VERCEL && !USE_BLOB) {
    throw Object.assign(
      new Error("Falta conectar un Vercel Blob store privado. Creá el store y conectalo al proyecto."),
      { status: 503 }
    );
  }
  let current = await readState();
  if (!current) {
    const fresh = seedState();
    try {
      const saved = await writeState(fresh);
      return { state: fresh, etag: saved.etag };
    } catch {
      // another instance seeded first
      current = await readState();
      if (!current) throw new Error("No se pudo inicializar la base.");
      return current;
    }
  }
  if (!current.state.orders) current.state.orders = [];
  if (!current.state.counters) current.state.counters = { productId: 1, orderId: 1, itemId: 1 };
  return current;
}

function isConflict(error) {
  const text = String(error?.name || "") + " " + String(error?.message || "");
  return /precondition|ifmatch|if-match|409/i.test(text);
}

export async function mutateState(fn) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const current = await loadState();
    const draft = clone(current.state);
    const result = await fn(draft);
    draft.updatedAt = nowIso();
    try {
      await writeState(draft, current.etag);
      return result === undefined ? draft : result;
    } catch (error) {
      if (isConflict(error) && attempt < 3) continue;
      throw error;
    }
  }
  throw new Error("No se pudo guardar: intentá de nuevo.");
}

export function mapProduct(p) {
  return {
    id: p.id,
    code: p.code,
    name: p.name,
    priceCents: p.priceCents,
    inStock: Boolean(p.inStock),
    categoryId: p.categoryId,
    image: p.image,
    sortOrder: p.sortOrder,
    updatedAt: p.updatedAt,
  };
}

export function mapOrder(order) {
  const items = (order.items || []).slice().sort((a, b) => (a.sortOrder - b.sortOrder) || (a.id - b.id));
  const totalCents = items.reduce((sum, item) => sum + item.qty * (item.unitPriceCents || 0), 0);
  return {
    id: order.id,
    title: order.title,
    supplier: order.supplier || "",
    status: order.status,
    notes: order.notes || "",
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    itemCount: items.length,
    checkedCount: items.filter((item) => item.checked).length,
    totalCents,
    items: items.map((item) => ({
      id: item.id,
      orderId: order.id,
      productId: item.productId,
      code: item.code,
      name: item.name,
      image: item.image,
      qty: item.qty,
      unitPriceCents: item.unitPriceCents,
      checked: Boolean(item.checked),
      note: item.note || "",
      sortOrder: item.sortOrder,
    })),
  };
}

export function mapOrderSummary(order) {
  const mapped = mapOrder(order);
  const { items, ...summary } = mapped;
  return summary;
}

export function getBootstrap(state) {
  return {
    products: state.products.filter((p) => p.active).map(mapProduct),
    categories: state.categories,
    settings: state.settings,
  };
}

export function nextCode(state) {
  let max = 0;
  for (const p of state.products) {
    const n = parseInt(String(p.code).replace(/\D/g, ""), 10);
    if (Number.isFinite(n) && n > max) max = n;
  }
  return String(max + 1);
}

export function findActiveProduct(state, id) {
  return state.products.find((p) => p.id === Number(id) && p.active);
}

export async function saveImage(base64, contentType) {
  const clean = String(base64 || "").replace(/^data:[^;]+;base64,/, "");
  const buffer = Buffer.from(clean, "base64");
  if (!buffer.length) throw new Error("Imagen vacía");
  if (buffer.length > 3.8 * 1024 * 1024) throw new Error("La imagen es demasiado grande (máx. 3,8 MB).");
  const typeMap = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
  const type = typeMap[contentType] || "jpg";
  const key = `uploads/${Date.now()}-${randomUUID().slice(0, 8)}.${type}`;
  if (USE_BLOB) {
    await put(key, buffer, {
      access: "private",
      addRandomSuffix: false,
      contentType: contentType || `image/${type}`,
    });
  } else {
    fs.writeFileSync(path.join(LOCAL_IMAGES, path.basename(key)), buffer);
  }
  return `/api/image?pathname=${encodeURIComponent(key)}`;
}

export async function readImage(pathname) {
  if (!pathname || !pathname.startsWith("uploads/") || pathname.includes("..")) return null;
  if (USE_BLOB) {
    const result = await get(pathname, { access: "private" });
    if (!result || result.statusCode !== 200 || !result.stream) return null;
    return {
      stream: result.stream,
      contentType: result.blob.contentType || "image/jpeg",
      etag: result.blob.etag,
    };
  }
  const file = path.join(LOCAL_IMAGES, path.basename(pathname));
  if (!fs.existsSync(file)) return null;
  const ext = path.extname(file).slice(1);
  const contentType = ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";
  return { buffer: fs.readFileSync(file), contentType, etag: null };
}

export async function deleteImage(image) {
  if (!image || !image.startsWith("/api/image?pathname=")) return;
  const encoded = image.split("?pathname=")[1];
  const pathname = decodeURIComponent(encoded || "");
  if (!pathname.startsWith("uploads/")) return;
  try {
    if (USE_BLOB) await del(pathname);
    else fs.rmSync(path.join(LOCAL_IMAGES, path.basename(pathname)), { force: true });
  } catch { /* ignore */ }
}

function cookieToken() {
  const secret = process.env.AUTH_SECRET || process.env.APP_PIN || "poroto-local";
  const exp = Date.now() + 30 * 24 * 60 * 60 * 1000;
  const message = `poroto:${exp}:${process.env.APP_PIN || ""}`;
  const sig = createHmac("sha256", secret).update(message).digest("hex");
  return `${exp}.${sig}`;
}

export function isAuthenticated(req) {
  if (!process.env.APP_PIN) return true;
  const cookie = String(req.headers.cookie || "");
  const match = cookie.match(/(?:^|;\s*)poroto_auth=([^;]+)/);
  if (!match) return false;
  const [expRaw, sig] = decodeURIComponent(match[1]).split(".");
  const exp = Number(expRaw);
  if (!Number.isFinite(exp) || exp < Date.now()) return false;
  const secret = process.env.AUTH_SECRET || process.env.APP_PIN;
  const expected = createHmac("sha256", secret).update(`poroto:${exp}:${process.env.APP_PIN || ""}`).digest("hex");
  try {
    return timingSafeEqual(Buffer.from(sig || ""), Buffer.from(expected));
  } catch {
    return false;
  }
}

export function login(req, res, pin) {
  if (!process.env.APP_PIN) return { ok: true };
  if (String(pin || "") !== process.env.APP_PIN) return { ok: false };
  const secure = String(req.headers["x-forwarded-proto"] || "").includes("https");
  const parts = [
    `poroto_auth=${cookieToken()}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${30 * 24 * 60 * 60}`,
    ...(secure ? ["Secure"] : []),
  ];
  res.setHeader("Set-Cookie", parts.join("; "));
  return { ok: true };
}

export function logout(res) {
  res.setHeader("Set-Cookie", "poroto_auth=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0");
}
