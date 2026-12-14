import Link from "next/link";

import { Brand } from "@/components/layout/brand";
import { buildWhatsAppUrl, contact, genericContactMessage } from "@/config/contact";

const linkStyle = "inline-flex min-h-9 items-center rounded-sm text-footer-foreground hover:text-white hover:underline focus-visible:outline-current";

export function PublicFooter() {
  const year = new Intl.DateTimeFormat("es-MX", { year: "numeric", timeZone: "America/Mexico_City" }).format(new Date());

  return (
    <footer data-public-footer className="bg-footer text-footer-foreground">
      <div className="public-container">
        <div className="grid gap-8 py-12 sm:grid-cols-[minmax(0,1.3fr)_1fr_1fr] sm:py-14">
          <div>
            <Link href="/" aria-label="Jombubox, página de inicio" className="inline-flex min-h-11 items-center rounded-control focus-visible:outline-current">
              <Brand inverse />
            </Link>
            <p className="mt-1 max-w-xs text-small">Refacciones electrónicas para televisores. Busca por marca, modelo o número de parte.</p>
            <a href={buildWhatsAppUrl(genericContactMessage)} target="_blank" rel="noopener noreferrer" className={`${linkStyle} mt-3 flex-wrap gap-x-1.5`}>
              WhatsApp <span className="whitespace-nowrap font-semibold text-white">{contact.displayPhone}</span><span className="sr-only"> (abre en otra pestaña)</span>
            </a>
          </div>
          <nav aria-label="Explorar refacciones">
            <p className="font-semibold text-white">Refacciones</p>
            <ul className="mt-2 text-small">
              <li><Link href="/catalogo" className={linkStyle}>Catálogo técnico</Link></li>
              <li><Link href="/#piezas" className={linkStyle}>Piezas recientes</Link></li>
              <li><Link href="/#marcas" className={linkStyle}>Marcas de electrónicos</Link></li>
            </ul>
          </nav>
          <nav aria-label="Ayuda">
            <p className="font-semibold text-white">Ayuda</p>
            <ul className="mt-2 text-small">
              <li><Link href="/contacto" className={linkStyle}>Contáctanos</Link></li>
              <li><Link href="/#paqueterias" className={linkStyle}>Paqueterías</Link></li>
            </ul>
          </nav>
        </div>
        <p className="border-t border-white/15 py-5 text-small">© {year} Jombubox. Todos los derechos reservados.</p>
      </div>
    </footer>
  );
}
