# Design Document: KromaKeys Store

## Overview

KromaKeys is a single Next.js application that serves both the public Storefront and the `/admin` panel. Public pages are React Server Components backed by tagged caches, so search engines receive complete HTML and the database is hit only when data changes. Writes go through Server Actions that validate input, check the Admin session, run a domain service (often inside a Prisma transaction), and then expire the affected cache tags.

PostgreSQL runs on Supabase. Prisma is the only database client. Supabase Storage holds uploaded images in production. Supabase Auth and the Supabase Data API are not used; Auth.js handles Admin sign-in, and Row Level Security is enabled with no policies so the public Data API can't read or write store tables.

### Versions (checked 1 January 2027)

| Package | Version | Notes |
|---|---|---|
| Next.js | 16.x (latest 16.5 LTS) | App Router, Cache Components, `proxy.ts` replaces `middleware.ts` |
| React | 19.x | Bundled with Next 16 |
| TypeScript | 5.x, `strict: true` | |
| Tailwind CSS | 4.x | CSS-first `@theme` tokens |
| shadcn/ui | latest CLI | Radix primitives, copied into `src/components/ui` |
| Prisma ORM | **7.x** | Prisma 8 went GA on 25 Dec 2026 (8.0.1). Prisma 7 gets fixes for 18 more months. See Decision D2. |
| Auth.js | `next-auth@5` (beta tag) | v5 never left beta and the project is in maintenance mode under Better Auth. See Decision D3. |
| Motion (formerly Framer Motion) | latest `motion` | Import from `motion/react`, use `LazyMotion` + `m` |
| zod | 4.x | Shared validation schemas |
| zustand | 5.x | Cart store with `persist` |
| sharp | latest | Upload processing (EXIF strip, dimensions) |
| `@node-rs/argon2` | latest | Argon2id hashing |
| Node.js | 24 (installed: v24.14.1) | |

Installed in task 1.1: Next 16.5.3 (Cache Components and Partial Prefetching on by default), React 19.3.1, Tailwind 4.3.3, Prisma 7.10.1, next-auth 5.0.0-beta.32 (pinned), zod 4.6.7, Motion 15.1.0, shadcn CLI 4 (`radix-nova` style, `cn` package instead of clsx + tailwind-merge). Prisma 7.10+ names its CLI config `prisma7.config.ts`. Pure, non-secret modules (`specs.ts`, `money.ts`, `stock.ts`, `site.ts`) live in `src/lib` so the seed script can import them; `src/lib/env.ts` holds secrets and imports `server-only`. `npm audit` reports 4 high findings, all in the Prisma 7 CLI's dev-only dependencies (`effect`, `mysql2`); nothing ships to the runtime bundle, and the only fix is Prisma 8.

Sources: [Next.js](https://nextjs.org/), [Prisma release status](https://www.prisma.io/docs/orm/release-status), [Prisma 8 GA changelog](https://www.prisma.io/changelog/2026-12-25), [Auth.js integrations](https://authjs.dev/getting-started/integrations). Exact Next.js 16 caching APIs (`"use cache"`, `cacheTag`, `cacheLife`, `updateTag`, `revalidateTag(tag, profile)`) must be checked against the docs for the installed version in task 1.1.

### Key decisions

| # | Decision | Chosen | Alternatives | Why |
|---|---|---|---|---|
| D1 | Database host | Supabase Postgres, Prisma only | Supabase JS client + RLS policies | Brief requires Prisma. One data access path keeps transactions and validation in one place. |
| D2 | Prisma major | Prisma 7 | Prisma 8 (GA one week ago) | Prisma 7 is mature and supported for 18 months. Moving to 8 later is a documented migration. |
| D3 | Admin auth | Auth.js v5 Credentials, JWT sessions | Better Auth | Brief requires Auth.js. It is isolated in `src/lib/auth.ts` and `requireAdmin()`, so a later swap touches two files plus the login page. |
| D4 | Filterable specs | Typed columns for `switchType`, `keycapProfile`, `keycapMaterial`; everything else in a zod-validated `specs` JSON column | All specs as columns; all specs as JSON | Filters need indexes and enums; display-only specs change often and vary per Product Type. |
| D5 | Catalog price | Denormalized `Product.priceFrom` (lowest active Variant price) | Sort in SQL with a subquery per request | Prisma can't order by a relation's minimum. One recompute on every variant save is cheap. |
| D6 | Stock deduction | Conditional `UPDATE … WHERE stock >= qty` inside an interactive transaction, variants locked in id order, plus a `CHECK (stock >= 0)` constraint | `SERIALIZABLE` isolation with retries; `SELECT … FOR UPDATE` then update | The conditional update is atomic at Read Committed, needs no retry loop, and the constraint is a last line of defense. |
| D7 | Order numbers | Per-year counter row incremented with `INSERT … ON CONFLICT DO UPDATE … RETURNING` in the order transaction | Postgres sequence; random suffix | Gapless and sequential per year. A rollback also rolls back the counter. The row lock serializes checkouts, which is fine at this store's volume. |
| D8 | Confirmation URL | Random 32-byte base64url token | Order Number in URL | Order Numbers are sequential and guessable; the page shows personal data. |
| D9 | Rate limiting | Postgres fixed-window table | Upstash Redis; in-memory | No extra service. In-memory limits don't work across serverless instances. |
| D10 | Image storage | `StorageDriver` interface: `local` (dev, `public/uploads`) and `supabase` (Supabase Storage public bucket) | AWS S3 directly | Supabase Storage is S3-compatible and already part of the chosen host. `next start` doesn't serve files added to `public/` after build, so `local` is dev-only. |
| D11 | Variant structured data | `ProductGroup` + `hasVariant` when more than one active Variant; plain `Product` otherwise | `AggregateOffer` | Google merchant listings want `Offer` per purchasable item; `ProductGroup` is Google's documented variant model. |
| D12 | Cart state | zustand store persisted to `localStorage`, refreshed from the server on drawer open and checkout | Server-side cart in DB | Guest-only checkout; no cart rows to clean up. Prices are always recomputed server-side at order time. |

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    SF[Storefront pages<br/>RSC HTML + small client islands]
    AP[Admin Panel<br/>client-heavy forms]
    Cart[(Cart<br/>localStorage)]
  end

  subgraph Next[Next.js 16 app]
    Proxy[proxy.ts<br/>admin route gate]
    RSC[Server Components<br/>cached queries]
    SA[Server Actions<br/>validate → auth → service → expire tags]
    RH[Route handlers<br/>/api/auth, /api/admin/uploads]
    SVC[Domain services<br/>src/server/*]
    Cache[(Next cache<br/>tagged entries)]
  end

  subgraph Supabase
    PG[(Postgres<br/>RLS on, no policies)]
    ST[(Storage bucket<br/>product-media)]
  end

  SF --> RSC
  SF --> SA
  AP --> Proxy --> RSC
  AP --> SA
  AP --> RH
  Cart -.-> SA
  RSC --> Cache --> SVC
  SA --> SVC
  RH --> SVC
  SVC -->|Prisma, pooled :6543| PG
  SVC --> ST
  SA -->|updateTag / revalidateTag| Cache
```

### Request flows

- **Storefront read:** Server Component → cached query function (`"use cache"` + `cacheTag`) → Prisma. Tags expire when an admin action or an order changes the data.
- **Admin write:** form → Server Action → zod parse → `requireAdmin()` → service (transaction where needed) → `updateTag(...)` for every affected tag → return a typed result `{ ok: true, data } | { ok: false, fieldErrors?, message }`.
- **Checkout:** form → `placeOrder` Server Action → zod parse, honeypot check, rate limit → `placeOrder` service transaction → `revalidateTag` for ordered products → redirect to `/order/[token]`.

### Supabase connection setup

| Env var | Supabase connection | Used by |
|---|---|---|
| `DATABASE_URL` | Supavisor transaction pooler, port 6543, user `kromakeys_app.<ref>`, `?schema=kromakeys` | App runtime through `@prisma/adapter-pg` |
| `DIRECT_URL` | Session pooler, port 5432, same user and schema | `prisma migrate`, seed |
| `SUPABASE_URL` | Project URL | Storage driver |
| `SUPABASE_SERVICE_ROLE_KEY` | Service role key (server only) | Storage uploads and deletes |
| `SUPABASE_STORAGE_BUCKET` | `kromakeys-media` (public read) | Storage driver |
| `SITE_URL` | n/a | Absolute URLs (see Q3) |
| `INDEXING_ENABLED` | n/a | `true` only on the real domain |

`prisma.config.ts` reads `DIRECT_URL` for migrations. The runtime Prisma client is created once per process in `src/lib/db.ts` with the `pg` adapter on `DATABASE_URL`. The Supabase CLI (`npx supabase`, v3.8.0, logged in) is used to link the project, fetch keys, and run the security advisors; schema changes go through Prisma Migrate only, so `supabase/migrations` is not used.

## Route Structure

```
src/app/
├── layout.tsx                     # <html lang="en">, fonts, metadataBase, default OG
├── not-found.tsx                  # Global 404
├── robots.ts                      # /robots.txt
├── sitemap.ts                     # /sitemap.xml
├── (store)/
│   ├── layout.tsx                 # AnnouncementBar, SiteHeader, CartDrawer, SiteFooter
│   ├── page.tsx                   # /                     Organization + WebSite JSON-LD
│   ├── shop/page.tsx              # /shop                 filters via searchParams
│   ├── category/[slug]/page.tsx   # /category/switches    BreadcrumbList JSON-LD
│   ├── product/[slug]/page.tsx    # /product/akko-v3-cream-yellow-pro   Product/ProductGroup + BreadcrumbList
│   ├── about/page.tsx             # /about
│   ├── track-order/page.tsx       # /track-order          form + client result panel
│   ├── checkout/page.tsx          # /checkout             noindex
│   └── order/[token]/page.tsx     # /order/<token>        noindex, dynamic, no cache
├── admin/
│   ├── login/page.tsx             # /admin/login
│   ├── (panel)/
│   │   ├── layout.tsx             # requireAdmin(), AdminSidebar, noindex
│   │   ├── page.tsx               # /admin dashboard
│   │   ├── orders/page.tsx
│   │   ├── orders/[id]/page.tsx
│   │   ├── products/page.tsx
│   │   ├── products/new/page.tsx
│   │   ├── products/[id]/page.tsx # tabs: General | Media | Variants | Specs | SEO
│   │   ├── categories/page.tsx
│   │   ├── categories/new/page.tsx
│   │   ├── categories/[id]/page.tsx
│   │   ├── inventory/page.tsx
│   │   └── settings/page.tsx
│   └── print/orders/[id]/page.tsx # A4 packing slip + invoice, no sidebar
└── api/
    ├── auth/[...nextauth]/route.ts
    └── admin/uploads/route.ts     # POST multipart, requireAdmin()
src/proxy.ts                        # Redirects unauthenticated /admin/* to /admin/login?next=…
```

Rendering modes:

| Route | Mode |
|---|---|
| `/`, `/about` | Static shell with cached data, expired by tags |
| `/category/[slug]`, `/product/[slug]` | `generateStaticParams` for all active records; cached by tag; unknown slugs render on demand, 404 if missing |
| `/shop`, `/category/[slug]?…` | Cached shell; result grid reads `searchParams` inside `<Suspense>`; query results cached per normalized query |
| `/checkout`, `/order/[token]`, `/track-order` result, all `/admin` | Dynamic, never cached |

Implementation notes (session 2):
- Product and category pages read `params` inside `<Suspense>` (the page component itself is not async). Slugs from `generateStaticParams` are prerendered in full; records published after the build render on demand behind a skeleton and are then cached. Awaiting `params` at the top of the page made those requests fail with a prerender error.
- Phase 4 (session 2): the cart count bump is a CSS keyframe (`kk-bump`), not Motion, so no animation library ships at all (Requirement 24.4). The order-per-phone limit counts real orders in the last 60 minutes instead of a rate-limit bucket, which matches Requirement 26.5 exactly; tracking uses the `RateLimitBucket` table keyed by a keyed hash of the IP. `/order/[token]` calls `connection()` so it is never stored as a static or ISR render.
- With Cache Components the static shell starts the response with `200`, so `notFound()` inside the page can only produce a soft 404 (noindex). `src/proxy.ts` therefore checks `/product/<slug>` and `/category/<slug>` against `src/server/catalog/slug-index.ts` (in-memory set, 60 s TTL, a miss is re-checked in the database) and rewrites unknown slugs to the 404 page with a real `404` status.

## Components and Interfaces

### Source layout

```
src/
├── app/                       # Routes only: compose components, call queries/actions
├── components/
│   ├── ui/                    # shadcn/ui primitives (Button, Sheet, Dialog, Tabs, Table, …)
│   ├── store/                 # Storefront components
│   └── admin/                 # Admin components
├── actions/                   # "use server" files; thin wrappers over services
│   ├── checkout.ts  tracking.ts  cart.ts
│   └── admin/ categories.ts products.ts variants.ts inventory.ts orders.ts settings.ts
├── server/                    # "server-only" domain logic, no React
│   ├── catalog/ queries.ts  params.ts  specs.ts  pricing.ts
│   ├── orders/  place-order.ts  status-machine.ts  cancel.ts  order-number.ts  tracking.ts
│   ├── inventory/ adjust.ts  stock-status.ts
│   ├── settings/ queries.ts
│   ├── media/   upload.ts
│   └── security/ rate-limit.ts  honeypot.ts
├── lib/
│   ├── env.ts                 # zod-validated env, fails fast at boot
│   ├── db.ts                  # PrismaClient singleton (pg adapter)
│   ├── auth.ts                # Auth.js config, auth(), signIn, signOut, requireAdmin()
│   ├── cache-tags.ts          # Tag builders
│   ├── money.ts               # formatBDT(amount) → "৳ 1,250"
│   ├── phone.ts               # normalizeBdPhone()
│   ├── slug.ts                # slugify(), isValidSlug()
│   ├── seo/ urls.ts metadata.ts jsonld.ts text.ts
│   └── storage/ index.ts local.ts supabase.ts
├── schemas/                   # zod schemas shared by client forms and server actions
├── stores/cart.ts             # zustand cart store
└── generated/prisma/          # Prisma client output (git-ignored)
```

### Component hierarchy (Storefront)

```
RootLayout (fonts, <html>)
└── StoreLayout
    ├── AnnouncementBar                  server, reads settings
    ├── SiteHeader (sticky)              server
    │   ├── Logo
    │   ├── PrimaryNav <nav>             server, active categories
    │   ├── MobileNavSheet               client
    │   └── CartButton                   client, item count badge
    ├── <main>
    │   ├── HomePage
    │   │   ├── Hero <h1>                server, flagship product, priority image
    │   │   ├── CategoryGrid             server
    │   │   ├── ProductGrid "Featured"   server → ProductCard[]
    │   │   ├── ProductGrid "New"        server → ProductCard[]
    │   │   ├── TrustBar                 server
    │   │   └── JsonLd(Organization, WebSite)
    │   ├── CatalogPage (shop / category)
    │   │   ├── Breadcrumbs + JsonLd(BreadcrumbList)   category only
    │   │   ├── CatalogHeader <h1>, result count, SortSelect (client)
    │   │   ├── FilterPanel              client, <form method="get"> fallback
    │   │   │   └── FilterGroup[] (checkbox/radio), PriceRange, InStockToggle
    │   │   ├── ActiveFilterChips        client
    │   │   ├── <Suspense> ProductResults server → ProductCard[] | EmptyState
    │   │   └── Pagination <nav>         server, <a href> links
    │   ├── ProductPage <article>
    │   │   ├── Breadcrumbs + JsonLd(BreadcrumbList)
    │   │   ├── ProductGallery           client (thumbnails, zoom dialog)
    │   │   ├── ProductBuyBox            client
    │   │   │   ├── PriceDisplay (mono), StockBadge, SkuLabel
    │   │   │   ├── VariantSelector      radio group
    │   │   │   ├── QuantityStepper
    │   │   │   └── AddToCartButton
    │   │   ├── ProductDescription       server (react-markdown, no raw HTML)
    │   │   ├── SpecsTable               server, mono
    │   │   ├── RelatedProducts          server → ProductCard[]
    │   │   └── JsonLd(Product | ProductGroup)
    │   ├── CheckoutPage
    │   │   ├── CheckoutForm             client (useActionState)
    │   │   └── OrderSummary             client, reads cart + zone fees passed from server
    │   ├── OrderConfirmationPage        server
    │   └── TrackOrderPage
    │       ├── TrackOrderForm           client
    │       └── OrderTimeline
    ├── SiteFooter                       server
    └── CartDrawer (Sheet)               client, focus trap, refresh on open
```

`ProductCard` is a server component: `<article>` wrapping one `<a>`, `next/image` at 1:1 with `sizes="(min-width:1280px) 25vw, (min-width:768px) 33vw, 50vw"`, `ProductTitle` (h2 or h3 depending on section), `PriceDisplay`, up to two `SpecPill`s, `StockBadge`.

### Component hierarchy (Admin)

```
AdminLoginPage → LoginForm (client)
AdminPanelLayout (requireAdmin)
├── AdminSidebar <nav> / AdminMobileNav
└── <main>
    ├── DashboardPage: KpiCard×4, RecentOrdersTable
    ├── OrdersPage: OrderFilters (status tabs, search), OrdersTable, Pagination
    ├── OrderDetailPage: CustomerCard, ItemsTable, AmountsCard, StatusTimeline,
    │                    StatusActions (next-step button + Cancel with ConfirmDialog),
    │                    InternalNotes (list + add form), PrintLink
    ├── ProductsPage: ProductFilters, ProductsTable
    ├── ProductEditorPage: Tabs
    │   ├── GeneralTab      (react-hook-form + zod)
    │   ├── MediaTab        ImageUploader (drag/drop), SortableImageList, AltTextInput
    │   ├── VariantsTab     field array: name, SKU, price, compare-at, stock, active
    │   ├── SpecsTab        SwitchSpecsFields | KeycapSpecsFields | CustomSpecsFields
    │   └── SeoTab          MetaTitle/Description with CharCounter, SlugInput, OgImagePicker, SerpPreview
    ├── CategoriesPage / CategoryEditorPage (same SEO fields + BannerUploader)
    ├── InventoryPage: InventoryFilters, InventoryTable → StockAdjustCell (popover), MovementHistorySheet
    └── SettingsPage: DeliveryZonesEditor, AnnouncementForm, ContactForm, InventorySettingsForm
PrintOrderPage: PackingSlip, Invoice (print CSS, @page size A4)
```

Admin forms use react-hook-form with the same zod schemas as the Server Actions. The admin bundle is separate from the Storefront bundle, so its size doesn't affect the Storefront budget.

### Core interfaces

```ts
// src/server/catalog/params.ts  (pure, shared by page, canonical logic, and links)
export type CatalogQuery = {
  categorySlug?: string;              // /shop only
  switchTypes: SwitchType[];          // ?type=linear,tactile
  profiles: KeycapProfile[];          // ?profile=cherry
  materials: KeycapMaterial[];        // ?material=pbt
  priceMin?: number; priceMax?: number; // ?min=500&max=3000 (BDT)
  inStock: boolean;                   // ?instock=1
  sort: 'newest' | 'price-asc' | 'price-desc'; // ?sort=
  page: number;                       // ?page=2
};
export function parseCatalogParams(sp: Record<string, string | string[] | undefined>): CatalogQuery; // drops invalid values
export function toSearchParams(q: CatalogQuery): URLSearchParams;  // stable key and value order
export function isFiltered(q: CatalogQuery): boolean;              // anything except page

// src/server/orders/place-order.ts
export type PlaceOrderInput = {
  customerName: string; customerPhone: string; // normalized
  shippingAddress: string; deliveryZoneId: string; customerNote?: string;
  items: { variantId: string; quantity: number }[]; // merged by variantId, 1–20 each
};
export type PlaceOrderResult =
  | { ok: true; orderNumber: string; confirmationToken: string; productIds: string[] }
  | { ok: false; reason: 'OUT_OF_STOCK'; shortages: { variantId: string; requested: number; available: number }[] }
  | { ok: false; reason: 'UNAVAILABLE'; variantIds: string[] }
  | { ok: false; reason: 'ZONE_INACTIVE' | 'RATE_LIMITED' | 'EMPTY_CART' };
export function placeOrder(input: PlaceOrderInput): Promise<PlaceOrderResult>;

// src/server/orders/status-machine.ts  (pure)
export const NEXT_STATUS: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PACKED', 'CANCELLED'],
  PACKED: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['DELIVERED', 'CANCELLED'],
  DELIVERED: [],
  CANCELLED: [],
};
export function canTransition(from: OrderStatus, to: OrderStatus): boolean;

// src/server/inventory/adjust.ts
export function adjustStock(args: {
  variantId: string; adminId: string; note?: string;
  change: { kind: 'set'; value: number } | { kind: 'delta'; value: number };
}): Promise<{ ok: true; stock: number } | { ok: false; reason: 'NEGATIVE' | 'NOT_FOUND' }>;

// src/lib/storage/index.ts
export interface StorageDriver {
  put(key: string, body: Buffer, contentType: string): Promise<{ url: string }>;
  delete(key: string): Promise<void>;
}

// src/lib/auth.ts
export async function requireAdmin(): Promise<{ id: string; email: string; name: string }>; // throws redirect

// src/lib/cache-tags.ts
export const tags = {
  products: 'products',                     // any list of products
  product: (id: string) => `product:${id}`,
  categories: 'categories',
  category: (id: string) => `category:${id}`,
  settings: 'settings',
  zones: 'zones',
  sitemap: 'sitemap',
};
```

### Cache invalidation matrix

| Event | Tags expired |
|---|---|
| Product or Variant saved / deleted / status change | `product:<id>`, `products`, `category:<old and new categoryId>`, `sitemap` |
| Category saved / deleted | `category:<id>`, `categories`, `products`, `sitemap` |
| Stock adjusted | `product:<productId>`, `products` |
| Order placed | `product:<id>` for each ordered product, `products` (via `revalidateTag(tag, 'max')`, stale-while-revalidate) |
| Order cancelled | same as Order placed |
| Settings or Delivery Zones saved | `settings`, `zones` |

Admin actions use `updateTag` so the Admin sees the change on the next request. The sitemap also has `cacheLife` with at most a 1-hour expiry as a backstop (Requirement 23.4).

## Data Models

### Prisma schema

```prisma
// prisma/schema.prisma
generator client {
  provider = "prisma-client"
  output   = "../src/generated/prisma"
}

datasource db {
  provider = "postgresql"
  // URLs come from prisma.config.ts (migrations) and the pg adapter (runtime)
}

enum ProductType         { SWITCH KEYCAP ACCESSORY }
enum ProductStatus       { DRAFT ACTIVE ARCHIVED }
enum SwitchType          { LINEAR TACTILE CLICKY }
enum KeycapProfile       { CHERRY MOA XDA OEM }
enum KeycapMaterial      { PBT ABS }
enum VariantAxis         { SIZE COLOR PATTERN MATERIAL }   // maps to schema.org variesBy
enum OrderStatus         { PENDING CONFIRMED PACKED SHIPPED DELIVERED CANCELLED }
enum PaymentMethod       { COD }
enum StockMovementReason { INITIAL ORDER_PLACED ORDER_CANCELLED MANUAL_ADJUSTMENT }

model Category {
  id              String    @id @default(cuid())
  name            String
  slug            String    @unique
  description     String?
  bannerUrl       String?
  bannerKey       String?   // storage key, for deletion
  bannerAlt       String?
  bannerWidth     Int?
  bannerHeight    Int?
  sortOrder       Int       @default(0)
  isActive        Boolean   @default(true)
  metaTitle       String?
  metaDescription String?
  ogImageUrl      String?
  products        Product[]
  createdAt       DateTime  @default(now())
  updatedAt       DateTime  @updatedAt

  @@index([isActive, sortOrder])
}

model Product {
  id               String          @id @default(cuid())
  name             String
  slug             String          @unique
  brand            String          @default("KromaKeys")
  type             ProductType
  status           ProductStatus   @default(DRAFT)
  isFeatured       Boolean         @default(false)
  isHero           Boolean         @default(false) // flagship for the homepage hero; at most one
  shortDescription String?
  description      String          // Markdown, rendered without raw HTML
  categoryId       String
  category         Category        @relation(fields: [categoryId], references: [id], onDelete: Restrict)

  // Filterable attributes (D4)
  switchType       SwitchType?
  keycapProfile    KeycapProfile?
  keycapMaterial   KeycapMaterial?

  specs            Json            @default("{}") // validated by zod per ProductType, see specs.ts
  variantLabel     String          @default("Option") // UI label, e.g. "Pack size", "Kit"
  variantAxis      VariantAxis?                       // null → omit variesBy
  priceFrom        Int?            // lowest active variant price in BDT (D5); null if none

  metaTitle        String?
  metaDescription  String?
  ogImageUrl       String?

  images           ProductImage[]
  variants         ProductVariant[]
  publishedAt      DateTime?
  createdAt        DateTime        @default(now())
  updatedAt        DateTime        @updatedAt

  @@index([status, categoryId, createdAt])
  @@index([status, priceFrom])
  @@index([status, switchType])
  @@index([status, keycapProfile, keycapMaterial])
}

model ProductImage {
  id         String   @id @default(cuid())
  productId  String
  product    Product  @relation(fields: [productId], references: [id], onDelete: Cascade)
  url        String
  storageKey String
  alt        String   // required, non-empty (CHECK)
  width      Int
  height     Int
  position   Int      // 0 = primary image
  createdAt  DateTime @default(now())

  @@index([productId, position])
}

model ProductVariant {
  id             String          @id @default(cuid())
  productId      String
  product        Product         @relation(fields: [productId], references: [id], onDelete: Cascade)
  name           String          // "70 pcs", "Base Kit"
  sku            String          @unique
  price          Int             // BDT, > 0 (CHECK)
  compareAtPrice Int?            // BDT, > price when set (CHECK)
  stock          Int             @default(0) // >= 0 (CHECK)
  isActive       Boolean         @default(true)
  position       Int             @default(0)
  orderItems     OrderItem[]
  movements      StockMovement[]
  createdAt      DateTime        @default(now())
  updatedAt      DateTime        @updatedAt

  @@index([productId, isActive, position])
  @@index([stock])
}

model Order {
  id                String             @id @default(cuid())
  orderNumber       String             @unique // KK-2027-0042
  confirmationToken String             @unique // 32 random bytes, base64url (D8)
  status            OrderStatus        @default(PENDING)
  paymentMethod     PaymentMethod      @default(COD)
  customerName      String
  customerPhone     String             // normalized 01XXXXXXXXX
  shippingAddress   String
  customerNote      String?
  deliveryZoneId    String?
  deliveryZone      DeliveryZone?      @relation(fields: [deliveryZoneId], references: [id], onDelete: SetNull)
  deliveryZoneName  String             // snapshot
  shippingFee       Int                // snapshot, BDT
  subtotal          Int
  total             Int
  stockRestoredAt   DateTime?          // set once when a cancellation restores stock
  items             OrderItem[]
  statusEvents      OrderStatusEvent[]
  notes             OrderNote[]
  placedAt          DateTime           @default(now())
  updatedAt         DateTime           @updatedAt

  @@index([status, placedAt(sort: Desc)])
  @@index([customerPhone, placedAt])
  @@index([placedAt(sort: Desc)])
}

model OrderItem {
  id          String          @id @default(cuid())
  orderId     String
  order       Order           @relation(fields: [orderId], references: [id], onDelete: Cascade)
  variantId   String?
  variant     ProductVariant? @relation(fields: [variantId], references: [id], onDelete: SetNull)
  productId   String?         // plain id, used for cache tags and links
  productName String          // snapshots (Requirement 9.8)
  productSlug String
  variantName String
  sku         String
  imageUrl    String?
  unitPrice   Int
  quantity    Int             // > 0 (CHECK)
  lineTotal   Int

  @@index([orderId])
  @@index([variantId])
}

model OrderStatusEvent {
  id        String      @id @default(cuid())
  orderId   String
  order     Order       @relation(fields: [orderId], references: [id], onDelete: Cascade)
  status    OrderStatus
  note      String?
  adminId   String?
  admin     AdminUser?  @relation(fields: [adminId], references: [id], onDelete: SetNull)
  createdAt DateTime    @default(now())

  @@index([orderId, createdAt])
}

model OrderNote {
  id        String     @id @default(cuid())
  orderId   String
  order     Order      @relation(fields: [orderId], references: [id], onDelete: Cascade)
  body      String
  adminId   String?
  admin     AdminUser? @relation(fields: [adminId], references: [id], onDelete: SetNull)
  createdAt DateTime   @default(now())

  @@index([orderId, createdAt])
}

model OrderCounter {
  year      Int @id
  lastValue Int
}

model StockMovement {
  id         String              @id @default(cuid())
  variantId  String
  variant    ProductVariant      @relation(fields: [variantId], references: [id], onDelete: Cascade)
  delta      Int
  stockAfter Int
  reason     StockMovementReason
  orderId    String?             // plain id; order rows are never deleted
  adminId    String?
  admin      AdminUser?          @relation(fields: [adminId], references: [id], onDelete: SetNull)
  note       String?
  createdAt  DateTime            @default(now())

  @@index([variantId, createdAt(sort: Desc)])
}

model DeliveryZone {
  id        String   @id @default(cuid())
  name      String   @unique
  fee       Int      // BDT, >= 0 (CHECK)
  estimate  String?  // "1–2 days"
  isActive  Boolean  @default(true)
  sortOrder Int      @default(0)
  orders    Order[]
  updatedAt DateTime @updatedAt
}

model StoreSettings {
  id                  Int      @id @default(1) // single row (CHECK id = 1)
  storeName           String   @default("KromaKeys")
  announcementEnabled Boolean  @default(false)
  announcementText    String?
  contactPhone        String?
  contactEmail        String?
  contactAddress      String?
  facebookUrl         String?
  instagramUrl        String?
  youtubeUrl          String?
  discordUrl          String?
  lowStockThreshold   Int      @default(5)
  updatedAt           DateTime @updatedAt
}

model AdminUser {
  id               String             @id @default(cuid())
  email            String             @unique // stored lowercase
  name             String
  passwordHash     String             // Argon2id
  failedLoginCount Int                @default(0)
  lockedUntil      DateTime?
  lastLoginAt      DateTime?
  statusEvents     OrderStatusEvent[]
  notes            OrderNote[]
  movements        StockMovement[]
  createdAt        DateTime           @default(now())
  updatedAt        DateTime           @updatedAt
}

model RateLimitBucket {
  key         String   @id // "track:<ip>", "order:<phone>"
  windowStart DateTime
  count       Int
}
```

### Hand-written SQL in the first migration

Prisma can't express these, so they're appended to the generated migration SQL:

```sql
ALTER TABLE "ProductVariant" ADD CONSTRAINT variant_stock_nonneg  CHECK (stock >= 0);
ALTER TABLE "ProductVariant" ADD CONSTRAINT variant_price_positive CHECK (price > 0);
ALTER TABLE "ProductVariant" ADD CONSTRAINT variant_compare_gt_price
  CHECK ("compareAtPrice" IS NULL OR "compareAtPrice" > price);
ALTER TABLE "OrderItem"      ADD CONSTRAINT item_qty_positive CHECK (quantity > 0);
ALTER TABLE "DeliveryZone"   ADD CONSTRAINT zone_fee_nonneg   CHECK (fee >= 0);
ALTER TABLE "ProductImage"   ADD CONSTRAINT image_alt_present CHECK (length(btrim(alt)) > 0);
ALTER TABLE "StoreSettings"  ADD CONSTRAINT settings_singleton CHECK (id = 1);
CREATE UNIQUE INDEX product_single_hero ON "Product" ("isHero") WHERE "isHero";

-- Block the Supabase Data API (Requirement 26.7). The schema isn't exposed
-- by the Data API; this is a second guard. kromakeys_app owns the tables,
-- so RLS doesn't restrict it (no FORCE); anon/authenticated get nothing.
ALTER TABLE "Category"         ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Product"          ENABLE ROW LEVEL SECURITY;
-- … repeated for every table, including "_prisma_migrations"
REVOKE ALL ON ALL TABLES IN SCHEMA kromakeys FROM anon, authenticated;
```

### Specs JSON (validated per Product Type)

```ts
// src/server/catalog/specs.ts
const SwitchSpecs = z.object({
  actuationForceG: z.number().positive().optional(),   // 45
  bottomOutForceG: z.number().positive().optional(),   // 55
  preTravelMm: z.number().positive().optional(),       // 2.0
  totalTravelMm: z.number().positive().optional(),     // 3.8
  stem: z.string().max(60).optional(),                 // "POM"
  topHousing: z.string().max(60).optional(),
  bottomHousing: z.string().max(60).optional(),
  spring: z.string().max(60).optional(),               // "22mm single-stage"
  pins: z.union([z.literal(3), z.literal(5)]).optional(),
  factoryLubed: z.boolean().optional(),
});
const KeycapSpecs = z.object({
  legendType: z.string().max(60).optional(),           // "Dye-sublimated", "Doubleshot"
  keyCount: z.number().int().positive().optional(),
  thicknessMm: z.number().positive().optional(),
  layoutSupport: z.string().max(120).optional(),       // "ANSI, ISO"
});
const AccessorySpecs = z.object({
  custom: z.array(z.object({ label: z.string().max(40), value: z.string().max(120) })).max(20),
});
```

`SpecsTable` renders rows in a fixed order with units (`45 g`, `2.0 mm`) and skips missing values. Switch type, keycap profile, and keycap material come from the typed columns and appear as the first rows.

## Key Flows

### Place order (Requirement 9)

```mermaid
sequenceDiagram
  participant C as CheckoutForm
  participant A as placeOrder action
  participant S as placeOrder service
  participant DB as Postgres

  C->>A: FormData (fields, items JSON, honeypot)
  A->>A: zod parse, normalize phone, honeypot → fake success
  A->>DB: rate limit "order:<phone>" (3 / 60 min)
  A->>S: PlaceOrderInput
  S->>DB: BEGIN (interactive tx, timeout 10s)
  S->>DB: SELECT variants + products WHERE id IN (…) ORDER BY id FOR UPDATE OF v
  S->>S: any inactive / unpublished → UNAVAILABLE (rollback)
  loop each variant in id order
    S->>DB: UPDATE "ProductVariant" SET stock = stock - $q WHERE id=$id AND stock >= $q RETURNING stock
    S->>S: 0 rows → collect shortage
  end
  S->>S: shortages → throw → ROLLBACK → OUT_OF_STOCK
  S->>DB: INSERT OrderCounter(year) ON CONFLICT DO UPDATE lastValue+1 RETURNING lastValue
  S->>DB: INSERT Order, OrderItems (snapshots), OrderStatusEvent(PENDING), StockMovements
  S->>DB: COMMIT
  S-->>A: ok, orderNumber, token, productIds
  A->>A: revalidateTag(product:<id>, 'max') for each, 'products'
  A-->>C: redirect /order/<token>
  C->>C: clear cart (on confirmation page mount)
```

Notes:

- Locking variant rows in ascending id order before updating prevents deadlocks between two orders that share variants.
- Totals are computed from the locked rows: `subtotal = Σ price × qty`, `total = subtotal + zone.fee`. The client never sends prices.
- The year for the Order Number is computed in `Asia/Dhaka` (`Intl.DateTimeFormat` with `timeZone`).
- A filled honeypot returns a response that looks successful but creates nothing (Requirement 26.6).
- The cart is cleared when the confirmation page mounts with a `cleared` flag keyed by token, so a failed redirect doesn't wipe the cart.

### Cancel order (Requirement 18.6–18.8)

```
tx:
  updated = UPDATE "Order" SET status='CANCELLED', "stockRestoredAt"=now()
            WHERE id=$id AND status IN ('PENDING','CONFIRMED','PACKED','SHIPPED')
              AND "stockRestoredAt" IS NULL
  if updated = 0 → return ALREADY_FINAL (no stock change)
  for each item with variantId (ordered by variantId):
    UPDATE "ProductVariant" SET stock = stock + qty WHERE id = variantId RETURNING stock
    INSERT StockMovement(reason=ORDER_CANCELLED, delta=+qty, orderId, adminId)
  items without variantId → flagged "not restocked" on the order page
  INSERT OrderStatusEvent(CANCELLED, adminId, note)
```

The conditional update is the idempotency guard: a second or concurrent cancel matches zero rows.

### Other status changes

`UPDATE "Order" SET status=$to WHERE id=$id AND status=$from`, allowed only if `canTransition(from, to)`. Zero rows means someone else changed it first; the action returns a message asking the Admin to reload.

### Admin authentication (Requirement 12)

- `src/lib/auth.ts` configures Auth.js with the Credentials provider, `session: { strategy: 'jwt', maxAge: 8 * 60 * 60 }`, and cookies `httpOnly`, `secure` in production, `sameSite: 'lax'`.
- `authorize()`: lowercase email → load AdminUser → if `lockedUntil > now` return null → verify Argon2id hash (run a dummy verify when the user doesn't exist, to keep timing uniform) → on failure increment `failedLoginCount` and set `lockedUntil = now + 15 min` at 5 → on success reset counters and set `lastLoginAt`.
- `src/proxy.ts` matches `/admin/:path*`, lets `/admin/login` through, and redirects others without a session to `/admin/login?next=<path>`. `next` is accepted only if it starts with `/admin/`.
- `requireAdmin()` is called at the top of every admin Server Action, the upload route, and the admin layout. Route gating in `proxy.ts` is a convenience, not the security boundary.

### Catalog query

```ts
where: {
  status: 'ACTIVE',
  priceFrom: { not: null, gte: q.priceMin, lte: q.priceMax },
  category: { isActive: true, slug: categorySlug },
  switchType:     q.switchTypes.length ? { in: q.switchTypes } : undefined,
  keycapProfile:  q.profiles.length    ? { in: q.profiles }    : undefined,
  keycapMaterial: q.materials.length   ? { in: q.materials }   : undefined,
  variants: q.inStock
    ? { some: { isActive: true, stock: { gt: 0 } } }
    : { some: { isActive: true } },
}
orderBy: newest → [{ publishedAt: 'desc' }, { id: 'desc' }]
         price-asc → [{ priceFrom: 'asc' }, { id: 'asc' }]
take 24, skip (page-1)*24
```

Filters on switch and keycap attributes apply only to Products of the matching type; selecting a switch type implicitly narrows to switches. Facet options show only values that exist in the current Category.

### Filter UX

`FilterPanel` is a `<form method="get" action={currentPath}>` so it works without JavaScript. With JavaScript, each change builds the URL with `toSearchParams` and calls `router.replace(url, { scroll: false })` inside `startTransition`; the results area shows a pending state while the server renders. Changing filters resets `page`.

## SEO Implementation

### URLs and canonicals

- `SITE_URL` (env, e.g. `https://kromakeys.com`) is the only source of absolute URLs; `metadataBase` is set from it in the root layout.
- `src/lib/seo/urls.ts` exposes `productUrl(slug)`, `categoryUrl(slug)`, `absolute(path)`.
- Canonical rules (Requirement 21.5–21.7):

| URL | robots | canonical |
|---|---|---|
| `/product/x`, `/product/x?variant=…` | index | `/product/x` |
| `/category/x` | index | `/category/x` |
| `/category/x?page=2` | index | `/category/x?page=2` |
| `/category/x?type=linear…` (any filter or sort) | noindex, follow | `/category/x` |
| `/shop?category=switches` only | noindex, follow | `/category/switches` |
| `/checkout`, `/order/*`, `/admin/*` | noindex, nofollow | none |

### Metadata builder

```ts
// src/lib/seo/metadata.ts
export function buildMetadata(input: {
  title?: string | null; fallbackTitle: string;
  description?: string | null; fallbackDescription: string;
  image?: { url: string; width?: number; height?: number; alt: string } | null;
  path: string; type?: 'website' | 'article'; noindex?: boolean;
}): Metadata;
```

`truncateAtWord(text, max)` and `stripMarkdown(text)` live in `src/lib/seo/text.ts`. Titles use the template `%s | KromaKeys` only when the stored Meta Title doesn't already include the brand. Product OG type is `website` (Open Graph has no product type in Next's typed metadata); product price goes into `other: { 'product:price:amount', 'product:price:currency': 'BDT' }`.

### JSON-LD

```tsx
// src/components/store/json-ld.tsx  (server component)
export function JsonLd({ data }: { data: object }) {
  return <script type="application/ld+json"
    dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />;
}
```

Builders in `src/lib/seo/jsonld.ts` drop `undefined`, `null`, and empty strings before serialization (Requirement 22.7).

Single-variant product:

```json
{
  "@context": "https://schema.org",
  "@type": "Product",
  "name": "Akko V3 Cream Yellow Pro",
  "image": ["https://kromakeys.com/_media/…/1.jpg"],
  "description": "…",
  "sku": "AKK-V3CYP-70",
  "brand": { "@type": "Brand", "name": "Akko" },
  "offers": {
    "@type": "Offer",
    "url": "https://kromakeys.com/product/akko-v3-cream-yellow-pro",
    "price": "1250",
    "priceCurrency": "BDT",
    "availability": "https://schema.org/InStock",
    "itemCondition": "https://schema.org/NewCondition",
    "seller": { "@id": "https://kromakeys.com/#organization" }
  }
}
```

Multi-variant product: `@type: ProductGroup`, `productGroupID` = product id, `variesBy` from `variantAxis` (`https://schema.org/size` etc., omitted when null), `hasVariant` = one `Product` per active Variant with `name`, `sku`, `image`, and its own `Offer` whose `url` is `/product/<slug>?variant=<sku>`.

The brief says brand "KromaKeys"; the schema uses `Product.brand`, which defaults to "KromaKeys". Third-party products (Akko, Gateron) should carry their manufacturer as brand, because structured data must match the page. The seller is always the KromaKeys Organization. This is open question Q4.

Homepage: `Organization` with `@id` `<SITE_URL>/#organization`, `name`, `url`, `logo`, `contactPoint` (from Store Settings, only if phone or email is set), `sameAs` (configured social URLs). `WebSite` with `name` and `url`. No `SearchAction`, because the site has no search results page.

Not emitted, because the facts don't exist yet: `aggregateRating`, `review`, `hasMerchantReturnPolicy`, `shippingDetails`. Adding them later needs a real return policy and real reviews.

### sitemap.ts and robots.ts

```ts
// src/app/sitemap.ts
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // cached with tags ['sitemap'] and cacheLife max 1h
  // static: /, /shop, /about, /track-order
  // categories: isActive → /category/<slug>, lastModified = updatedAt
  // products: status ACTIVE with an active variant → /product/<slug>, lastModified = updatedAt,
  //           images: primary image URL
}

// src/app/robots.ts
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', '/api', '/checkout', '/order/'] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
```

`/checkout` and `/order/` are also disallowed, in addition to carrying `noindex`, because they have no search value.

While `INDEXING_ENABLED` is not `true` (see Q3), `robots.ts` returns `Disallow: /` for all agents and the root layout sets `robots: { index: false, follow: false }`. The sitemap is still generated so it can be checked before launch.

## Design System

The brief fixes the palette and typefaces; the layout and composition are set during task 1.3 through the `impeccable` skill (PRODUCT.md, then the new-work direction pick), and recorded in `DESIGN.md`.

### Tokens (Tailwind v4 `@theme` in `src/app/globals.css`)

| Token | Value | Use |
|---|---|---|
| `--color-bg` | `#111318` | Page background |
| `--color-surface` | `#181B22` | Cards, drawers, inputs |
| `--color-surface-raised` | `#1F232C` | Hover / popovers (derived) |
| `--color-border` | `#272A34` | 1px borders, dividers |
| `--color-accent` | `#6D28D9` | Primary button fill, active filter fill, selected variant border |
| `--color-accent-hover` | `#7C3AED` | Primary button hover |
| `--color-accent-text` | `#A78BFA` | Accent text and focus ring on dark (≈6.8:1 on `#111318`) |
| `--color-fg` | `#F8F7F4` | Headings, primary copy (≈17:1 on bg) |
| `--color-muted` | `#9CA3AF` | Secondary text (≈7:1 on bg) |
| `--color-success` / `--color-warning` / `--color-danger` | tuned for AA on surface | Stock and order badges, always paired with text |
| `--font-display` | Space Grotesk 500/700, `tracking-tight` | Headings |
| `--font-sans` | Inter | Body |
| `--font-mono` | JetBrains Mono, `tabular-nums` | Prices, SKUs, specs, stock counts |
| Radius | `sm 4px` (pills, inputs), `md 8px` (cards, buttons), `lg 12px` (drawers, dialogs) | Smaller radius on smaller, denser elements |

`#6D28D9` as text on `#111318` is about 2.3:1, which fails AA, so accent text uses `--color-accent-text`. Ivory text on an accent-filled button is about 7.5:1.

shadcn/ui CSS variables (`--background`, `--primary`, `--ring`, …) map to these tokens, and the app ships light and dark modes (owner change, session 2). Light tokens live on `:root`, dark tokens on `.dark`; an inline script in the root layout sets `.dark`/`.light` (and `.js`) on `<html>` before paint from `localStorage["kk-theme"]` or `prefers-color-scheme`. Light values: bg `#F8F7F4`, surface `#FFFFFF`, raised `#F1EFEA`, border `#E3E0D8`, fg `#111318`, muted `#5B616E`, accent text `#6D28D9`, success `#15803D`, warning `#B45309`, danger `#B91C1C`. Text on violet fills uses `--kk-on-accent` (`#F8F7F4`) in both modes. Visual direction: "Factory docket", recorded in DESIGN.md.

### Interaction rules

- Primary button: accent fill, `active:translate-y-[1px]`, a 1px bottom inner shadow that disappears on press to read as keycap travel, 150 ms color transition.
- Focus: 2px `--color-accent-text` ring with 2px offset on every interactive element.
- Motion (via `motion/react` with `LazyMotion`): cart count bump on add, drawer slide (Radix Sheet CSS), gallery crossfade, price digit change on variant switch. All respect `prefers-reduced-motion`. Motion is not imported in server components or on pages without these islands.
- Numbers in prices and stock use `font-variant-numeric: tabular-nums` so they don't jitter on change.

## Error Handling

| Situation | Behavior |
|---|---|
| Server Action validation fails | Return `{ ok: false, fieldErrors }`; form shows errors inline and focuses the first invalid field |
| Stock shortage at checkout | Return shortages; checkout shows which lines are short and offers "Update cart to available quantity" |
| Concurrent admin edit conflict (status change) | Zero-row update → "This order was updated by someone else. Reload to see the latest status." |
| Prisma unique violation (P2002) on slug or SKU | Map to a field error on the offending field |
| Prisma FK restrict on category delete | Pre-checked; message names the product count |
| Upload too large or wrong type | 413 / 415 with a message naming the limit and accepted types |
| Unknown slug or inactive record | `notFound()` → HTTP 404 with the store's not-found page |
| Unexpected server error | `error.tsx` boundaries per segment with a retry button; log with request id, no PII |
| Missing env var | `src/lib/env.ts` throws at boot with the variable name |

Logging uses a small `logger` wrapper that redacts `customerPhone`, `shippingAddress`, `password`, and `passwordHash` keys.

## Security

- CSP set in `next.config.ts` headers, **without nonces** (session 2 decision): nonces force per-request rendering of every page and would lose static prerendering, which the SEO and Core Web Vitals targets depend on, and the experimental SRI mode doesn't cover Next's inline RSC payload scripts. Policy: `default-src 'self'`; `script-src 'self' 'unsafe-inline'` (plus `'unsafe-eval'` in dev); `style-src 'self' 'unsafe-inline'`; `img-src 'self' data: blob: <supabase storage host>`; `font-src 'self'`; `connect-src 'self'`; `object-src 'none'`; `base-uri 'self'`; `form-action 'self'`; `frame-ancestors 'none'`; `upgrade-insecure-requests` in production. Also HSTS (production), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, and a restrictive `Permissions-Policy`. XSS defence rests on React escaping, `skipHtml` Markdown and `<`-escaped JSON-LD; revisit nonces if third-party scripts are ever added.
- Server Actions get Next's built-in origin check; `serverActions.allowedOrigins` is set to the production host.
- Uploads: `requireAdmin()`, size limit, content sniffing with `sharp().metadata()`, re-encode through sharp with metadata removed, random storage keys (`products/<productId>/<cuid>.<ext>`).
- Client IP for rate limiting comes from the platform's trusted header (`x-forwarded-for` first hop on Vercel). The rate limit table is pruned of buckets older than 24 hours on write.
- The Supabase service role key is read only in `src/lib/storage/supabase.ts`, which imports `server-only`.

## Testing Strategy

Tests aren't written by default in this project. The tasks list marks test tasks as optional (`*`). The ones with the best return are listed here so they can be picked up when wanted.

Correctness properties worth verifying:

1. **No oversell:** for any set of concurrent orders against one Variant with Stock N, the sum of accepted quantities is at most N, and final Stock equals N minus that sum.
2. **Stock conservation:** for every Variant, current Stock equals the sum of its Stock Movement deltas.
3. **Cancel is exactly-once:** cancelling an Order k ≥ 1 times, concurrently or not, restores each item's quantity once.
4. **Status machine:** no sequence of admin actions produces a transition outside `NEXT_STATUS`.
5. **Order Numbers:** unique, strictly increasing within a year, formatted `KK-YYYY-NNNN+`.
6. **Catalog params round trip:** `parseCatalogParams(toSearchParams(q))` equals `q` for every valid `q`, and invalid input never throws.
7. **Phone normalization:** every accepted input normalizes to `^01[3-9]\d{8}$`; everything else is rejected.
8. **JSON-LD safety:** serialized JSON-LD never contains `</script`, for any admin-entered string.

Verification tooling:

- Unit/property tests: Vitest + fast-check for pure modules (`params.ts`, `status-machine.ts`, `phone.ts`, `slug.ts`, `seo/*`).
- Integration tests: Vitest against a disposable Postgres (local Docker or a Supabase branch) for `placeOrder`, `cancelOrder`, `adjustStock`, including a concurrency test with parallel transactions.
- End-to-end: Playwright via the `webapp-testing` skill for browse → filter → PDP → cart → checkout → track, and admin login → cancel order.
- SEO and UI audits: the `seo-technical`, `seo-schema`, `seo-sitemap`, and `seo-ecommerce` skills against a production build; Lighthouse/Unlighthouse for Core Web Vitals; `web-design-guidelines` and `impeccable audit` for UI and accessibility.

## Resolved Decisions

| # | Question | Decision |
|---|---|---|
| Q1 | Which Supabase project? | Use an existing project, no new spend. Only `handscript-ai` (ref `vqexxahykpidpivfdadz`, Mumbai) is active; the others are paused. KromaKeys is isolated inside it: its own Postgres schema `kromakeys`, its own login role `kromakeys_app` that can use only that schema, and its own storage bucket `kromakeys-media`. Removing it later is `DROP SCHEMA kromakeys CASCADE; DROP ROLE kromakeys_app;` plus deleting the bucket. Pending final confirmation from the owner before anything is created. |
| Q2 | Delivery fees | Inside Dhaka ৳80, Outside Dhaka ৳150 (confirmed), editable in Settings |
| Q3 | Production domain | None yet. `SITE_URL` comes from env; it defaults to `http://localhost:3000` in development and to the Vercel production URL (`VERCEL_PROJECT_PRODUCTION_URL`) when deployed. An `INDEXING_ENABLED` flag (default `false`) keeps every deployment `noindex` with `robots.txt` disallowing all, until a real domain is attached. This prevents a `*.vercel.app` copy from being indexed and later competing with the real domain. |
| Q4 | Brand in Product JSON-LD | `Product.brand` holds the real manufacturer (Akko, Gateron, …) for third-party products and defaults to "KromaKeys" for house-brand products. The seller is always the KromaKeys Organization. Google requires structured data to match the visible page, so labeling an Akko switch as a KromaKeys-brand product would misrepresent it. |
| Q5 | Hosting target | Vercel Hobby (free), same as Q3 |
| Q6 | Auth.js v5 | Keep Auth.js per the brief, isolated behind `requireAdmin()` |

### Consequences of sharing the Supabase project

- The Supabase Data API exposes only the `public` and `graphql_public` schemas by default, so the `kromakeys` schema is unreachable through it. Privileges are still revoked from `anon` and `authenticated` as a second guard, and RLS is enabled on every KromaKeys table.
- `kromakeys_app` has no privileges on `public`, `auth`, or `storage`, so a bug or leaked credential in KromaKeys can't touch handscript-ai data.
- Prisma connects with `?schema=kromakeys` (pg adapter `schema` option at runtime). Prisma Migrate only inspects that schema, so a drift reset can never touch handscript-ai tables.
- Both apps share the free-tier quotas (500 MB database, 1 GB storage). handscript-ai uses about 11 MB today.
- If handscript-ai is paused or deleted, KromaKeys goes with it. Moving out later is a `pg_dump --schema=kromakeys` and restore.
