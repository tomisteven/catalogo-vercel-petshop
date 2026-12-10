import { Readable } from "node:stream";
import {
  loadState, mutateState, mapProduct, mapOrder, mapOrderSummary, getBootstrap,
  nextCode, findActiveProduct, saveImage, readImage, deleteImage,
  isAuthenticated, authRequired, storageKind, login as doLogin, logout as doLogout,
} from "../lib/vercelStore.js";

const nowIso = () => new Date().toISOString();

async function parseBody(req) {
  if (req.body) {
    if (Buffer.isBuffer(req.body)) {
      try { return JSON.parse(req.body.toString("utf8")); } catch { return {}; }
    }
    if (typeof req.body === "string") {
      try { return JSON.parse(req.body); } catch { return {}; }
    }
    return req.body;
  }
  if (req.method === "GET" || req.method === "HEAD") return {};
  try {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const text = Buffer.concat(chunks).toString("utf8");
    return text ? JSON.parse(text) : {};
  } catch {
    return {};
  }
}

function send(res, status, data, headers = {}) {
  res.statusCode = status;
  for (const [key, value] of Object.entries(headers)) res.setHeader(key, value);
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(data));
}

function orderById(state, id) {
  return state.orders.find((o) => o.id === Number(id));
}

export default async function handler(req, res) {
  const raw = req.query?.path;
  const parts = (Array.isArray(raw) ? raw : raw ? [raw] : []).filter(Boolean);
  const method = String(req.method || "GET").toUpperCase();
  const body = await parseBody(req);

  try {
    if (parts[0] === "health") {
      return send(res, 200, {
        ok: true,
        storage: storageKind(),
        authRequired: authRequired(),
        vercel: Boolean(process.env.VERCEL),
        blobStoreId: Boolean(process.env.BLOB_STORE_ID),
        blobToken: Boolean(process.env.BLOB_READ_WRITE_TOKEN),
      });
    }
    if (parts[0] === "login" && method === "POST") {
      const result = doLogin(req, res, body.pin);
      if (!result.ok) return send(res, 401, { error: "PIN incorrecto" });
      return send(res, 200, { ok: true });
    }
    if (parts[0] === "logout" && method === "POST") {
      doLogout(res);
      return send(res, 200, { ok: true });
    }
    if (!isAuthenticated(req)) {
      return send(res, 401, { error: "Ingresá tu PIN para continuar", auth: true });
    }

    // ---------- bootstrap ----------
    if (parts[0] === "bootstrap" && method === "GET") {
      const { state } = await loadState();
      return send(res, 200, getBootstrap(state));
    }

    // ---------- products ----------
    if (parts[0] === "products" && parts[1] && method === "PATCH") {
      const id = Number(parts[1]);
      const updated = await mutateState((state) => {
        const p = findActiveProduct(state, id);
        if (!p) throw Object.assign(new Error("Producto no encontrado"), { status: 404 });
        const patch = body;
        if (typeof patch.name === "string" && patch.name.trim()) p.name = patch.name.trim();
        if (typeof patch.code === "string" && patch.code.trim()) p.code = patch.code.trim();
        if ("priceCents" in patch) p.priceCents = patch.priceCents === null || patch.priceCents === "" ? null : Math.max(0, Math.round(Number(patch.priceCents)));
        if ("inStock" in patch) p.inStock = Boolean(patch.inStock);
        if ("categoryId" in patch && Number.isFinite(Number(patch.categoryId))) p.categoryId = Number(patch.categoryId);
        p.updatedAt = nowIso();
        return mapProduct(p);
      });
      return send(res, 200, updated);
    }

    if (parts[0] === "products" && method === "POST") {
      let image = null;
      if (body.imageBase64) image = await saveImage(body.imageBase64, body.imageType);
      try {
        const created = await mutateState((state) => {
          const id = state.counters.productId++;
          const now = nowIso();
          const p = {
            id,
            code: String(body.code || "").trim() || nextCode(state),
            name: String(body.name || "").trim(),
            priceCents: body.priceCents === "" || body.priceCents == null ? null : Math.max(0, Math.round(Number(body.priceCents))),
            inStock: body.inStock === false ? false : true,
            categoryId: Number(body.categoryId) || state.categories[0]?.id || 1,
            image,
            sortOrder: Math.max(0, ...state.products.map((x) => x.sortOrder || 0)) + 1,
            active: true,
            updatedAt: now,
          };
          if (!p.name) throw Object.assign(new Error("El nombre es obligatorio"), { status: 400 });
          state.products.push(p);
          return mapProduct(p);
        });
        return send(res, 201, created);
      } catch (error) {
        if (image) await deleteImage(image);
        throw error;
      }
    }

    if (parts[0] === "products" && parts[1] && parts[2] === "image" && method === "POST") {
      const id = Number(parts[1]);
      const image = await saveImage(body.imageBase64, body.imageType);
      try {
        const updated = await mutateState((state) => {
          const p = findActiveProduct(state, id);
          if (!p) throw Object.assign(new Error("Producto no encontrado"), { status: 404 });
          const old = p.image;
          p.image = image;
          p.updatedAt = nowIso();
          return { product: mapProduct(p), old };
        });
        if (updated.old) await deleteImage(updated.old);
        return send(res, 200, updated.product);
      } catch (error) {
        await deleteImage(image);
        throw error;
      }
    }

    if (parts[0] === "products" && parts[1] && method === "DELETE") {
      const id = Number(parts[1]);
      const removed = await mutateState((state) => {
        const p = findActiveProduct(state, id);
        if (!p) throw Object.assign(new Error("Producto no encontrado"), { status: 404 });
        p.active = false;
        p.updatedAt = nowIso();
        return { image: p.image };
      });
      if (removed.image) await deleteImage(removed.image);
      return send(res, 200, { ok: true });
    }

    // ---------- orders ----------
    if (parts[0] === "orders" && parts.length === 1 && method === "GET") {
      const { state } = await loadState();
      const orders = state.orders
        .map(mapOrderSummary)
        .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
      return send(res, 200, orders);
    }

    if (parts[0] === "orders" && parts.length === 1 && method === "POST") {
      const title = String(body.title || "").trim();
      if (!title) return send(res, 400, { error: "Ponele un nombre al pedido" });
      const created = await mutateState((state) => {
        const id = state.counters.orderId++;
        const now = nowIso();
        const order = {
          id,
          title,
          supplier: String(body.supplier || "").trim(),
          status: "draft",
          notes: String(body.notes || ""),
          createdAt: now,
          updatedAt: now,
          items: [],
        };
        state.orders.push(order);
        return mapOrder(order);
      });
      return send(res, 201, created);
    }

    if (parts[0] === "orders" && parts[1] && parts.length === 2 && method === "GET") {
      const { state } = await loadState();
      const order = orderById(state, parts[1]);
      if (!order) return send(res, 404, { error: "Pedido no encontrado" });
      return send(res, 200, mapOrder(order));
    }

    if (parts[0] === "orders" && parts[1] && parts.length === 2 && method === "PATCH") {
      const updated = await mutateState((state) => {
        const order = orderById(state, parts[1]);
        if (!order) throw Object.assign(new Error("Pedido no encontrado"), { status: 404 });
        if (typeof body.title === "string" && body.title.trim()) order.title = body.title.trim();
        if (typeof body.supplier === "string") order.supplier = body.supplier.trim();
        if (typeof body.notes === "string") order.notes = body.notes;
        if (["draft", "ready", "bought", "received"].includes(body.status)) order.status = body.status;
        order.updatedAt = nowIso();
        return mapOrder(order);
      });
      return send(res, 200, updated);
    }

    if (parts[0] === "orders" && parts[1] && parts.length === 2 && method === "DELETE") {
      await mutateState((state) => {
        state.orders = state.orders.filter((o) => o.id !== Number(parts[1]));
      });
      return send(res, 200, { ok: true });
    }

    if (parts[0] === "orders" && parts[1] && parts[2] === "items" && parts.length === 3 && method === "POST") {
      const productId = Number(body.productId);
      const qty = Math.max(1, Number(body.qty) || 1);
      const result = await mutateState((state) => {
        const order = orderById(state, parts[1]);
        if (!order) throw Object.assign(new Error("Pedido no encontrado"), { status: 404 });
        const product = findActiveProduct(state, productId);
        if (!product) throw Object.assign(new Error("Producto no encontrado"), { status: 404 });
        const existing = order.items.find((i) => i.productId === product.id);
        if (existing) {
          existing.qty += qty;
        } else {
          order.items.push({
            id: state.counters.itemId++,
            productId: product.id,
            code: product.code,
            name: product.name,
            image: product.image,
            qty,
            unitPriceCents: product.priceCents,
            checked: false,
            note: "",
            sortOrder: Math.max(0, ...order.items.map((i) => i.sortOrder || 0)) + 1,
          });
        }
        order.updatedAt = nowIso();
        return mapOrder(order);
      });
      return send(res, 201, result);
    }

    if (parts[0] === "orders" && parts[1] && parts[2] === "items" && parts[3] && method === "PATCH") {
      const updated = await mutateState((state) => {
        const order = orderById(state, parts[1]);
        if (!order) throw Object.assign(new Error("Pedido no encontrado"), { status: 404 });
        const item = order.items.find((i) => i.id === Number(parts[3]));
        if (!item) throw Object.assign(new Error("Ítem no encontrado"), { status: 404 });
        if ("qty" in body) item.qty = Math.max(1, Math.round(Number(body.qty) || 1));
        if ("checked" in body) item.checked = Boolean(body.checked);
        if ("note" in body) item.note = String(body.note || "");
        if ("unitPriceCents" in body) item.unitPriceCents = body.unitPriceCents === null || body.unitPriceCents === "" ? null : Math.max(0, Math.round(Number(body.unitPriceCents)));
        order.updatedAt = nowIso();
        return mapOrder(order);
      });
      return send(res, 200, updated);
    }

    if (parts[0] === "orders" && parts[1] && parts[2] === "items" && parts[3] && method === "DELETE") {
      const updated = await mutateState((state) => {
        const order = orderById(state, parts[1]);
        if (!order) throw Object.assign(new Error("Pedido no encontrado"), { status: 404 });
        order.items = order.items.filter((i) => i.id !== Number(parts[3]));
        order.updatedAt = nowIso();
        return mapOrder(order);
      });
      return send(res, 200, updated);
    }

    // ---------- settings ----------
    if (parts[0] === "settings" && method === "PATCH") {
      const updated = await mutateState((state) => {
        const fields = ["businessName", "instagram", "whatsapp", "edition", "coverTitle", "coverText", "coverBadge"];
        for (const field of fields) {
          if (typeof body[field] === "string") state.settings[field] = body[field].trim();
        }
        return state.settings;
      });
      return send(res, 200, updated);
    }

    // ---------- backup ----------
    if (parts[0] === "backup" && method === "GET") {
      const { state } = await loadState();
      return send(res, 200, {
        exportedAt: nowIso(),
        settings: state.settings,
        categories: state.categories,
        products: state.products,
        orders: state.orders.map(mapOrder),
      }, { "Content-Disposition": `attachment; filename="poroto-backup-${new Date().toISOString().slice(0, 10)}.json"` });
    }

    // ---------- private image proxy ----------
    if (parts[0] === "image" && method === "GET") {
      const pathname = String(req.query?.pathname || "");
      const image = await readImage(pathname);
      if (!image) return send(res, 404, { error: "Imagen no encontrada" });
      res.setHeader("Content-Type", image.contentType || "image/jpeg");
      res.setHeader("Cache-Control", "private, max-age=31536000, immutable");
      res.setHeader("X-Content-Type-Options", "nosniff");
      if (image.buffer) return res.end(image.buffer);
      return Readable.fromWeb(image.stream).pipe(res);
    }

    return send(res, 404, { error: "No encontrado" });
  } catch (error) {
    console.error(error);
    const status = Number(error?.status) || 500;
    return send(res, status, { error: error?.message || "Error del servidor" });
  }
}
