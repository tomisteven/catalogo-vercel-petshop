import { Link } from "react-router-dom";
import { ArrowRight, FileText, Printer, Settings2 } from "lucide-react";
import { useData } from "../context";

export function PdfPage() {
  const { settings, products } = useData();
  const printable = products.filter((p) => p.image).length;
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="eyebrow">Catálogo</div>
          <h1>PDF y compartir</h1>
          <p className="page-sub">Generá el PDF desde tu navegador con los datos actuales.</p>
        </div>
        <Link to="/settings" className="btn btn--ghost btn--desktop"><Settings2 size={18} /> Ajustes</Link>
      </div>

      <section className="pdf-hero">
        <div className="pdf-hero__icon"><Printer size={28} /></div>
        <div className="pdf-hero__text">
          <h2>Catálogo {settings.edition}</h2>
          <p>
            Incluye portada, índice, categorías, fotos, precios, stock y contactos.
            Usa {printable} productos con foto y se imprime en A4.
          </p>
        </div>
      </section>

      <div className="card-block">
        <h2 className="block-title">Cómo guardarlo</h2>
        <ol className="steps">
          <li><span>1</span><div>Abrí el catálogo para imprimir.</div></li>
          <li><span>2</span><div>En la compu, elegí <strong>Guardar como PDF</strong> en el destino de impresión. En el celular, usá <strong>Compartir → Imprimir</strong>.</div></li>
          <li><span>3</span><div>Guardá y compartí el archivo como siempre.</div></li>
        </ol>
        <Link to="/imprimir" className="btn btn--primary btn--full btn--lg" style={{ marginTop: 14 }}>
          <FileText size={19} /> Abrir catálogo para guardar PDF <ArrowRight size={18} />
        </Link>
      </div>

      <div className="card-block">
        <h2 className="block-title">Datos que se usan</h2>
        <p className="hint">
          El PDF se arma en tu navegador con los precios y el stock que están en la nube en ese momento.
          Los productos sin foto no se incluyen. Podés incluir o excluir los que no tienen stock desde el visor de impresión.
        </p>
      </div>

      <div className="card-block">
        <h2 className="block-title">Portada y contactos</h2>
        <p className="hint">Se toman de Ajustes: nombre, edición, Instagram, WhatsApp y texto mayorista.</p>
        <Link to="/settings" className="btn btn--secondary btn--full">
          <Settings2 size={18} /> Editar datos de la portada
        </Link>
      </div>
    </div>
  );
}
