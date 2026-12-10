import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";
import { PDFS_DIR } from "./paths.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");
const PDFS = PDFS_DIR;

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[c]));

const formatArs = (cents) => {
  if (cents == null) return null;
  const n = (cents / 100).toFixed(2);
  const [int, dec] = n.split(".");
  return int.replace(/\B(?=(\d{3})+(?!\d))/g, ".") + "," + dec;
};

function formatWhatsapp(digits) {
  const d = String(digits || "").replace(/\D/g, "");
  if (d.length === 10) return `${d.slice(0, 2)} ${d.slice(2, 6)}-${d.slice(6)}`;
  return digits;
}

const pawSvg = (cls = "paw", color = "#F5934C") => `<svg class="${cls}" viewBox="0 0 120 86" aria-hidden="true"><g fill="${color}"><ellipse cx="35" cy="30" rx="10" ry="14" transform="rotate(-20 35 30)"/><ellipse cx="53.5" cy="17.5" rx="10" ry="15" transform="rotate(-7 53.5 17.5)"/><ellipse cx="75.5" cy="17.5" rx="10" ry="15" transform="rotate(7 75.5 17.5)"/><ellipse cx="93" cy="30" rx="10" ry="14" transform="rotate(20 93 30)"/><path d="M60 35.5c-13.2 0-23.4 9.1-23.4 20.3 0 10 8.2 16.4 16.6 16.4 4.1 0 5.2-2.1 6.8-2.1s2.7 2.1 6.8 2.1c8.4 0 16.6-6.4 16.6-16.4 0-11.2-10.2-20.3-23.4-20.3z"/></g></svg>`;

const igSvg = () => `<svg class="cicon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="2.3" y="2.3" width="19.4" height="19.4" rx="5.4"/><circle cx="12" cy="12" r="4.3"/><circle cx="17.5" cy="6.6" r="1.15" fill="currentColor" stroke="none"/></svg>`;

const waSvg = () => `<svg class="cicon" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M12.04 1.9a9.98 9.98 0 0 0-8.5 15.2L2.1 22.1l5.13-1.4a9.98 9.98 0 1 0 4.8-18.8zm0 18.18a8.2 8.2 0 0 1-4.18-1.14l-.3-.18-3.1.85.83-3.03-.2-.31a8.2 8.2 0 1 1 6.95 3.81z"/><path d="M17.32 14.22c-.28-.14-1.66-.82-1.91-.91-.26-.1-.45-.14-.64.14-.19.28-.74.91-.91 1.1-.16.18-.33.2-.61.07-.28-.14-1.18-.44-2.24-1.39-.83-.74-1.39-1.65-1.55-1.93-.16-.28-.02-.43.12-.57.13-.13.28-.33.42-.49.14-.16.19-.28.28-.47.09-.18.05-.35-.02-.49-.07-.14-.64-1.54-.87-2.1-.23-.55-.46-.48-.64-.49h-.54c-.19 0-.49.07-.75.35-.26.28-.98.96-.98 2.35 0 1.39 1 2.73 1.14 2.92.14.19 1.97 3.03 4.79 4.25.67.29 1.19.46 1.6.59.67.21 1.28.18 1.76.11.54-.08 1.66-.68 1.89-1.34.23-.65.23-1.21.16-1.33-.07-.12-.26-.19-.54-.33z"/></svg>`;

const contactLinks = (cls = "") => `<a class="contact ${cls}" href="https://instagram.com/${esc(settingsGlobal.instagram)}"><span class="cwrap">${igSvg()}</span>@${esc(settingsGlobal.instagram)}</a><a class="contact ${cls}" href="https://wa.me/549${String(settingsGlobal.whatsapp).replace(/\D/g, "")}"><span class="cwrap">${waSvg()}</span>${esc(formatWhatsapp(settingsGlobal.whatsapp))}</a>`;

let settingsGlobal = {};

const PAGE_W = 793.7, PAGE_H = 1122.5, MARGIN = 34, CONTENT_W = PAGE_W - MARGIN * 2;
const COLS = 3, GAP = 14, COL_W = (CONTENT_W - GAP * 2) / COLS;
const TOP = 80, BOTTOM = 1058, BANNER_H = 56, BANNER_MB = 16, CARD_H = 292;
const PER_PAGE = 9;

function resolveChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ].filter(Boolean);
  return candidates.find((p) => {
    try { return fs.existsSync(p); } catch { return false; }
  });
}

function buildCss(baseUrl) {
  return `
@font-face{font-family:'Baloo 2';src:url('${baseUrl}fonts/Baloo2-Bold.ttf') format('truetype');font-weight:700;font-display:block}
@font-face{font-family:'Baloo 2';src:url('${baseUrl}fonts/Baloo2-ExtraBold.ttf') format('truetype');font-weight:800;font-display:block}
@font-face{font-family:'Poppins';src:url('${baseUrl}fonts/Poppins-Regular.ttf') format('truetype');font-weight:400;font-display:block}
@font-face{font-family:'Poppins';src:url('${baseUrl}fonts/Poppins-Medium.ttf') format('truetype');font-weight:500;font-display:block}
@font-face{font-family:'Poppins';src:url('${baseUrl}fonts/Poppins-SemiBold.ttf') format('truetype');font-weight:600;font-display:block}
@font-face{font-family:'Poppins';src:url('${baseUrl}fonts/Poppins-Bold.ttf') format('truetype');font-weight:700;font-display:block}
:root{--orange:#F5934C;--orange-deep:#D96A22;--cream:#FFF6EE;--cream2:#FDEDE1;--peach:#FBE3D2;--ink:#2E2925;--ink2:#4A423B;--muted:#94867A;--line:#F0E2D5;--bg:#FFFCF9;--red:#B4483B;--red-bg:#FAEBE7}
*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
@page{size:A4;margin:0}
html,body{margin:0;padding:0;background:#fff;font-family:'Poppins',sans-serif;color:var(--ink)}
.page{width:210mm;height:297mm;position:relative;overflow:hidden;background:var(--bg);break-after:page;page-break-after:always}
.page:last-child{break-after:auto;page-break-after:auto}
.phead{position:absolute;left:34px;right:34px;top:22px;height:36px;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid var(--line);padding-bottom:14px}
.phead-right{font-size:8.6px;letter-spacing:.22em;color:var(--muted);font-weight:500;text-transform:uppercase}
.lockup{display:flex;align-items:center;gap:9px;height:30px}
.lockup-paw{width:28px;height:auto;display:block}
.lockup-text{display:flex;flex-direction:column;line-height:1}
.lockup-word{font-family:'Baloo 2';font-weight:800;font-size:18px;letter-spacing:-.02em;color:var(--orange);line-height:.9}
.lockup-sub{font-family:'Baloo 2';font-weight:700;font-size:4.8px;letter-spacing:.46em;color:var(--orange);margin-top:2.6px;margin-left:.1em}
.pfoot{position:absolute;left:34px;right:34px;bottom:26px;height:20px;display:flex;align-items:center;justify-content:space-between;border-top:1px solid var(--line);padding-top:12px;font-size:8px;color:var(--muted);text-transform:uppercase;letter-spacing:.15em}
.pfoot .brand{white-space:nowrap}
.pfoot .foot-contact{display:flex;gap:20px;text-transform:none;letter-spacing:.03em;font-size:9.4px;align-items:center}
.contact{display:inline-flex;align-items:center;gap:5px;color:var(--muted);text-decoration:none;white-space:nowrap}
.contact .cwrap{display:inline-flex}
.cicon{width:11px;height:11px;color:var(--orange-deep)}
.page-no{color:var(--orange-deep);font-weight:600;letter-spacing:.1em}
.catbanner{position:absolute;left:34px;right:34px;height:56px;background:var(--cream);border:1px solid var(--line);border-radius:14px;display:flex;align-items:center;padding:0 20px;gap:14px}
.catbanner-title{font-family:'Baloo 2';font-weight:800;font-size:18.5px;letter-spacing:.05em;text-transform:uppercase;white-space:nowrap}
.catbanner-desc{flex:1;font-size:9.4px;color:var(--muted);border-left:1px solid #ECDACB;padding-left:14px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.catbanner-count{font-size:8.6px;letter-spacing:.14em;color:var(--orange-deep);font-weight:600;text-transform:uppercase;background:#fff;border:1px solid var(--peach);border-radius:20px;padding:5px 10px;white-space:nowrap}
.card{position:absolute;background:#fff;border:1px solid var(--line);border-radius:16px;overflow:hidden;display:flex;flex-direction:column}
.thumb{position:relative;height:168px;margin:10px 10px 0;border-radius:12px;background:#fff;display:flex;align-items:center;justify-content:center;padding:8px}
.thumb img{max-width:100%;max-height:100%;object-fit:contain;display:block}
.thumb.out img{filter:grayscale(1);opacity:.55}
.numtag{position:absolute;left:8px;top:8px;background:var(--orange);color:#fff;font-family:'Baloo 2';font-weight:700;font-size:10px;line-height:1;padding:5px 7px 4px;border-radius:7px}
.stocktag{position:absolute;right:8px;top:10px;background:var(--red-bg);color:var(--red);font-size:7.6px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;padding:3px 7px;border-radius:20px}
.cbody{padding:12px 14px 14px;display:flex;flex-direction:column;flex:1}
.cname{font-size:11.6px;line-height:1.34;font-weight:500;color:var(--ink2);margin:0;min-height:46.6px;max-height:46.6px;overflow:hidden}
.cprice{margin-top:auto;padding-top:8px;font-weight:600;color:var(--orange-deep);font-size:16.5px;line-height:1;white-space:nowrap}
.cprice .cur{font-size:10px;margin-right:2px}
.cprice .out{font-size:9px;color:var(--red);background:var(--red-bg);border-radius:20px;padding:4px 9px;text-transform:uppercase;font-weight:600}
.cprice .ask{font-size:10px;color:var(--orange-deep);text-transform:uppercase;letter-spacing:.06em}
/* cover */
.cover{background:var(--cream)}
.cover-top{position:absolute;top:46px;left:0;right:0;text-align:center;font-size:9.5px;letter-spacing:.38em;color:var(--orange-deep);font-weight:600}
.cover-top span{margin:0 10px;opacity:.55}
.cover-bg{position:absolute;right:-90px;top:-70px;opacity:.055;transform:rotate(18deg);width:470px}
.cover-bg svg{width:100%;height:auto}
.cover-center{position:absolute;left:0;right:0;top:196px;text-align:center}
.paw-line{display:flex;align-items:center;justify-content:center;gap:20px}
.paw-line i{display:block;width:74px;height:5px;border-radius:3px;background:var(--orange)}
.bigpaw{width:118px;height:auto;display:block}
.brand-word{font-family:'Baloo 2';font-weight:800;font-size:104px;line-height:.92;letter-spacing:-.015em;color:var(--orange);margin-top:10px}
.brand-sub{font-family:'Baloo 2';font-weight:700;font-size:17px;letter-spacing:.66em;color:var(--orange);margin-top:12px;margin-left:.66em}
.cover-rule{width:64px;height:3px;border-radius:2px;background:var(--ink);margin:42px auto 26px;opacity:.85}
.cover-title{font-family:'Baloo 2';font-weight:800;font-size:58px;letter-spacing:.12em;margin:0;line-height:1}
.cover-edition{margin-top:16px;font-size:13px;letter-spacing:.52em;color:var(--orange-deep);font-weight:600;text-indent:.52em}
.cover-wholesale{position:absolute;left:0;right:0;top:662px;text-align:center;padding:0 40px}
.ws-badge{display:inline-block;background:var(--orange);color:#fff;font-size:8px;font-weight:600;letter-spacing:.24em;text-transform:uppercase;padding:6px 14px 5px;border-radius:20px;margin-bottom:12px}
.ws-title{font-family:'Baloo 2';font-weight:800;font-size:21px;color:var(--ink);margin:0 0 9px;line-height:1.15}
.ws-text{max-width:500px;margin:0 auto;font-size:9.8px;line-height:1.75;color:var(--muted)}
.cover-tiles{position:absolute;left:0;right:0;bottom:200px;display:flex;justify-content:center;gap:16px}
.tile{width:112px;height:112px;background:#fff;border-radius:24px;box-shadow:0 10px 26px rgba(120,70,30,.10);display:flex;align-items:center;justify-content:center;padding:12px}
.tile img{max-width:100%;max-height:100%;object-fit:contain}
.tile:nth-child(1){transform:rotate(-4deg)}
.tile:nth-child(2){transform:translateY(-10px)}
.tile:nth-child(3){transform:translateY(-10px)}
.tile:nth-child(4){transform:rotate(4deg)}
.cover-band{position:absolute;left:0;right:0;bottom:0;height:118px;background:var(--orange);color:#fff;display:flex;align-items:center;justify-content:space-between;padding:0 44px}
.band-left{display:flex;align-items:center;gap:14px}
.band-left svg{width:26px;height:auto}
.band-copy{display:flex;flex-direction:column}
.band-phrase{font-family:'Baloo 2';font-weight:700;font-size:17px;line-height:1.1}
.band-meta{font-size:8.4px;letter-spacing:.16em;text-transform:uppercase;opacity:.9;margin-top:6px}
.band-contact{display:flex;flex-direction:column;gap:7px;align-items:flex-end}
.contact.band-link{color:#fff;font-size:10.5px;gap:7px}
.contact.band-link .cicon{width:13px;height:13px;color:#fff}
/* index */
.idx-hero{position:absolute;left:34px;right:34px;top:96px}
.eyebrow{font-size:9px;letter-spacing:.3em;color:var(--orange-deep);font-weight:600;text-transform:uppercase;margin-bottom:6px}
.idx-hero h1{font-family:'Baloo 2';font-weight:800;font-size:50px;margin:0;line-height:.95}
.idx-hero p{font-size:10.5px;color:var(--muted);margin:12px 0 0}
.idx-hero p span{margin:0 6px;color:var(--orange)}
.idx-grid{position:absolute;left:34px;right:34px;top:252px;display:flex;gap:44px}
.idx-col{flex:1;display:flex;flex-direction:column}
.idxrow{display:flex;align-items:center;gap:12px;padding:12.5px 0;border-bottom:1px solid var(--line)}
.idxnum{font-family:'Baloo 2';font-weight:700;font-size:12px;color:var(--orange);width:22px}
.idxname{font-size:11.8px;font-weight:500;color:var(--ink2);display:flex;flex-direction:column;line-height:1.25}
.idxname small{font-size:8.4px;color:var(--muted);font-weight:400;margin-top:2px}
.idxdots{flex:1;border-bottom:1px dotted #E3CFBE;margin:0 2px 4px}
.idxpage{font-family:'Baloo 2';font-weight:700;font-size:16px;width:30px;text-align:right}
.idx-note{position:absolute;left:34px;right:34px;top:800px;font-size:9px;color:var(--muted);text-align:center}
.idx-bgpaw{position:absolute;right:-70px;bottom:130px;width:330px;opacity:.05;transform:rotate(-16deg)}
.idx-bgpaw svg{width:100%}
/* closing */
.closing{background:var(--cream)}
.closing-center{position:absolute;left:0;right:0;top:250px;text-align:center}
.closing .brand-word{font-size:88px}
.closing .brand-sub{font-size:15px;letter-spacing:.6em;margin-left:.6em}
.closing-rule{width:56px;height:3px;background:var(--ink);border-radius:2px;margin:38px auto 24px;opacity:.85}
.closing h2{font-family:'Baloo 2';font-weight:700;font-size:26px;margin:0 0 14px}
.closing p{font-size:10.5px;line-height:1.9;color:var(--muted);margin:0}
`;
}

function cardHtml(p, x, y) {
  const price = p.inStock
    ? (p.priceCents == null ? '<span class="ask">Consultar</span>' : `<span class="cur">$</span>${esc(formatArs(p.priceCents))}`)
    : '<span class="out">Sin stock</span>';
  return `<article class="card" style="left:${x.toFixed(2)}px;top:${y.toFixed(2)}px;width:${COL_W.toFixed(2)}px;height:${CARD_H}px">
  <div class="thumb${p.inStock ? "" : " out"}"><img src="${esc(p.image)}" alt=""><span class="numtag">${esc(p.code)}</span>${p.inStock ? "" : '<span class="stocktag">Sin stock</span>'}</div>
  <div class="cbody"><h3 class="cname">${esc(p.name)}</h3><div class="cprice">${price}</div></div>
</article>`;
}

export async function generateCatalogPdf({ settings, categories, products, includeOutOfStock, baseUrl }) {
  settingsGlobal = settings;
  const started = Date.now();
  const items = products.filter((p) => p.image && (includeOutOfStock || p.inStock));
  const catById = new Map(categories.map((c) => [c.id, c]));
  const byCat = new Map();
  for (const p of items) {
    if (!byCat.has(p.categoryId)) byCat.set(p.categoryId, []);
    byCat.get(p.categoryId).push(p);
  }
  const activeCats = categories.filter((c) => (byCat.get(c.id) || []).length);
  for (const c of activeCats) {
    byCat.get(c.id).sort((a, b) => (a.sortOrder - b.sortOrder) || String(a.code).localeCompare(String(b.code), "es", { numeric: true }));
  }

  // paginate content: category starts new page, 9 cards per page
  const pages = [];
  for (const cat of activeCats) {
    const list = byCat.get(cat.id);
    for (let i = 0; i < list.length; i += PER_PAGE) {
      pages.push({ cat, items: list.slice(i, i + PER_PAGE), first: i === 0 });
    }
  }
  const catFirstPage = {};
  const contentStart = 3;
  pages.forEach((pg, i) => {
    if (pg.first) catFirstPage[pg.cat.id] = contentStart + i;
  });
  const closingPage = contentStart + pages.length;
  const edition = settings.edition;
  const totalProducts = items.length;

  const coverImages = [];
  for (const catId of [1, 9, 11, 16]) {
    const p = (byCat.get(catId) || []).find((x) => x.image);
    if (p && !coverImages.includes(p.image)) coverImages.push(p.image);
  }
  for (const p of items) {
    if (coverImages.length >= 4) break;
    if (!coverImages.includes(p.image)) coverImages.push(p.image);
  }

  const tiles = coverImages.slice(0, 4).map((img) => `<div class="tile"><img src="${esc(img)}" alt=""></div>`).join("");

  const cover = `<section class="page cover">
  <div class="cover-bg">${pawSvg()}</div>
  <div class="cover-top">${esc(settings.businessName)} <span>·</span> ACCESORIOS PARA MASCOTAS</div>
  <div class="cover-center">
    <div class="paw-line"><i></i>${pawSvg("bigpaw")}<i></i></div>
    <div class="brand-word">POROTO</div>
    <div class="brand-sub">P E T S H O P</div>
    <div class="cover-rule"></div>
    <h1 class="cover-title">CATÁLOGO</h1>
    <div class="cover-edition">${esc(edition.toUpperCase())}</div>
  </div>
  <div class="cover-wholesale">
    <div class="ws-badge">${esc(settings.coverBadge)}</div>
    <h2 class="ws-title">${esc(settings.coverTitle)}</h2>
    <p class="ws-text">${esc(settings.coverText)}</p>
  </div>
  <div class="cover-tiles">${tiles}</div>
  <div class="cover-band">
    <div class="band-left">${pawSvg("paw", "#fff")}<div class="band-copy"><span class="band-phrase">Accesorios y artículos para mascotas</span><span class="band-meta">${totalProducts} productos · Precios en pesos argentinos</span></div></div>
    <div class="band-contact">${contactLinks("band-link")}</div>
  </div>
</section>`;

  // index columns
  const idxRows = activeCats.map((c, i) => `<div class="idxrow"><span class="idxnum">${String(i + 1).padStart(2, "0")}</span><span class="idxname">${esc(c.name)}<small>${(byCat.get(c.id) || []).length} productos</small></span><span class="idxdots"></span><span class="idxpage">${catFirstPage[c.id]}</span></div>`);
  const half = Math.ceil(idxRows.length / 2);
  const index = `<section class="page">
  <header class="phead"><div class="lockup">${pawSvg("lockup-paw")}<div class="lockup-text"><div class="lockup-word">POROTO</div><div class="lockup-sub">PETSHOP</div></div></div><div class="phead-right">CATÁLOGO · ${esc(edition.toUpperCase())}</div></header>
  <div class="idx-hero"><div class="eyebrow">${esc(settings.businessName)}</div><h1>Índice</h1><p>${activeCats.length} categorías <span>·</span> ${totalProducts} productos <span>·</span> Precios en pesos argentinos</p></div>
  <div class="idx-bgpaw">${pawSvg()}</div>
  <div class="idx-grid"><div class="idx-col">${idxRows.slice(0, half).join("")}</div><div class="idx-col">${idxRows.slice(half).join("")}</div></div>
  <div class="idx-note">Todos los precios están expresados en pesos argentinos (ARS) y pueden variar sin previo aviso.</div>
  <footer class="pfoot"><span class="brand">POROTO PETSHOP</span><span class="foot-contact">${contactLinks()}</span><span class="page-no">02</span></footer>
</section>`;

  let content = "";
  pages.forEach((pg, i) => {
    const pageNo = contentStart + i;
    let cards = "";
    pg.items.forEach((p, idx) => {
      const col = idx % COLS;
      const row = Math.floor(idx / COLS);
      const x = MARGIN + col * (COL_W + GAP);
      const y = (pg.first ? TOP + BANNER_H + BANNER_MB : TOP) + row * (CARD_H + GAP);
      cards += cardHtml(p, x, y);
    });
    const banner = pg.first ? `<div class="catbanner" style="top:${TOP}px"><div class="catbanner-title">${esc(pg.cat.name)}</div><div class="catbanner-desc">${esc(pg.cat.description)}</div><div class="catbanner-count">${(byCat.get(pg.cat.id) || []).length} productos</div></div>` : "";
    content += `<section class="page">
  <header class="phead"><div class="lockup">${pawSvg("lockup-paw")}<div class="lockup-text"><div class="lockup-word">POROTO</div><div class="lockup-sub">PETSHOP</div></div></div><div class="phead-right">CATÁLOGO · ${esc(edition.toUpperCase())}</div></header>
  ${banner}${cards}
  <footer class="pfoot"><span class="brand">POROTO PETSHOP</span><span class="foot-contact">${contactLinks()}</span><span class="page-no">${String(pageNo).padStart(2, "0")}</span></footer>
</section>`;
  });

  const closing = `<section class="page closing">
  <div class="cover-bg" style="left:-110px;right:auto;top:auto;bottom:-120px;transform:rotate(-24deg);width:430px;opacity:.055">${pawSvg()}</div>
  <div class="closing-center">${pawSvg("bigpaw")}<div class="brand-word">POROTO</div><div class="brand-sub">P E T S H O P</div><div class="closing-rule"></div><h2>Gracias por acompañarnos</h2><p>Catálogo ${esc(edition)} · Precios en pesos argentinos.<br>Los precios pueden variar sin previo aviso. Los artículos marcados<br>como “Sin stock” no están disponibles por el momento.</p></div>
  <div class="cover-band"><div class="band-left">${pawSvg("paw", "#fff")}<div class="band-copy"><span class="band-phrase">Accesorios y artículos para mascotas</span><span class="band-meta">Catálogo ${esc(edition)}</span></div></div><div class="band-contact">${contactLinks("band-link")}</div></div>
</section>`;

  const html = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><base href="${baseUrl}"><meta name="author" content="${esc(settings.businessName)}"><title>${esc(settings.businessName)} — Catálogo ${esc(edition)}</title><style>${buildCss(baseUrl)}</style></head><body>${cover}${index}${content}${closing}</body></html>`;

  const chrome = resolveChrome();
  if (!chrome) throw new Error("No encontré Chrome/Edge para generar el PDF. Configurá CHROME_PATH.");
  const browser = await puppeteer.launch({
    executablePath: chrome,
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--font-render-hinting=none"],
  });
  const tmpName = `print-${Date.now()}.html`;
  const tmpPath = path.join(PDFS, tmpName);
  fs.writeFileSync(tmpPath, html, "utf-8");
  try {
    const page = await browser.newPage();
    await page.goto(`${baseUrl.replace(/\/$/, "")}/pdfs/${tmpName}`, { waitUntil: "networkidle0", timeout: 180000 });
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(Array.from(document.images).map((img) => img.complete ? Promise.resolve() : new Promise((res) => { img.onload = img.onerror = res; })));
    });
    const safeEdition = edition.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_|_$/g, "");
    const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "").replace(/(\d{8})(\d{4})/, "$1-$2");
    const filename = `Catalogo_Poroto_${safeEdition}_${stamp}.pdf`;
    await page.pdf({
      path: path.join(PDFS, filename),
      format: "A4",
      printBackground: true,
      preferCSSPageSize: true,
      margin: { top: "0", right: "0", bottom: "0", left: "0" },
    });
    console.log(`PDF generated in ${Math.round((Date.now() - started) / 1000)}s: ${filename} (${pages.length} content pages)`);
    return filename;
  } finally {
    await browser.close();
    fs.rmSync(tmpPath, { force: true });
  }
}
