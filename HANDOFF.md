# KromaKeys: session handoff

Last updated: 1 January 2027, end of session 3. All phases are done and pushed. Only launch steps that need the owner remain (section 5).
Read this first, then the spec in `.kiro/specs/kromakeys-store/` (`requirements.md`, `design.md`, `tasks.md`). The spec is the source of truth. This file records state, decisions made in conversation, and traps already hit.

## 1. What the project is

An e-commerce store plus admin panel for KromaKeys, which sells mechanical keyboard keycaps, switches and accessories in Bangladesh (prices in BDT, guest checkout, cash on delivery only). The two priorities are a premium UI (light and dark modes since session 2) and technical SEO. The original brief is reproduced in the spec documents. The palette and fonts are fixed by the brief (see `design.md` "Design System").

## 2. Decisions the user made (don't re-ask)

| Topic | Decision |
|---|---|
| Supabase project | Use an existing project, with no new spend. KromaKeys lives inside **`handscript-ai`** (ref `vqexxahykpidpivfdadz`, Mumbai), isolated in Postgres schema `kromakeys`, role `kromakeys_app` and bucket `kromakeys-media`. The user approved this ("continue"). |
| Delivery fees | Inside Dhaka ৳80, Outside Dhaka ৳150 (confirmed). |
| Domain | None yet. `SITE_URL` comes from env (localhost in dev, Vercel URL when deployed). `INDEXING_ENABLED=false` keeps everything `noindex` with robots disallowing all until a real domain exists. |
| Brand in JSON-LD | "Go with best": the manufacturer (Akko/Gateron/Kailh) is the `brand`, and the KromaKeys Organization is always the `seller`. House products use brand "KromaKeys". |
| Prisma | 7.x, not 8. Prisma 8 went GA on 25 Dec 2026 and is too fresh. |
| Auth | Auth.js v5 (`next-auth@5.0.0-beta.32`, pinned), as the brief requires, even though it's still beta and in maintenance mode. It is isolated in `src/lib/auth.ts` and `requireAdmin()`. |
| Hosting | Vercel Hobby (assumed default, not deployed yet). |
| Positioning | "Authentic and high quality products", **sourced straight from the brands**. The site must feel serious and authentic, not sloppy, flashy, cluttered or generic. English only. Placeholder images are fine for now. Typical customer: an enthusiast aged 18 to 35, on mobile, who compares specs. All confirmed in session 2 and recorded in `PRODUCT.md`. |
| Light and dark modes | The user asked for both (session 2), replacing the brief's dark-only rule. The site follows the system setting and has a toggle (the toggle behavior is assumed, not confirmed). The light palette is derived from the brand colors; see `DESIGN.md`. `requirements.md` 1.1a and `design.md` were updated. The admin follows the same mode (no toggle in the admin). |
| Design direction | **Factory docket**, picked by the user on the impeccable decision page (session 2). The contract is in `.impeccable/surfaces/src-app-store-page-tsx.md` and the system in `DESIGN.md`. Impeccable telemetry: the user said yes. |
| Tests | Don't add unit tests unless asked. Optional test tasks are marked `*` in tasks.md. E2E smoke scripts for verification are fine. |

## 3. Environment and tooling

- Windows, PowerShell 5.1, Node 24.14.1, npm 11, Python 3.13.
- **Supabase CLI:** run it as `npx --yes supabase …` (v3.8.0, logged in). It isn't on PATH. The CLI is linked to handscript-ai (`supabase/.temp/`, git-ignored).
- **Supabase MCP server:** it showed no tools in session 1 and probably needs re-authentication in Kiro's MCP view. Everything was done with the CLI instead.
- **Python venv:** `.venv/` (git-ignored) has Playwright. It uses the installed **Edge** (`channel="msedge"`); no browser download is needed.
- **`.env.local`:** exists and is complete, with real secrets. Never print or commit it. It holds DATABASE_URL (6543 pooler), DIRECT_URL (5432), AUTH_SECRET, the Supabase URL and secret key (`sb_secret_…`), the publishable key (used only by `scripts/db/verify.ts`), and SEED_ADMIN_EMAIL (`admin@kromakeys.local`) and SEED_ADMIN_PASSWORD (generated). The user can read the admin password in `.env.local`.
- **Git:** the remote is the private GitHub repo **https://github.com/tFardaus/KromaKeys** (`origin`, branch `master`), created with `gh` (logged in as tFardaus). Commit `2938e5d` holds phases 1 to 3 on top of the create-next-app commit. Secrets (`.env.local`), `.venv/`, `supabase/.temp/`, `.preview/` and `src/generated/` are git-ignored; keep it that way.

### Commands

```powershell
npm run build                 # prisma generate + next build (needs .env.local)
npx tsc --noEmit ; npx eslint .
npx next typegen              # regenerate PageProps/LayoutProps types if tsc complains
npm run start -- -p 3100      # production server for e2e (start as a background process)
npm run db:seed               # idempotent seed
cmd /c "npx prisma migrate deploy 2>&1"
cmd /c "npx tsx scripts/db/verify.ts 2>&1"        # Phase 1 checkpoint checks (all PASS)
cmd /c ".venv\Scripts\python tests\e2e\admin_phase2.py 2>&1"   # Phase 2 admin e2e, needs server on :3100
cmd /c ".venv\Scripts\python tests\e2e\storefront_phase3.py 2>&1"   # Phase 3 storefront e2e (read-only)
cmd /c ".venv\Scripts\python tests\e2e\checkout_phase4.py 2>&1"     # Phase 4 purchase flow e2e (creates, cancels and removes one order)
cmd /c "npx tsx --conditions=react-server scripts/db/order-concurrency.ts 2>&1"   # oversell, cancel-once, sequence, rate limit, per-phone limit
cmd /c ".venv\Scripts\python tests\e2e\seo_audit.py 2>&1"     # every sitemap URL (read-only)
cmd /c ".venv\Scripts\python tests\e2e\a11y_audit.py 2>&1"    # axe + keyboard pass (needs .preview/axe, see README)
# Scripts that import server code need --conditions=react-server, or "server-only" throws.
cmd /c ".venv\Scripts\python scripts\design\storefront_shots.py 2>&1"   # light/dark × desktop/mobile → .impeccable/review/
& ".kiro/skills/impeccable/scripts/impeccable.cmd" shot 'http://localhost:3100/'   # screenshots → .impeccable/shots/
```

## 4. Done (verified)

### Phase 1: complete
- Next.js 16.5.3 scaffold (Cache Components + Partial Prefetching on), Tailwind 4, shadcn/ui (radix-nova style, `cn` package), Prettier, ESLint (ignores `.kiro`, `.agents`, `src/generated`, `.preview`).
- `src/lib/env.ts` holds the server secrets, validated with zod and `server-only`. `src/lib/site.ts` holds the public site URL and indexing flag.
- **Database:** `prisma/schema.prisma` and migration `20270101000000_init` were applied to Supabase. The migration adds CHECK constraints (stock ≥ 0, price > 0, compare-at > price, alt text non-empty, order total = subtotal + fee, and others), a single-hero partial index, RLS on all 15 tables, and revokes for anon and authenticated.
- **Isolation verified:** `kromakeys_app` is not a superuser, can't bypass RLS, has zero grants outside `kromakeys`, and can't read handscript-ai tables. The Data API returns PGRST106 for the schema. Supabase advisors report no issues.
- **Storage:** bucket `kromakeys-media` is public-read, limited to 8 MB, images only.
- **Seed (`prisma/seed.ts` + `prisma/seed/data.ts` + `prisma/seed/images.ts`):** 3 categories and **17** products (7 switches, 6 keycap sets, 4 accessories) with 37 variants, 51 original generated WebP images with alt text, 37 INITIAL stock movements, 2 zones, settings, and 1 admin (Argon2id m=19456,t=2,p=1). Running it twice creates no duplicates. The hero product is Midnight Chroma PBT.
- **Design tokens** in `src/app/globals.css` (brand vars mapped to shadcn vars, `.keycap` press utility, focus ring, reduced motion). Fonts come from `next/font` (Space Grotesk, Inter, JetBrains Mono) in `src/app/layout.tsx`.
- **Brand primitives:** `src/components/store/{price-display,stock-badge,spec-pill,sku-label}.tsx`.
- **Shared utilities** in `src/lib/`: money, phone, slug, `seo/text`, stock, specs, dates, order-status, cache-tags, action-result, ids.
- **Storage drivers:** `src/lib/storage/{index,types,local,supabase}.ts`.

### Phase 2: complete (verified in session 2)
`tests/e2e/admin_phase2.py` passes 17/17, including a check that a product published at runtime renders on the storefront. In session 2 the product editor was changed to open the leftmost tab with an error after a failed save.

Files written for Phase 2:
- **Auth:** `src/auth.config.ts` (shared config), `src/lib/auth.ts` (Credentials provider, Argon2id, dummy-hash timing guard, lockout after 5 failures for 15 min, `requireAdmin()` wrapped in React `cache`, `getAdmin()` for route handlers), `src/proxy.ts` (optimistic gate for `/admin/:path*`), `src/app/api/auth/[...nextauth]/route.ts`, `src/actions/admin/auth.ts` (login with open-redirect guard, logout), `src/types/next-auth.d.ts`.
- **Admin shell:** `src/app/admin/layout.tsx` (noindex), `src/app/admin/login/*`, `src/app/admin/(panel)/layout.tsx` (sidebar and mobile sheet), `loading.tsx`, and `src/components/admin/*` (admin-nav, admin-user, page-header, field, seo-fields, confirm-button, single-image-field, upload-image, pagination, order-status-badge).
- **Dashboard:** `src/app/admin/(panel)/page.tsx` (task 25 is effectively done early).
- **Uploads:** `src/app/api/admin/uploads/route.ts` and `src/server/media/process-image.ts` (checks the file content, strips EXIF, re-encodes to WebP with a 2400 px cap, enforces 8 MB and a 200 px minimum).
- **Categories:** `src/schemas/category.ts`, `src/actions/admin/categories.ts`, and `src/app/admin/(panel)/categories/{page,new/page,[id]/page,category-form}.tsx`.
- **Products:** `src/schemas/product.ts`, `src/actions/admin/products.ts` (create draft, save all tabs in one transaction, delete or archive), the list at `products/page.tsx`, `products/new/*`, and the editor in `products/[id]/*` (product-editor with tabs General/Media/Variants/Specs/SEO, editor-types, specs-config, general-tab, media-tab, variants-tab, specs-tab).
- **Inventory:** `src/server/inventory/adjust.ts` (locks the row with FOR UPDATE, rejects negative stock, writes a movement), `src/server/sql.ts` (schema-qualified table names for raw SQL), `src/actions/admin/inventory.ts`, and `src/app/admin/(panel)/inventory/{page,stock-controls}.tsx`.
- **Settings:** `src/schemas/settings.ts`, `src/actions/admin/settings.ts`, and `src/app/admin/(panel)/settings/{page,settings-forms}.tsx`.
- **Orders:** `src/app/admin/(panel)/orders/page.tsx` is a **placeholder** until Phase 4.
- `next.config.ts` sets image formats to AVIF/WebP, allows the Supabase storage host, and adds `/uploads/**` as a local pattern.

### Task 1.3: complete (session 2)
`PRODUCT.md` was written from the brief and the user's answers. The user picked **Factory docket** on the decision page, in light mode after asking for both modes. The sketches are in `.impeccable/mocks/decision/`. The direction contract is in `.impeccable/surfaces/src-app-store-page-tsx.md`. `DESIGN.md` records the built system.

### Phase 3: built and verified (session 2), except checkpoint 19's Rich Results Test
`tests/e2e/storefront_phase3.py` passes 14/14. It covers server HTML, h1 counts, canonicals, JSON-LD, real 404s, variant URL sync, the quantity cap, add to cart, JS filters, the theme toggle, the mobile slide-over and gallery zoom. Screenshots of both modes at desktop and mobile are in `.impeccable/review/` (`scripts/design/storefront_shots.py`).
- **Theme:** `src/lib/theme.ts` (inline head script, `applyTheme`), `src/components/store/theme-toggle.tsx`, and the light tokens on `:root` with dark on `.dark` in `globals.css`. The `js:` Tailwind variant is available once the head script has run.
- **Data:** `src/server/catalog/params.ts` (pure, also used on the client) and `src/server/catalog/queries.ts` (`"use cache"` + `cacheLife("hours"|"days")` + tags). Published means ACTIVE, with an active variant, in an active category.
- **SEO:** `src/lib/seo/{urls,metadata,jsonld}.ts`, `src/components/store/json-ld.tsx` and `breadcrumbs.tsx`. `buildMetadata` always sets OG images (falling back to `public/og-default.png`). The Organization logo is `public/logo.png`. Both are interim assets from `scripts/design/make_brand_assets.py`.
- **Real 404s:** `src/proxy.ts` now also matches `/product/:slug` and `/category/:slug` and checks `src/server/catalog/slug-index.ts`. See trap 7.
- **UI:** `src/app/(store)/{layout,page,error}.tsx`, `shop/`, `category/[slug]/`, `product/[slug]/`, `about/`, global `src/app/not-found.tsx`, and `src/components/store/*` (site-header, trust-strip, announcement-bar, site-footer, mobile-nav, cart-button, product-card/ProductSheet, product-docket, product-gallery, buy-ledger, stock-text, section, `catalog/*`). `src/lib/product-specs.ts` builds the spec pills, strip and table.
- **Cart store:** `src/stores/cart.ts` (zustand persist, `skipHydration`; `CartDrawer` rehydrates after mount). Since Phase 4, Add to cart opens the drawer.
- The old token demo `src/app/page.tsx` was deleted.

### Phase 4: complete (session 2)
`tests/e2e/checkout_phase4.py` passes 14/14. It covers the drawer, checkout validation and focus, zone totals, place order, confirmation, stock deduction, tracking, admin confirm, notes, print, cancel with stock restore, the honeypot and the empty cart. `scripts/db/order-concurrency.ts` passes 8/8: 5 racing orders for the last unit give 1 sale and 4 shortages, order numbers are sequential, the status machine rejects skips and stale updates, 4 concurrent cancels restore stock once, and the rate limiter allows exactly its limit. Both clean up after themselves.
- **Services:** `src/server/orders/place-order.ts` (design.md sequence), `status.ts` (`advanceOrder`, `cancelOrder` with the `stockRestoredAt` guard), `queries.ts`, `src/server/security/{rate-limit,client}.ts`.
- **Actions:** `src/actions/checkout.ts` (`placeOrderAction`, `getCartLines`), `src/actions/tracking.ts`, `src/actions/admin/orders.ts`. Schemas are in `src/schemas/checkout.ts`.
- **UI:** `src/components/store/cart-drawer.tsx` (replaces cart-button), `src/stores/{cart,cart-drawer,cart-reconcile}.ts`, `src/components/store/checkout/*`, the pages `checkout/`, `order/[token]/` and `track-order/`, the admin pages `orders/`, `orders/[id]/` and `print/orders/[id]/`.
- **Order numbers used so far:** the tests consumed KK-2027-0001 to 0008 and then deleted those orders, so the next order will be **KK-2027-0009** (each `checkout_phase4.py` run uses one more number, and each `order-concurrency.ts` run uses three). Resetting needs `DELETE FROM kromakeys."OrderCounter" WHERE year = 2027`. That is a data change, so ask the user first.

### Phase 5: complete (session 3), except checkpoint 19's Rich Results Test
Session 2 built tasks 27, 28 and most of 30. Session 3 verified, committed and finished it. Everything is pushed; the last commits are `e3d35a2` (review fixes), `2494815` (spec gaps), `85c78a4` (light form controls) and `56932a9` (audits).
- **Code review (task 31)** ran both axes (standards and spec) in sub-agents. Fixed:
  - `saveProduct` and `deleteProduct` lock the variants `FOR UPDATE` and count order items inside the transaction, so a concurrent order can't lose its variant.
  - The per-phone limit (3 orders per hour, Requirement 26.5) is enforced inside the order transaction under `pg_advisory_xact_lock`, so parallel submits can't pass it. `placeOrder` takes `maxOrdersPerPhonePerHour` and returns `PHONE_LIMIT`. A per-IP cap of 15 order attempts per hour sits in front of it.
  - `clientIp()` trusts `x-forwarded-for` only on Vercel, otherwise `x-real-ip`, and returns `"unknown"` when neither is present. Callers skip per-IP limits on `"unknown"`, so visitors never share one bucket.
  - Admin login has a per-IP limit (30 per 15 min), and a locked account now runs the dummy Argon2 verify, so response time matches a wrong password.
  - Image references: `key` must match `STORAGE_KEY_PATTERN` and the URL must end with the key (`src/schemas/common.ts`).
  - The upload route requires `Content-Length` and checks `file.size`; sharp runs with `limitInputPixels` of 40 MP.
  - `optionalUrl` rejects `//host`. The honeypot is now `contact_pref`, because `company` could be autofilled.
  - Drafts can be saved with a short description; Active needs 20+ characters.
  - Out-of-range `?page=N` calls `notFound()`. It streams as a soft 404 with noindex, and Pagination never links to it.
  - Unknown `/order/<token>` links get a real 404 from the proxy, like product and category slugs.
  - Checkout names items that became unavailable.
  - Stored meta titles are used exactly as written (Requirement 21.1). The category fallback is `<name> | KromaKeys`, and the home title is 53 characters.
  - The global 404 renders the store header and footer (landmarks, Requirement 2.6). The product specs table is a `<section>`, not an `<aside>`. `scroll-padding-top` keeps focused elements clear of the sticky header.
- **Not fixed (judgement calls, see section 8):** slug renames have no redirects; unsaved uploads are never cleaned up; the rate-limit prune runs on every hit; helpers are duplicated (tag expiry, id regexes).
- **SEO audit (task 29):** `tests/e2e/seo_audit.py` crawls every sitemap URL. It checks one h1, heading order, alt text, the canonical, title and description length, OG and Twitter tags, JSON-LD shape (Product, ProductGroup, BreadcrumbList, Organization, WebSite), 404s and noindex. Result: 0 errors and 1 recorded warning: the switch lube bundle has no variant axis, so it gets no `variesBy`. Multi-variant keycaps now fall back to `size` (kit size), and new keycap drafts default to `SIZE`. Two seeded category meta titles were shortened to 60 characters or less in `prisma/seed/data.ts` and in the database.
- **Accessibility (task 30):** `tests/e2e/a11y_audit.py` runs axe-core (WCAG 2.2 AA tags) on 11 pages in light and dark mode, the cart drawer, a filled checkout, checkout errors and mobile nav. It also does a keyboard-only pass: skip link, Add to cart, drawer focus trap, Check out, fields in order, zone by arrow keys, error focused and linked, visible focus, and tracking. 31/31 pass. Fixes: light `--kk-success` changed to `#166534` (it was 4.26:1 on the selected-variant tint), a valid `<dl>` on About, and the price-filter inputs no longer overflow (`min-w-0`). axe-core lives in `.preview/axe`, not in package.json.
- **Impeccable detect** on the storefront URLs finds only false positives:
  - `hover-layout-shift` on the skip link: it is `focus:fixed`, so nothing around it moves.
  - `overused-font` Inter: the brief fixes the fonts.
- **Performance (task 30):** Lighthouse mobile on the final build has Perf 88 to 96, A11y 100, BP 100 and CLS 0 on every page. Devtools-throttled LCP is 2.0 to 2.3 s, and observed LCP is 0.16 to 0.31 s. SEO scores 58 to 69 with indexing off, because every page is noindex on purpose; with indexing on it was 92 to 100 (see the streamed-metadata note below). First-load JS:
  - 163 to 173 KB on catalog pages.
  - 167 KB on `/track-order`.
  - 183 KB on `/checkout`, 3 KB over the 180 KB budget. The rest is next/image, the form and the cart store.
  - Checkout and tracking use `src/components/store/form-controls.tsx`, which has no Radix Label and no tailwind-merge.
- **Lighthouse on Windows:** set `$env:CHROME_PATH` to Edge, pipe output to `Out-Null` (a `> nul` redirect silently produces no report), and run one or two pages per call.
- Diagnostics `scripts/db/check-admin.ts` and `tests/e2e/probe_login.py` were deleted. The README has a **Launch checklist**.
- **SEO 92 on category and shop is a lab artifact, not a defect.** Those pages' `generateMetadata` reads `searchParams`, so Next streams the description and canonical into `<body>` for normal browsers and Googlebot (Next documents Googlebot as verified to read streamed metadata). For HTML-limited bots (Bingbot, Google-InspectionTool, Storebot-Google, facebookexternalhit, Chrome-Lighthouse UA strings and others), Next blocks and puts them in `<head>`, which curl checks with those UAs confirmed. Lighthouse 12's emulated UA doesn't match, so it flags a missing description. Don't set `htmlLimitedBots: /.*/`; it slows every catalog response. If the owner wants the canonical in `<head>` for plain Googlebot too, the only option is making catalog metadata independent of the query (for example noindex via an `X-Robots-Tag` header from the proxy), which loses the self-canonical on `?page=2`.

## 5. Next steps (all need the owner or a public URL)

The work that can be done locally is finished. What's left is in the README "Launch checklist":
1. **Checkpoint 19, Rich Results Test.** It needs a deployed URL. Session 3 chose not to deploy without the owner, because deploying needs the Vercel env set with real secrets. After deploying, test a single-variant product (for example `/product/kromakeys-dune-pbt-moa`) and a multi-variant one (`/product/kromakeys-midnight-chroma-pbt-cherry`), then tick task 19.
2. **Order counter.** It is at about KK-2027-0040, because tests consume numbers. Reset it just before launch, while no real orders exist.
3. **Owner content.** Approve the drafted copy (About, home and shop descriptions, 404), supply real photos, verify the switch specs, and optionally set a variant axis for the lube bundle.
4. **Secrets.** Create a dedicated Supabase secret key and rotate the admin password. It was shown in chat in session 3.
5. Not done in session 3: the owner's question about the two pushed commits whose subjects start with a BOM. The default is to leave them.

## 6. Remaining work (in tasks.md order)

Every task is ticked except checkpoint 19 (it needs the Rich Results Test) and the optional `*` test tasks, which the owner said to skip.

## 7. Traps already hit (read before coding)

### Next.js 16
- **Read the docs first.** Read `node_modules/next/dist/docs/` before using an API (AGENTS.md rule). Middleware is now `src/proxy.ts` (`export const proxy`). `updateTag` works only in Server Actions; use `revalidateTag(tag, "max")` elsewhere. The single-argument `revalidateTag` is deprecated.
- **Cache Components build errors.** Uncached DB reads, `cookies()`, `searchParams`, `params` without `generateStaticParams`, and `usePathname()` in client components all fail the build unless wrapped in `<Suspense>` (or `loading.tsx`) or cached. Admin pages rely on `(panel)/loading.tsx`, and the admin nav wraps `usePathname` in Suspense.
- **No random values in render.** Don't call `crypto.randomUUID()` or `Math.random()` during render. Generate ids on the server (`tempOwnerId()` in `src/lib/ids.ts`) or in event handlers.
- **ESLint `react-hooks/set-state-in-effect` is on.** Don't call setState synchronously inside `useEffect`.
- **Stale route types.** `PageProps<"/route">` and `LayoutProps` types are generated; run `npx next typegen` if tsc reports route-constraint errors.
- **Read dynamic `params` inside `<Suspense>`.** Awaiting `params` at the top of `product/[slug]` or `category/[slug]` builds fine, but any slug created after the build (a newly published product) then fails at request time with "uncached or runtime data during prerendering" and a 500. The page components are therefore not async; the content component awaits `params` inside Suspense.
- **`notFound()` can't set a 404 status after the shell streams.** With Cache Components the response starts as `200`, so a missing slug becomes a soft 404 (noindex). Real 404s come from the proxy slug check. New routes with slugs need the same treatment.
- **Error boundaries receive `retry()`** in this Next version (prefer it over `reset`).
- **Metadata `openGraph` replaces the parent's.** A page that sets `openGraph` without `images` loses the inherited image, so `buildMetadata` always sets one.
- **Uncontrolled inputs go stale** when the URL changes through links (filter chips, Clear all). The filter form and sort select are controlled and reset from the query during render.

### Prisma 7
- The CLI config is **`prisma7.config.ts`** (uses DIRECT_URL).
- The client is generated to `src/generated/prisma`; import it from `@/generated/prisma/client`.
- The runtime uses `new PrismaPg({ connectionString }, { schema })`. Remove `?schema=` from the URL before passing it to pg, as `src/lib/db.ts` does.
- Raw SQL must use `table("…")` from `src/server/sql.ts` for schema-qualified names.
- The dev-only Prisma CLI dependencies have 4 high `npm audit` findings (effect, mysql2). They are accepted because they don't ship and the only fix is Prisma 8.

### Auth.js
- A failed `signIn` throws `AuthError` (caught); success throws a redirect (rethrown). `[auth][error] CredentialsSignin` in the server log on a wrong password is expected noise.
- The first request after a cold start can take several seconds (new pooler connections to Mumbai). E2E uses a 15 s expect timeout.

### Tests and Playwright
- Next renders a route announcer with `role="alert"`, so target `#login-error` and other ids, not `get_by_role("alert")`.
- The admin sidebar has a Sign out `<button type="submit">` that comes **before** `<main>` in the DOM. Never click a generic `button[type=submit]`.
- Set `$env:PYTHONIOENCODING='utf-8'` before running the e2e scripts with redirected output; otherwise printing "→" crashes on the cp1252 console after all checks ran.
- Long blocking tool calls (full `npx eslint .`, `npm run build`, a wait on the impeccable page) can get cut off. Run the build or server as a background process (`cmd /c "npm run build 2>&1 && npm run start -- -p 3100"`), poll it, and lint changed paths directly.
- Don't start a build while `next start` is running from the same `.next` folder; stop the server first.

### Windows, PowerShell and the Supabase CLI
- PowerShell 5.1 has no `RandomNumberGenerator.Fill`. It silently produced a weak password once, which was rotated immediately with `scripts/db/rotate-secrets.ps1`.
- Wrap `npx` calls that write warnings to stderr in `cmd /c "… 2>&1"`, or use `$ErrorActionPreference='Continue'`.
- `supabase projects api-keys` masks secret keys unless you pass `--reveal`. Never print the output; write it straight into `.env.local`.
- `supabase db query --remote=<ref>` writes need `--yes`; use `--read-only` for inspection.
- `shadcn init` needs `-t next -b radix -p nova -y` or it hangs on a prompt.

### Seed and images
- The seed is create-only (it never overwrites). To reseed from scratch you'd need to drop data, which is destructive, so ask first.
- The third-party switch specs in `prisma/seed/data.ts` are typical published values. The user was told to verify them before launch.

## 8. Known gaps and notes to carry forward

- **Shared storage key.** The Supabase secret key is the project-wide default key, shared with handscript-ai. Recommend creating a dedicated "kromakeys" secret key in the dashboard (API Keys → new secret key) and swapping it into `.env.local`. This hasn't been done.
- **Orphaned uploads.** Images uploaded in the editor but never saved (or uploaded for a category that was never created) stay in the bucket. A cleanup job is not built.
- **Product editor behavior.** Existing variants' stock is read-only in the editor and changes through Inventory. Removing a variant that appears in orders deactivates it instead of deleting it, and `saveProduct` returns a note saying so.
- **No delete for zones.** Delivery zones can't be deleted, only deactivated; zones omitted from a save are deactivated.
- **Undocumented design.md deviations.** `src/lib/specs.ts` (instead of `src/server/catalog/specs.ts`) and `src/lib/site.ts` are documented in design.md's versions note. The admin dashboard was built in Phase 2 instead of task 25.
- **Impeccable finish steps not done.** The skill's independent finish review (`impeccable-finish-reviewer` agent) wasn't available in this harness and wasn't run. `DESIGN.md` was written by hand, not by the documenter agent, and `.impeccable/design.json` doesn't exist. The detector (`impeccable detect`) returned no findings on the storefront files. Consider `impeccable critique` or `audit` in Phase 5.
- **Theme script and CSP.** The no-flash theme script is an inline `<script>`; the CSP allows it through `'unsafe-inline'` (see design.md "Security"). If third-party scripts are ever added, revisit nonces or hashes.
- **Slug check cost.** The proxy slug check adds one in-memory lookup per product or category request and a database query once a minute (plus one per unknown slug). Unknown-slug floods each cost one indexed query; consider rate limiting in Phase 5.
- **Teardown.** `scripts/db/teardown.sql` removes the whole KromaKeys schema and role. It is destructive, so only run it if the user asks.
- **Scripts.** Provisioning scripts are `scripts/db/provision.{sql,ps1}` (one-time, already run), `rotate-secrets.ps1`, `create-bucket.ts` and `verify.ts`.

- **Left from the session 3 code review (judgement calls):**
  - A slug rename has no redirect from the old URL.
  - The rate-limit prune `DELETE` runs on every hit.
  - The catalog cache is keyed on arbitrary price filters.
  - Tag-expiry helpers and id regexes are duplicated.
  - `actions/admin/products.ts` could become a `server/products` service.
  - None of these affect correctness today.

## 9. Skills to use

The repo is **public** since session 3. Skill, agent and Impeccable folders are git-ignored (local only); only `.kiro/specs/` and `.impeccable/surfaces/` are tracked. Older commits still contain the skill files, which are openly licensed (Apache 2.0, MIT, and CC BY 4.0 for the FLOW prompts) and hold no secrets, so history was not rewritten.

- **Design:** `impeccable` (task 1.3, storefront UI, audits), plus the workspace skills `frontend-design` and `web-design-guidelines`.
- **SEO:** `seo-technical`, `seo-schema`, `seo-ecommerce`, `seo-sitemap`, `seo-unlighthouse`.
- **Testing and review:** `webapp-testing` (Playwright, use `.venv`) and `code-review` (final pass).
- **Data:** the Supabase power (`supabase-hosted`) only if its MCP tools come back. The CLI works now.
