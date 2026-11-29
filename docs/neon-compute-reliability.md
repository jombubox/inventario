# Neon compute and catalog reliability

## Production incident

On November 29, 2026, the Vercel production deployment for `www.jombubox.com` (`dpl_7Ntd3GyA18t53tajisSQPiHuJkPd`, source `af23302` on `main`) logged Neon HTTP 402 responses for failing public renders. The `/catalogo` response at 11:37 Mexico City time and its runtime log shared digest `1532912898`. Neon reported that the account or project had exceeded its quota. Other sampled failures included the homepage and product details. React #419 and #441 describe a failed server render and recovery from a failed Suspense boundary. [React #419](https://react.dev/errors/419) · [React #441](https://react.dev/errors/441)

Neon management data for November 1 to December 1 UTC attributed **110.18 CU-hours to the production project itself**. The project used 128 MB of public transfer and had a production branch of about 39 MB. Both were well below the documented Free allowances. The compute counter and matching runtime logs identify compute quota enforcement as the incident cause. The production endpoint reported `idle`, `disabled: false`; its last recorded activation was November 28 at 13:48 Mexico City time and its last suspension at 13:54. Subsequent application requests were rejected at Neon's HTTP proxy. [Neon Free limits](https://github.com/neondatabase/website/blob/main/content/faqs/free-plan-limits-and-quotas.md)

| Neon project | November compute | Active time | Compute configuration |
| --- | ---: | ---: | --- |
| `jombubox` / `old-band-81746977` | 110.18 CU-hours | 413.51 hours | Production 0.25–2 CU, default 5-minute idle timeout |
| `jumbobox-staging` / `late-bar-55963681` | 0.00 CU-hours | 0 hours | Staging 0.25 CU fixed, default 5-minute idle timeout |

The local production configuration identifies the pooled hostname for `ep-sparkling-frost-axqsc8oi` and database `neondb`. Neon management resolves that endpoint to `old-band-81746977` and its `production` branch. The linked Vercel project uses one sensitive `DATABASE_URL` entry for both Production and Preview. Vercel redacted the value from the management API, so the exact deployed secret and any deployment-specific override could not be independently read. The separate staging configuration resolves to database `jumbobox_staging` on `ep-aged-sun-b50v37xq`.

| Production-project branch | November CU-hours | Endpoint |
| --- | ---: | --- |
| `production` | 110.11 | `ep-sparkling-frost-axqsc8oi`, idle, 0.25–2 CU |
| `sales-recovery-verified-af23302-20261109` | 0.07 | `ep-calm-firefly-axwvonzz`, idle since the November 9 rehearsal, 0.25 CU fixed |
| `sales-recovery-target-af23302-20261109` | 0.00 | No endpoint |
| `pre-wizard-warranty-20261007-0237` | 0.00 | No endpoint |
| `pre-serials-production-20260930-1304` | 0.00 | No endpoint |

The production branch accounts for 99.94% of project compute. The management API listed the `pre-sales-af23302-20261109` snapshot and both recovery branches. The staging branch is archived with an idle endpoint and last activation on September 30. The management audit left these resources in place. Neon reports `suspend_timeout_seconds: 0` for the endpoints, which selects the plan default. [Neon scale to zero](https://neon.com/docs/introduction/scale-to-zero)

## Database access and wake-ups

| Path or workload | Finding |
| --- | --- |
| Home, catalog search and filters | Previously queried listing, count, brands and component types on every render. Home and default catalog can reuse the same listing and options. |
| Product detail, metadata and recommendations | Detail and metadata already shared a React request memo. The detail still needed three SQL statements and the recommendations added a fourth. Visible product-card link prefetches executed metadata SQL in a production browser. |
| Sitemap, public layout and navigation | The sitemap previously queried all visible product slugs on each request. Public headers, footers, contact, robots and shared layout added no database reads. |
| Login and admin | Session verification is signed-cookie HMAC. Login attempts can use the PostgreSQL rate limiter. Authenticated admin layout loads quick-add options. Dashboard fans out to seven live reads. Inventory, archive, import and export use authenticated live reads and writes. |
| Sales, reports and stock | Search is triggered by user input with a debounce. Sales list and report are loaded together on demand. Receipt, history, payment and reports are private. Transactions keep existing row locking, validation, idempotency keys, movements, payment records and snapshots. |
| Health, background and previews | Existing liveness is database-free. No application polling, browser focus/reconnect refetch, Vercel cron definitions, or database keep-alive jobs were found. Runtime previews can use the shared production-scoped database setting, so future preview tests need a separate Preview value or the documented separate staging project. R2, DNS and production variables were left untouched. |

The Neon driver already supports both HTTP single statements and interactive WebSocket transactions. The configured pool has at most five acquired WebSocket clients per pool and releases transaction clients after one use in application runtime. The local Playwright harness reuses sockets with the disposable proxy. Reads that hit the Next cache do not acquire a database client. The HTTP transport now aborts after eight seconds. Transactions retain the existing driver, client lifecycle and acquisition timeout. Production connection counts, active session attribution, idle transactions, historical CPU and query timing were unavailable without waking the quota-blocked compute. The Free project history API returned 403 and Free console monitoring retention is one day. Inspect live connection and query statistics only when a healthy compute is already active. [Neon usage metrics](https://neon.com/docs/guides/consumption-metrics) · [Neon Free limits](https://github.com/neondatabase/website/blob/main/content/faqs/free-plan-limits-and-quotas.md)

## Cache and failure contract

- Next.js uses its persistent Data Cache for public projections. The home page shares the default listing and shows its first eight items. Listing cache keys use the parsed sort and first three page numbers. Free-text terms, filters, arbitrary price ranges, later pages and nonexistent product slugs create no persistent entries. Positive detail entries include compatible models, images and the fields used by metadata. Authenticated data is always live.
- Listings, details and related products use five-minute windows. Brands, component-type options and sitemap use 30-minute windows. Each window gets a new cache key, so an expired entry cannot serve past the window while revalidating. React memoizes detail and metadata within a render. Identical pending misses can share a read in a single Node instance.
- Successful product, publication, archive, restore, catalog taxonomy and import mutations expire all affected public tags after commit. Image and stock changes expire the product listing, details and recommendations. Payment-only, delivery, draft creation and inventory location changes leave public data intact. Completed sales, stock-changing returns and cancellations expire public product data after their existing transactions return. Cache invalidations block the next miss for fresh data. No cache result is authoritative for a sale, return, inventory movement or correction.
- Normal application writes use the post-commit invalidation hooks. An already-open browser tab can retain its previously rendered page until refresh. An out-of-band SQL change bypasses the hooks and can remain visible until the relevant window ends. Use the application mutation flow for changes to public visibility. Verify cross-region invalidation on an isolated Vercel preview before releasing.
- An unexpired public snapshot may render during a temporary outage. The UI qualifies stock as subject to confirmation and the product JSON-LD omits availability. On a failed miss the public page renders a Spanish availability message with a contact link. Unknown application errors still reach the error boundary. Expected failures emit categorized logs without connection strings, query values or customer data. Explicit quota and suspension responses are never retried within a request and suppress new public cache fills for five and one minute respectively per warm instance. A known transient read can retry once with jitter. Sales mutations are never retried by the server.
- `GET /api/health` stays database-free. The optional `GET /api/health/ready` uses one SQL read when called with a valid `DATABASE_READINESS_TOKEN` bearer token. It returns 404 when disabled, 401 without authorization and 503 for a recognized database outage. Use it on demand and use Neon management metrics for continuous monitoring.

The cache uses the supported API for this App Router configuration without requiring a global Cache Components migration. The dependency patch updates Next.js, its environment helper and lint configuration to 16.4.5 after 16.4.1 stopped the production build on published advisories. [Next.js cache contract](https://nextjs.org/docs/app/api-reference/functions/unstable_cache) · [Next.js immediate tag expiration](https://nextjs.org/docs/app/api-reference/functions/revalidateTag) · [Next.js 16.4.5 security release](https://github.com/vercel/next.js/releases/tag/v16.4.5)

## SQL and local measurements

The listing obtains its total from the same SQL statement using a window count. An out-of-range offset uses a fallback count and last-page read. The filter options are fetched in one grouped union. Product detail reads presentation fields, images, compatibility and sellable stock in one statement. The aggregate skips non-sellable inventory and the detail restricts aggregation to the selected product. Local `EXPLAIN (ANALYZE, BUFFERS)` showed scans using the existing public-product ordering, inventory product/status, image ordering and unique compatibility indexes. Remaining per-card image and compatibility SQL subqueries run within the listing or recommendations statement. No production migration or new index is required.

Measurements used the same local catalog seed on disposable PostgreSQL 17, production-mode Next.js, complete response bodies and statement logs. Browser navigation used desktop Chromium and a Pixel 5 profile. The catalog ran immediately after home in this sequence, so the initial catalog already had a warm shared listing and options.

| Operation | Baseline SQL reads | After SQL reads |
| --- | ---: | ---: |
| Homepage, first and repeat | 4, 4 | 2, 0 |
| Default catalog after homepage, first and repeat | 4, 4 | 0, 0 |
| Product detail with recommendations, first and repeat | 4, 4 | 2, 0 |
| Arbitrary SKU search, first and repeat | 4, 4 | 1, 1 |
| Sitemap, first and repeat | 1, 1 | 1, 0 |
| Liveness, first and repeat | 0, 0 | 0, 0 |
| Desktop catalog viewport, including prefetch | 13, including 9 speculative reads | 0, with warm listing and no detail prefetch |
| Mobile catalog viewport, including prefetch | 7, including 3 speculative reads | 0, with warm listing and no detail prefetch |

The six homepage, catalog and detail visits fell from 24 reads to 4 in the measured sequence, an **83.3% reduction**. Repeat visits to those three routes used zero reads. The uncached search example fell by 75%. While disposable PostgreSQL was stopped, liveness returned 200, authorized readiness and a valid sales mutation returned 503, a warm detail rendered with the availability qualification and an uncached search displayed the unavailable state without a browser exception. Search recovered after the database restarted.

The local Vitest run passed 403 tests. The explicit PostgreSQL integration run passed 80 tests, including sale locking, idempotency, inventory movements, returns and cancellation. The production-mode browser checks passed on desktop and mobile for editing, archival, restoration without republication, sitemap removal, completed sale, sellable return and cancellation. The production dependency audit passed at the high threshold and reported seven existing moderate findings outside Next.js.

## Compute budget and release

Keep production at **0.25–2 CU with scale-to-zero enabled** for the first deployment and observe a representative healthy week. The current minimum is already 0.25 CU. Test **0.25–0.5 CU with the same five-minute default suspension** on a separate staging project with catalog traffic and concurrent sales before considering a smaller production maximum. Compare p95 cold and warm query and sale latency, CPU and memory headroom, and transaction timeouts. A lower maximum can limit bursts and increase latency for imports, reports and sales competing for resources. Leave staging at 0.25 CU outside experiments and leave recovery endpoints idle. Use separate staging or disposable PostgreSQL for CI and tests.

Use a budget of 70 CU-hours per month with alerts at **60, 80 and 90 CU-hours** against the 100 CU-hour project quota. Read current-period `compute_time_seconds` and `active_time_seconds` from the Neon project and branch management endpoints without opening PostgreSQL connections. Review `last_active`, current endpoint state and start/suspend operations for any non-production endpoint with new activity. Keep daily samples in existing monitoring or review them manually. At 60 check the forecast and branch deltas. At 80 inspect live request cadence, cache performance and non-production access. At 90 escalate to the release owner. Confirm each month's reset date in the project response. [Neon management and consumption metrics](https://neon.com/docs/guides/consumption-metrics)

Production averaged 0.266 CU during 413.24 active hours on the production branch in the observed period. At that size, 70 CU-hours allows about 263 active hours per 30-day month, about 8.8 hours per day. At a fixed 0.25 CU it allows 280 hours. A replay of 838 relevant Vercel request timestamps from November 28–29 treated each database-touching route as extending a five-minute active interval. It modelled 16.36 active hours on that day before the change and 16.14–16.26 after, depending on whether catalog requests were all default listings or all uncached searches. Repeating that incident-day distribution for 30 days at the observed average yields about **129–130 CU-hours after** versus **131 CU-hours before**. This is a sensitivity estimate. The records cannot distinguish every search, auth redirect, prefetch or background function, and the replay retains detail requests that may disappear after the prefetch change. A representative post-release measurement is still needed, and the replay does not support budgeting for usage below 70 CU-hours.

Production release should wait for a healthy Neon allowance, verified production secret and Preview isolation, and isolated Vercel cache invalidation and cold-start checks. The review branch opts out of Vercel Git deployments. Production configuration, billing and Neon resources have not been changed by this work. No production sales, writes or migrations were run. The R2 upload changes already in the workspace are outside this PR.
