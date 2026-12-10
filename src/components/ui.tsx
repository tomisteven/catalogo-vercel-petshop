import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { X } from "lucide-react";

export function Paw({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 120 86" aria-hidden="true">
      <g fill="currentColor">
        <ellipse cx="35" cy="30" rx="10" ry="14" transform="rotate(-20 35 30)" />
        <ellipse cx="53.5" cy="17.5" rx="10" ry="15" transform="rotate(-7 53.5 17.5)" />
        <ellipse cx="75.5" cy="17.5" rx="10" ry="15" transform="rotate(7 75.5 17.5)" />
        <ellipse cx="93" cy="30" rx="10" ry="14" transform="rotate(20 93 30)" />
        <path d="M60 35.5c-13.2 0-23.4 9.1-23.4 20.3 0 10 8.2 16.4 16.6 16.4 4.1 0 5.2-2.1 6.8-2.1s2.7 2.1 6.8 2.1c8.4 0 16.6-6.4 16.6-16.4 0-11.2-10.2-20.3-23.4-20.3z" />
      </g>
    </svg>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`logo ${compact ? "logo--compact" : ""}`}>
      <Paw className="logo__paw" />
      <div className="logo__text">
        <span className="logo__word">POROTO</span>
        <span className="logo__sub">PETSHOP</span>
      </div>
    </div>
  );
}

export function Spinner({ size = 18 }: { size?: number }) {
  return <span className="spinner" style={{ width: size, height: size }} aria-label="Cargando" />;
}

export function EmptyState({ icon, title, text, action }: {
  icon: React.ReactNode; title: string; text?: string; action?: React.ReactNode;
}) {
  return (
    <div className="empty">
      <div className="empty__icon">{icon}</div>
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {action}
    </div>
  );
}

export function Switch({ checked, onChange, label, small = false }: {
  checked: boolean; onChange: (v: boolean) => void; label?: string; small?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label || (checked ? "Con stock" : "Sin stock")}
      className={`switch ${checked ? "is-on" : "is-off"} ${small ? "switch--small" : ""}`}
      onClick={(e) => { e.stopPropagation(); onChange(!checked); }}
      title={label}
    >
      <span className="switch__knob" />
      {label && <span className="switch__label">{label}</span>}
    </button>
  );
}

type Toast = { id: number; message: string; kind: "ok" | "error" };
const ToastCtx = createContext<{ push: (message: string, kind?: "ok" | "error") => void }>({ push: () => {} });
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((message: string, kind: "ok" | "error" = "ok") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, message, kind }].slice(-2));
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2200);
  }, []);
  return (
    <ToastCtx.Provider value={{ push }}>
      {children}
      <div className="toasts" aria-live="polite">
        {toasts.map((t) => <div key={t.id} className={`toast toast--${t.kind}`}>{t.message}</div>)}
      </div>
    </ToastCtx.Provider>
  );
}

export function Modal({ open, onClose, title, children, footer, className = "" }: {
  open: boolean; onClose: () => void; title?: React.ReactNode; children: React.ReactNode;
  footer?: React.ReactNode; className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = prev; document.removeEventListener("keydown", onKey); };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`sheet ${className}`} ref={ref} role="dialog" aria-modal="true">
        {title !== undefined && (
          <div className="sheet__head">
            <div className="sheet__title">{title}</div>
            <button className="iconbtn" onClick={onClose} aria-label="Cerrar"><X size={20} /></button>
          </div>
        )}
        <div className="sheet__body">{children}</div>
        {footer && <div className="sheet__foot">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmDialog({ open, title, text, confirmLabel = "Eliminar", danger = true, onCancel, onConfirm, busy }: {
  open: boolean; title: string; text: string; confirmLabel?: string; danger?: boolean;
  onCancel: () => void; onConfirm: () => void; busy?: boolean;
}) {
  return (
    <Modal open={open} onClose={onCancel} title={title} className="modal--small">
      <p className="muted">{text}</p>
      <div className="row row--end row--gap" style={{ marginTop: 22 }}>
        <button className="btn btn--ghost" onClick={onCancel}>Cancelar</button>
        <button className={`btn ${danger ? "btn--danger" : "btn--primary"}`} onClick={onConfirm} disabled={busy}>
          {busy ? <Spinner /> : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
