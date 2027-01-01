# KromaKeys design system

Direction: **Factory docket** (picked on the decision page, session 2; sketch at `.impeccable/mocks/decision/docket-light.html`). Each product reads like the paperwork for a lot shipped straight from its maker: ruled lines instead of floating cards, ledger tables for variants, small origin tickets on images, and violet reserved for the one selected or primary thing. It avoids the usual keyboard-store look of a hero banner over a grid of glossy cards.

Owner constraints: serious and authentic, and not sloppy, flashy, cluttered or generic (PRODUCT.md).

## Color

Two modes. Dark is the brief's palette. Light uses the same brand colors. Tokens are in `src/app/globals.css` (`:root` is light, `.dark` is dark).

| Role | Light | Dark | Tailwind |
|---|---|---|---|
| Page ground | `#F8F7F4` | `#111318` | `bg-bg` |
| Surface (inputs, hover, panels) | `#FFFFFF` | `#181B22` | `bg-surface` |
| Raised (placeholders, popovers) | `#F1EFEA` | `#1F232C` | `bg-surface-raised` |
| Rule, 1px | `#E3E0D8` | `#272A34` | `border-line` |
| Strong rule (inputs) | `#CFCBC1` | `#353947` | `border-line-strong` |
| Primary text | `#111318` | `#F8F7F4` | `text-ivory` (means "foreground") |
| Secondary text | `#5B616E` | `#9CA3AF` | `text-slate` |
| Accent fill | `#6D28D9`, hover `#7C3AED` | same | `bg-violet`, `hover:bg-violet-hover` |
| Accent text, focus ring | `#6D28D9` | `#A78BFA` | `text-violet-text` |
| Text on violet | `#F8F7F4` | same | `text-on-violet` |
| In stock / low / out | `#15803D` / `#B45309` / secondary | `#4ADE80` / `#FBBF24` / secondary | `text-success` / `text-warning` / `text-slate` |

Strategy: restrained. The ground is neutral, and violet marks only the active item: the selected ledger row, the primary button, the current thumbnail, the current page number and the announcement bar. Stock is always text, with color as a second signal.

Mode selection: an inline script in `src/app/layout.tsx` (`src/lib/theme.ts`) sets `.dark` or `.light`, plus `.js`, on `<html>` before first paint. It reads the saved choice in `localStorage["kk-theme"]`, else `prefers-color-scheme`. `ThemeToggle` switches between the two and draws its icon and label from the class through CSS, so it holds no state. Without JavaScript the site shows in light mode.

## Type

- **Space Grotesk 700** for headings. Tracking runs from -0.025em (section headings) to -0.035em (page and product names). Product names are set large: up to 4rem, max 18ch.
- **Inter** for body text and controls.
- **JetBrains Mono** (tabular, slashed zero) only for data: prices, SKUs, stock counts, specs, result counts and lot numbers. Small labels are mono caps at 0.6875rem with 0.08em tracking, and they appear only as column and spec labels, never as a kicker above a heading.

## Structure and components

- **Container:** max 90rem, with 16/24/48 px gutters (`Container` in `src/components/store/section.tsx`).
- **Header:** sticky wordmark, primary nav, theme toggle and cart count, with one rule below. Under it sits the **trust strip**, one ruled line with the brief's three claims and the delivery fees read from Delivery Zones. On phones it shortens to one line.
- **Docket** (`product-docket.tsx`): the gallery on the left (5fr) and a single vertical rule, then on the right (7fr) the name, short description, **spec strip** (4 cells divided by rules), **ledger** and buy row. It's used by the home hero and the product page.
- **Origin ticket:** a small bordered mono label on product images ("Brand / Lot" on the docket, the brand on cards). The lot is the variants' shared SKU stem.
- **Ledger** (`buy-ledger.tsx`): one row per variant with name, SKU, price and stock. On phones it becomes two lines per row. The selected row gets a full violet border and a 6% violet tint, never a side bar. Native radios are visually hidden, and the focus ring draws on the row.
- **Signature interaction:** choosing a row moves the violet border and updates the Add to cart label ("Add Base Kit to cart · ৳4,900") in place. Tabular digits keep the layout still. On the product page the choice is written to `?variant=` with `history.replaceState`.
- **Product sheet** (`product-card.tsx`): products are cells of one ruled sheet with shared borders and no card shadows. Each cell holds a 1:1 image, name, spec pill text, price and stock. The whole cell is one link, and the focus outline is drawn on the cell.
- **Catalog:** a 15rem filter rail with ruled fieldsets, plus results. A toolbar holds the count and sort, removable filter chips are plain links, and pagination is crawlable. The filters are a GET form that works without JavaScript. With JavaScript, changes replace the URL in a transition, and below `lg` the form becomes a slide-over with a focus trap and Escape to close.
- **Tables** (specs, about facts): mono, one rule per row, labels in secondary text.
- **Buttons:** primary is a violet fill, 8px radius, 44 to 48px tall, with the `.keycap` press (1px travel, the lip shadow disappears on press). Secondary is a 1px rule border on the ground.
- **Radius:** 4px on tickets, chips and inputs; 6 to 8px on images, rows and buttons; 12px on dialogs.

## Motion

Motion is limited and user-triggered. It covers image hover scale on cards (1.03, ease-out-expo, 500ms), the gallery crossfade, the slide-over entrance, the drawer and sheet animations, and the keycap press. All of it respects `prefers-reduced-motion` (global rule in `globals.css`).

## Imagery

Product images are generated placeholders from the seed (`prisma/seed/images.ts`). They must be replaced with real photography before launch. `public/og-default.png` and `public/logo.png` were rendered from HTML with the brand fonts (`scripts/design/make_brand_assets.py`, run from the project root with the `.venv` Python). They are interim assets until a real logo exists.

## Not yet designed

The cart drawer, checkout, order confirmation and order tracking are Phase 4. The cart button currently shows the count only.
