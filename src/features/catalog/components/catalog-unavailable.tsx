import Link from "next/link";

export function CatalogUnavailable() {
  return (
    <section className="mx-auto min-h-[50dvh] max-w-2xl px-5 py-20 text-center">
      <h1 className="text-h1 text-navy">Catálogo no disponible</h1>
      <p className="mt-4 text-body text-muted-foreground">
        Por ahora no podemos confirmar precios ni existencias. Vuelve a intentarlo más tarde.
      </p>
      <Link href="/contacto" className="mt-6 inline-block font-semibold text-primary hover:underline">
        Contáctanos
      </Link>
    </section>
  );
}
