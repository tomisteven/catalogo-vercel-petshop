import { useEffect, useRef, useState } from "react";
import { Camera, ImagePlus, Plus, ShoppingBasket, Trash2 } from "lucide-react";
import { ConfirmDialog, Modal, Spinner, Switch, useToast } from "./ui";
import { api } from "../api";
import type { Category, Product } from "../types";
import { parsePriceToCents, priceInputValue } from "../lib";
import { compressImage, fileToBase64 } from "../image";
import { OrderPicker } from "./OrderPicker";

export function ProductSheet({ open, product, categories, onClose, onSaved, onDeleted }: {
  open: boolean;
  product: Product | null;
  categories: Category[];
  onClose: () => void;
  onSaved: (p: Product) => void;
  onDeleted: (id: number) => void;
}) {
  const { push } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [categoryId, setCategoryId] = useState<number>(categories[0]?.id || 1);
  const [price, setPrice] = useState("");
  const [inStock, setInStock] = useState(true);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [orderPicker, setOrderPicker] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(product?.name || "");
    setCode(product?.code || "");
    setCategoryId(product?.categoryId || categories[0]?.id || 1);
    setPrice(product ? priceInputValue(product.priceCents) : "");
    setInStock(product ? product.inStock : true);
    setFile(null);
    setPreview(product?.image || null);
  }, [open, product, categories]);

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  async function pickFile(f: File | null) {
    if (!f) return;
    try {
      const compressed = await compressImage(f);
      setFile(compressed);
    } catch (e: any) {
      push(e.message, "error");
    }
  }

  async function save() {
    if (!name.trim()) return push("El nombre es obligatorio", "error");
    setSaving(true);
    try {
      const priceCents = parsePriceToCents(price);
      const imageBase64 = file ? await fileToBase64(file) : undefined;
      const imageType = file?.type || "image/jpeg";
      if (product) {
        let updated = await api.updateProduct(product.id, {
          name: name.trim(),
          code: code.trim() || product.code,
          categoryId,
          priceCents,
          inStock,
        });
        if (imageBase64) updated = await api.uploadProductImage(product.id, { imageBase64, imageType });
        onSaved(updated);
        push("Producto actualizado");
      } else {
        const created = await api.createProduct({
          name: name.trim(),
          code: code.trim() || undefined,
          categoryId,
          priceCents,
          inStock,
          ...(imageBase64 ? { imageBase64, imageType } : {}),
        });
        onSaved(created);
        push("Producto creado");
      }
      onClose();
    } catch (e: any) {
      push(e.message, "error");
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!product) return;
    setDeleting(true);
    try {
      await api.deleteProduct(product.id);
      onDeleted(product.id);
      push("Producto eliminado del catálogo");
      setConfirmDelete(false);
      onClose();
    } catch (e: any) {
      push(e.message, "error");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title={product ? "Editar producto" : "Nuevo producto"}
        footer={
          <div className="sheet-actions">
            {product && (
              <button className="btn btn--ghost btn--danger-text" onClick={() => setConfirmDelete(true)} aria-label="Eliminar">
                <Trash2 size={18} />
              </button>
            )}
            <button className="btn btn--ghost" onClick={onClose}>Cancelar</button>
            <button className="btn btn--primary" onClick={save} disabled={saving}>
              {saving ? <Spinner /> : "Guardar"}
            </button>
          </div>
        }
      >
        <div className="product-form">
          <div className="photo-editor">
            <button type="button" className={`photo-editor__box ${preview ? "has-img" : ""}`} onClick={() => fileRef.current?.click()}>
              {preview ? <img src={preview} alt="" /> : (
                <span className="photo-editor__empty"><ImagePlus size={26} /><span>Agregar foto</span></span>
              )}
              <span className="photo-editor__change"><Camera size={15} /> {preview ? "Cambiar" : "Subir"}</span>
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => pickFile(e.target.files?.[0] || null)}
            />
            {product?.image && (
              <div className="photo-editor__meta">
                <span className="ok">Foto cargada</span>
                <span>Se usa en el catálogo y el PDF</span>
              </div>
            )}
            {!preview && <p className="hint hint--warn">Sin foto el producto no se incluye en el PDF.</p>}
          </div>

          <label className="field">
            <span>Nombre</span>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej.: Pretal acolchado rojo" />
          </label>

          <div className="form-row">
            <label className="field field--small">
              <span>Código</span>
              <input value={code} onChange={(e) => setCode(e.target.value)} placeholder={product ? "" : "Automático"} inputMode="numeric" />
            </label>
            <label className="field">
              <span>Categoría</span>
              <select value={categoryId} onChange={(e) => setCategoryId(Number(e.target.value))}>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
          </div>

          <div className="form-row">
            <label className="field">
              <span>Precio mayorista</span>
              <div className="price-input">
                <span>$</span>
                <input value={price} onChange={(e) => setPrice(e.target.value)} placeholder="4.830,00" inputMode="decimal" />
              </div>
            </label>
            <div className="field field--switch">
              <span>Stock</span>
              <div className="stock-row">
                <Switch checked={inStock} onChange={setInStock} />
                <span className={inStock ? "text-ok" : "text-danger"}>{inStock ? "Con stock" : "Sin stock"}</span>
              </div>
            </div>
          </div>

          {product && (
            <button className="btn btn--secondary btn--full" onClick={() => setOrderPicker(true)}>
              <ShoppingBasket size={18} /> Agregar a un pedido
            </button>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmDelete}
        title="Eliminar producto"
        text={`¿Sacar “${product?.name}” del catálogo? No se borra de los pedidos que ya lo tengan.`}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={remove}
        busy={deleting}
      />

      <OrderPicker
        open={orderPicker}
        product={product}
        onClose={() => setOrderPicker(false)}
      />
    </>
  );
}
