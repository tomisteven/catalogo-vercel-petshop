import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Download, FileText, RefreshCw, Settings2, Share2 } from "lucide-react";
import { api } from "../api";
import type { PdfFile } from "../types";
import { fileSize, formatDateTime } from "../lib";
import { Spinner, useToast } from "../components/ui";
import { useData } from "../context";

export function PdfPage() {
  const { settings } = useData();
  const { push } = useToast();
  const [includeOut, setIncludeOut] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [pdfs, setPdfs] = useState<PdfFile[]>([]);
  const [latest, setLatest] = useState<PdfFile | null>(null);
  const [loadingList, setLoadingList] = useState(true);

  async function loadPdfs() {
    try {
      const files = await api.pdfs();
      setPdfs(files);
      if (files[0]) setLatest(files[0]);
    } catch (e: any) {
      push(e.message, "error");
    } finally {
      setLoadingList(false);
    }
  }
  useEffect(() => { loadPdfs(); /* eslint-disable-next-line */ }, []);

  async function generate() {
    setGenerating(true);
    try {
      const res = await api.generatePdf(includeOut);
      push("PDF generado");
      const files = await api.pdfs();
      setPdfs(files);
      setLatest(files.find((f) => f.name === res.name) || files[0] || null);
    } catch (e: any) {
      push(e.message, "error");
    } finally {
      setGenerating(false);
    }
  }

  async function download(file: PdfFile) {
    try {
      const res = await fetch(file.url);
      if (!res.ok) throw new Error("No se pudo descargar el PDF");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = file.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch (e: any) {
      push(e.message || "No se pudo descargar el PDF", "error");
    }
  }

  async function share(file: PdfFile) {
    try {
      const res = await fetch(file.url);
      const blob = await res.blob();
      const f = new File([blob], file.name, { type: "application/pdf" });
      if (navigator.canShare?.({ files: [f] })) {
        await navigator.share({ files: [f], title: `Catálogo ${settings.businessName}`, text: `Catálogo ${settings.edition}` });
      } else {
        download(file);
        push("PDF descargado. Compartilo desde tu dispositivo.");
      }
    } catch (e: any) {
      if (e?.name !== "AbortError") push(e.message || "No se pudo compartir", "error");
    }
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="eyebrow">Catálogo</div>
          <h1>PDF y compartir</h1>
          <p className="page-sub">Generá el catálogo con los precios y el stock de hoy.</p>
        </div>
        <Link to="/settings" className="btn btn--ghost btn--desktop"><Settings2 size={18} /> Ajustes</Link>
      </div>

      <section className="pdf-hero">
        <div className="pdf-hero__icon"><FileText size={28} /></div>
        <div className="pdf-hero__text">
          <h2>Catálogo {settings.edition}</h2>
          <p>Incluye portada, índice, categorías, fotos, precios y los contactos. Los productos sin foto no se incluyen.</p>
        </div>
      </section>

      <div className="card-block">
        <div className="setting-row">
          <div>
            <strong>Incluir productos sin stock</strong>
            <p className="hint">Si lo apagás, el PDF sale solo con lo que tiene stock.</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={includeOut}
            aria-label="Incluir productos sin stock"
            className={`switch ${includeOut ? "is-on" : "is-off"}`}
            onClick={() => setIncludeOut(!includeOut)}
          >
            <span className="switch__knob" />
          </button>
        </div>

        <button className="btn btn--primary btn--full btn--lg" onClick={generate} disabled={generating}>
          {generating ? <><Spinner /> Generando catálogo…</> : <><RefreshCw size={19} /> Generar PDF actualizado</>}
        </button>
        {generating && <p className="center hint" style={{ marginTop: 10 }}>Puede tardar hasta un minuto. No cierres esta pantalla.</p>}
      </div>

      {latest && (
        <section className="latest-card">
          <div className="latest-card__head">
            <div>
              <div className="eyebrow">Último PDF</div>
              <strong>{latest.name}</strong>
              <div className="hint">{formatDateTime(latest.createdAt)} · {fileSize(latest.size)}</div>
            </div>
            <span className="badge badge--ok">Listo</span>
          </div>
          <div className="row row--gap" style={{ marginTop: 14 }}>
            <button className="btn btn--primary" onClick={() => download(latest)}><Download size={18} /> Descargar</button>
            <button className="btn btn--secondary" onClick={() => share(latest)}><Share2 size={18} /> Compartir</button>
            <a className="btn btn--ghost" href={latest.url} target="_blank" rel="noreferrer">Ver</a>
          </div>
        </section>
      )}

      <div className="section-title">
        <h2>PDFs recientes</h2>
        {loadingList && <Spinner size={16} />}
      </div>
      <div className="pdf-list">
        {pdfs.map((f) => (
          <div key={f.name} className="pdf-row">
            <div className="pdf-row__icon"><FileText size={18} /></div>
            <div className="pdf-row__info">
              <strong>{f.name}</strong>
              <small>{formatDateTime(f.createdAt)} · {fileSize(f.size)}</small>
            </div>
            <button className="iconbtn" onClick={() => download(f)} title="Descargar"><Download size={17} /></button>
            <button className="iconbtn" onClick={() => share(f)} title="Compartir"><Share2 size={17} /></button>
          </div>
        ))}
        {!loadingList && pdfs.length === 0 && <p className="center muted pad">Todavía no generaste ningún PDF.</p>}
      </div>

      <Link to="/settings" className="btn btn--secondary btn--full">
        <Settings2 size={18} /> Editar datos de la portada y contactos
      </Link>
    </div>
  );
}
