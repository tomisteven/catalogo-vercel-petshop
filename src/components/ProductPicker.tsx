import { useMemo, useState } from "react";
import { Check, ImageOff, Plus, Search } from "lucide-react";
import { Modal } from "./ui";
import { useData } from "../context";
import { formatArs, normalizeText } from "../lib";
import type { Product } from "../types";

export function ProductPicker({ open, onClose, addedIds, onPick }: {
  open: boolean;
  onClose: () => void;
  addedIds: Set<number>;
  onPick: (p: Product) => Promise<void>;
}) {
  const { products, categories } = useData();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<number | "all">("all");
  const [busy, setBusy] = useState<number | null>(null);
  const catName = (id: number) => categories.find((c) => c.id === id)?.name || "";

  const list = useMemo(() => {
    const query = normalizeText(q.trim());
    return products
      .filter((p) => cat === "all" || p.categoryId === cat)
      .filter((p) => !query || normalizeText(p.name).includes(query) || normalizeText(p.code).includes(query))
      .slice(0, 120);
  }, [products, q, cat]);

  async function pick(p: Product) {
    setBusy(p.id);
    try { await onPick(p); } finally { setBusy(null); }
  }

  return (
    <Modal open={open} onClose={onClose} title="Agregar productos al pedido" className="modal--tall">
      <div className="toolbar toolbar--inline">
        <div className="search">
          <Search size={18} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar producto…" autoFocus />
        </div>
        <div className="chips">
          <button className={`chip ${cat === "all" ? "is-active" : ""}`} onClick={() => setCat("all")}>Todas</button>
          {categories.map((c) => (
            <button key={c.id} className={`chip ${cat === c.id ? "is-active" : ""}`} onClick={() => setCat(c.id)}>{c.name}</button>
          ))}
        </div>
      </div>
      <div className="picker-list">
        {list.map((p) => {
          const added = addedIds.has(p.id);
          return (
            <div key={p.id} className="picker-row">
              <div className="picker-thumb">
                {p.image ? <img src={p.image} alt="" loading="lazy" /> : <ImageOff size={18} />}
              </div>
              <div className="picker-info">
                <span className="code">{p.code}</span>
                <div className="picker-name">{p.name}</div>
                <div className="picker-sub">{catName(p.categoryId)} · {p.inStock ? formatArs(p.priceCents) : "Sin stock"}</div>
              </div>
              <button
                className={`btn btn--mini ${added ? "btn--added" : "btn--secondary"}`}
                onClick={() => pick(p)}
                disabled={busy === p.id}
              >
                {busy === p.id ? "…" : added ? <><Check size={15} /> +1</> : <><Plus size={15} /> Agregar</>}
              </button>
            </div>
          );
        })}
        {!list.length && <p className="center muted pad">No encontré productos.</p>}
      </div>
    </Modal>
  );
}
