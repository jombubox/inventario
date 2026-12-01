# Jombubox product image optimization

## Architecture

Production stays on Vercel at `www.jombubox.com`. The existing R2 bucket stores originals and derivatives. No DNS, custom domain, Cloudflare Images subscription or additional storage service is required.

The current production application publishes the configured R2 development URL and passes product photos through `/_next/image`. The full-resolution viewer requests the R2 URL directly. The direct upload flow writes a temporary R2 object by presigned PUT, validates its size, type, ETag and SHA-256, then uses a conditional server-side copy and a locked PostgreSQL transaction. The edit, reorder and delete flows already share catalog invalidations from Neon PR #3. PR #3 was open and unmerged when inspected. The production alias pointed to Vercel deployment `dpl_7Ntd3GyA18t53tajisSQPiHuJkPd`, source `af23302`. The image PR is stacked on PR #3 and excludes the separate uncommitted upload-reliability work.

The verified production R2 CORS rule allows PUT with Content-Type from `www.jombubox.com`, `jombubox.com` and the existing `inventario-five-mu` and `inventario-jombubox1` Vercel aliases, with a 300-second preflight cache. A bounded read-only inventory listed 20 JPEGs under `products/`. The sample averaged 3.56 MB and ranged from 2.58 to 4.59 MB. That key-ordered sample is not an estimate of the bucket's total size. Cloudflare management authentication was expired, so bucket-wide operation, storage and bandwidth totals could not be read. [Cloudflare R2 analytics](https://developers.cloudflare.com/r2/platform/metrics-analytics/)

### Upload and rendition settings

| Rendition | Longest edge | Encoding |
| --- | ---: | --- |
| Thumbnail | 320 px | WebP quality 80 |
| Catalog | 640 px | WebP quality 82 |
| Detail | 1280 px | WebP quality 88 |
| Original | Original dimensions | Original bytes and format |

The browser still uploads originals directly to the existing temporary R2 prefix. Confirmation uses the verified bytes already in memory and records the original before attempting optimization. Sharp checks the decoded format and dimensions, rejects input beyond 32 megapixels or an edge beyond 16,384 pixels, auto-orients derivatives and converts them to sRGB. Derivatives retain aspect ratio and alpha. Sharp omits metadata and avoids enlargement. We skip insignificant encodes, redundant variants, adequately sized WebP sources and derivatives of animated sources. An optimization failure leaves the original and the same image record available, with **Optimización pendiente** and an administrative retry. One optimizer runs at a time per application instance. Each encode has a four-second libvips timeout, and R2 calls have bounded retries. The OpenNext compatibility build preserves upload and delivery through originals and already-generated variants. Native image generation runs on Vercel or through the Node CLI.

The original stays at `products/<sku>/<object-uuid>.<ext>`. Derivatives are create-only at `<original-key>.variants/v1/{thumbnail,catalog,detail}.webp`. An interrupted writer can reuse a matching derivative. The image's existing JSONB metadata records the algorithm version, original dimensions and byte counts, and which derivatives are available. This requires no migration. Replacement through a new upload creates distinct keys. User-requested photo deletion removes its derivatives and original through the existing deletion workflow. Optimization and backfill retain the original in every case.

### Delivery and privacy

`/api/photos/v1/<signed-reference>/<rendition>` streams authenticated R2 responses with MIME type, object length and ETag. The Next.js Node adapter can strip the streaming framing header. X-Photo-Content-Length reports the original byte count in that case. It verifies the specific object and rendition before touching storage. Public references carry the product's publication generation from the existing list and detail SQL projections. Archive and unpublish write a strongly consistent R2 revocation marker under `product-image-access/` before committing. Stale HTML and saved public links then fail the request, including conditional requests. An administrator can still view saved originals using the authenticated photo URL. No upload or authorization response is a media URL. A missing derivative falls back to its original.

Public derivatives can be retained in each browser's cache and must be revalidated. Originals, private images and errors use `private, no-store`. Shared caching is disabled because cached bodies must not outlive public authorization. Vercel tag deletion is available, but a race-free multi-region revocation contract has not been demonstrated for this route. A public request that started before unpublishing may already have received or be streaming the bytes. Direct SQL changes bypass the R2 revocation hook. Apply production visibility changes through the application. If a privacy mutation wrote its revocation marker but the database commit failed, the older generation remains blocked. Saving the still-public product again produces a new generation. [R2 consistency](https://developers.cloudflare.com/r2/reference/consistency/) · [Vercel CDN cache](https://vercel.com/docs/caching/cdn-cache) · [Vercel tag invalidation](https://vercel.com/docs/functions/functions-api-reference/vercel-functions-package)

The application photo route reads no PostgreSQL records, even when the R2 object is cold. A normal public image request is one R2 HEAD for revocation and one GET for the selected object. A private admin request reads the image once and verifies the signed session locally. A conditional 304 saves transfer bytes and still uses the R2 policy read and object check. A missing derivative can add one GET. The prior Vercel optimizer could serve warm requests without touching R2, so this cache policy cannot be budgeted as a Class B reduction.

Catalog cards use the fixed 320/640 rendition set, the detail gallery uses display derivatives, and zoom and the viewer request the original on demand. The optional legacy fallback preserves pages while backfill runs. Brand and shipping artwork are outside the pipeline.

## Measurements and cost

On November 30, 2026, fresh Chromium contexts loaded production without scrolling and collected resource timings after page load. Counts and encoded bodies below include the browser's lazy-load lookahead for the sampled viewport. Each observed request had a distinct URL within its page. LCP values are individual lab observations. CLS was 0 in each of these six navigations.

| Device | Page | All image requests / body bytes | Product image requests / body bytes | LCP |
| --- | --- | ---: | ---: | ---: |
| Desktop | Home | 23 / 274,456 | 6 / 162,450 | 3,724 ms |
| Desktop | Catalog | 16 / 331,089 | 15 / 328,644 | 880 ms |
| Desktop | Product detail | 4 / 78,851 | 3 / 76,406 | 536 ms |
| Pixel 5 emulation | Home | 20 / 573,106 | 3 / 460,668 | 736 ms |
| Pixel 5 emulation | Catalog | 5 / 663,879 | 4 / 661,434 | 424 ms |
| Pixel 5 emulation | Product detail | 2 / 59,009 | 1 / 56,564 | 488 ms |

The sample returned Vercel image optimizer `HIT`, `MISS` and `STALE`. The raw R2 responses for the four published photos sampled below provided neither Cache-Control nor CF-Cache-Status. Production Vercel metrics counted **6,268 image transformations** and **1.362 GB outgoing Fast Data Transfer** and **78.0 MB function response Fast Origin Transfer** for November 24–30 UTC, across the project. The existing team is Pro. Speed Insights historical LCP/CLS metrics required a subscription and were unavailable. The candidate uses no Vercel image transformations for product photography. Its production page transfers, request latency and shared cache behavior require deployment before they can be measured.

| Published original | Bytes | 320 px | 640 px | 1280 px |
| --- | ---: | ---: | ---: | ---: |
| 1200×1600 JPEG | 219,870 | 11,760 | 42,330 | 169,356 |
| 1200×1600 JPEG | 256,054 | 11,800 | 48,604 | 216,260 |
| 1200×1600 JPEG | 228,674 | 11,924 | 47,902 | 186,716 |
| 4224×5632 JPEG | 3,800,385 | 18,828 | 61,250 | 234,170 |

The four 640 px variants total 200,086 bytes, **95.6% smaller than their originals**. Individual reductions range from 79.1% to 98.4%. This compares file sizes, not production page transfers against the already-optimized Vercel baseline. Derivatives add 1.061 MB, or 23.6% of these originals. Wall-clock processing for all three variants per source was 296–444 ms on the development machine. Four samples cannot establish behavior across the entire catalog.

### Matched local page measurement

The same four production source photos were copied into disposable storage and distributed over three local products. I measured the candidate with its legacy original fallback, then performed the local backfill and refreshed the catalog tags. Both passes used the same data, routes, viewport profiles and local Next.js development server. The table shows product image transfer bytes, including the resource-timing header allowance.

| Profile and page | Legacy fallback requests / bytes | Backfilled requests / bytes | Reduction |
| --- | ---: | ---: | ---: |
| Desktop home and catalog, each | 3 / 705,498 | 3 / 139,736 | 80.2% |
| Pixel 5 home and catalog, each | 3 / 705,498 | 3 / 139,736 | 80.2% |
| Desktop detail | 5 / 4,735,157 | 5 / 309,902 | 93.5% |
| Pixel 5 detail | 4 / 4,506,183 | 5 / 309,902 | 93.1% |

The backfilled sample requested only catalog, detail and thumbnail renditions in these navigations. The single duplicate original request in the desktop detail baseline disappeared. CLS stayed at zero. Local LCP ranged from 316–508 ms before and 328–416 ms after, with no clear across-page improvement in six single navigations. A visual comparison on one detailed board kept its connectors and main markings legible at the sampled display size. The full-resolution viewer remains available for fine printed numbers. The matched test quantifies the benefit over the same application's original fallback. The live site already transforms product images, so the production savings remain unmeasured.

### Alternatives and budget

- Browser encoders would avoid Vercel CPU for derivative creation, but would require more uploads and authorization, browser memory for decoded originals and independent server validation. Native processing reuses the direct-upload verification read and gives consistent orientation, color handling and quality.
- Cloudflare Images Free includes 5,000 unique transformations per month. The paid tier adds $0.50 per thousand beyond the included transformations. Using it would introduce a separate transformation dependency and would still require a private origin access and revocation design. `r2.dev` is rate-limited development delivery. [Cloudflare Images pricing](https://developers.cloudflare.com/images/pricing/) · [R2 public buckets](https://developers.cloudflare.com/r2/buckets/public-buckets/)
- The current Vercel optimizer benefits from a CDN hit avoiding R2 traffic. It generates size-specific photo transformations and serves cached public objects under the old visibility model. The pre-generated WebP route avoids those transformations, with higher invocation and R2 read exposure under strict revocation.
- R2 Standard includes 10 GB-month, one million Class A writes and ten million Class B reads per month at the account level, with free internet egress. The listed rates above allowance are $0.015 per GB-month, $4.50 per million Class A and $0.36 per million Class B. Expect two Class A operations per original under the current direct staging-and-copy flow, plus up to three derivative PUTs. The confirmation already makes two Class B reads. A controlled backfill adds up to three checks, one original GET and three conditional PUTs per pending photo, with extra checks on conflicts. For 1,000 photos of the sampled mix, original storage would be about 1.13 GB and derivatives would add about 0.265 GB. This is an illustration, not bucket usage. [R2 pricing](https://developers.cloudflare.com/r2/pricing/)
- With 100,000 monthly public image requests at 50 KB each, the illustration is 100,000 delivery invocations, up to 200,000 Class B reads and about 5 GB each of Fast Data Transfer and response-side Fast Origin Transfer before conditional responses. An additional 1,000 uncached 4 MB original views would add 4 GB on each transfer path. Actual Vercel charges depend on plan allocation, region, compute time, other traffic and eligible usage credits. Vercel lists 100 GB Fast Data Transfer and 10 GB Fast Origin Transfer for Hobby, and up to 1 TB Fast Data Transfer for Pro. Included and on-demand allowances differ by metric. Track both origin and client transfer. [Vercel CDN usage](https://vercel.com/docs/manage-cdn-usage) · [Vercel limits](https://vercel.com/docs/limits) · [Vercel image pricing](https://vercel.com/docs/image-optimization/limits-and-pricing)

Monitor total R2 Standard storage and both operation classes at 70% and 90% of the account allowances. In Vercel compare weekly product image transfer, photo function invocations, origin transfer, CPU, 304 share and media 404/503 rates against the release baseline. Track configuration or failed revocation events separately from a missing file. Confirm that normal product views create zero new transformations for product photos. Keep original viewer downloads separate in transfer comparisons.

## Backfill and release

Use the existing read/write R2 network credentials and explicitly select the intended PostgreSQL and R2 endpoints in the command environment. The CLI reads those environment values directly. Keep logs and the checkpoint in an operator-owned directory. These examples use the production bucket name. Execute the write command only after production-backfill authorization.

```sh
pnpm images:backfill --batch 10 --limit 50
pnpm images:backfill --apply --bucket jumbobox-products --batch 10 --limit 50 --checkpoint ./photo-backfill-production-v1.json
```

Run with the same checkpoint to continue ordered batches. Dry-run is the default and inventories image rows and derivative metadata without mutating storage or PostgreSQL. It reports estimated operations and known bytes. Continue a paged dry-run with --after followed by the reported next cursor. Apply processes one image at a time, retries transient errors with backoff and commits a checkpoint atomically after each completed image. An invalid legacy file can stop the batch at that image for review. A dry-run with a separate scan can verify an existing manifest. If a derivative is missing, apply attempts create-only repair. It will reject a mismatched existing derivative. Keep the checkpoint and investigate the associated row and R2 metadata before retrying. Originals, products, SKU, image IDs, ordering and primary selection acquire no backfill changes. The existing public projection has a five-minute freshness window for CLI updates. Admin uploads and manual retries invalidate immediately after the commit.

1. Review and release Neon PR #3 in order with the image PR. Rebase the image PR onto the new main if PR #3 is squash-merged. This change uses the existing JSONB field and requires no migration.
2. Verify the candidate on isolated Vercel inputs before a separately authorized production promotion. Test genuine production-origin direct PUT with an authorized legitimate photo and check the 10 MiB streaming viewer. Keep the temporary upload CORS allowlist and lifecycle rule. Verify authenticated R2 reads and scoped access before switching the alias.
3. As a coordinated access change, obtain approval to disable the bucket's existing **Public Development URL** in R2 and purge the old Vercel image optimizer cache. Existing `r2.dev` URLs bypass application policy while the bucket is public. Check old public URLs and prior deployment aliases, including archived photos, before declaring the privacy cutover complete. No DNS or custom domain is involved.
4. After approval, run a read-only production dry-run, inspect estimates, then apply a bounded backfill and verify order, original identity, legacy fallback, archive revocation and search results. Run the same browser page measurements and compare R2 Class B usage plus Vercel Fast Data and Origin Transfer. A 70% production improvement against the old optimizer remains a target.
5. Pause backfill by stopping the CLI. Preserve its checkpoint, originals and R2 revocation markers. If an application rollback is needed after the privacy cutover, keep same-origin photo delivery active and redeploy the reviewed build with JOMBOBOX_DISABLE_PHOTO_OPTIMIZATION=true, so a rollback does not restore public R2 access. The pre-feature application depended on the old public image origin.
