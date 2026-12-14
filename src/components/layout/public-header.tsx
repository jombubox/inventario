import Link from "next/link";

import { Brand } from "@/components/layout/brand";
import { PublicMobileMenu } from "@/components/layout/public-mobile-menu";
import { PublicNavLinks } from "@/components/layout/public-nav-links";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { buttonStyles } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Input } from "@/components/ui/input";
import { WhatsAppLink } from "@/components/ui/whatsapp-link";
import { buildWhatsAppUrl, contact, genericContactMessage } from "@/config/contact";

export function PublicHeader() {
  return (
    <header className="public-header sticky top-0 z-30 bg-header text-header-foreground shadow-surface">
      <a href="#contenido" className="sr-only z-10 rounded-control bg-card p-3 text-foreground focus:not-sr-only focus:absolute focus:top-1 focus:left-2">Ir al contenido</a>
      <div className="bg-brand-navy text-xs">
        <div className="public-container flex min-h-8 items-center justify-between gap-4 py-1.5">
          <a href={buildWhatsAppUrl(genericContactMessage)} target="_blank" rel="noopener noreferrer" className="rounded-sm hover:underline focus-visible:outline-current">
            WhatsApp <span className="whitespace-nowrap">{contact.displayPhone}</span><span className="sr-only"> (abre en otra pestaña)</span>
          </a>
          <span className="hidden md:inline">Refacciones para televisores</span>
          <Link href="/contacto" className="hidden rounded-sm hover:underline focus-visible:outline-current sm:inline">Consulta disponibilidad y envíos</Link>
        </div>
      </div>
      <div className="public-container flex min-h-15 items-center justify-between gap-2 py-2 lg:gap-6">
        <Link href="/" aria-label="Jombubox, página de inicio" className="inline-flex min-h-11 shrink-0 items-center rounded-control focus-visible:outline-current">
          <Brand inverse />
        </Link>
        <form role="search" aria-label="Búsqueda en la navegación" method="get" action="/catalogo" className="ml-auto hidden min-w-0 max-w-[34.5rem] flex-1 items-center gap-2 lg:flex">
          <Input type="search" name="q" aria-label="Buscar refacciones" maxLength={120} placeholder="SKU, número de parte, marca o modelo" className="h-9 bg-field px-4 text-small" />
          <button aria-label="Buscar en la navegación" type="submit" className={buttonStyles({ variant: "secondary", size: "sm", className: "px-3 focus-visible:ring-header-foreground focus-visible:ring-offset-header" })}>
            <Icon name="search" className="size-4.5" />
          </button>
        </form>
        <div className="flex shrink-0 items-center gap-1.5">
          <nav aria-label="Navegación principal" className="hidden items-center gap-0.5 lg:flex">
            <PublicNavLinks />
            <WhatsAppLink className="ml-1 focus-visible:ring-header-foreground focus-visible:ring-offset-header">WhatsApp</WhatsAppLink>
          </nav>
          <ThemeToggle />
          <PublicMobileMenu />
        </div>
      </div>
    </header>
  );
}
