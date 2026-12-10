import { useEffect, useState } from "react";
import { Plus, ShoppingBasket } from "lucide-react";
import { Modal, Spinner, useToast } from "./ui";
import { api } from "../api";
import type { OrderSummary, Product } from "../types";
import { STATUS_LABELS, formatDate } from "../lib";

export function OrderPicker({ open, product, onClose, onAdded }: {
  open: boolean;
  product: Product | null;
  onClose: () => void;
  onAdded?: () => void;
}) {
  const { push } = useToast();
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [supplier, setSupplier] = useState("");

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    api.orders()
      .then(setOrders)
      .catch((e) => push(e.message, "error"))
      .finally(() => setLoading(false));
    setCreating(false);
    setTitle("");
    setSupplier("");
  }, [open, push]);

  async function addTo(orderId: number) {
    if (!product) return;
    setBusyId(orderId);
    try {
      await api.addOrderItem(orderId, product.id, 1);
      push("Producto agregado al pedido");
      onAdded?.();
      onClose();
    } catch (e: any) {
      push(e.message, "error");
    } finally {
      setBusyId(null);
    }
  }

  async function createAndAdd() {
    if (!product) return;
    if (!title.trim()) return push("Ponele un nombre al pedido", "error");
    setBusyId(-1);
    try {
      const order = await api.createOrder({ title: title.trim(), supplier: supplier.trim() });
      await api.addOrderItem(order.id, product.id, 1);
      push("Pedido creado con el producto");
      onAdded?.();
      onClose();
    } catch (e: any) {
      push(e.message, "error");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={`Agregar a un pedido`} className="modal--small">
      <div className="order-pick">
        <div className="order-pick__product">
          {product?.image ? <img src={product.image} alt="" /> : <div className="thumbph"><ShoppingBasket size={20} /></div>}
          <div>
            <span className="code">{product?.code}</span>
            <strong>{product?.name}</strong>
          </div>
        </div>

        {loading ? (
          <div className="center pad"><Spinner /></div>
        ) : (
          <>
            {orders.length > 0 && (
              <div className="order-pick__list">
                {orders.map((o) => (
                  <button key={o.id} className="order-pick__row" onClick={() => addTo(o.id)} disabled={busyId !== null}>
                    <span>
                      <strong>{o.title}</strong>
                      <small>{o.itemCount} ítems · {STATUS_LABELS[o.status]} · {formatDate(o.updatedAt)}</small>
                    </span>
                    {busyId === o.id ? <Spinner size={16} /> : <Plus size={18} />}
                  </button>
                ))}
              </div>
            )}

            {!creating ? (
              <button className="btn btn--secondary btn--full" onClick={() => setCreating(true)} style={{ marginTop: 10 }}>
                <Plus size={18} /> Nuevo pedido
              </button>
            ) : (
              <div className="form" style={{ marginTop: 14 }}>
                <label className="field">
                  <span>Nombre del pedido</span>
                  <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ej.: Pedido Distribuidora Norte" autoFocus />
                </label>
                <label className="field">
                  <span>Mayorista / proveedor (opcional)</span>
                  <input value={supplier} onChange={(e) => setSupplier(e.target.value)} placeholder="Ej.: Sieger" />
                </label>
                <div className="row row--gap">
                  <button className="btn btn--ghost" onClick={() => setCreating(false)}>Cancelar</button>
                  <button className="btn btn--primary" onClick={createAndAdd} disabled={busyId !== null}>
                    {busyId === -1 ? <Spinner /> : "Crear y agregar"}
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
