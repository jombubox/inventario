"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const pages = [
  { href: "/", label: "Inicio" },
  { href: "/catalogo", label: "Catálogo" },
  { href: "/contacto", label: "Contáctanos" },
];

export function PublicNavLinks() {
  const pathname = usePathname();

  return pages.map(({ href, label }) => (
    <Link
      key={href}
      href={href}
      aria-current={pathname === href || pathname.startsWith(`${href}/`) ? "page" : undefined}
      className="inline-flex min-h-11 items-center rounded-control px-3 text-small font-semibold transition-colors hover:bg-current/10 focus-visible:outline-current aria-[current=page]:bg-current/15 aria-[current=page]:underline aria-[current=page]:underline-offset-4"
    >
      {label}
    </Link>
  ));
}
