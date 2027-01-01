# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Mechanical keyboard enthusiasts in Bangladesh, mostly aged 18 to 35 (confirmed), browsing and buying on mobile (confirmed). They compare specs (switch type, actuation force, keycap profile and material) before buying. Customers are guests and have no accounts. A small store team uses the admin panel to run the catalog, stock and orders.

## Product Purpose
KromaKeys sells keycaps, switches and accessories for mechanical keyboards. Customers browse, add to a cart and place a guest order paid in cash on delivery, then track it by order number. Success is an enthusiast trusting the store enough to order, and the team managing stock and orders without errors.

## Positioning
Authentic, high-quality products sourced straight from the brands (confirmed by the owner). The owner wants the store to read as serious and authentic, and not sloppy, flashy, cluttered or generic. Manufacturers such as Akko, Gateron and Kailh are named as the brand, and KromaKeys is always the seller. House products use the brand "KromaKeys".

## Operating Context
- Currency is Bangladeshi Taka (BDT). Times and order-number years use Asia/Dhaka.
- Cash on delivery only. Delivery is a flat fee by zone: Inside Dhaka ৳80, Outside Dhaka ৳150.
- Order numbers look like `KK-2027-0042`.
- No domain yet. The site stays `noindex` until the owner sets `INDEXING_ENABLED=true` with a real domain.

## Capabilities and Constraints
- Storefront: Home, Shop, Category, Product detail, cart, COD checkout, order confirmation, order tracking, About.
- Admin: categories, products with variants and specs, inventory, orders, settings.
- Technical SEO is a top priority: server-rendered pages, complete metadata, structured data.
- Language: English only (confirmed). No Bangla.
- Undecided: the contact email and phone, social links, and the About page story.

## Brand Commitments
Name: KromaKeys. The owner fixed the palette and typefaces in the original brief. The background is `#111318`, the card surface `#181B22`, the border `#272A34`, the accent `#6D28D9` (hover `#7C3AED`), primary text `#F8F7F4` and secondary text `#9CA3AF`. Headings use Space Grotesk, body text Inter, and technical data JetBrains Mono. The site ships light and dark modes (owner decision, session 2, replacing the brief's dark-only rule). It follows the visitor's system setting and has a toggle (assumed, not yet confirmed). The brief's colors are the dark mode. The light mode is derived from the same brand colors: ivory `#F8F7F4` ground, `#111318` text, and `#6D28D9` as the accent, which also passes AA as text on ivory (about 6.6:1). No logo exists yet (inferred from the handoff: the admin shows a text wordmark).

## Evidence on Hand
- 17 seeded products with 37 variants, all using generated placeholder images in `prisma/seed/images.ts`. The owner accepts placeholders for now. Do not present them as real photography.
- Switch specs in the seed are typical published values and need the owner's check before launch.
- No testimonials, reviews, press or sales figures exist. Do not invent any.

## Product Principles
- Authenticity first. Show real brand names, real specs and honest stock levels.
- Specs are the decision. Switch type, force, profile and material are visible at a glance on cards and product pages.
- Price and availability are never ambiguous. Prices in BDT, stock shown as text as well as color.
- Mobile first, fast on modest connections.
- Every public page is crawlable and complete in the server-rendered HTML.

## Accessibility & Inclusion
Target WCAG AA. Accent-colored text on dark uses the lighter tint `#A78BFA` (about 6.8:1). Motion is limited to small user-triggered interactions and respects reduced-motion settings.
