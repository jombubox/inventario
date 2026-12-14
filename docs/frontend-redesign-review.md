# Jombubox frontend redesign

## Reference audit

The authorized [Jombubox demonstration](https://www.ucelectronica.com/demo_jombubox/) returned HTTP 200 in Chromium. Full-page captures use 390 × 844, 768 × 1024, 1280 × 800, 1440 × 900 and 1920 × 1080 viewports. At 1440 px, the main column spans 1120 px and starts 160 px from the left edge. The sticky header measures 97 px and combines a navy utility strip with a blue logo, search and navigation row. The 600 px hero uses equal columns, a silver television cutout over a cyan and blue glow, a 48 px heading at 700 weight, 16 px body copy, and a 50 px search row with 8 px corner radii. At 390 px the 36 px heading, search and artwork stack. The reference header becomes crowded at that width.

The reference uses Inter, a slate ink foreground (#0F172A), blue (#2F73F2), paper (#F8FAFC), near-white hero (#F1F2F4), white cards and subtle cool-gray borders. Below the hero it has a centered three-metric band, a four-column recent-product grid at laptop width, a logo strip, an alternating image and contact section, shipping logos and a dark footer. Product cards use an inset 4:3 image well, compact metadata, outlined borders, text badges and paired actions. Common links use 150 ms color and shadow transitions. The 50 px hero search button uses a navy hover state, its input uses a cyan focus outline, and the product card has a 12 px radius and a subtle border.

## Implementation plan

1. Carry the reference palette, type hierarchy, form treatments and surface elevations into Tailwind semantic tokens with a slate-blue dark counterpart.
2. Rebuild the public shell and homepage around the reference section order and geometry, then reuse the search, controls and cards across catalog, product and contact pages. Keep the application’s own verified information and database-driven catalog.
3. Extend the palette and control treatments into the existing administration layout, emphasizing clear navigation, dense tables, accessible status labels and paper-friendly receipts.
4. Compare the baseline and candidate production builds on disposable PostgreSQL and fake R2, including screenshot, theme, keyboard, image and cache checks.



## Design system

The semantic tokens live in [globals.css](../src/app/globals.css) and map to Tailwind utilities. Components use the same tokens in both themes. The blue brand token follows the reference. Text actions and links use their own contrast-checked values. Native controls also pick up the resolved `color-scheme`.

| Role | Light | Dark |
| --- | --- | --- |
| Page | `#F8FAFC` | `#0E1728` |
| Card | `#FFFFFF` | `#152239` |
| Secondary surface | `#EEF2F7` | `#1D2D46` |
| Main text | `#0F172A` | `#EFF5FF` |
| Secondary text | `#475569` | `#B8C6DB` |
| Field and surface border | `#8494AC` / `#DCE4EE` | `#627797` / `#30435F` |
| Brand and primary action | `#2F73F2` / `#2D6FEA` | `#2F73F2` / `#2D6FEA` |
| Header and footer | `#2B6BE2` / `#0F172A` | `#18386A` / `#0A1220` |
| Focus ring | `#2F73F2` | `#82B3FF` |
| Status | Success `#087051`, warning `#965200`, danger `#B82237`, info `#1E53BB` | Success `#6CDBB0`, warning `#FFCA82`, danger `#FF9AA7`, info `#ADCAFF` |
| Product photo well | `#E2E8F0` | `#23344E` |

Inter is self-hosted through `next/font`. The hero uses 36–48 px headings, page titles use 30–40 px, section titles use 24 px, and body text starts at 16 px. SKUs retain monospace where it helps scanning. Financial values and inventory counts use tabular numerals. The font license ships at `/licenses/inter.txt`. [Inter SIL Open Font License](https://github.com/rsms/inter/blob/master/LICENSE.txt)

Controls use an 8 px radius and cards use 12 px. The design system defines separate elevations for cards, popovers and dialogs. Focus, disabled, validation, selected and status states use semantic tokens. Native checkboxes and radio buttons use the action color. Shared buttons, icon buttons, fields, forms, cards, badges, skeletons, drawers, dialogs and image viewers carry these conventions into both application areas.

The existing theme preference key supports Claro, Oscuro and Sistema. A small script initializes the resolved palette and browser theme color before hydration. System mode responds to OS changes and the control synchronizes across tabs. The existing CSP is used. Motion is limited to short state transitions, image zoom and the logo marquees, with pause controls and wrapped static logos for reduced motion.

## Public pages and administration

- The homepage follows the demo’s header, hero, metrics, recent products, brand logos, contact section, shipping logos and footer. It uses public catalog counts and the verified WhatsApp number. Seasonal promotions, placeholder stock figures, newsletter signup, social links and shipping guarantees in the demo have no corresponding verified application data.
- The desktop content column is 1120 px. Below the desktop navigation breakpoint, both public and admin navigation use native dialogs with Escape dismissal and focus return. Filters use the same drawer at narrow widths. At short landscape heights the header scrolls normally.
- The catalog retains query, filter, sorting and pagination behavior. Cards show real product data, constrain technical text safely, and link to the product detail and the existing WhatsApp quotation flow. The product page puts identification before the gallery on mobile and holds its quotation action above the safe area. The contact page uses the configured number and public contact flow.
- The admin sidebar groups the same routes. Shared surfaces cover dashboard, products, inventory, Quick Add, product creation and editing, compatibility, image management, brands, types, locations, boxes and bags, archive and restoration, movements, imports, audit and login. Sales use text-labeled status badges, tabular amounts and a paper-friendly receipt that follows the page flow for multi-page printing.
- The public and private route structure, stock calculation, auth, sale transactions, cache loaders and image authorization remain in their existing modules. The reference-inspired frontend uses the existing Next.js, React and Tailwind application.

The desktop layout is close to the demo in column width, hero height, typography, section order and primary colors. The narrower header, stronger control contrast, search wording, verified data, actual footer destinations and generated cutaway TV are deliberate adaptations. The dark theme extends the demo’s navy and slate colors and keeps photographs and marks intact.

The built-in image generation tool produced the original cutaway TV used in `public/images/hero-television.webp` and `public/images/hero-television-small.webp`. The prompt requested a generic flat-screen TV from the exposed back in three-quarter perspective, with stamped silver chassis, tan power board, green mainboard, wires and black feet, isolated on transparent alpha with no marks or text. `public/images/electronics-boards.webp` is a WebP encoding of existing repository artwork.

## Visual evidence

Each comparison uses matching viewport dimensions. The home comparisons show the demo, the prior Jombubox frontend, and the redesigned Jombubox frontend in that order.

![1440 px comparison of the reference, baseline, and redesigned homepage](frontend-redesign/compare-desktop.webp)

![390 px comparison of the reference, baseline, and redesigned homepage](frontend-redesign/compare-mobile.webp)

| Evidence | Captures |
| --- | --- |
| Reference, full page | [390 × 844](frontend-redesign/reference-390x844.webp) · [768 × 1024](frontend-redesign/reference-768x1024.webp) · [1280 × 800](frontend-redesign/reference-1280x800.webp) · [1440 × 900](frontend-redesign/reference-1440x900.webp) · [1920 × 1080](frontend-redesign/reference-1920x1080.webp) |
| Paired before and after | [Catalog](frontend-redesign/compare-catalog.webp) · [Dashboard](frontend-redesign/compare-admin.webp) |
| Homepage | [Desktop light](frontend-redesign/homepage-desktop-light.webp) · [Desktop dark](frontend-redesign/homepage-desktop-dark.webp) · [Mobile light](frontend-redesign/homepage-mobile-light.webp) · [Mobile dark](frontend-redesign/homepage-mobile-dark.webp) |
| Public routes and sign-in | [Desktop catalog](frontend-redesign/catalog-desktop.webp) · [Mobile catalog](frontend-redesign/catalog-mobile.webp) · [Desktop product](frontend-redesign/product-desktop.webp) · [Mobile product](frontend-redesign/product-mobile.webp) · [Contact](frontend-redesign/contact.webp) · [Login](frontend-redesign/login.webp) |
| Protected operations | [Dashboard light](frontend-redesign/admin-light.webp) · [Dashboard dark](frontend-redesign/admin-dark.webp) · [Products](frontend-redesign/admin-products.webp) · [Inventory](frontend-redesign/admin-inventory.webp) · [New sale](frontend-redesign/admin-new-sale.webp) · [Sales history](frontend-redesign/admin-sales-history.webp) · [Archive](frontend-redesign/admin-archive.webp) · [Image management](frontend-redesign/admin-image-management.webp) · [Printed receipt](frontend-redesign/receipt-print.webp) |

The captures use the isolated `jumbobox_test` fixtures. The visible product counts and customer name in the review images reflect synthetic review data. The production application uses its existing data loaders.

## Performance and image delivery

Five Chromium navigations per route and width used a fresh browser context against each local production build. Results are medians at 390 and 1440 px. The bench ran on the same workstation alongside other validation jobs. These timings describe the local samples. Production field latency and INP require production telemetry. The sampled typing events did not provide a reliable INP comparison. Median CLS was 0 for every row.

| Route | Width | LCP before → after | TTFB before → after | JS KiB before → after | Image KiB before → after | Total KiB before → after |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Home | 390 | 296 ? 300 ms | 27 ? 50 ms | 149.9 ? 150.5 | 95.7 ? 112.5 | 335.0 ? 348.8 |
| Catalog | 390 | 184 ? 224 ms | 25 ? 29 ms | 149.6 ? 148.9 | 34.6 ? 34.6 | 270.1 ? 262.0 |
| Product | 390 | 184 ? 224 ms | 19 ? 28 ms | 152.2 ? 153.0 | 34.6 ? 34.6 | 273.2 ? 266.3 |
| Home | 1440 | 316 ? 268 ms | 26 ? 39 ms | 149.9 ? 150.5 | 145.3 ? 166.4 | 395.0 ? 404.5 |
| Catalog | 1440 | 256 ? 288 ms | 19 ? 29 ms | 149.6 ? 148.9 | 34.6 ? 12.3 | 276.5 ? 247.1 |
| Product | 1440 | 184 ? 220 ms | 14 ? 20 ms | 152.2 ? 153.0 | 111.7 ? 34.6 | 356.7 ? 273.7 |

Catalog and detail transfer sizes fell in these samples. The homepage transferred more image bytes with the new cutaway TV. Local latency varied by route. [Baseline performance samples](frontend-redesign/baseline-performance.json) · [Candidate performance samples](frontend-redesign/candidate-performance.json)

Both builds issued zero PostgreSQL SELECTs for repeated warm homepage, catalog and detail requests. The uncached BN94 search issued one SELECT in each build. The sampled same-origin product photo returned `image/webp` with zero SELECTs in each build. This is a local cache comparison. Hosted cross-region cache and Neon usage were outside the review environment. [Baseline query samples](frontend-redesign/baseline-queries.json) · [Candidate query samples](frontend-redesign/candidate-queries.json)

Cards use the existing 320/640 WebP sources. Detail uses responsive sources up to the 1280 variant, with originals on demand in zoom. Upload, WebP delivery, conditional requests and archived-image revocation are covered by the existing browser tests. The homepage artwork has separate 480 and 960 px WebP sources.

## Validation

| Check | Result or evidence |
| --- | --- |
| Lint and TypeScript | Passed |
| Vitest with disposable PostgreSQL | 388 passed |
| Dedicated PostgreSQL integration suite | 81 passed, included in the full Vitest run |
| Next.js production build | Passed |
| Linux OpenNext build | Passed in Docker and exercised by GitHub Actions |
| Browser tests | Chromium desktop and Pixel 5 suite, with results published under the draft PR checks. The focused production-build rerun passed 17 tests with one duplicate viewport case skipped. |
| Browser compatibility | Chromium completed 264 responsive route visits without page overflow. Firefox, WebKit and installed Microsoft Edge each completed 48 smoke route visits. The matrix spans 320–2560 px and includes landscape. Pixel 5 and iPhone 13 checks use emulation. |
| Accessibility | Keyboard access, Escape dismissal and focus return are covered in browser tests. axe reported zero violations across 48 sampled public and admin views in light and dark. |
| Dependency security | Production audit reported zero high or critical and 13 moderate findings. The audit across production and development dependencies reported zero high or critical, 14 moderate and one low. |

The full browser regression suite covers authentication, public/private catalog visibility, search, filtering, pagination, stock changes after sales, Quick Add, product editing, image delivery and revocation, archive and restore, inventory and location changes, imports, sales, payments, returns, receipts and CSV export. The original working checkout retains its pending changes. [Draft PR checks](https://github.com/jombubox/inventario/pull/5/checks)

## Change inventory

- `0366347` updates the transitive unzipper, ws and cross-spawn versions that failed the high-severity audit gate on baseline.
- `b93afd1` introduces the shared theme, public adaptations, admin layout, print styles, image assets and browser coverage.
- `9324afd` refines layout, marquee behavior, contrast and test selectors.
- `3b0e44d` addresses stock pagination at 320 px and labels the image management controls.
- `9feb1f1` verifies black text and a white workspace when printing from dark mode.

The review evidence and this report are bundled with the branch. The full changed-file list is available on the draft. [Files changed in pull request #5](https://github.com/jombubox/inventario/pull/5/files)


## Review and release

The draft is [pull request #5](https://github.com/jombubox/inventario/pull/5). The review app is available on the workstation at [localhost:3100](http://127.0.0.1:3100). The branch skips automatic Vercel deployments and uses a local production build with disposable PostgreSQL and fake R2 for review. The redesign requires no database migration.

1. Review the visual evidence and protected operations in the local production build, then approve the draft after CI passes.
2. Merge only after approval and use the repository’s established Vercel production workflow.
3. Verify the homepage, catalog, WhatsApp quotation, admin sign-in and a sample image in production with read-only smoke checks. Monitor errors and Neon usage after publication.
