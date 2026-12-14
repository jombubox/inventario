import Link from "next/link";

import { buttonStyles } from "@/components/ui/button";

export function CatalogUnavailable({ headingLevel = 1 }: { headingLevel?: 1 | 2 }) {
  const Heading = headingLevel === 2 ? "h2" : "h1";

  return (
    <section className="public-container max-w-2xl py-16 text-center">
      <Heading className={headingLevel === 2 ? "text-h2" : "text-h1"}>Catálogo no disponible</Heading>
      <p className="mt-4 text-body text-muted-foreground">
        Por ahora no podemos confirmar precios ni existencias. Vuelve a intentarlo más tarde.
      </p>
      <Link href="/contacto" className={buttonStyles({ variant: "outline", className: "mt-6" })}>
        Contáctanos
      </Link>
    </section>
  );
}
