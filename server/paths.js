import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// One persistent folder for DB + uploaded images + generated PDFs.
// Local: server/data. Docker/Render: set DATA_DIR to the mounted volume.
export const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(__dirname, "data");
export const UPLOADS_DIR = path.join(DATA_DIR, "uploads");
export const PDFS_DIR = path.join(DATA_DIR, "pdfs");

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });
fs.mkdirSync(PDFS_DIR, { recursive: true });
