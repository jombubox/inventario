import type { MetadataRoute } from "next";

import { loadPublicSitemap } from "@/features/catalog/data/public-catalog-loaders";
import { getSiteUrl } from "@/lib/site-url";
import { publicProductPath } from "@/features/products/domain/public-product";

export const revalidate = 0;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();
  if (!siteUrl) return [];

  const productRows = await loadPublicSitemap();
  return [
    { url: new URL("/", siteUrl).toString(), changeFrequency: "weekly", priority: 1 },
    { url: new URL("/catalogo", siteUrl).toString(), changeFrequency: "daily", priority: 0.9 },
    { url: new URL("/contacto", siteUrl).toString(), changeFrequency: "monthly", priority: 0.5 },
    ...productRows.map((product) => ({
      url: new URL(publicProductPath(product.slug), siteUrl).toString(),
      lastModified: product.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
  ];
}
