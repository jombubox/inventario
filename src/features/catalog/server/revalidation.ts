import "server-only";

import { revalidateTag } from "next/cache";

import { publicCatalogTags } from "./cache-tags";

export function revalidatePublicCatalog(change: "catalog" | "display" = "catalog"): void {
  // Both Server Actions and route handlers call this after commit. Expire
  // immediately so a refresh cannot serve an unpublished product.
  revalidateTag(publicCatalogTags.products, { expire: 0 });
  if (change === "catalog") {
    revalidateTag(publicCatalogTags.filters, { expire: 0 });
    revalidateTag(publicCatalogTags.sitemap, { expire: 0 });
  }
}
