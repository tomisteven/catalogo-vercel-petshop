export type Product = {
  id: number;
  code: string;
  name: string;
  priceCents: number | null;
  inStock: boolean;
  categoryId: number;
  image: string | null;
  sortOrder: number;
  updatedAt: string;
};

export type Category = {
  id: number;
  name: string;
  description: string;
  sortOrder: number;
};

export type Settings = {
  businessName: string;
  instagram: string;
  whatsapp: string;
  edition: string;
  coverTitle: string;
  coverText: string;
  coverBadge: string;
};

export type OrderStatus = "draft" | "ready" | "bought" | "received";

export type OrderSummary = {
  id: number;
  title: string;
  supplier: string;
  status: OrderStatus;
  notes: string;
  createdAt: string;
  updatedAt: string;
  itemCount: number;
  checkedCount: number;
  totalCents: number;
};

export type OrderItem = {
  id: number;
  orderId: number;
  productId: number | null;
  code: string;
  name: string;
  image: string | null;
  qty: number;
  unitPriceCents: number | null;
  checked: boolean;
  note: string;
  sortOrder: number;
};

export type Order = OrderSummary & { items: OrderItem[] };

export type PdfFile = {
  name: string;
  url: string;
  size: number;
  createdAt: string;
};

export type Bootstrap = {
  products: Product[];
  categories: Category[];
  settings: Settings;
};
