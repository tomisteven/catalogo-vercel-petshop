import type { OrderStatus } from "./types";

export function formatArs(cents: number | null | undefined): string {
  if (cents == null) return "—";
  const n = (cents / 100).toFixed(2);
  const [int, dec] = n.split(".");
  return "$ " + int.replace(/\B(?=(\d{3})+(?!\d))/g, ".") + "," + dec;
}

export function formatArsShort(cents: number | null | undefined): string {
  if (cents == null) return "—";
  const n = Math.round(cents / 100);
  return "$ " + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

export function parsePriceToCents(input: string): number | null {
  const clean = input.replace(/[^\d.,]/g, "").trim();
  if (!clean) return null;
  let normalized = clean;
  if (clean.includes(",")) {
    normalized = clean.replace(/\./g, "").replace(",", ".");
  } else {
    const parts = clean.split(".");
    if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3)) {
      normalized = clean.replace(/\./g, "");
    }
  }
  const value = Number(normalized);
  if (!Number.isFinite(value)) return null;
  return Math.round(value * 100);
}

export function priceInputValue(cents: number | null): string {
  if (cents == null) return "";
  const [int, dec] = (cents / 100).toFixed(2).split(".");
  return int.replace(/\B(?=(\d{3})+(?!\d))/g, ".") + "," + dec;
}

export function normalizeText(s: string): string {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

export const STATUS_LABELS: Record<OrderStatus, string> = {
  draft: "Borrador",
  ready: "Listo",
  bought: "Comprado",
  received: "Recibido",
};

export const STATUS_ORDER: OrderStatus[] = ["draft", "ready", "bought", "received"];

export function formatWhatsapp(digits: string): string {
  const d = String(digits || "").replace(/\D/g, "");
  if (d.length === 10) return `${d.slice(0, 2)} ${d.slice(2, 6)}-${d.slice(6)}`;
  return digits;
}

export function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("es-AR", { day: "2-digit", month: "short", year: "numeric" });
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("es-AR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function fileSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
