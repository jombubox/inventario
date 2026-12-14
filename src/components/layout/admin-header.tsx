import Link from "next/link";

import { AdminMobileNav } from "@/components/layout/admin-mobile-nav";
import { Brand } from "@/components/layout/brand";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Button } from "@/components/ui/button";
import { logoutAction } from "@/features/auth/server/actions";

export function AdminHeader() {
  return (
    <header data-admin-chrome className="sticky top-0 z-20 bg-header text-header-foreground shadow-surface">
      <a href="#gestion" className="sr-only z-10 rounded-control bg-card p-3 text-foreground focus:not-sr-only focus:absolute focus:top-1 focus:left-2">Ir al contenido</a>
      <div className="flex min-h-16 items-center justify-between gap-2 px-4 sm:px-7 lg:px-8">
        <Link href="/admin" aria-label="Jombubox, tablero principal" className="inline-flex min-h-11 items-center rounded-control focus-visible:outline-current lg:hidden">
          <Brand admin inverse />
        </Link>
        <p className="hidden font-semibold lg:block">Gestión de inventario</p>
        <div className="flex items-center gap-1.5 sm:gap-2">
          <ThemeToggle />
          <form action={logoutAction}>
            <Button type="submit" variant="ghost" className="text-header-foreground hover:bg-current/10 focus-visible:ring-header-foreground focus-visible:ring-offset-header">Salir</Button>
          </form>
          <AdminMobileNav />
        </div>
      </div>
    </header>
  );
}
