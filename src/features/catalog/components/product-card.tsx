import Link from "next/link";

import { buttonStyles } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { WhatsAppLink } from "@/components/ui/whatsapp-link";
import { buildProductQuotationMessage, buildWhatsAppUrl } from "@/config/contact";
import { AvailabilityBadge } from "@/features/catalog/components/availability-badge";
import { ProductImage } from "@/features/catalog/components/product-image";
import type { PublicProductCardDTO } from "@/features/catalog/data/public-catalog-queries";
import { conditionLabels, formatPublicPrice } from "@/features/catalog/domain/catalog";
import { publicProductPath } from "@/features/products/domain/public-product";

export function ProductCard({ product, headingLevel = 2, sizes = "(min-width: 1152px) 235px, (min-width: 1024px) 35vw, (min-width: 640px) 46vw, calc(100vw - 64px)" }: {
  product: PublicProductCardDTO;
  headingLevel?: 2 | 3;
  sizes?: string;
}) {
  const extraModels = Math.max(product.compatibilityCount - 1, 0);
  const Heading = headingLevel === 3 ? "h3" : "h2";

  return (
    <article className="group relative flex min-w-0 flex-col rounded-surface border border-border bg-card p-3.5 shadow-surface transition-[border-color,box-shadow] hover:border-input hover:shadow-raised">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <p className="text-label text-muted-foreground">{product.componentType.name}</p>
        <AvailabilityBadge availability={product.availability} />
      </div>
      <Link href={publicProductPath(product.slug)} aria-label={product.title} prefetch={false} className="block rounded-control after:absolute after:inset-0 after:rounded-surface">
        <ProductImage image={product.primaryImage} className="aspect-[4/3] w-full rounded-control" sizes={sizes} />
        <Heading className="mt-3 font-semibold leading-snug wrap-anywhere group-hover:text-link">{product.title}</Heading>
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <p className="mt-1.5 text-small wrap-anywhere text-muted-foreground">
          {product.brand.name}
          {product.partNumber ? <> · <span className="tabular-nums">{product.partNumber}</span></> : null}
        </p>
        {product.compatibilityPreview ? (
          <p className="mt-2 text-xs leading-relaxed wrap-anywhere text-muted-foreground">
            Compatible con {product.compatibilityPreview.brand} {product.compatibilityPreview.model}
            {extraModels > 0 ? ` y ${extraModels} más` : ""}
          </p>
        ) : (
          <p className="mt-2 text-xs text-muted-foreground">Compatibilidad no especificada</p>
        )}
        {product.conditions.length > 0 ? (
          <p className="mt-1.5 text-xs text-muted-foreground">
            {product.conditions.map((condition) => conditionLabels[condition]).join(" · ")}
          </p>
        ) : null}
        <div className="mt-auto pt-3">
          <div className="border-t border-border pt-3">
            <p className="font-mono text-xs wrap-anywhere text-muted-foreground">{product.sku}</p>
            <p className="mt-0.5 text-lg font-bold tabular-nums">{formatPublicPrice(product.salePrice, product.currency)}</p>
          </div>
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
            <WhatsAppLink href={buildWhatsAppUrl(buildProductQuotationMessage(product))} size="sm"
              className="relative z-10 min-h-10" aria-label={`Cotizar ${product.title} por WhatsApp (abre en otra pestaña)`}>
              Cotizar
            </WhatsAppLink>
            <span aria-hidden="true" className={buttonStyles({ variant: "outline", size: "sm", className: "min-h-10" })}>
              Ver más <Icon name="arrow" className="size-4" />
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}
