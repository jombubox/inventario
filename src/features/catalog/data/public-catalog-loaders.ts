import "server-only";

import { unstable_cache } from "next/cache";
import { cache } from "react";

import { getDb } from "@/db";
import {
  getPublicCatalogFilters,
  getPublicProductBySlug,
  getPublicProducts,
  getPublicProductSitemapEntries,
  getRelatedProducts,
  type PublicProductDetailDTO,
} from "@/features/catalog/data/public-catalog-queries";
import { catalogFilterCount, type CatalogSearchParams } from "@/features/catalog/domain/catalog-query";
import { publicCatalogTags } from "@/features/catalog/server/cache-tags";
import { readPublicCatalog } from "@/features/catalog/server/public-read";

const PRODUCTS_SECONDS = 300;
const FACETS_SECONDS = 1800;
const SITEMAP_SECONDS = 1800;
const MAX_CACHED_PAGE = 3;

function cacheWindow(seconds: number): number {
  // Rotate the key at the freshness deadline so an expired value cannot be
  // served while Next revalidates it in the background.
  return Math.floor(Date.now() / (seconds * 1000));
}

const inFlight = new Map<string, Promise<unknown>>();

function publicCache<Args extends unknown[], Result>(
  key: string,
  revalidate: number,
  tags: string[],
  load: (...args: Args) => Promise<Result>,
) {
  const read = unstable_cache(async (_window: number, ...args: Args) => {
    const query = () => readPublicCatalog(key, () => load(...args));
    // A Worker cannot share another request's pending I/O.
    if (process.env.NEXT_RUNTIME !== "nodejs" || "caches" in globalThis) return query();
    const requestKey = JSON.stringify([key, _window, ...args]);
    const pending = inFlight.get(requestKey) as Promise<Result> | undefined;
    if (pending) return pending;
    const started = query().finally(() => inFlight.delete(requestKey));
    inFlight.set(requestKey, started);
    return started;
  }, ["jombubox-public-v1", key], { revalidate, tags });
  return (...args: Args) => read(cacheWindow(revalidate), ...args);
}

const cachedListing = publicCache("listing", PRODUCTS_SECONDS, [publicCatalogTags.products],
  (sort: CatalogSearchParams["sort"], page: number) => getPublicProducts(getDb(), { sort, page }));

export function loadPublicProducts(query: CatalogSearchParams) {
  // Free text, arbitrary price ranges and filter combinations stay out of the
  // persistent cache. The parser canonicalizes default sorting and page numbers.
  return !query.q && catalogFilterCount(query) === 0 && query.page <= MAX_CACHED_PAGE
    ? cachedListing(query.sort, query.page)
    : readPublicCatalog("search", () => getPublicProducts(getDb(), query));
}

export const loadPublicCatalogFilters = publicCache("filters", FACETS_SECONDS, [publicCatalogTags.filters],
  () => getPublicCatalogFilters(getDb()));

class PublicProductMissing extends Error {}

const cachedDetail = publicCache("detail", PRODUCTS_SECONDS, [publicCatalogTags.products],
  async (slug: string) => {
    const product = await getPublicProductBySlug(getDb(), slug);
    // Keep the key space proportional to real published products.
    if (!product) throw new PublicProductMissing();
    return { ...product, updatedAt: product.updatedAt.toISOString() };
  });

export const loadPublicProductBySlug = cache(async (slug: string): Promise<PublicProductDetailDTO | null> => {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(slug)) return null;
  try {
    const product = await cachedDetail(slug);
    return { ...product, updatedAt: new Date(product.updatedAt) };
  } catch (error) {
    if (error instanceof PublicProductMissing) return null;
    throw error;
  }
});

export const loadRelatedProducts = publicCache("related", PRODUCTS_SECONDS, [publicCatalogTags.products],
  (product: Pick<PublicProductDetailDTO, "slug" | "brand" | "componentType" | "compatibilities">) =>
    getRelatedProducts(getDb(), product));

export const loadPublicSitemap = publicCache("sitemap", SITEMAP_SECONDS, [publicCatalogTags.sitemap],
  async () => (await getPublicProductSitemapEntries(getDb()))
    .map(({ slug, updatedAt }) => ({ slug, updatedAt: updatedAt.toISOString() })));
