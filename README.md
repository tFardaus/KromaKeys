# KromaKeys

E-commerce store and admin panel for mechanical keyboard keycaps, switches and accessories, sold in Bangladesh. Prices are in BDT, checkout is guest-only, and payment is cash on delivery.

Stack: Next.js 16 (App Router, Cache Components), React 19, TypeScript, Tailwind CSS 4, shadcn/ui, Prisma 7 on Supabase Postgres, Auth.js v5 (beta, pinned), Supabase Storage.

The spec is the source of truth: `.kiro/specs/kromakeys-store/` (`requirements.md`, `design.md`, `tasks.md`). Product context is in `PRODUCT.md` and the design system is in `DESIGN.md`.

AI assistant tooling (`.kiro/skills`, `.kiro/agents`, `.agents/`, Impeccable state) is kept locally and not committed. The app doesn't use it at build or run time.

## Requirements

- Node.js 24 and npm 11
- A Postgres database (the project uses a Supabase project with a dedicated `kromakeys` schema and role)
- Optional: a Supabase Storage bucket for images. Without it, use `STORAGE_DRIVER=local` in development.

## Setup

```bash
npm install            # also runs prisma generate
cp .env.example .env.local
```

Fill in `.env.local`. Never commit it.

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Runtime connection (Supavisor transaction pooler, port 6543) as the `kromakeys_app` role |
| `DIRECT_URL` | Migrations and seed (session pooler, port 5432) |
| `DB_SCHEMA` | Postgres schema holding every table (default `kromakeys`) |
| `AUTH_SECRET` | 32+ random characters (`npx auth secret`) |
| `SITE_URL` | Absolute base URL. Empty locally. On Vercel it falls back to the production URL. |
| `INDEXING_ENABLED` | `true` only once the real domain is attached. Otherwise every page is `noindex` and `robots.txt` disallows all crawling. |
| `STORAGE_DRIVER` | `local` (writes to `public/uploads`, development only) or `supabase` |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET` | Required when `STORAGE_DRIVER=supabase`. The key is server-only. |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_ADMIN_NAME` | First admin account created by the seed |

## Database

```bash
npm run db:deploy      # apply migrations (prisma migrate deploy)
npm run db:seed        # categories, products, variants, images, zones, settings, admin
```

The seed only creates missing rows, so running it twice creates no duplicates. Prisma CLI settings are in `prisma7.config.ts`. Provisioning scripts for the Supabase schema, role and bucket are in `scripts/db/`. `scripts/db/teardown.sql` removes the whole schema and role, so run it only on purpose.

## Development

```bash
npm run dev            # http://localhost:3000
npm run typecheck
npm run lint
npm run format
npm run build          # prisma generate + next build
npm run start -- -p 3100
```

The admin panel is at `/admin`. Sign in with the seeded admin account.

Scripts that import server code must run with `--conditions=react-server`, otherwise `server-only` throws.

## Tests

There are no unit tests. Verification is done with end-to-end scripts against a production build and with database checks. Start a build first:

```bash
npm run build && npm run start -- -p 3100
```

Then, in another terminal (the e2e scripts use Python with Playwright and the installed Edge browser):

```bash
python -m venv .venv
.venv\Scripts\pip install playwright
$env:PYTHONIOENCODING='utf-8'
.venv\Scripts\python tests\e2e\admin_phase2.py        # admin CRUD, auth, uploads, inventory
.venv\Scripts\python tests\e2e\storefront_phase3.py   # SEO markup, filters, gallery, theme (read-only)
.venv\Scripts\python tests\e2e\checkout_phase4.py     # full purchase flow, creates and removes one order
.venv\Scripts\python tests\e2e\seo_audit.py           # every sitemap URL: h1, headings, alt, canonical, meta, JSON-LD, 404s
.venv\Scripts\python tests\e2e\a11y_audit.py          # axe-core (light, dark, mobile) and a keyboard-only cart and checkout pass
npx tsx scripts/db/verify.ts                          # schema, RLS and isolation checks
npx tsx --conditions=react-server scripts/db/order-concurrency.ts   # oversell, cancel-once, rate limit
```

`a11y_audit.py` needs axe-core unpacked into `.preview/axe` once (`npm pack axe-core@4` there, then `tar -xzf`); it is not a project dependency. Each checkout run and concurrency run consumes order numbers. Lighthouse runs: `scripts/design/lighthouse.ps1` against a running build.

## Deployment (Vercel)

1. Create the project and set every variable above in the Vercel environment. Use `STORAGE_DRIVER=supabase`.
2. Run `npm run db:deploy` against the production database, then `npm run db:seed` once.
3. Deploy. Pages stay `noindex` until `INDEXING_ENABLED=true`.
4. When the domain is attached, set `SITE_URL` to it and `INDEXING_ENABLED=true`, then redeploy. Submit `/sitemap.xml` in Google Search Console.

## Launch checklist

These need the owner, a public URL, or a data change, so they are not automated:

- [ ] Create a dedicated Supabase secret key for KromaKeys (the current key is the project-wide default shared with another app) and set it as `SUPABASE_SERVICE_ROLE_KEY`.
- [ ] Rotate the seeded admin password (`scripts/db/rotate-secrets.ps1`).
- [ ] Reset the order counter so real orders start at KK-<year>-0001. Tests consume numbers: `DELETE FROM kromakeys."OrderCounter" WHERE year = <year>` (only while no real orders exist).
- [ ] Replace the generated placeholder images with real product photos, and verify the third-party switch specs in the catalog.
- [ ] Review the drafted copy: About page, home and shop meta descriptions, 404 text.
- [ ] Deploy, attach the domain, set `SITE_URL` and `INDEXING_ENABLED=true`, then run Google's Rich Results Test on a single-variant and a multi-variant product, and submit the sitemap.
- [ ] Optional: pick a variant axis for multi-variant accessories (for example the switch lube bundle) so their `ProductGroup` gets `variesBy`.

## Security notes

- Admin routes are gated in `src/proxy.ts` and again in every server action and route handler through `requireAdmin()` / `getAdmin()`.
- Order totals are computed on the server from database prices. Stock is locked and deducted inside the order transaction.
- The Content-Security-Policy uses no nonces so pages can stay statically prerendered. It allows `'unsafe-inline'` scripts. See `design.md`, "Security".
- The logger (`src/lib/logger.ts`) redacts personal data. Do not log customer fields directly.
- The Supabase secret key is the project-wide default. Create a dedicated one for KromaKeys before launch.
