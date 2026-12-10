import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DATA_DIR } from "./paths.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const db = new Database(path.join(DATA_DIR, "app.db"));
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
CREATE TABLE IF NOT EXISTS settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  business_name TEXT NOT NULL DEFAULT 'Poroto Petshop',
  instagram TEXT NOT NULL DEFAULT 'petshop.poroto',
  whatsapp TEXT NOT NULL DEFAULT '1162589131',
  edition TEXT NOT NULL DEFAULT 'Octubre 2026',
  cover_title TEXT NOT NULL DEFAULT 'Asesoramos y abastecemos a tu petshop',
  cover_text TEXT NOT NULL DEFAULT '',
  cover_badge TEXT NOT NULL DEFAULT 'Venta mayorista'
);
CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  price_cents INTEGER,
  in_stock INTEGER NOT NULL DEFAULT 1,
  category_id INTEGER NOT NULL,
  image TEXT,
  group_key TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_active ON products(active);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  supplier TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft',
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id INTEGER,
  code TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL,
  image TEXT,
  qty INTEGER NOT NULL DEFAULT 1,
  unit_price_cents INTEGER,
  checked INTEGER NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
`);

const now = () => new Date().toISOString();

function seedIfEmpty() {
  const count = db.prepare("SELECT COUNT(*) AS n FROM products").get().n;
  if (count > 0) return;

  const seedPath = path.join(__dirname, "seed", "catalog.json");
  if (!fs.existsSync(seedPath)) {
    console.warn("No seed catalog found at", seedPath);
    return;
  }
  const seed = JSON.parse(fs.readFileSync(seedPath, "utf8"));

  const insertCategory = db.prepare(
    "INSERT INTO categories (id, name, description, sort_order) VALUES (@id, @name, @description, @sort_order)"
  );
  const insertProduct = db.prepare(`
    INSERT INTO products (code, name, price_cents, in_stock, category_id, image, group_key, sort_order, active, created_at, updated_at)
    VALUES (@code, @name, @price_cents, @in_stock, @category_id, @image, @group_key, @sort_order, 1, @now, @now)
  `);
  const insertSettings = db.prepare(`
    INSERT INTO settings (id, business_name, instagram, whatsapp, edition, cover_title, cover_text, cover_badge)
    VALUES (1, @business_name, @instagram, @whatsapp, @edition, @cover_title, @cover_text, @cover_badge)
  `);

  const tx = db.transaction(() => {
    for (const c of seed.categories) insertCategory.run(c);
    for (const p of seed.products) insertProduct.run({ ...p, now: now() });
    insertSettings.run(seed.settings);
  });
  tx();
  console.log(`Seeded ${seed.products.length} products and ${seed.categories.length} categories.`);
}

seedIfEmpty();

export const getSettings = () => db.prepare("SELECT * FROM settings WHERE id=1").get();
export const getCategories = () =>
  db.prepare("SELECT * FROM categories ORDER BY sort_order ASC, id ASC").all();
export const getActiveProducts = () =>
  db.prepare("SELECT * FROM products WHERE active=1 ORDER BY category_id ASC, sort_order ASC, id ASC").all();
export const getProduct = (id) =>
  db.prepare("SELECT * FROM products WHERE id=? AND active=1").get(id);
export { db, now };
