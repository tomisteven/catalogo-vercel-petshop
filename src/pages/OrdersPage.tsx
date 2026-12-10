import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ClipboardList, Plus, Search, Store } from "lucide-react";
import { api } from "../api";
import type { OrderStatus, OrderSummary } from "../types";
import { formatArsShort, formatDate, STATUS_LABELS, STATUS_ORDER } from "../lib";
import { EmptyState, Modal, Spinner, useToast } from "../components/ui";

type Filter = "all" | OrderStatus;

export function OrdersPage() {
  const navigate = useNavigate();
  const { push } = useToast();
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [newOpen, setNewOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [supplier, setSupplier] = useState("");
  const [creating, setCreating] = useState(false);

  async function load() {
    try {
      setError("");
      setOrders(await api.orders());
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function create() {
    if (!title.trim()) return push("Ponele un nombre al pedido", "error");
    setCreating(true);
    try {
      const order = await api.createOrder({ title: title.trim(), supplier: supplier.trim() });
      setNewOpen(false);
      setTitle("");
      setSupplier("");
      push("Pedido creado");
      navigate(`/orders/${order.id}`);
    } catch (e: any) {
      push(e.message, "error");
    } finally {
      setCreating(false);
    }
  }

  const visible = orders.filter((o) => {
    if (filter !== "all" && o.status !== filter) return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return o.title.toLowerCase().includes(q) || o.supplier.toLowerCase().includes(q);
  });

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="eyebrow">Compras</div>
          <h1>Pedidos</h1>
          <p className="page-sub">{orders.length} {orders.length === 1 ? "pedido guardado" : "pedidos guardados"}</p>
        </div>
        <button className="btn btn--primary btn--desktop" onClick={() => setNewOpen(true)}>
          <Plus size={18} /> Nuevo pedido
        </button>
        <button className="btn btn--primary btn--icon btn--mobile-only" onClick={() => setNewOpen(true)} aria-label="Nuevo pedido">
          <Plus size={20} />
        </button>
      </div>

      <div className="toolbar toolbar--simple">
        <div className="search">
          <Search size={18} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar pedido o proveedor…" />
        </div>
        <div className="chips">
          <button className={`chip ${filter === "all" ? "is-active" : ""}`} onClick={() => setFilter("all")}>Todos</button>
          {STATUS_ORDER.map((s) => (
            <button key={s} className={`chip ${filter === s ? "is-active" : ""}`} onClick={() => setFilter(s)}>
              {STATUS_LABELS[s]}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="center pad-lg"><Spinner size={26} /></div>
      ) : error ? (
        <div className="errorbox"><p>{error}</p><button className="btn btn--secondary" onClick={load}>Reintentar</button></div>
      ) : visible.length === 0 ? (
        <EmptyState
          icon={<ClipboardList size={30} />}
          title={orders.length ? "No hay pedidos con ese filtro" : "Todavía no hay pedidos"}
          text={orders.length ? "Probá con otro estado o búsqueda." : "Creá tu primer pedido para armar la lista cuando vayas al mayorista."}
          action={!orders.length ? <button className="btn btn--primary" onClick={() => setNewOpen(true)}><Plus size={18} /> Crear pedido</button> : undefined}
        />
      ) : (
        <div className="orders-list">
          {visible.map((o) => {
            const pct = o.itemCount ? Math.round((o.checkedCount / o.itemCount) * 100) : 0;
            return (
              <Link key={o.id} to={`/orders/${o.id}`} className="order-card">
                <div className="order-card__top">
                  <div>
                    <div className="order-card__title">{o.title}</div>
                    {o.supplier && <div className="order-card__supplier"><Store size={13} /> {o.supplier}</div>}
                  </div>
                  <span className={`status status--${o.status}`}>{STATUS_LABELS[o.status]}</span>
                </div>
                <div className="order-card__meta">
                  <span>{o.itemCount} ítems</span>
                  <span>{o.checkedCount} agregados</span>
                  <span className="order-card__total">{formatArsShort(o.totalCents)}</span>
                </div>
                <div className="progress" aria-label={`${pct}% agregado`}>
                  <span style={{ width: `${pct}%` }} />
                </div>
                <div className="order-card__foot">
                  <span>{formatDate(o.updatedAt)}</span>
                  <span className="mini">Abrir checklist →</span>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      <Modal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        title="Nuevo pedido"
        footer={
          <div className="sheet-actions">
            <button className="btn btn--ghost" onClick={() => setNewOpen(false)}>Cancelar</button>
            <button className="btn btn--primary" onClick={create} disabled={creating}>
              {creating ? <Spinner /> : "Crear pedido"}
            </button>
          </div>
        }
      >
        <div className="form">
          <label className="field">
            <span>Nombre del pedido</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ej.: Pedido octubre - Distribuidora Norte" autoFocus />
          </label>
          <label className="field">
            <span>Mayorista / proveedor (opcional)</span>
            <input value={supplier} onChange={(e) => setSupplier(e.target.value)} placeholder="Ej.: Sieger, Masini, Rugen…" />
          </label>
          <p className="hint">Después vas a poder agregar productos y tachar los que ya pusiste en el carrito.</p>
        </div>
      </Modal>
    </div>
  );
}
