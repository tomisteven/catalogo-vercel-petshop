import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Download, FileText, Save, Smartphone } from "lucide-react";
import { api, API_BASE } from "../api";
import { useData } from "../context";
import { Spinner, useToast } from "../components/ui";

export function SettingsPage() {
  const { settings, setSettings } = useData();
  const { push } = useToast();
  const [form, setForm] = useState(settings);
  const [saving, setSaving] = useState(false);

  useEffect(() => { setForm(settings); }, [settings]);

  function set<K extends keyof typeof form>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function save() {
    setSaving(true);
    try {
      const res = await api.updateSettings(form);
      setSettings(res);
      push("Datos guardados");
    } catch (e: any) {
      push(e.message, "error");
    } finally {
      setSaving(false);
    }
  }

  const dirty = JSON.stringify(form) !== JSON.stringify(settings);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="eyebrow">Configuración</div>
          <h1>Ajustes</h1>
          <p className="page-sub">Estos datos se usan en la portada y el pie del PDF.</p>
        </div>
      </div>

      <div className="card-block">
        <h2 className="block-title">Marca y contacto</h2>
        <div className="form-row">
          <label className="field">
            <span>Nombre del negocio</span>
            <input value={form.businessName} onChange={(e) => set("businessName", e.target.value)} />
          </label>
          <label className="field">
            <span>Edición / mes</span>
            <input value={form.edition} onChange={(e) => set("edition", e.target.value)} placeholder="Ej.: Octubre 2026" />
          </label>
        </div>
        <div className="form-row">
          <label className="field">
            <span>Instagram (usuario)</span>
            <input value={form.instagram} onChange={(e) => set("instagram", e.target.value)} placeholder="petshop.poroto" />
          </label>
          <label className="field">
            <span>WhatsApp</span>
            <input value={form.whatsapp} onChange={(e) => set("whatsapp", e.target.value)} placeholder="1162589131" inputMode="tel" />
          </label>
        </div>
        <p className="hint">El WhatsApp se muestra como 11 6258-9131 y se linkea con +54 9.</p>
      </div>

      <div className="card-block">
        <h2 className="block-title">Portada</h2>
        <label className="field">
          <span>Etiqueta destacada</span>
          <input value={form.coverBadge} onChange={(e) => set("coverBadge", e.target.value)} placeholder="Venta mayorista" />
        </label>
        <label className="field">
          <span>Título mayorista</span>
          <input value={form.coverTitle} onChange={(e) => set("coverTitle", e.target.value)} />
        </label>
        <label className="field">
          <span>Texto de portada</span>
          <textarea value={form.coverText} onChange={(e) => set("coverText", e.target.value)} rows={3} />
        </label>
      </div>

      <button className="btn btn--primary btn--full btn--lg" onClick={save} disabled={saving || !dirty}>
        {saving ? <Spinner /> : <><Save size={18} /> Guardar cambios</>}
      </button>
      {dirty && <p className="center hint">Tenés cambios sin guardar.</p>}

      <div className="card-block">
        <h2 className="block-title">Usar en el celular</h2>
        <p className="hint" style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
          <Smartphone size={18} style={{ flex: "none", marginTop: 2 }} />
          Si la app está corriendo en tu PC, abrí esta misma dirección desde el celular conectado al mismo Wi-Fi: <strong>{window.location.origin}</strong>
        </p>
        <p className="hint">También podés agregarla a la pantalla de inicio desde el menú del navegador.</p>
      </div>

      <div className="card-block">
        <h2 className="block-title">Copia de seguridad</h2>
        <p className="hint">Descargá un archivo con todos los productos, precios, stock y pedidos.</p>
        <a className="btn btn--secondary btn--full" href={`${API_BASE}/api/backup`} download>
          <Download size={18} /> Descargar copia de seguridad
        </a>
      </div>

      <Link to="/pdf" className="btn btn--secondary btn--full">
        <FileText size={18} /> Ir a generar el PDF
      </Link>
    </div>
  );
}
