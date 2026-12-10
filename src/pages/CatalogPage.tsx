import { useMemo, useState } from "react";
import { ImageOff, PackageOpen, Plus, Search, SlidersHorizontal, X } from "lucide-react";
import { useData } from "../context";
import { formatArs, normalizeText } from "../lib";
import type { Product } from "../types";
import { Spinner, Switch, useToast } from "../components/ui";
import { ProductSheet } from "../components/ProductSheet";
import { api } from "../api";

type StockFilter = "all" | "in" | "out";

export function CatalogPage() {
  const { products, categories, upsertProduct, removeProduct, loading, error, refresh } = useData();
  const { push } = useToast();
  const [query, setQuery] = useState("");
  const [categoryId, setCategoryId] = useState<number | "all">("all");
  const [stock, setStock] = useState<StockFilter>("all");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const filtered = useMemo(() => {
    const q = normalizeText(query.trim());
    return products.filter((p) => {
      if (categoryId !== "all" && p.categoryId !== categoryId) return false;
      if (stock === "in" && !p.inStock) return false;
      if (stock === "out" && p.inStock) return false;
      if (!q) return true;
      return normalizeText(p.name).includes(q) || normalizeText(p.code).includes(q);
    });
  }, [products, query, categoryId, stock]);

  const catName = (id: number) => categories.find((c) => c.id === id)?.name || "";

  function openNew() {
    setEditing(null);
    setSheetOpen(true);
  }

  function openEdit(p: Product) {
    setEditing(p);
    setSheetOpen(true);
  }

  async function toggleStock(p: Product) {
    if (busyId === p.id) return;
    setBusyId(p.id);
    try {
      const updated = await api.updateProduct(p.id, { inStock: !p.inStock });
      upsertProduct(updated);
      push(updated.inStock ? "Marcado con stock" : "Marcado sin stock");
    } catch (e: any) {
      push(e.message, "error");
    } finally {
      setBusyId(null);
    }
  }

  const outCount = products.filter((p) => !p.inStock).length;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="eyebrow">Mayorista</div>
          <h1>Catálogo</h1>
          <p className="page-sub">{products.length} productos · {outCount} sin stock</p>
        </div>
        <button className="btn btn--primary btn--desktop" onClick={openNew}>
          <Plus size={18} /> Nuevo producto
        </button>
        <button className="btn btn--primary btn--icon btn--mobile-only" onClick={openNew} aria-label="Nuevo producto">
          <Plus size={20} />
        </button>
      </div>

      <div className="toolbar">
        <div className="search">
          <Search size={18} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por nombre o código…"
            inputMode="search"
          />
          {query && <button className="iconbtn" onClick={() => setQuery("")} aria-label="Limpiar"><X size={17} /></button>}
        </div>

        <div className="chips" role="tablist" aria-label="Categorías">
          <button className={`chip ${categoryId === "all" ? "is-active" : ""}`} onClick={() => setCategoryId("all")}>
            Todas
          </button>
          {categories.map((c) => (
            <button key={c.id} className={`chip ${categoryId === c.id ? "is-active" : ""}`} onClick={() => setCategoryId(c.id)}>
              {c.name}
            </button>
          ))}
        </div>

        <div className="filterrow">
          <div className="segmented" aria-label="Filtrar por stock">
            <button className={stock === "all" ? "is-active" : ""} onClick={() => setStock("all")}>Todos</button>
            <button className={stock === "in" ? "is-active" : ""} onClick={() => setStock("in")}>Con stock</button>
            <button className={stock === "out" ? "is-active" : ""} onClick={() => setStock("out")}>Sin stock</button>
          </div>
          <span className="result-count"><SlidersHorizontal size={14} /> {filtered.length}</span>
        </div>
      </div>

      {loading ? (
        <div className="center pad-lg"><Spinner size={26} /></div>
      ) : error ? (
        <div className="errorbox">
          <p>{error}</p>
          <button className="btn btn--secondary" onClick={refresh}>Reintentar</button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="empty">
          <div className="empty__icon"><PackageOpen size={30} /></div>
          <h3>No hay productos con ese filtro</h3>
          <p>Probá con otra búsqueda o categoría.</p>
          <button className="btn btn--secondary" onClick={() => { setQuery(""); setCategoryId("all"); setStock("all"); }}>
            Limpiar filtros
          </button>
        </div>
      ) : (
        <div className="product-grid">
          {filtered.map((p) => (
            <div
              key={p.id}
              className={`product-card ${!p.inStock ? "is-out" : ""}`}
              role="button"
              tabIndex={0}
              onClick={() => openEdit(p)}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openEdit(p); } }}
            >
              <div className="product-thumb">
                {p.image ? <img src={p.image} alt="" loading="lazy" /> : <ImageOff size={22} />}
              </div>
              <div className="product-main">
                <div className="product-topline">
                  <span className="code">{p.code}</span>
                  <span className="product-cat">{catName(p.categoryId)}</span>
                </div>
                <div className="product-name">{p.name}</div>
                <div className="product-bottomline">
                  <span className="price">
                    {p.inStock
                      ? (p.priceCents == null ? <span className="ask">Consultar</span> : formatArs(p.priceCents))
                      : <span className="outlabel">Sin stock</span>}
                  </span>
                  <span onClick={(e) => e.stopPropagation()}>
                    <Switch checked={p.inStock} onChange={() => toggleStock(p)} label={p.inStock ? "Con stock" : "Sin stock"} small />
                  </span>
                </div>
              </div>
              {busyId === p.id && <span className="card-busy"><Spinner size={16} /></span>}
            </div>
          ))}
        </div>
      )}

      <ProductSheet
        open={sheetOpen}
        product={editing}
        categories={categories}
        onClose={() => setSheetOpen(false)}
        onSaved={upsertProduct}
        onDeleted={removeProduct}
      />
    </div>
  );
}
