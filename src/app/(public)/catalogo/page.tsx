import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { buttonStyles } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { ActiveFilters } from "@/features/catalog/components/active-filters";
import { CatalogFilters } from "@/features/catalog/components/catalog-filters";
import { CatalogPagination } from "@/features/catalog/components/catalog-pagination";
import { CatalogUnavailable } from "@/features/catalog/components/catalog-unavailable";
import { MobileFilterDialog } from "@/features/catalog/components/mobile-filter-dialog";
import { ProductCard } from "@/features/catalog/components/product-card";
import {
  catalogFilterCount,
  catalogQueryRecord,
  parseCatalogSearchParams,
  type CatalogSearchParams,
} from "@/features/catalog/domain/catalog-query";
import { loadPublicCatalogFilters, loadPublicProducts } from "@/features/catalog/data/public-catalog-loaders";
import { publicCatalogFallback } from "@/features/catalog/server/public-read";

export const revalidate = 0;

type CatalogPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ searchParams }: CatalogPageProps): Promise<Metadata> {
  const query = parseCatalogSearchParams(await searchParams);
  const filtered = Object.keys(catalogQueryRecord(query)).length > 0;
  const title = query.q ? `Resultados para “${query.q}”` : "Catálogo de refacciones";

  return {
    title,
    description:
      "Busca y filtra refacciones electrónicas por marca, componente, modelo, condición, disponibilidad y precio.",
    alternates: { canonical: "/catalogo" },
    robots: filtered ? { index: false, follow: true } : { index: true, follow: true },
    openGraph: {
      title: `${title} | Jombubox`,
      description: "Catálogo técnico público de Jombubox.",
      url: "/catalogo",
      images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Catálogo Jombubox" }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | Jombubox`,
      description: "Catálogo técnico público de Jombubox.",
      images: ["/opengraph-image"],
    },
  };
}

function PreservedInputs({ values }: { values: Record<string, string> }) {
  return Object.entries(values).map(([name, value]) => (
    <input key={name} type="hidden" name={name} value={value} />
  ));
}

function CatalogLoadingSkeleton() {
  return (
    <div className="public-container py-10" aria-label="Cargando catálogo">
      <Skeleton className="h-10 w-64" />
      <Skeleton className="mt-4 h-12 max-w-3xl" />
      <div className="mt-10 grid gap-8 lg:grid-cols-[15.5rem_minmax(0,1fr)]">
        <Skeleton className="hidden h-[34rem] rounded-surface lg:block" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 min-[1120px]:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} className="h-[27rem] rounded-surface" />
          ))}
        </div>
      </div>
    </div>
  );
}

export default async function CatalogPage({ searchParams }: CatalogPageProps) {
  const query = parseCatalogSearchParams(await searchParams);
  return (
    <Suspense key={JSON.stringify(query)} fallback={<CatalogLoadingSkeleton />}>
      <CatalogContent query={query} />
    </Suspense>
  );
}

async function CatalogContent({ query }: { query: CatalogSearchParams }) {
  const data = await Promise.all([loadPublicProducts(query), loadPublicCatalogFilters()]).catch(publicCatalogFallback);
  if (!data) return <CatalogUnavailable />;
  const [catalog, filters] = data;
  return <CatalogResults query={query} catalog={catalog} {...filters} />;
}

function CatalogResults({ query, catalog, brands, componentTypes }: Awaited<ReturnType<typeof loadPublicCatalogFilters>> & {
  query: CatalogSearchParams;
  catalog: Awaited<ReturnType<typeof loadPublicProducts>>;
}) {
  const filterCount = catalogFilterCount(query);
  const searchContext = catalogQueryRecord(query, { q: undefined, page: 1 });
  const sortContext = catalogQueryRecord(query, { sort: undefined, page: 1 });

  return (
    <div className="bg-background">
      <section className="border-b border-border bg-hero py-9 sm:py-12">
        <div className="public-container">
          <h1 className="text-h1">Catálogo técnico</h1>
          <p className="mt-3 max-w-2xl text-body text-muted-foreground">
            Identifica piezas por sus datos técnicos. Las existencias publicadas son orientativas y se confirman al cotizar.
          </p>
          <form action="/catalogo" method="get" role="search" className="mt-6 grid max-w-2xl gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
            <PreservedInputs values={searchContext} />
            <label htmlFor="catalog-search" className="sr-only">
              Buscar productos
            </label>
            <Input
              id="catalog-search"
              type="search"
              name="q"
              defaultValue={query.q ?? ""}
              maxLength={120}
              placeholder="SKU, número de parte, marca, tipo o modelo"
              className="h-12 px-4 shadow-surface"
            />
            <button type="submit" className={buttonStyles({ size: "lg" })}>
              <Icon name="search" /> Buscar
            </button>
          </form>
        </div>
      </section>

      <div className="public-container py-8 lg:py-10">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-small text-muted-foreground" aria-live="polite">
            <strong className="text-foreground">{catalog.total}</strong>{" "}
            {catalog.total === 1 ? "producto encontrado" : "productos encontrados"}
          </p>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
            <MobileFilterDialog activeCount={filterCount}>
              <CatalogFilters
                query={query}
                brands={brands}
                componentTypes={componentTypes}
                idPrefix="mobile"
              />
            </MobileFilterDialog>
            <form action="/catalogo" method="get" className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
              <PreservedInputs values={sortContext} />
              <label htmlFor="catalog-sort" className="sr-only">
                Ordenar catálogo
              </label>
              <Select
                id="catalog-sort"
                name="sort"
                defaultValue={query.sort}
                className="text-small"
              >
                <option value="recientes">Más recientes</option>
                <option value="nombre-asc">Nombre A–Z</option>
                <option value="nombre-desc">Nombre Z–A</option>
                <option value="precio-asc">Precio menor a mayor</option>
                <option value="precio-desc">Precio mayor a menor</option>
              </Select>
              <button type="submit" className={buttonStyles({ variant: "outline" })}>
                Ordenar
              </button>
            </form>
          </div>
        </div>

        <div className="mt-5">
          <ActiveFilters query={query} brands={brands} componentTypes={componentTypes} />
        </div>

        <div className="mt-7 grid gap-8 lg:grid-cols-[15.5rem_minmax(0,1fr)]">
          <aside className="hidden lg:block" aria-label="Filtros del catálogo">
            <div className="rounded-surface border border-border bg-card p-4 shadow-surface min-[1100px]:p-5">
              <h2 className="text-h3 text-navy">Filtros</h2>
              <div className="mt-5">
                <CatalogFilters
                  query={query}
                  brands={brands}
                  componentTypes={componentTypes}
                  idPrefix="desktop"
                />
              </div>
            </div>
          </aside>

          <div className="min-w-0">
            {catalog.products.length > 0 ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 min-[1120px]:grid-cols-3">
                {catalog.products.map((product) => (
                  <ProductCard key={product.slug} product={product} />
                ))}
              </div>
            ) : (
              <section className="rounded-surface border border-dashed border-border bg-card px-6 py-16 text-center">
                <h2 className="text-h2 text-navy">No encontramos coincidencias.</h2>
                <p className="mx-auto mt-3 max-w-lg text-body text-muted-foreground">
                  Revisa el SKU o elimina algunos filtros. Solo se muestran productos públicos y activos.
                </p>
                <Link href="/catalogo" className={buttonStyles({ variant: "outline", className: "mt-6" })}>
                  Ver todo el catálogo
                </Link>
              </section>
            )}
            <CatalogPagination query={query} pageCount={catalog.pageCount} />
          </div>
        </div>
      </div>
    </div>
  );
}
