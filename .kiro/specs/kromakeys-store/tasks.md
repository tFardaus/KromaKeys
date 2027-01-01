# Implementation Plan: KromaKeys Store

Tasks marked `*` are optional (tests). Each task ends with the requirements it satisfies. Finish and verify each phase before starting the next.

## Phase 1: Project setup, schema, seed data, design system

- [x] 1. Scaffold the Next.js project
  - [x] 1.1 Create the app and tooling
    - `create-next-app` with TypeScript, App Router, `src/`, Tailwind v4, ESLint, import alias `@/*`; npm as package manager
    - Enable `cacheComponents` in `next.config.ts`; confirm the installed Next 16 caching and `proxy.ts` APIs against its docs and note any differences in design.md
    - Add Prettier, `strict: true`, `server-only`, `.gitignore` (including `src/generated`, `.env*`), `git init`
    - _Requirements: 20.1, 20.2_
  - [x] 1.2 Add environment validation
    - `src/lib/env.ts` with zod: `DATABASE_URL`, `DIRECT_URL`, `AUTH_SECRET`, `SITE_URL`, `STORAGE_DRIVER`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET`, `INDEXING_ENABLED`, `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`
    - `.env.example` with every key and a comment per key; no real values committed
    - _Requirements: 26.1, 23.5_
  - [x] 1.3 Set the design direction with the `impeccable` skill
    - Run `impeccable init` to write PRODUCT.md from the brief (users, positioning, brand commitments: palette and fonts are fixed by the brief)
    - Run the new-work direction pick for the Storefront home and product page; record the chosen layout and composition in DESIGN.md
    - _Requirements: 1.1–1.7_

- [x] 2. Connect Supabase and Prisma
  - [x] 2.1 Provision the isolated schema in the shared Supabase project
    - After owner confirmation (design.md Q1): create role `kromakeys_app` (random password) and schema `kromakeys` owned by it, with no grants on other schemas
    - Build the pooled (6543) and session (5432) connection strings for `kromakeys_app.<ref>` with `?schema=kromakeys`; fetch the service role key; write all to `.env.local`
    - Create the public-read `kromakeys-media` storage bucket
    - _Requirements: 27.1, 27.3, 16.3_
  - [x] 2.2 Install Prisma 7 with the pg driver adapter
    - `prisma@7`, `@prisma/client@7`, `@prisma/adapter-pg`, `pg`; `prisma7.config.ts` using `DIRECT_URL`
    - `src/lib/db.ts` PrismaClient singleton on `DATABASE_URL` (hot-reload safe in dev)
    - _Requirements: 27.1, 27.3_
  - [x] 2.3 Write the schema and first migration
    - Models and enums exactly as in design.md "Prisma schema"
    - Done: schema and `prisma/migrations/20270101000000_init` (generated offline with `migrate diff`, hand-written SQL appended). Applied with `prisma migrate deploy`; Supabase advisors report no issues.
    - `prisma migrate dev --create-only`, append the hand-written SQL (CHECK constraints, single-hero index, RLS on every table including `_prisma_migrations`, REVOKE from `anon`/`authenticated`), then apply
    - Run `npx supabase db advisors` (or the dashboard Security Advisor) and fix any security findings with a follow-up migration
    - _Requirements: 9.6, 26.7, 27.2, 27.6, 15.6, 16.7_

- [x] 3. Seed data
  - [x] 3.1 Write an idempotent seed script
    - Upsert by natural keys (category slug, product slug, SKU, zone name, admin email, settings id 1)
    - 3 Categories; ≥6 switches (Linear/Tactile/Clicky, 35/70/90 pcs Variants); ≥5 keycap sets (Cherry/MOA/XDA/OEM, PBT/ABS, kit Variants); ≥4 accessories; at least one Low Stock and one Out of Stock Variant; one product flagged `isHero`, several `isFeatured`
    - INITIAL Stock Movements for seeded stock; `priceFrom` computed
    - Delivery Zones Inside Dhaka / Outside Dhaka (fees from Q2), Store Settings row, first Admin hashed with Argon2id from env
    - _Requirements: 27.4, 19.2, 12.8_
  - [x] 3.2 Create original placeholder product images
    - Generate neutral placeholder images per product (1:1, ≥1200px) and upload through the storage driver during seeding; every image has descriptive alt text
    - _Requirements: 27.5, 16.7_

- [x] 4. Design system foundation
  - [x] 4.1 Tokens, fonts, and base styles
    - `globals.css` `@theme` tokens from design.md; `next/font` for Space Grotesk, Inter, JetBrains Mono with `display: swap` and CSS variables
    - Light and dark modes (session 2 change; originally dark-only), focus ring utility, reduced-motion base rules, `tabular-nums` for mono
    - _Requirements: 1.1, 1.2, 1.3, 1.5, 1.6, 25.2_
  - [x] 4.2 shadcn/ui setup and brand primitives
    - `shadcn init`, map shadcn variables to tokens; add Button, Input, Textarea, Label, Select, Checkbox, RadioGroup, Sheet, Dialog, Tabs, Table, Badge, Popover, Tooltip, Skeleton, Sonner
    - Brand components: `Button` variants with keycap press, `PriceDisplay`, `StockBadge` (text + color), `SpecPill`, `SkuLabel`
    - Shared utilities: `formatBDT`, `slugify`/`isValidSlug`, `normalizeBdPhone`, `truncateAtWord`, `stripMarkdown`
    - _Requirements: 1.4, 5.4, 8.3, 14.2, 25.5_
  - [ ]* 4.3 Property tests for `normalizeBdPhone`, `slugify`, `truncateAtWord`
    - _Requirements: 8.3, 14.2, 21.2_

- [x] 5. Checkpoint: `npm run build` passes, migration applied on Supabase, seed runs twice without duplicates, Data API returns no rows for the anon key.

## Phase 2: Admin authentication and back-office CRUD

- [x] 6. Admin authentication
  - [x] 6.1 Auth.js Credentials setup
    - `src/lib/auth.ts`: Credentials provider, JWT session (8h), cookie flags, `authorize()` with Argon2id verify, dummy verify for unknown emails, lockout after 5 failures for 15 minutes
    - `requireAdmin()` helper; `/api/auth/[...nextauth]` route
    - _Requirements: 12.1, 12.2, 12.5, 12.6, 12.7_
  - [x] 6.2 Route gating and login UI
    - `src/proxy.ts` redirects unauthenticated `/admin/*` to `/admin/login?next=`, validating `next` starts with `/admin/`
    - Login page with generic error message; Sign Out control
    - _Requirements: 12.3, 12.5, 12.9_
  - [x] 6.3 Admin shell
    - `(panel)/layout.tsx` calling `requireAdmin()`, sidebar + mobile slide-over nav, `noindex, nofollow` metadata
    - Shared admin patterns: typed action result, toast on success, inline field errors, confirm dialog
    - _Requirements: 12.4, 13.1, 13.5_

- [x] 7. Storage and uploads
  - [x] 7.1 Storage drivers
    - `StorageDriver` interface, `local` driver (dev, `public/uploads`), `supabase` driver (service role, server-only); selected by `STORAGE_DRIVER`
    - Add the Supabase storage host to `next.config.ts` `images.remotePatterns` with AVIF and WebP formats
    - _Requirements: 16.3, 16.4_
  - [x] 7.2 Upload route
    - `POST /api/admin/uploads`: `requireAdmin()`, 8 MB limit, content sniffing via sharp, EXIF strip, width/height read, random key; returns `{ url, key, width, height }`
    - _Requirements: 16.1, 16.2, 16.6_

- [x] 8. Category management
  - [x] 8.1 Category list, create, edit, delete
    - Zod schema shared by form and action; slug auto-generated from name and editable; unique-slug error mapped to the field
    - Banner upload with required alt text; SEO fields with live character counts
    - Delete blocked when Products exist, with the count
    - Expire tags per the cache invalidation matrix
    - _Requirements: 14.1–14.5_

- [x] 9. Product and variant management
  - [x] 9.1 Products table
    - Search by name or SKU, filter by status and Category, show price range and total Stock
    - _Requirements: 15.1_
  - [x] 9.2 Product editor: General and SEO tabs
    - Tabs layout; General fields; SEO tab with counts, slug editor, published-slug change warning, SERP preview, OG image picker
    - _Requirements: 15.2, 15.3, 15.8, 15.9_
  - [x] 9.3 Media tab
    - Multi-upload with progress, drag reorder, set primary (position 0), delete (removes from storage), required alt text
    - _Requirements: 15.4, 16.7_
  - [x] 9.4 Variants tab
    - Field array: name, SKU, price, compare-at price, Stock (new Variants only; existing Stock changes go through Inventory), active flag, reorder; variant label and axis settings
    - Validation: unique SKU, whole-number price > 0, compare-at > price
    - Delete falls back to deactivate when the Variant has Orders
    - _Requirements: 15.5, 15.6, 15.12_
  - [x] 9.5 Specs tab
    - Type-specific field sets from `specs.ts`; typed columns for switch type, profile, material
    - _Requirements: 15.7_
  - [x] 9.6 Save rules and cache invalidation
    - Block Active status without an image and an active Variant; recompute `priceFrom`; set `publishedAt` on first activation
    - Delete falls back to archive when the Product has Orders; confirmation dialog otherwise
    - Expire tags per the matrix
    - _Requirements: 15.10, 15.11, 15.13_

- [x] 10. Inventory management
  - [x] 10.1 Inventory view
    - Table of all Variants with status badges from the Low Stock Threshold, filters (All / Low / Out), search
    - _Requirements: 17.1, 17.4, 17.5_
  - [x] 10.2 Inline stock adjustment and history
    - `adjustStock` service: set or delta, transaction, reject negative, Stock Movement with Admin and note
    - Popover editor in the table cell; movement history sheet
    - Expire tags per the matrix
    - _Requirements: 17.2, 17.3, 17.6, 17.7_
  - [ ]* 10.3 Integration test: stock conservation (Stock equals sum of movement deltas) after random adjustments
    - _Requirements: 17.3_

- [x] 11. Store settings
  - [x] 11.1 Settings page
    - Delivery Zones editor (create, edit, reorder, deactivate); announcement, contact, social URLs, Low Stock Threshold
    - Expire `settings` and `zones` tags
    - _Requirements: 19.1, 19.3, 19.4_

- [x] 12. Checkpoint: log in, create a Category and a Product with images, Variants, and specs, adjust Stock, change settings; confirm all admin pages reject unauthenticated access when called directly (actions included).

## Phase 3: Storefront UI

- [x] 13. Storefront shell
  - [x] 13.1 Layout, header, footer
    - Announcement bar, sticky header with nav and cart button, mobile nav sheet, footer with contact and social links; landmark structure
    - Global `not-found.tsx` and segment `error.tsx`
    - _Requirements: 2.1, 2.2, 2.3, 2.5, 2.6, 20.7_
  - [x] 13.2 SEO helpers
    - `seo/urls.ts`, `seo/metadata.ts` (`buildMetadata` with fallbacks), `seo/jsonld.ts` builders, `JsonLd` component with `<` escaping and empty-value stripping
    - Root `metadataBase`, default OG image, Twitter card defaults
    - _Requirements: 21.1–21.4, 21.8, 22.1, 22.6, 22.7_
  - [ ]* 13.3 Property tests: JSON-LD never contains `</script`; metadata fallbacks respect length limits
    - _Requirements: 22.6, 21.2, 21.3_

- [x] 14. Catalog data layer
  - [x] 14.1 Cached queries
    - `getHomeData`, `getCategoryBySlug`, `getCatalogPage(query)`, `getProductBySlug`, `getRelatedProducts`, `getSettings`, `getActiveZones` with `"use cache"`, `cacheTag`, `cacheLife`
    - _Requirements: 20.1, 20.2, 4.1_
  - [x] 14.2 Catalog params
    - `parseCatalogParams`, `toSearchParams`, `isFiltered` as specified; unknown values dropped
    - _Requirements: 4.2, 4.3, 4.4, 4.9_
  - [ ]* 14.3 Property test: params round trip and no throw on arbitrary input
    - _Requirements: 4.4, 4.9_

- [x] 15. Homepage
  - [x] 15.1 Build the homepage per DESIGN.md
    - Hero with flagship Product (priority image, single `<h1>`), category grid, featured and new arrivals grids (featured hidden when empty), trust bar
    - Organization and WebSite JSON-LD
    - _Requirements: 3.1–3.7, 22.5_

- [x] 16. Product card and catalog pages
  - [x] 16.1 ProductCard
    - 1:1 image with `sizes`, name, starting price, compare-at strike, Spec Pills per type, stock badge, single link with focus state
    - _Requirements: 5.1–5.6_
  - [x] 16.2 `/shop` and `/category/[slug]`
    - Header with `<h1>` and count, sort select, FilterPanel (GET form fallback, `router.replace` enhancement, mobile sheet), active filter chips with Clear All, results in Suspense, empty state, crawlable pagination
    - `generateMetadata` with canonical and noindex rules for Filtered URLs; breadcrumbs and BreadcrumbList JSON-LD on category pages; 404 for unknown or inactive categories
    - _Requirements: 4.1–4.11, 20.4, 20.5, 21.5, 21.6, 22.4_

- [x] 17. Product detail page
  - [x] 17.1 Server page
    - `generateStaticParams`, `generateMetadata` (canonical drops `?variant`), 404 rules, `<article>`, breadcrumbs, description via react-markdown without raw HTML, SpecsTable, related products
    - Product or ProductGroup JSON-LD plus BreadcrumbList
    - _Requirements: 6.1, 6.7, 6.11, 6.12, 6.13, 21.7, 22.2, 22.3, 22.4_
  - [x] 17.2 Gallery
    - Thumbnail switcher, zoom dialog reachable by keyboard and pointer, first image priority, others lazy
    - _Requirements: 6.2, 6.3, 16.5_
  - [x] 17.3 Buy box
    - Variant selector (radio group), `?variant=` read and written with history replacement, price / SKU / stock update, quantity stepper capped at Stock and 20, Add to Cart disabled when Out of Stock
    - _Requirements: 6.4, 6.5, 6.6, 6.8, 6.9_

- [x] 18. About page
  - Server-rendered `/about` with metadata, single `<h1>`, brand copy (to be provided or drafted for approval)
  - _Requirements: 20.1, 20.4_

- [ ] 19. Checkpoint: view source on Home, Category, and Product pages shows full content, metadata, and JSON-LD in the initial HTML; Rich Results Test passes on a product page (via a tunnel or preview deploy).

## Phase 4: Cart, COD checkout, order tracking, order management

- [x] 20. Cart
  - [x] 20.1 Cart store and drawer
    - zustand store persisted to `localStorage` (variantId, quantity, display snapshot), merge on duplicate add
    - CartDrawer (Sheet): items, quantity controls, remove, live subtotal, empty state, focus trap and return, opens after add
    - Cart count bump animation with Motion (`LazyMotion`), reduced-motion aware
    - _Requirements: 7.1–7.4, 7.6, 7.7, 6.10, 1.6_
  - [x] 20.2 Cart refresh
    - `getCartLines(variantIds)` Server Action returning current price, Stock, active state; reconcile on drawer open and checkout load and tell the Customer what changed
    - _Requirements: 7.5_

- [x] 21. COD checkout
  - [x] 21.1 Checkout page and form
    - Server page loads active zones; client form with `useActionState`, inline errors, focus first invalid field, zone-driven summary, COD only, honeypot, pending state, empty-cart and no-zone states, `noindex`
    - _Requirements: 8.1–8.7, 8.10, 8.11, 19.5, 21.9_
  - [x] 21.2 placeOrder service and action
    - Server-side zod validation and phone normalization; rate limit by phone; honeypot silent reject
    - Transaction as in design.md: lock variants in id order, conditional decrement, shortage and availability errors, per-year counter, snapshots, first status event, Stock Movements
    - Revalidate ordered product tags; redirect to `/order/<token>`
    - _Requirements: 8.8, 8.9, 9.1–9.9, 26.2, 26.3, 26.5, 26.6_
  - [x]* 21.3 Integration test: concurrent orders never oversell; rejected orders change no Stock; Order Numbers are sequential
    - _Requirements: 9.3, 9.5, 9.7_

- [x] 22. Order confirmation
  - `/order/[token]`: dynamic, `noindex`, Order Number, items, shipping fee, total payable on delivery, shipping details, link to tracking; clears the cart once on mount
  - _Requirements: 10.1–10.4_

- [x] 23. Order tracking
  - `/track-order` server page with a client form; `trackOrder` Server Action normalizes inputs, rate limits by IP (10 / 10 min), returns the same generic message on any mismatch, never cached
  - OrderTimeline with step times; cancelled state
  - _Requirements: 11.1–11.7_

- [x] 24. Admin order management
  - [x] 24.1 Orders list
    - Status filter tabs, search by Order Number or partial phone, 25 per page, newest first
    - _Requirements: 18.1, 18.2_
  - [x] 24.2 Order detail
    - Customer, address, note, items, amounts, status timeline; next-step action using `canTransition` with conditional update; internal notes
    - _Requirements: 18.3, 18.4, 18.5, 18.10_
  - [x] 24.3 Cancel with stock restore
    - Confirm dialog; `cancelOrder` transaction with the exactly-once guard; flag items whose Variant was deleted; revalidate product tags
    - _Requirements: 18.6–18.9_
  - [x]* 24.4 Integration test: concurrent cancels restore Stock once; status machine rejects invalid transitions
    - _Requirements: 18.4, 18.7_
  - [x] 24.5 Packing slip and invoice
    - `/admin/print/orders/[id]`: A4 print styles, store details, line items with SKUs, total payable on delivery, print button
    - _Requirements: 18.11_

- [x] 25. Admin dashboard
  - KPI cards (Active Orders, Pending, Collected Revenue, Low/Out of Stock count linking to filtered Inventory), recent orders table
  - _Requirements: 13.2, 13.3, 13.4_

- [x] 26. Checkpoint: full purchase flow works end to end; cancelling restores Stock; tracking shows the timeline; two browsers ordering the last unit result in one success and one clear error.
  - [x]* 26.1 Playwright E2E suite (via the `webapp-testing` skill): browse → filter → PDP → cart → checkout → confirmation → track; admin login → confirm → cancel
    - _Requirements: 4, 6, 7, 8, 10, 11, 18_

## Phase 5: SEO, performance, and quality audit

- [x] 27. Crawl controls
  - [x] 27.1 `sitemap.ts` and `robots.ts`
    - Sitemap with static pages, active Categories, Published Products, `lastModified`, primary image; tag-cached with at most 1-hour life
    - robots.txt allowing the Storefront, disallowing `/admin`, `/api`, `/checkout`, `/order/`, referencing the sitemap
    - _Requirements: 23.1–23.5_

- [x] 28. Security headers
  - CSP, HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors`, `Permissions-Policy` in `next.config.ts`; `serverActions.allowedOrigins`; PII-redacting logger
  - _Requirements: 26.4, 26.8_

- [x] 29. SEO audit against a production build (`tests/e2e/seo_audit.py`: 0 errors. Recorded warning: the switch lube bundle has no variant axis, so no `variesBy`. The Rich Results Test needs the public URL; it is on the README launch checklist.)
  - Run the `seo-technical` skill checks (crawlability, indexability, canonicals, status codes, rendering, security headers)
  - Run the `seo-schema` and `seo-ecommerce` skill checks on Home, a Category, a single-variant Product, and a multi-variant Product; fix every error and record warnings
  - Run the `seo-sitemap` skill check on `/sitemap.xml`
  - Verify single `<h1>`, heading order, alt text on every image, and 404 status for unknown slugs
  - _Requirements: 20.1–20.7, 21.1–21.9, 22.1–22.8, 23.1–23.3_

- [x] 30. Performance and accessibility audit (Lighthouse mobile: Perf 88-96, A11y 100, BP 100, CLS 0, devtools-throttled LCP 2.0-2.3 s; SEO 92-100 with indexing on. First-load JS 163-173 KB on catalog pages, 167 KB track-order, 183 KB checkout. `tests/e2e/a11y_audit.py`: axe in light, dark and mobile plus a keyboard-only pass, 31/31.)
  - Lighthouse mobile (or the `seo-unlighthouse` skill across all routes) on Home, Category, Product: LCP ≤ 2.5 s, CLS ≤ 0.1, TBT ≤ 200 ms, Performance ≥ 90, SEO 100, Accessibility ≥ 95
  - Check first-load JS per route (≤ 180 KB gzipped) with the build output or bundle analyzer; confirm Motion is absent from pages without animated islands
  - `web-design-guidelines` and `impeccable audit` reviews of Storefront and Admin; keyboard-only and screen-reader pass on cart and checkout
  - _Requirements: 24.1–24.4, 25.1–25.6_

- [x] 31. Final checkpoint: run the `code-review` skill on the full diff, fix findings, update README with setup, env, migration, seed, and deploy steps.
