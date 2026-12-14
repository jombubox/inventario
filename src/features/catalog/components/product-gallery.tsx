"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal";
import { CursorZoom } from "@/features/images/components/cursor-zoom";
import { ImagePreview, PreviewPhoto } from "@/features/images/components/image-preview";

import { ProductImagePlaceholder } from "@/features/catalog/components/product-image";
import type { PublicProductImageDTO } from "@/features/catalog/data/public-catalog-queries";
import { cn } from "@/lib/cn";

export function ProductGallery({
  images,
  title,
}: {
  images: PublicProductImageDTO[];
  title: string;
}) {
  const supported = images;
  const [selectedUrl, setSelectedUrl] = useState(supported[0]?.url ?? null);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [zoomUrl, setZoomUrl] = useState<string | null>(null);
  const selected = supported.find(({ url }) => url === selectedUrl) ?? supported[0] ?? null;

  if (!selected) {
    return <ProductImagePlaceholder className="aspect-square w-full rounded-surface border border-border" />;
  }

  return (
    <div>
      <button type="button" aria-label={`Ampliar fotos de ${title}`} onClick={() => setViewerOpen(true)}
        className="relative block aspect-square w-full cursor-zoom-in overflow-hidden rounded-surface border border-border bg-photo-surface focus-visible:ring-2 focus-visible:ring-ring">
        <CursorZoom key={selected.url} className="aspect-square w-full" onZoom={() => setZoomUrl(selected.url)}>
          <PreviewPhoto
            image={{ url: zoomUrl === selected.url ? selected.url : selected.detail ?? selected.url, srcSet: zoomUrl === selected.url ? undefined : selected.detailSrcSet, alt: selected.alt || title }}
            sizes="(min-width: 1152px) 560px, (min-width: 768px) 50vw, calc(100vw - 32px)"
            preload={selected.url === supported[0]?.url}
            className="p-5 sm:p-8"
          />
        </CursorZoom>
        <span className="pointer-events-none absolute right-3 bottom-3 grid size-10 place-items-center rounded-control border border-border bg-card text-foreground shadow-surface"><Icon name="zoom" /></span>
      </button>
      <p className="mt-2 text-xs text-muted-foreground">Abre la foto para verla más grande. En computadora, pasa el cursor para acercar.</p>
      {viewerOpen ? <Modal title={`Fotos de ${title}`} onClose={() => setViewerOpen(false)}><ImagePreview images={supported} title={title} initialIndex={Math.max(0, supported.findIndex((image) => image.url === selected.url))} /></Modal> : null}
      {supported.length > 1 ? (
        <div className="mt-3 grid grid-cols-5 gap-2" role="group" aria-label="Imágenes del producto">
          {supported.map((image, index) => {
            const active = image.url === selected.url;
            return (
              <button
                key={image.url}
                type="button"
                className={cn(
                  "relative aspect-square overflow-hidden rounded-control border bg-photo-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active ? "border-primary ring-1 ring-primary" : "border-border hover:border-input",
                )}
                onClick={() => setSelectedUrl(image.url)}
                aria-label={`Ver imagen ${index + 1} de ${supported.length}`}
                aria-pressed={active}
              >
                <PreviewPhoto image={{ url: image.url, thumbnail: image.thumbnail, alt: "" }} sizes="120px" className="p-2" />
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
