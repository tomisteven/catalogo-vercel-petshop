import fs from "node:fs";

const p = "lib/vercelStore.js";
let s = fs.readFileSync(p, "utf8");

// Do not touch the read-only filesystem on Vercel / when Blob is used.
s = s.replace(
`const LOCAL_IMAGES = path.join(LOCAL_DIR, "images");
fs.mkdirSync(LOCAL_IMAGES, { recursive: true });`,
`const LOCAL_IMAGES = path.join(LOCAL_DIR, "images");
if (!USE_BLOB && !ON_VERCEL) fs.mkdirSync(LOCAL_IMAGES, { recursive: true });`
);

s = s.replace(
`  if (ON_VERCEL && !USE_BLOB) {
    throw new Error("Falta conectar un Vercel Blob store privado. Creá el store y conectalo al proyecto.");
  }`,
`  if (ON_VERCEL && !USE_BLOB) {
    throw Object.assign(
      new Error("Falta conectar un Vercel Blob store privado. Creá el store y conectalo al proyecto."),
      { status: 503 }
    );
  }`
);

fs.writeFileSync(p, s);

const swPath = "public/sw.js";
let sw = fs.readFileSync(swPath, "utf8");
sw = sw.replace('const CACHE = "poroto-v1";', 'const CACHE = "poroto-v2";');
sw = sw.replace(
`  if (req.destination === "image" || req.destination === "font" || url.pathname.startsWith("/assets/")) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const network = fetch(req).then((res) => {
          if (res.ok) caches.open(CACHE).then((c) => c.put(req, res.clone()));
          return res;
        }).catch(() => cached);
        return cached || network;
      })
    );
  }`,
`  if (req.destination === "image" || req.destination === "font" || url.pathname.startsWith("/assets/")) {
    event.respondWith((async () => {
      const cached = await caches.match(req);
      if (cached) return cached;
      const res = await fetch(req);
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
      }
      return res;
    })());
  }`
);
fs.writeFileSync(swPath, sw);

const apiPath = "api/[...path].js";
let api = fs.readFileSync(apiPath, "utf8");
api = api.replace(
`    if (parts[0] === "health") {
      return send(res, 200, { ok: true, storage: storageKind(), authRequired: authRequired() });
    }`,
`    if (parts[0] === "health") {
      return send(res, 200, {
        ok: true,
        storage: storageKind(),
        authRequired: authRequired(),
        vercel: Boolean(process.env.VERCEL),
        blobStoreId: Boolean(process.env.BLOB_STORE_ID),
        blobToken: Boolean(process.env.BLOB_READ_WRITE_TOKEN),
      });
    }`
);
fs.writeFileSync(apiPath, api);

console.log("fixed fs guard, SW clone, health diagnostics");
