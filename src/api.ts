import type { Bootstrap, Order, OrderStatus, OrderSummary, PdfFile, Product, Settings } from "./types";

export const API_BASE = (import.meta.env.VITE_API_BASE || "").replace(/\/$/, "");

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const header = init?.body instanceof FormData ? undefined : { "Content-Type": "application/json" };
  const res = await fetch(`${API_BASE}${url}`, {
    headers: header,
    ...init,
  });
  if (!res.ok) {
    let message = `Error ${res.status}`;
    try {
      const data = await res.json();
      if (data?.error) message = data.error;
    } catch { /* ignore */ }
    throw new Error(message);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const api = {
  bootstrap: () => request<Bootstrap>("/api/bootstrap"),

  updateProduct: (id: number, patch: Partial<Pick<Product, "name" | "code" | "priceCents" | "inStock" | "categoryId">>) =>
    request<Product>(`/api/products/${id}`, { method: "PATCH", body: JSON.stringify(patch) }),

  createProduct: (data: FormData) =>
    request<Product>("/api/products", { method: "POST", body: data }),

  uploadProductImage: (id: number, file: File) => {
    const data = new FormData();
    data.append("image", file);
    return request<Product>(`/api/products/${id}/image`, { method: "POST", body: data });
  },

  deleteProduct: (id: number) =>
    request<{ ok: true }>(`/api/products/${id}`, { method: "DELETE" }),

  orders: () => request<OrderSummary[]>("/api/orders"),

  createOrder: (data: { title: string; supplier?: string; notes?: string }) =>
    request<Order>("/api/orders", { method: "POST", body: JSON.stringify(data) }),

  order: (id: number) => request<Order>(`/api/orders/${id}`),

  updateOrder: (id: number, patch: { title?: string; supplier?: string; notes?: string; status?: OrderStatus }) =>
    request<Order>(`/api/orders/${id}`, { method: "PATCH", body: JSON.stringify(patch) }),

  deleteOrder: (id: number) =>
    request<{ ok: true }>(`/api/orders/${id}`, { method: "DELETE" }),

  addOrderItem: (orderId: number, productId: number, qty = 1) =>
    request<Order>(`/api/orders/${orderId}/items`, { method: "POST", body: JSON.stringify({ productId, qty }) }),

  updateOrderItem: (orderId: number, itemId: number, patch: { qty?: number; checked?: boolean; note?: string; unitPriceCents?: number | null }) =>
    request<Order>(`/api/orders/${orderId}/items/${itemId}`, { method: "PATCH", body: JSON.stringify(patch) }),

  deleteOrderItem: (orderId: number, itemId: number) =>
    request<Order>(`/api/orders/${orderId}/items/${itemId}`, { method: "DELETE" }),

  updateSettings: (patch: Partial<Settings>) =>
    request<Settings>("/api/settings", { method: "PATCH", body: JSON.stringify(patch) }),

  generatePdf: (includeOutOfStock: boolean) =>
    request<{ url: string; name: string }>("/api/pdf", {
      method: "POST",
      body: JSON.stringify({ includeOutOfStock }),
    }),

  pdfs: () => request<PdfFile[]>("/api/pdfs"),
};
