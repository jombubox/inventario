import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AvailabilityBadge } from "@/features/catalog/components/availability-badge";
import { CatalogUnavailable } from "@/features/catalog/components/catalog-unavailable";
import { ProductCard } from "@/features/catalog/components/product-card";
import { ProductGallery } from "@/features/catalog/components/product-gallery";
import { ProductQuotation } from "@/features/catalog/components/product-quotation";
import { buildProductQuotationMessage, buildWhatsAppUrl, productQuotationLabel } from "@/config/contact";
import {
  loadPublicProductBySlug,
  loadRelatedProducts,
} from "@/features/catalog/data/public-catalog-loaders";
import type { PublicProductDetailDTO } from "@/features/catalog/data/public-catalog-queries";
import {
  conditionLabels,
  formatPublicPrice,
} from "@/features/catalog/domain/catalog";
import {
  buildBreadcrumbJsonLd,
  buildProductJsonLd,
  serializeJsonLd,
} from "@/features/catalog/seo/product-json-ld";
import { publicCatalogFallback } from "@/features/catalog/server/public-read";
import { absoluteSiteUrl } from "@/lib/site-url";
import { publicProductPath } from "@/features/products/domain/public-product";
import { formatProductCondition } from "@/features/products/domain/product-condition";

export const revalidate = 0;

type ProductPageProps = { params: Promise<{ slug: string }> };

async function RelatedProductsSection({ product }: { product: PublicProductDetailDTO }) {
  const { slug, brand, componentType, compatibilities } = product;
  const related = await loadRelatedProducts({ slug, brand, componentType, compatibilities }).catch(publicCatalogFallback);
  if (!related?.length) return null;

  return (
    <section className="mt-14 border-t border-border pt-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-h2 text-navy">Productos relacionados</h2>
        </div>
        <Link href="/catalogo" className={buttonStyles({ variant: "outline", size: "sm" })}>
          Ver catálogo
        </Link>
      </div>
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {related.map((item) => <ProductCard key={item.slug} product={item} headingLevel={3} />)}
      </div>
    </section>
  );
}

function RelatedProductsSkeleton() {
  return (
    <section className="mt-14 border-t border-border pt-10" aria-label="Cargando productos relacionados">
      <Skeleton className="h-9 w-64 max-w-full" />
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-[27rem] rounded-2xl" />
        ))}
      </div>
    </section>
  );
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await loadPublicProductBySlug(slug).catch(publicCatalogFallback);
  if (product === undefined) return { title: "Catálogo temporalmente no disponible" };
  if (!product) notFound();

  const description =
    product.description?.slice(0, 155) ??
    `${product.componentType.name} ${product.brand.name}${product.partNumber ? ` ${product.partNumber}` : ""}. Consulta disponibilidad en Jombubox.`;
  const fallbackImage = absoluteSiteUrl("/opengraph-image") ?? "/opengraph-image";
  const socialImage = product.primaryImage
    ? { url: product.primaryImage.detail ?? product.primaryImage.url, alt: product.primaryImage.alt }
    : { url: fallbackImage, alt: "Jombubox", width: 1200, height: 630 };

  return {
    title: product.title,
    description,
    alternates: { canonical: publicProductPath(product.slug) },
    robots: { index: true, follow: true },
    openGraph: {
      type: "website",
      title: `${product.title} | Jombubox`,
      description,
      url: publicProductPath(product.slug),
      images: [socialImage],
    },
    twitter: {
      card: "summary_large_image",
      title: `${product.title} | Jombubox`,
      description,
      images: [socialImage.url],
    },
  };
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const product = await loadPublicProductBySlug(slug).catch(publicCatalogFallback);
  if (product === undefined) return <CatalogUnavailable />;
  if (!product) notFound();

  const productUrl = absoluteSiteUrl(publicProductPath(product.slug));
  const productJsonLd = buildProductJsonLd(product, productUrl, { includeAvailability: false });
  const breadcrumbJsonLd = buildBreadcrumbJsonLd(
    product,
    absoluteSiteUrl("/"),
    absoluteSiteUrl("/catalogo"),
    productUrl,
  );

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(productJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbJsonLd) }} />

      <div className="public-container pt-7 pb-28 md:pb-10 lg:pt-9">
        <nav aria-label="Migas de pan" className="mb-7 flex flex-wrap items-center gap-2 text-small text-muted-foreground">
          <Link href="/" className="hover:text-foreground hover:underline">Inicio</Link>
          <span aria-hidden="true">/</span>
          <Link href="/catalogo" className="hover:text-foreground hover:underline">Catálogo</Link>
          <span aria-hidden="true">/</span>
          <span className="line-clamp-1 text-foreground" aria-current="page">{product.title}</span>
        </nav>

        <section aria-labelledby="product-title" className="grid items-start gap-x-8 gap-y-5 md:grid-cols-2 md:grid-rows-[auto_1fr] lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] lg:gap-x-12">
          <header className="min-w-0 md:col-start-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge>{product.componentType.name}</Badge>
              <AvailabilityBadge availability={product.availability} />
            </div>
            <h1 id="product-title" className="mt-3 text-h1 wrap-anywhere text-navy">{product.title}</h1>
            <p className="mt-2 text-body wrap-anywhere text-muted-foreground">
              {product.brand.name}
              {product.partNumber ? ` · Número de parte ${product.partNumber}` : ""}
            </p>
          </header>
          <div className="min-w-0 md:col-start-1 md:row-span-2 md:row-start-1">
            <ProductGallery images={product.images} title={product.title} />
          </div>
          <div className="min-w-0 rounded-surface border border-border bg-card p-4 shadow-surface sm:p-6 md:col-start-2">
            <dl className="grid grid-cols-[minmax(0,1fr)_minmax(0,auto)] gap-x-4 gap-y-3 rounded-surface bg-muted px-4 py-3.5">
              <div>
                <dt className="text-label uppercase tracking-wide text-muted-foreground">SKU <span className="normal-case">Jombubox</span></dt>
                <dd className="mt-1 break-all font-mono text-sm font-semibold text-navy">{product.sku}</dd>
              </div>
              <div>
                <dt className="text-label uppercase tracking-wide text-muted-foreground">Precio</dt>
                <dd className="mt-1 text-lg font-bold text-navy tabular-nums">
                  {formatPublicPrice(product.salePrice, product.currency)}
                </dd>
              </div>
              <div className="col-span-2 border-t border-border pt-3">
                <dt className="text-label uppercase tracking-wide text-muted-foreground">Condición</dt>
                <dd className="mt-1 font-semibold text-navy">{formatProductCondition(product.condition)}</dd>
              </div>
              {product.warranty ? <div><dt className="text-small text-muted-foreground">Garantía</dt><dd className="mt-1 break-words font-semibold text-navy">{product.warranty}</dd></div> : null}
            </dl>

            <ProductQuotation href={buildWhatsAppUrl(buildProductQuotationMessage(product))} label={productQuotationLabel(product)} title={product.title} />

            <div className="mt-6">
              <h2 className="text-label uppercase tracking-wide text-muted-foreground">Condiciones disponibles</h2>
              {product.conditions.length > 0 ? (
                <div className="mt-2 flex flex-wrap gap-2">
                  {product.conditions.map((condition) => (
                    <Badge key={condition} variant="primary">{conditionLabels[condition]}</Badge>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-small text-muted-foreground">Sin piezas disponibles en este momento.</p>
              )}
            </div>
          </div>
        </section>

        <div className="mt-12 grid gap-8 border-t border-border pt-10 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,0.72fr)]">
          <section>
            <h2 className="text-h2 text-navy">Descripción</h2>
            <p className="mt-4 whitespace-pre-wrap text-body wrap-anywhere text-muted-foreground">
              {product.description?.trim() || "No hay una descripción pública adicional para este producto."}
            </p>
          </section>

          <section className="rounded-surface border border-border bg-card p-5 shadow-surface sm:p-6">
            <h2 className="text-h3 text-navy">Compatibilidad declarada</h2>
            {product.compatibilities.length > 0 ? (
              <ul className="mt-4 divide-y divide-border">
                {product.compatibilities.map((compatibility) => (
                  <li key={`${compatibility.brand}-${compatibility.model}`} className="py-3 first:pt-0 last:pb-0">
                    <p className="font-semibold text-foreground">{compatibility.brand}</p>
                    <p className="mt-1 text-small wrap-anywhere text-muted-foreground">{compatibility.model}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-small text-muted-foreground">No hay modelos compatibles publicados.</p>
            )}
            <p className="mt-5 rounded-xl bg-warning/10 p-3 text-small text-warning">
              Verifica número de parte, conectores y revisión de la tarjeta antes de adquirirla. Un modelo compatible no garantiza todas sus variantes.
            </p>
          </section>
        </div>

        <Suspense fallback={<RelatedProductsSkeleton />}>
          <RelatedProductsSection product={product} />
        </Suspense>
      </div>
    </>
  );
}
