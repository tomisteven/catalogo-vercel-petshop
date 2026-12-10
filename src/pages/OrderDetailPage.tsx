import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft, Check, ClipboardCheck, ImageOff, Minus, Plus, Share2, ShoppingBasket, Store, Trash2,
} from "lucide-react";
import { api } from "../api";
import type { Order, OrderStatus } from "../types";
import {
  formatArs, formatArsShort, formatDate, STATUS_LABELS, STATUS_ORDER,
} from "../lib";
import { ConfirmDialog, Spinner, useToast } from "../components/ui";
import { ProductPicker } from "../components/ProductPicker";

export function OrderDetailPage() {
  const { id } = useParams();
  const orderId = Number(id);
  const navigate = useNavigate();
  const { push } = useToast();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [picker, setPicker] = useState(false);
  const [busyItem, setBusyItem] = useState<number | null>(null);
  const [notes, setNotes] = useState("");
  const [savingNotes, setSavingNotes] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function load() {
    try {
      setError("");
      const o = await api.order(orderId);
      setOrder(o);
      setNotes(o.notes);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [orderId]);

  const addedIds = useMemo(() => new Set((order?.items || []).map((i) => i.productId).filter(Boolean) as number[]), [order]);
  const total = order?.items.reduce((a, i) => a + i.qty * (i.unitPriceCents || 0), 0) || 0;
  const checked = order?.items.filter((i) => i.checked).length || 0;
  const pct = order?.items.length ? Math.round((checked / order.items.length) * 100) : 0;

  async function patchOrder(patch: Parameters<typeof api.updateOrder>[1]) {
    try {
      const o = await api.updateOrder(orderId, patch);
      setOrder(o);
    } catch (e: any) {
      push(e.message, "error");
    }
  }

  async function toggleItem(itemId: number, value: boolean) {
    setBusyItem(itemId);
    try {
      const o = await api.updateOrderItem(orderId, itemId, { checked: value });
      setOrder(o);
    } catch (e: any) {
      push(e.message, "error");
    } finally {
      setBusyItem(null);
    }
  }

  async function changeQty(itemId: number, qty: number) {
    if (qty < 1) return;
    setBusyItem(itemId);
    try {
      const o = await api.updateOrderItem(orderId, itemId, { qty });
      setOrder(o);
    } catch (e: any) {
      push(e.message, "error");
    } finally {
      setBusyItem(null);
    }
  }

  async function removeItem(itemId: number) {
    setBusyItem(itemId);
    try {
      const o = await api.deleteOrderItem(orderId, itemId);
      setOrder(o);
      push("Producto quitado del pedido");
    } catch (e: any) {
      push(e.message, "error");
    } finally {
      setBusyItem(null);
    }
  }

  async function addProduct(productId: number) {
    try {
      const o = await api.addOrderItem(orderId, productId, 1);
      setOrder(o);
      push("Producto agregado");
    } catch (e: any) {
      push(e.message, "error");
    }
  }

  async function saveNotes() {
    if (!order || notes === order.notes) return;
    setSavingNotes(true);
    try {
      const o = await api.updateOrder(orderId, { notes });
      setOrder(o);
      push("Notas guardadas");
    } catch (e: any) {
      push(e.message, "error");
    } finally {
      setSavingNotes(false);
    }
  }

  async function share() {
    if (!order) return;
    const lines = [
      `🛒 ${order.title}`,
      order.supplier ? `Proveedor: ${order.supplier}` : "",
      "",
      ...order.items.map((i) => `${i.checked ? "[x]" : "[ ]"} ${i.code} · ${i.name} ×${i.qty} — ${i.unitPriceCents == null ? "sin precio" : formatArsShort(i.unitPriceCents * i.qty)}`),
      "",
      `Total estimado: ${formatArsShort(total)}`,
    ].filter(Boolean);
    const text = lines.join("\n");
    try {
      if (navigator.share) {
        await navigator.share({ title: order.title, text });
      } else {
        await navigator.clipboard.writeText(text);
        push("Pedido copiado al portapapeles");
      }
    } catch (e: any) {
      if (e?.name !== "AbortError") push(e.message || "No se pudo compartir", "error");
    }
  }

  async function removeOrder() {
    setDeleting(true);
    try {
      await api.deleteOrder(orderId);
      push("Pedido eliminado");
      navigate("/orders");
    } catch (e: any) {
      push(e.message, "error");
    } finally {
      setDeleting(false);
    }
  }

  if (loading) return <div className="center pad-lg"><Spinner size={26} /></div>;
  if (error || !order) {
    return (
      <div className="page">
        <Link to="/orders" className="backlink"><ArrowLeft size={18} /> Pedidos</Link>
        <div className="errorbox"><p>{error || "Pedido no encontrado"}</p><button className="btn btn--secondary" onClick={load}>Reintentar</button></div>
      </div>
    );
  }

  return (
    <div className="page order-detail-page">
      <Link to="/orders" className="backlink"><ArrowLeft size={18} /> Pedidos</Link>

      <div className="order-head">
        <div>
          <h1>{order.title}</h1>
          <p className="page-sub">
            {order.supplier && <><Store size={14} /> {order.supplier} · </>}
            {formatDate(order.createdAt)}
          </p>
        </div>
        <div className="row row--gap">
          <button className="btn btn--secondary btn--icon" onClick={share} title="Compartir pedido"><Share2 size={18} /></button>
          <button className="btn btn--ghost btn--icon btn--danger-text" onClick={() => setConfirmDelete(true)} title="Eliminar pedido"><Trash2 size={18} /></button>
        </div>
      </div>

      <div className="status-strip">
        {STATUS_ORDER.map((s) => (
          <button
            key={s}
            className={`status-pill status--${s} ${order.status === s ? "is-active" : ""}`}
            onClick={() => patchOrder({ status: s })}
          >
            {STATUS_LABELS[s]}
          </button>
        ))}
      </div>

      <div className="order-summary">
        <div className="order-summary__numbers">
          <div><strong>{order.items.length}</strong><span>productos</span></div>
          <div><strong>{checked}</strong><span>agregados</span></div>
          <div><strong>{formatArsShort(total)}</strong><span>estimado</span></div>
        </div>
        <div className="progress progress--big"><span style={{ width: `${pct}%` }} /></div>
        <div className="order-summary__hint">Tocá el círculo cuando ya lo agregaste al carrito del mayorista.</div>
      </div>

      <div className="order-items">
        {order.items.length === 0 && (
          <div className="empty empty--small">
            <div className="empty__icon"><ShoppingBasket size={26} /></div>
            <h3>Pedido vacío</h3>
            <p>Agregá los productos que querés comprar.</p>
          </div>
        )}
        {order.items.map((item) => (
          <div key={item.id} className={`order-item ${item.checked ? "is-checked" : ""}`} onClick={(e) => { if ((e.target as HTMLElement).closest("button")) return; toggleItem(item.id, !item.checked); }}>
            <button
              className={`check ${item.checked ? "is-on" : ""}`}
              onClick={() => toggleItem(item.id, !item.checked)}
              aria-label={item.checked ? "Marcar como pendiente" : "Marcar como agregado"}
            >
              {item.checked && <Check size={18} />}
            </button>
            <div className="order-item__thumb">
              {item.image ? <img src={item.image} alt="" loading="lazy" /> : <ImageOff size={18} />}
            </div>
            <div className="order-item__info">
              <div className="order-item__top"><span className="code">{item.code}</span><span className="order-item__price">{formatArsShort(item.unitPriceCents)}</span></div>
              <div className="order-item__name">{item.name}</div>
              <div className="order-item__bottom">
                <div className="stepper">
                  <button onClick={() => changeQty(item.id, item.qty - 1)} disabled={item.qty <= 1 || busyItem === item.id} aria-label="Menos"><Minus size={14} /></button>
                  <span>{item.qty}</span>
                  <button onClick={() => changeQty(item.id, item.qty + 1)} disabled={busyItem === item.id} aria-label="Más"><Plus size={14} /></button>
                </div>
                <span className="order-item__subtotal">{item.unitPriceCents == null ? "—" : formatArs(item.unitPriceCents * item.qty)}</span>
                <button className="iconbtn iconbtn--danger" onClick={() => removeItem(item.id)} aria-label="Quitar"><Trash2 size={16} /></button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <button className="btn btn--secondary btn--full add-more" onClick={() => setPicker(true)}>
        <Plus size={18} /> Agregar producto al pedido
      </button>

      <div className="notes">
        <label className="field">
          <span>Notas del pedido</span>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            onBlur={saveNotes}
            rows={3}
            placeholder="Ej.: retirar el jueves, pagar en efectivo, avisar si falta un color…"
          />
        </label>
        {notes !== order.notes && (
          <button className="btn btn--primary btn--mini" onClick={saveNotes} disabled={savingNotes}>
            {savingNotes ? <Spinner size={14} /> : "Guardar notas"}
          </button>
        )}
      </div>

      {checked === order.items.length && order.items.length > 0 && order.status === "draft" && (
        <button className="btn btn--primary btn--full" onClick={() => patchOrder({ status: "ready" })}>
          <ClipboardCheck size={18} /> ¡Listo! Marcar pedido como completado
        </button>
      )}

      <ProductPicker
        open={picker}
        onClose={() => setPicker(false)}
        addedIds={addedIds}
        onPick={(p) => addProduct(p.id)}
      />

      <ConfirmDialog
        open={confirmDelete}
        title="Eliminar pedido"
        text={`¿Eliminar “${order.title}”? Esta acción no se puede deshacer.`}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={removeOrder}
        busy={deleting}
      />
    </div>
  );
}
