import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Instagram, MessageCircle, Printer } from "lucide-react";
import { useData } from "../context";
import { Paw, Spinner, Switch, useToast } from "../components/ui";
import { formatArs, formatWhatsapp } from "../lib";
import type { Category, Product } from "../types";
import "../print.css";

const PAGE_W = 793.7;
const PAGE_H = 1122.5;
const MARGIN = 34;
const CONTENT_W = PAGE_W - MARGIN * 2;
const COLS = 3;
const GAP = 14;
const COL_W = (CONTENT_W - GAP * 2) / COLS;
const TOP = 80;
const BANNER_H = 56;
const BANNER_MB = 16;
const CARD_H = 292;
const PER_PAGE = 9;

type Page = { cat: Category; items: Product[]; first: boolean };

export function PrintCatalogPage() {
  const { products, categories, settings, loading, error } = useData();
  const { push } = useToast();
  const [includeOut, setIncludeOut] = useState(true);
  const [preparing, setPreparing] = useState(false);

  const items = useMemo(
    () => products.filter((p) => p.image && (includeOut || p.inStock)),
    [products, includeOut]
  );

  const byCat = useMemo(() => {
    const map = new Map<number, Product[]>();
    for (const p of items) {
      if (!map.has(p.categoryId)) map.set(p.categoryId, []);
      map.get(p.categoryId)!.push(p);
    }
    for (const list of map.values()) {
      list.sort((a, b) => (a.sortOrder - b.sortOrder) || a.code.localeCompare(b.code, "es", { numeric: true }));
    }
    return map;
  }, [items]);

  const activeCats = useMemo(
    () => categories.filter((c) => (byCat.get(c.id) || []).length > 0),
    [categories, byCat]
  );

  const pages = useMemo(() => {
    const output: Page[] = [];
    for (const cat of activeCats) {
      const list = byCat.get(cat.id) || [];
      for (let i = 0; i < list.length; i += PER_PAGE) {
        output.push({ cat, items: list.slice(i, i + PER_PAGE), first: i === 0 });
      }
    }
    return output;
  }, [activeCats, byCat]);

  const catFirstPage = useMemo(() => {
    const map = new Map<number, number>();
    pages.forEach((page, i) => {
      if (page.first) map.set(page.cat.id, 3 + i);
    });
    return map;
  }, [pages]);

  const coverImages = useMemo(() => {
    const candidates: string[] = [];
    for (const catId of [1, 9, 11, 16]) {
      const p = byCat.get(catId)?.find((x) => x.image);
      if (p?.image && !candidates.includes(p.image)) candidates.push(p.image);
    }
    for (const p of items) {
      if (candidates.length >= 4) break;
      if (p.image && !candidates.includes(p.image)) candidates.push(p.image);
    }
    return candidates.slice(0, 4);
  }, [byCat, items]);

  const idxRows = activeCats.map((cat, i) => (
    <div className="pc-idxrow" key={cat.id}>
      <span className="pc-idxnum">{String(i + 1).padStart(2, "0")}</span>
      <span className="pc-idxname">
        {cat.name}
        <small>{(byCat.get(cat.id) || []).length} productos</small>
      </span>
      <span className="pc-idxdots" />
      <span className="pc-idxpage">{catFirstPage.get(cat.id)}</span>
    </div>
  ));
  const half = Math.ceil(idxRows.length / 2);
  const totalProducts = items.length;
  const closingPage = 3 + pages.length;

  const whatsapp = formatWhatsapp(settings.whatsapp);

  async function doPrint() {
    setPreparing(true);
    try {
      await document.fonts.ready;
      await Promise.all(Array.from(document.images).map((img) =>
        img.complete ? Promise.resolve() : new Promise<void>((resolve) => { img.onload = img.onerror = () => resolve(); })
      ));
      setPreparing(false);
      setTimeout(() => window.print(), 120);
    } catch {
      setPreparing(false);
      push("No se pudieron cargar todas las imágenes", "error");
    }
  }

  if (loading) {
    return <div className="print-root print-empty"><Spinner size={28} /><p>Cargando catálogo…</p></div>;
  }
  if (error) {
    return <div className="print-root print-empty"><p>{error}</p><Link className="btn btn--secondary" to="/pdf">Volver</Link></div>;
  }

  const head = (pageNo: number) => (
    <>
      <header className="pc-head">
        <div className="pc-lockup">
          <Paw className="pc-lockup-paw" />
          <div className="pc-lockup-text">
            <div className="pc-lockup-word">POROTO</div>
            <div className="pc-lockup-sub">PETSHOP</div>
          </div>
        </div>
        <div className="pc-head-right">Catálogo · {settings.edition}</div>
      </header>
      <footer className="pc-foot">
        <span className="pc-brand">POROTO PETSHOP</span>
        <span className="pc-foot-contact">
          <a className="pc-contact" href={`https://instagram.com/${settings.instagram}`}><Instagram />@{settings.instagram}</a>
          <a className="pc-contact" href={`https://wa.me/549${String(settings.whatsapp).replace(/\D/g, "")}`}><MessageCircle />{whatsapp}</a>
        </span>
        <span className="pc-page-no">{String(pageNo).padStart(2, "0")}</span>
      </footer>
    </>
  );

  return (
    <div className="print-root">
      <div className="print-toolbar">
        <Link to="/pdf" className="btn btn--ghost btn--icon" aria-label="Volver"><ArrowLeft size={19} /></Link>
        <div className="print-toolbar__title">Catálogo para imprimir</div>
        <Switch checked={includeOut} onChange={setIncludeOut} label="Incluir sin stock" />
        <button className="btn btn--primary" onClick={doPrint} disabled={preparing}>
          {preparing ? <><Spinner /> Preparando…</> : <><Printer size={18} /> Imprimir / Guardar PDF</>}
        </button>
        <div className="print-toolbar__hint">
          En Chrome elegí “Guardar como PDF”. En el celular usá Compartir → Imprimir. Las páginas están en A4.
        </div>
      </div>

      <div className="print-stack">
        {/* Cover */}
        <section className="print-sheet pc-cover">
          <div className="pc-cover-bg"><Paw /></div>
          <div className="pc-cover-top">{settings.businessName} · Accesorios para mascotas</div>
          <div className="pc-cover-center">
            <div className="pc-paw-line"><i /><Paw className="pc-bigpaw" /><i /></div>
            <div className="pc-brand-word">POROTO</div>
            <div className="pc-brand-sub">P E T S H O P</div>
            <div className="pc-cover-rule" />
            <h1 className="pc-cover-title">CATÁLOGO</h1>
            <div className="pc-cover-edition">{settings.edition.toUpperCase()}</div>
          </div>
          <div className="pc-cover-wholesale">
            <div className="pc-ws-badge">{settings.coverBadge}</div>
            <h2 className="pc-ws-title">{settings.coverTitle}</h2>
            <p className="pc-ws-text">{settings.coverText}</p>
          </div>
          <div className="pc-cover-tiles">
            {coverImages.map((img) => <div className="pc-tile" key={img}><img src={img} alt="" /></div>)}
          </div>
          <div className="pc-cover-band">
            <div className="pc-band-left">
              <Paw />
              <div className="pc-band-copy">
                <span className="pc-band-phrase">Accesorios y artículos para mascotas</span>
                <span className="pc-band-meta">{totalProducts} productos · Precios en pesos argentinos</span>
              </div>
            </div>
            <div className="pc-band-contact">
              <a className="pc-contact pc-contact--band" href={`https://instagram.com/${settings.instagram}`}><Instagram />@{settings.instagram}</a>
              <a className="pc-contact pc-contact--band" href={`https://wa.me/549${String(settings.whatsapp).replace(/\D/g, "")}`}><MessageCircle />{whatsapp}</a>
            </div>
          </div>
        </section>

        {/* Index */}
        <section className="print-sheet">
          {head(2)}
          <div className="pc-index-hero">
            <div className="pc-eyebrow">{settings.businessName}</div>
            <h1>Índice</h1>
            <p>{activeCats.length} categorías <span>·</span> {totalProducts} productos <span>·</span> Precios en pesos argentinos</p>
          </div>
          <div className="pc-index-bgpaw"><Paw /></div>
          <div className="pc-index-grid">
            <div className="pc-index-col">{idxRows.slice(0, half)}</div>
            <div className="pc-index-col">{idxRows.slice(half)}</div>
          </div>
          <div className="pc-index-note">Todos los precios están expresados en pesos argentinos (ARS) y pueden variar sin previo aviso.</div>
        </section>

        {/* Category pages */}
        {pages.map((page, index) => {
          const pageNo = 3 + index;
          return (
            <section className="print-sheet" key={`${page.cat.id}-${index}`}>
              {head(pageNo)}
              {page.first && (
                <div className="pc-catbanner" style={{ top: TOP }}>
                  <div className="pc-catbanner-title">{page.cat.name}</div>
                  <div className="pc-catbanner-desc">{page.cat.description}</div>
                  <div className="pc-catbanner-count">{(byCat.get(page.cat.id) || []).length} productos</div>
                </div>
              )}
              {page.items.map((p, idx) => {
                const col = idx % COLS;
                const row = Math.floor(idx / COLS);
                const x = MARGIN + col * (COL_W + GAP);
                const y = (page.first ? TOP + BANNER_H + BANNER_MB : TOP) + row * (CARD_H + GAP);
                const price = p.inStock
                  ? (p.priceCents == null ? <span className="pc-ask">Consultar</span> : formatArs(p.priceCents))
                  : <span className="pc-out">Sin stock</span>;
                return (
                  <article className="pc-card" key={p.id} style={{ left: x, top: y, width: COL_W, height: CARD_H }}>
                    <div className={`pc-thumb ${p.inStock ? "" : "out"}`}>
                      <img src={p.image || ""} alt="" />
                      <span className="pc-numtag">{p.code}</span>
                      {!p.inStock && <span className="pc-stocktag">Sin stock</span>}
                    </div>
                    <div className="pc-card-body">
                      <h3 className="pc-card-name">{p.name}</h3>
                      <div className="pc-price">{p.inStock && p.priceCents != null && <span className="pc-cur">$</span>}{p.inStock && p.priceCents != null ? formatArs(p.priceCents).replace("$ ", "") : price}</div>
                    </div>
                  </article>
                );
              })}
            </section>
          );
        })}

        {/* Closing */}
        <section className="print-sheet pc-closing">
          <div className="pc-cover-bg bottom"><Paw /></div>
          <div className="pc-closing-center">
            <Paw className="pc-bigpaw" />
            <div className="pc-brand-word">POROTO</div>
            <div className="pc-brand-sub">P E T S H O P</div>
            <div className="pc-closing-rule" />
            <h2>Gracias por acompañarnos</h2>
            <p>
              Catálogo {settings.edition} · Precios en pesos argentinos.<br />
              Los precios pueden variar sin previo aviso. Los artículos marcados<br />
              como “Sin stock” no están disponibles por el momento.
            </p>
          </div>
          <div className="pc-cover-band">
            <div className="pc-band-left">
              <Paw />
              <div className="pc-band-copy">
                <span className="pc-band-phrase">Accesorios y artículos para mascotas</span>
                <span className="pc-band-meta">Catálogo {settings.edition}</span>
              </div>
            </div>
            <div className="pc-band-contact">
              <a className="pc-contact pc-contact--band" href={`https://instagram.com/${settings.instagram}`}><Instagram />@{settings.instagram}</a>
              <a className="pc-contact pc-contact--band" href={`https://wa.me/549${String(settings.whatsapp).replace(/\D/g, "")}`}><MessageCircle />{whatsapp}</a>
            </div>
          </div>
        </section>
      </div>
      <div className="print-noprint" style={{ display: "none" }}>{closingPage}</div>
    </div>
  );
}
