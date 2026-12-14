import Link from "next/link";

import { AdminNavLink } from "@/components/layout/admin-nav-link";
import { adminNavigation } from "@/components/layout/admin-navigation";
import { Brand } from "@/components/layout/brand";
import { AdminQuickAddButton } from "@/features/inventory/components/quick-add-inventory";

const sections = [
  ["workspace", "Operación"],
  ["catalog", "Catálogo"],
  ["organization", "Organización"],
  ["other", "Herramientas"],
] as const;

export function AdminNavigation({ mobile = false }: { mobile?: boolean }) {
  return (
    <nav aria-label={mobile ? "Navegación móvil de gestión" : "Navegación de gestión"}
      className={mobile ? "" : "flex-1 overflow-y-auto overscroll-contain p-4"}>
      {!mobile ? <AdminQuickAddButton className="mb-6 shadow-surface" /> : null}
      {sections.map(([section, label], index) => (
        <div key={section} className={index === 0 ? "" : "mt-4 border-t border-border pt-4"}>
          <p className="mb-1 px-3 text-label text-muted-foreground">{label}</p>
          <ul className="space-y-1">
            {adminNavigation.filter((item) => item.section === section).map((item) => (
              <li key={item.href}><AdminNavLink href={item.href} label={item.label} icon={item.icon} /></li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function AdminSidebar() {
  return (
    <aside data-admin-chrome className="sticky top-0 hidden h-dvh flex-col border-r border-border bg-card lg:flex">
      <div className="flex min-h-16 items-center bg-brand-navy px-5 text-white">
        <Link href="/admin" aria-label="Jombubox, tablero principal" className="inline-flex min-h-11 items-center rounded-control focus-visible:outline-current">
          <Brand admin inverse />
        </Link>
      </div>
      <AdminNavigation />
    </aside>
  );
}
