---
version: 1
slug: "src-app-store-page-tsx"
primary_target: "src/app/(store)/page.tsx"
related_targets: ["src/app/(store)/product/[slug]/page.tsx"]
---

# Storefront

Scope: every public storefront page (Home, Shop, Category, Product, About, Cart drawer, Checkout, Order, Track order). Mode: Persuade on Home and Product, Operate on Shop/Category filters, Cart and Checkout.
Audience: Bangladeshi keyboard enthusiasts, mostly on phones, who compare specs before buying (PRODUCT.md).
Job: see in seconds that this is a serious, authentic shop, then pick a variant and add it to the cart.
Proof available: real brand names, full specs, SKUs, honest stock counts, sourcing direct from the brands, cash on delivery, flat delivery fees. No reviews or sales figures; none may be invented.
Constraints: palette and fonts fixed by the brief; light and dark modes, following the system setting with a toggle; server-rendered for SEO; not sloppy, flashy, cluttered or generic.
Picked sketch: `.impeccable/mocks/decision/docket-light.html` (dark twin `docket.html`).

## Direction contract

THESIS: Every product reads as the paperwork for a lot shipped straight from its maker. It refuses the category default of a hero banner over a grid of equal glossy cards.

OWN-WORLD: Ivory (light) or near-black (dark) ground. 1px ruled lines carry structure instead of boxed cards. Ledger tables in JetBrains Mono hold variants, SKUs, prices and stock. Small bordered "origin tickets" name brand and lot on every product image. Violet appears only on the one selected or primary thing.

STORY: The visitor sees the maker, the lot and the exact stock, believes the goods are authentic and the numbers honest, then picks a row and adds it to the cart, paying on delivery.

FIRST VIEWPORT: Header and a thin trust strip (sourced direct, cash on delivery, delivery fees). Home: the hero product as a full lot docket, with image and origin ticket left, large Space Grotesk name, spec strip, ledger of kits and a working Add to cart right. Product page uses the same composition.

FORM: Factory docket, assigned direction, ordered-list position 7. seed:c844c5c6374c6810

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"

Signature interaction: choosing a ledger row moves the violet selection rule to that row and updates the Add to cart label and price in place, with tabular digits so nothing shifts.

## Open decisions
- Default mode when the system setting is unknown: light (assumed).
