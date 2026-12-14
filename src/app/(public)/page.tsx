import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { buttonStyles } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Input } from "@/components/ui/input";
import { WhatsAppLink } from "@/components/ui/whatsapp-link";
import { BrandLogoCarousel } from "@/features/catalog/components/brand-logo-carousel";
import { CatalogUnavailable } from "@/features/catalog/components/catalog-unavailable";
import { ProductCard } from "@/features/catalog/components/product-card";
import { loadPublicCatalogFilters, loadPublicProducts } from "@/features/catalog/data/public-catalog-loaders";
import { electronicsLogos, shippingLogos } from "@/features/catalog/domain/brand-logos";
import { publicCatalogFallback } from "@/features/catalog/server/public-read";

export const revalidate = 0;

export const metadata: Metadata = {
  title: "Refacciones electrónicas con identificación técnica",
  description:
    "Consulta el catálogo público de refacciones y componentes electrónicos Jombubox por SKU, número de parte, marca, tipo o modelo compatible.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "Jombubox · Refacciones electrónicas",
    description: "Catálogo técnico de componentes electrónicos para televisores.",
    url: "/",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Jombubox" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Jombubox · Refacciones electrónicas",
    description: "Catálogo técnico de componentes electrónicos para televisores.",
    images: ["/opengraph-image"],
  },
};

const catalogLink = "font-semibold text-link underline-offset-4 hover:underline";

export default async function HomePage() {
  const data = await Promise.all([
    loadPublicProducts({ sort: "recientes", page: 1 }),
    loadPublicCatalogFilters(),
  ]).catch(publicCatalogFallback);
  const [catalog, filters] = data ?? [];

  return (
    <>
      <section className="overflow-hidden bg-hero">
        <div className="public-container grid items-center gap-7 pt-12 pb-10 md:min-h-[37.5rem] md:grid-cols-2 md:gap-10 md:py-14">
          <div className="relative z-10">
            <p className="text-small font-medium text-link">Catálogo técnico Jombubox</p>
            <h1 className="mt-4 max-w-[15ch] text-display max-md:leading-[1.18]">
              Refacciones electrónicas y piezas para TV
            </h1>
            <p className="mt-4 max-w-xl text-body">
              Encuentra piezas para televisores en nuestro catálogo. Busca por SKU, número de parte, marca, tipo de componente o modelo compatible.
            </p>
            <form action="/catalogo" method="get" role="search" aria-label="Búsqueda de piezas" className="mt-8 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] md:max-lg:grid-cols-1">
              <Input
                aria-label="Buscar en el catálogo"
                name="q"
                type="search"
                maxLength={120}
                placeholder="SKU, número de parte, marca o modelo"
                className="h-12.5 px-4 shadow-surface"
              />
              <button type="submit" className={buttonStyles({ size: "lg", className: "min-h-12.5 px-6 shadow-surface" })}>
                Buscar piezas
              </button>
            </form>
            <p className="mt-4 text-small text-muted-foreground">
              ¿No encuentras la pieza que buscas? <Link href="/contacto" className={catalogLink}>Contáctanos</Link> y te ayudamos a consultar disponibilidad.
            </p>
          </div>

          <div className="relative isolate mx-auto flex min-w-0 items-center justify-center py-3 md:w-full">
            <div className="hero-artwork pointer-events-none absolute -inset-12 -z-10 sm:-inset-20" aria-hidden="true" />
            <div data-hero-boards aria-hidden="true" className="pointer-events-none mx-auto min-w-0 md:ml-auto md:mr-0">
              {/* eslint-disable-next-line @next/next/no-img-element -- The hero uses pre-encoded local WebP sizes. */}
              <img src="/images/hero-television.webp" srcSet="/images/hero-television-small.webp 480w, /images/hero-television.webp 960w"
                sizes="(min-width: 960px) 432px, (min-width: 768px) 47vw, calc(100vw - 32px)"
                width={960} height={964} alt="" fetchPriority="high" className="h-auto w-full max-w-[27rem]" />
            </div>
            <Link href="/contacto" className="absolute top-3 right-0 inline-flex min-h-10 items-center rounded-control bg-brand-navy px-3 py-2 text-xs font-semibold text-white shadow-raised hover:underline focus-visible:outline-offset-4 sm:px-5 sm:py-3 sm:text-small md:top-8">
              Consultar opciones de envío
            </Link>
            {catalog && catalog.total > 0 ? (
              <span className="pointer-events-none absolute bottom-0 left-0 rounded-control bg-brand-navy px-3 py-2 text-xs font-semibold text-white shadow-raised sm:px-5 sm:py-3 sm:text-small md:bottom-1 md:left-8">
                {catalog.total.toLocaleString("es-MX")} {catalog.total === 1 ? "pieza publicada" : "piezas publicadas"}
              </span>
            ) : null}
          </div>
        </div>
      </section>

      {catalog && filters ? (
        <section aria-labelledby="home-inventory" className="border-b border-border bg-card py-9 sm:py-10">
          <div className="public-container text-center">
            <h2 id="home-inventory" className="font-semibold">Nuestro inventario</h2>
            <p className="mt-1 text-small text-muted-foreground">Explora las piezas y refacciones del catálogo público</p>
            <dl className="mt-8 grid grid-cols-3 gap-2 sm:mt-10">
              {([
                ["Refacciones", catalog.total],
                ["Marcas", filters.brands.length],
                ["Tipos de piezas", filters.componentTypes.length],
              ] as const).map(([label, value]) => (
                <div key={label}>
                  <dt className="text-small text-muted-foreground">{label}</dt>
                  <dd className="mt-1 text-2xl font-bold tracking-tight text-link tabular-nums sm:text-4xl">{value.toLocaleString("es-MX")}</dd>
                </div>
              ))}
            </dl>
            {filters.brands.length > 0 || filters.componentTypes.length > 0 ? (
              <details className="mx-auto mt-5 max-w-3xl text-small">
                <summary className="mx-auto w-fit cursor-pointer rounded-control px-3 py-2 font-semibold text-link">Explorar por marca o componente</summary>
                <div className="mt-2 flex flex-wrap justify-center gap-2">
                  {filters.componentTypes.slice(0, 10).map((type) => (
                    <Link key={type.slug} href={`/catalogo?tipo=${type.slug}`} prefetch={false} className={buttonStyles({ variant: "outline", size: "sm" })}>{type.name} <span className="text-muted-foreground">{type.productCount}</span></Link>
                  ))}
                  {filters.brands.slice(0, 12).map((brand) => (
                    <Link key={brand.slug} href={`/catalogo?marca=${brand.slug}`} prefetch={false} className={buttonStyles({ variant: "outline", size: "sm" })}>{brand.name} <span className="text-muted-foreground">{brand.productCount}</span></Link>
                  ))}
                </div>
              </details>
            ) : null}
          </div>
        </section>
      ) : null}

      {catalog ? (
        <section id="piezas" className="public-section scroll-mt-28" aria-labelledby="home-recent">
          <div className="public-container">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 id="home-recent" className="text-h2">Piezas recién publicadas</h2>
              <Link href="/catalogo" className={`${catalogLink} flex min-h-9 items-center text-small`}>Ver catálogo completo</Link>
            </div>
            {catalog.products.length ? (
              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {catalog.products.slice(0, 8).map((product) => (
                  <ProductCard key={product.slug} product={product} headingLevel={3}
                    sizes="(min-width: 1152px) 230px, (min-width: 1024px) 24vw, (min-width: 640px) 46vw, calc(100vw - 64px)" />
                ))}
              </div>
            ) : (
              <div className="mt-5 rounded-surface border border-dashed border-border bg-card px-6 py-12 text-center">
                <p className="text-h3">Aún no hay productos públicos.</p>
              </div>
            )}
            <div className="mt-8 text-center">
              <Link href="/catalogo" className={buttonStyles()}>Explorar catálogo <Icon name="arrow" className="size-4" /></Link>
            </div>
          </div>
        </section>
      ) : <div id="piezas"><CatalogUnavailable headingLevel={2} /></div>}

      <BrandLogoCarousel id="marcas" title="Marcas de electrónicos" description="Explora refacciones y componentes para distintas marcas de televisores." logos={electronicsLogos} compact />

      <section aria-labelledby="home-contact-title" className="public-section">
        <div className="public-container grid items-center gap-8 md:grid-cols-2 md:gap-12">
          <Image src="/images/electronics-boards.webp" alt="Tarjetas electrónicas de televisores" width={1000} height={666}
            unoptimized className="aspect-[4/3] w-full rounded-surface bg-photo-surface object-cover shadow-raised" />
          <div>
            <h2 id="home-contact-title" className="max-w-lg text-h1">¿No encuentras la pieza que buscas?</h2>
            <p className="mt-4 max-w-lg text-body text-muted-foreground">Envía el número de parte, el modelo del televisor o una fotografía y te ayudamos a identificar la refacción y consultar disponibilidad.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/catalogo" className={buttonStyles()}>Ver catálogo</Link>
              <WhatsAppLink variant="outline">Preguntar por WhatsApp</WhatsAppLink>
            </div>
          </div>
        </div>
      </section>

      <BrandLogoCarousel id="paqueterias" title="Paqueterías" description="Consulta las opciones y condiciones de envío al solicitar tus piezas." logos={shippingLogos} />
    </>
  );
}
