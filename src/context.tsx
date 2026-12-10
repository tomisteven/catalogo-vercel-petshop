import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, ApiError } from "./api";
import type { Category, Product, Settings } from "./types";

type DataCtx = {
  products: Product[];
  categories: Category[];
  settings: Settings;
  loading: boolean;
  error: string;
  authRequired: boolean;
  refresh: () => Promise<void>;
  login: (pin: string) => Promise<void>;
  logout: () => Promise<void>;
  upsertProduct: (p: Product) => void;
  removeProduct: (id: number) => void;
  setSettings: (s: Settings) => void;
};

const Ctx = createContext<DataCtx | null>(null);

const DEFAULT_SETTINGS: Settings = {
  businessName: "Poroto Petshop",
  instagram: "petshop.poroto",
  whatsapp: "1162589131",
  edition: "Octubre 2026",
  coverTitle: "Asesoramos y abastecemos a tu petshop",
  coverText: "",
  coverBadge: "Venta mayorista",
};

export function DataProvider({ children }: { children: React.ReactNode }) {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [authRequired, setAuthRequired] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setError("");
      setLoading(true);
      const data = await api.bootstrap();
      setProducts(data.products);
      setCategories(data.categories);
      setSettings(data.settings);
      setAuthRequired(false);
    } catch (e: any) {
      if (e instanceof ApiError && e.status === 401) {
        setAuthRequired(true);
      } else {
        setError(e.message || "No se pudo cargar el catálogo");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const login = useCallback(async (pin: string) => {
    await api.login(pin);
    await refresh();
  }, [refresh]);

  const logout = useCallback(async () => {
    try { await api.logout(); } catch { /* ignore */ }
    setProducts([]);
    setCategories([]);
    setAuthRequired(true);
  }, []);

  const upsertProduct = useCallback((p: Product) => {
    setProducts((list) => {
      const i = list.findIndex((x) => x.id === p.id);
      if (i === -1) return [...list, p];
      const next = list.slice();
      next[i] = p;
      return next;
    });
  }, []);

  const removeProduct = useCallback((id: number) => {
    setProducts((list) => list.filter((p) => p.id !== id));
  }, []);

  const value = useMemo(() => ({
    products, categories, settings, loading, error, authRequired, refresh, login, logout,
    upsertProduct, removeProduct, setSettings,
  }), [products, categories, settings, loading, error, authRequired, refresh, login, logout, upsertProduct, removeProduct]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useData(): DataCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useData fuera del provider");
  return ctx;
}
