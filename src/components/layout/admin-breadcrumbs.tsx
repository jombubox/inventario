"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const segmentLabels: Record<string, string> = {
  ventas: "Ventas",
  nueva: "Nueva venta",
  recibo: "Recibo comercial",
  archivados: "Archivados",
  productos: "Productos",
  marcas: "Marcas",
  "tipos-de-pieza": "Tipos de pieza",
  nuevo: "Nuevo producto",
  inventario: "Inventario",
  ubicaciones: "Ubicaciones",
  importar: "Importar inventario",
  movimientos: "Movimientos",
  auditoria: "Auditoría",
};

export function AdminBreadcrumbs() {
  const pathname = usePathname();
  const segments = pathname.split("/").filter(Boolean).slice(1);

  return (
    <nav data-admin-chrome
      aria-label="Migas de pan"
      className="px-4 pt-4 text-small text-muted-foreground sm:px-7 lg:px-8"
    >
      <ol className="flex flex-wrap items-center gap-2">
        <li>
          {segments.length === 0 ? (
            <span aria-current="page">Panel de control</span>
          ) : (
            <Link href="/admin" className="hover:text-navy hover:underline">
              Tablero principal
            </Link>
          )}
        </li>
        {segments.map((segment, index) => {
          const href = `/admin/${segments.slice(0, index + 1).join("/")}`;
          const isCurrent = index === segments.length - 1;
          const label =
            segmentLabels[segment] ??
            (segments[index - 1] === "productos" ? "Editar producto" : "Detalle");

          return (
            <li key={href} className="flex items-center gap-2">
              <span aria-hidden="true">/</span>
              {isCurrent ? (
                <span aria-current="page">{label}</span>
              ) : (
                <Link href={href} className="hover:text-navy hover:underline">
                  {label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
