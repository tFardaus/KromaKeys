# Requirements Document: KromaKeys Store

## Introduction

KromaKeys sells mechanical keyboard keycaps, switches, and accessories to enthusiasts in Bangladesh. This document specifies the customer storefront, the guest Cash on Delivery (COD) checkout, order tracking, and the protected admin panel used to run the catalog, inventory, and orders.

Two qualities take priority over everything else in this build:

1. **Premium UI.** A dark-first, precision-engineered storefront that feels like a boutique keyboard brand.
2. **Technical SEO.** Every public page is server-rendered with complete metadata, structured data, and crawl controls.

Prices are in Bangladeshi Taka (BDT). Display times and order-number years use the `Asia/Dhaka` timezone.

## Glossary

- **Storefront**: The public, customer-facing part of the site.
- **Admin Panel**: The authenticated area under `/admin` used by store staff.
- **Admin**: A person with an `AdminUser` account who can sign in to the Admin Panel.
- **Customer**: Anyone using the Storefront. Customers don't have accounts.
- **Category**: An admin-defined grouping of products (for example Keycaps, Switches, Accessories) with its own page at `/category/[slug]`.
- **Product**: A sellable item with a name, description, images, specs, and one or more Variants. Each Product has exactly one Product Type.
- **Product Type**: One of `Switch`, `Keycap`, or `Accessory`. It decides which technical specs a Product has.
- **Variant**: A purchasable option of a Product (for example "70 pcs" for a switch pack, or "Base Kit" for a keycap set). A Variant has its own SKU, price, optional compare-at price, and Stock.
- **SKU**: A unique, human-readable identifier for a Variant (for example `AKK-V3CYP-70`).
- **Stock**: The whole number of units of a Variant available to sell. Stock is never negative.
- **Low Stock**: A Variant whose Stock is greater than zero and at or below the Low Stock Threshold.
- **Low Stock Threshold**: A store-wide number set in Store Settings. The default is 5.
- **Out of Stock**: A Variant whose Stock is zero. A Product is Out of Stock when all of its active Variants are Out of Stock.
- **Published Product**: A Product with status `Active` that has at least one active Variant. Only Published Products appear on the Storefront.
- **Cart**: The Customer's list of Variants and quantities, stored in the browser.
- **Delivery Zone**: An admin-defined shipping area (for example Inside Dhaka, Outside Dhaka) with a flat shipping fee in BDT.
- **Order**: A COD purchase placed by a Customer through checkout.
- **Order Number**: The public identifier of an Order in the form `KK-<year>-<sequence>`, where the sequence is at least 4 digits and zero-padded (for example `KK-2027-0042`).
- **Order Status**: One of `Pending`, `Confirmed`, `Packed`, `Shipped`, `Delivered`, `Cancelled`.
- **Active Order**: An Order whose status is not `Cancelled`.
- **Collected Revenue**: The sum of the totals of all `Delivered` Orders. This is the cash actually collected on delivery.
- **Stock Movement**: A recorded change to a Variant's Stock, with its reason (order placed, order cancelled, manual adjustment, initial stock).
- **Store Settings**: The single record holding store-wide configuration (announcement bar, contact details, Low Stock Threshold, social links).
- **Spec Pill**: A short label on a product card summarizing key specs, for example `Linear · 45g` or `PBT · Cherry`.
- **Filtered URL**: A catalog URL carrying any filter or sort query parameter.

## Requirements

### Requirement 1: Design System and Brand Tokens

**User Story:** As the KromaKeys owner, I want a consistent, premium visual language across the Storefront and Admin Panel, so that the brand feels precise and trustworthy.

#### Acceptance Criteria

1. THE System SHALL define design tokens for: background `#111318`, card surface `#181B22`, border `#272A34` (1px), primary accent `#6D28D9`, accent hover `#7C3AED`, primary text `#F8F7F4`, and secondary text `#9CA3AF`.
   - 1a. (Owner change, session 2.) THE System SHALL also provide a light mode derived from the same brand colors: background `#F8F7F4`, surface `#FFFFFF`, border `#E3E0D8`, primary text `#111318`, secondary text `#5B616E`, with `#6D28D9` as the accent and accent text. THE System SHALL follow the visitor's system color scheme, offer a toggle that remembers the choice, and set the mode before first paint with no flash.
2. THE System SHALL use Space Grotesk for headings (bold, tight tracking), Inter for body text, and JetBrains Mono for technical specs, SKUs, prices, and stock badges.
3. THE System SHALL load all fonts through `next/font` with `font-display: swap` and no layout shift from font loading.
4. WHEN a primary button is pressed, THE System SHALL translate it down by 1px (`active:translate-y-[1px]`) to simulate a keycap press.
5. THE System SHALL use the primary accent only as a fill, border, or focus color. Accent-colored text on dark surfaces SHALL use a lighter accent tint that meets WCAG AA contrast (at least 4.5:1).
6. THE System SHALL limit motion to user-triggered micro-interactions (cart add, drawer open, variant change, gallery switch) and SHALL disable non-essential motion when the user's system requests reduced motion.
7. THE System SHALL render correctly from 320px wide mobile screens up to 1920px desktop screens, mobile-first.

### Requirement 2: Storefront Shell

**User Story:** As a Customer, I want clear navigation and quick access to my cart on every page, so that I can browse and buy without getting lost.

#### Acceptance Criteria

1. THE Storefront SHALL display a sticky header containing the logo (linking to `/`), primary navigation links to active Categories and `/shop`, a link to `/track-order`, and a cart button showing the current item count.
2. WHEN the announcement bar is enabled in Store Settings, THE Storefront SHALL show the announcement text above the header on every Storefront page.
3. WHILE the viewport is narrower than 768px, THE Storefront SHALL collapse primary navigation into a slide-over menu operable by keyboard and touch.
4. WHEN the Customer activates the cart button, THE Storefront SHALL open the slide-over Cart Drawer without a full page navigation.
5. THE Storefront SHALL display a footer with navigation links, contact details from Store Settings, and social links when they are configured.
6. THE Storefront SHALL use a `<header>`, `<nav>`, `<main>`, and `<footer>` landmark structure on every page.

### Requirement 3: Homepage

**User Story:** As a Customer, I want the homepage to show the flagship drop, categories, and new products, so that I can quickly find something worth buying.

#### Acceptance Criteria

1. THE Homepage SHALL display a hero section featuring one flagship Product (a keycap set or switch) with its name, a short description, its starting price, and a call to action linking to its product page.
2. THE Homepage SHALL display a Shop by Category grid linking to each active Category page.
3. THE Homepage SHALL display a grid of featured Products and a grid of the newest Published Products.
4. THE Homepage SHALL display a trust bar with three claims: Authentic Switches, Quality Checked, and Cash on Delivery.
5. THE Homepage SHALL contain exactly one `<h1>`, in the hero section.
6. IF no Product is marked featured, THEN THE Homepage SHALL hide the featured grid and show the new arrivals grid only.
7. THE Homepage hero image SHALL load with high fetch priority and SHALL NOT be lazy-loaded.

### Requirement 4: Catalog Browsing and Filtering

**User Story:** As a Customer, I want to filter and sort products by the specs I care about, so that I can find the right switch or keycap set fast.

#### Acceptance Criteria

1. THE System SHALL provide an all-products catalog at `/shop` and a per-Category catalog at `/category/[slug]`. Both SHALL list Published Products only.
2. THE Catalog SHALL support these filters, in any combination: Category (on `/shop` only), Switch Type (Linear, Tactile, Clicky), Keycap Profile (Cherry, MOA, XDA, OEM), Material (PBT, ABS), price range in BDT (minimum and maximum), and In Stock Only.
3. THE Catalog SHALL support these sort orders: Newest (default), Price: Low to High, and Price: High to Low. Price sorting SHALL use each Product's lowest active Variant price.
4. THE Catalog SHALL store all filter, sort, and page state in URL query parameters, so that filtered views can be shared, bookmarked, and restored with the browser Back button.
5. WHEN the Customer changes a filter or sort option, THE Catalog SHALL update the results without a full page reload and SHALL replace rather than add browser history entries for each individual checkbox change.
6. THE Catalog SHALL work when JavaScript is unavailable, by submitting filters as a standard GET form.
7. THE Catalog SHALL paginate results at 24 Products per page using crawlable `<a href>` links.
8. IF no Products match the active filters, THEN THE Catalog SHALL show an empty state that names the active filters and offers a link to clear them.
9. IF a query parameter holds an unknown or malformed value, THEN THE Catalog SHALL ignore that parameter and render the page normally.
10. IF a Category slug doesn't exist or the Category is inactive, THEN THE System SHALL respond with HTTP 404.
11. THE Catalog SHALL show the active filter count and a Clear All control. On mobile, filters SHALL open in a slide-over panel.

### Requirement 5: Product Cards

**User Story:** As a Customer, I want product cards that show the key specs and stock at a glance, so that I can compare products without opening each one.

#### Acceptance Criteria

1. THE Product Card SHALL show a 1:1 aspect-ratio image, the product name, the starting price in BDT (JetBrains Mono), up to two Spec Pills, and a stock status badge.
2. WHEN a Product is a Switch, THE Product Card SHALL show a Spec Pill combining switch type and actuation force (for example `Linear · 45g`).
3. WHEN a Product is a Keycap set, THE Product Card SHALL show a Spec Pill combining material and profile (for example `PBT · Cherry`).
4. THE stock status badge SHALL show one of: In Stock, Low Stock (with units remaining), or Out of Stock.
5. WHEN a Variant shown on the card has a compare-at price higher than its price, THE Product Card SHALL show the compare-at price struck through next to the price.
6. THE whole Product Card SHALL be one link to the product page, with a visible keyboard focus state.

### Requirement 6: Product Detail Page

**User Story:** As a Customer, I want a detailed product page with photos, variants, and full technical specs, so that I can make an informed purchase.

#### Acceptance Criteria

1. THE System SHALL serve each Published Product at `/product/[slug]`. IF the slug doesn't exist or the Product isn't published, THEN THE System SHALL respond with HTTP 404.
2. THE Product Page SHALL show a multi-image gallery with a thumbnail switcher. WHEN the Customer selects a thumbnail, THE gallery SHALL show that image as the main image.
3. WHEN the Customer activates the main image on a pointer device, THE gallery SHALL show a zoomed view of the image. The zoom SHALL also be reachable by keyboard.
4. THE Product Page SHALL show a Variant selector WHEN the Product has more than one active Variant.
5. WHEN the Customer selects a Variant, THE Product Page SHALL update the displayed price, compare-at price, SKU, and stock count without reloading, and SHALL record the selection in the URL as `?variant=<sku>` using history replacement.
6. WHEN the Product Page loads with a valid `?variant=<sku>`, THE Product Page SHALL preselect that Variant. IF the SKU is invalid, THEN THE Product Page SHALL preselect the first in-stock Variant, or the first Variant when none are in stock.
7. THE Product Page SHALL show a Technical Specs table in JetBrains Mono with the specs relevant to the Product Type. Switch specs SHALL include Actuation Force, Bottom-Out Force, Pre-travel, Total Travel, and Stem when set. Keycap specs SHALL include Material, Profile, and legend type when set. Specs without a value SHALL be omitted, not shown empty.
8. THE Product Page SHALL provide an Add to Cart button with a quantity selector. WHEN the selected Variant is Out of Stock, THE button SHALL be disabled and labeled "Out of stock".
9. THE quantity selector SHALL NOT allow a quantity greater than the selected Variant's Stock or greater than 20.
10. WHEN the Customer adds a Variant to the Cart, THE System SHALL open the Cart Drawer showing the added item.
11. THE Product Page SHALL show up to 4 related Published Products from the same Category, excluding the current Product.
12. THE Product Page SHALL contain exactly one `<h1>` (the product name) and SHALL wrap the product content in an `<article>` element.
13. THE Product Page SHALL show a visible breadcrumb trail: Home › Category › Product.

### Requirement 7: Cart

**User Story:** As a Customer, I want a cart I can adjust from any page, so that I can review what I'm buying before checkout.

#### Acceptance Criteria

1. THE Cart SHALL persist in browser storage across page loads and browser restarts on the same device.
2. THE Cart Drawer SHALL list each item with image, product name, Variant name, unit price, quantity controls, line total, and a remove control.
3. WHEN the Customer changes a quantity or removes an item, THE Cart Drawer SHALL update the subtotal immediately.
4. WHEN the same Variant is added twice, THE Cart SHALL increase the existing line's quantity instead of adding a second line.
5. WHEN the Cart Drawer opens or the checkout page loads, THE System SHALL refresh each item's current price and Stock from the server. IF an item's price changed, is now Out of Stock, or has less Stock than the Cart quantity, THEN THE System SHALL update the item and tell the Customer what changed.
6. WHEN the Cart is empty, THE Cart Drawer SHALL show an empty state with a link to `/shop`.
7. THE Cart Drawer SHALL trap focus while open, close on Escape, and return focus to the cart button when closed.

### Requirement 8: Cash on Delivery Checkout

**User Story:** As a Customer, I want to check out as a guest and pay cash on delivery, so that I can buy without creating an account or paying online.

#### Acceptance Criteria

1. THE System SHALL provide a checkout page at `/checkout` that requires no account or sign-in.
2. THE checkout form SHALL collect: Full Name (required, 2–80 characters), Mobile Number (required), Full Shipping Address (required, 10–300 characters), Delivery Zone (required), and Order Notes (optional, up to 500 characters).
3. THE System SHALL accept a Bangladeshi mobile number with or without the `+88`/`88` prefix, in the form `01[3-9]XXXXXXXX`, and SHALL store it normalized to 11 digits starting with `01`.
4. IF a field is invalid, THEN THE checkout form SHALL show a specific inline error next to that field and SHALL move focus to the first invalid field on submit.
5. WHEN the Customer selects a Delivery Zone, THE order summary SHALL update the shipping fee and total immediately.
6. THE order summary SHALL show each line item, the subtotal, the shipping fee, and the total payable on delivery, with all amounts in BDT.
7. THE checkout page SHALL show Cash on Delivery as the only payment method.
8. THE System SHALL validate all checkout input on the server, independent of client-side validation.
9. THE System SHALL calculate all prices, the shipping fee, and the total on the server from current database values and SHALL ignore any price sent by the client.
10. IF the Cart is empty, THEN THE checkout page SHALL show an empty state linking to `/shop` instead of the form.
11. WHILE an order is being submitted, THE place-order button SHALL be disabled and show a pending state, so that a double click can't create two Orders.

### Requirement 9: Order Placement and Transactional Stock Deduction

**User Story:** As the KromaKeys owner, I want stock deducted atomically when an order is placed, so that the store never sells more units than it has.

#### Acceptance Criteria

1. WHEN a Customer places an Order, THE System SHALL, in a single database transaction: deduct each ordered quantity from its Variant's Stock, record a Stock Movement for each deduction, assign the Order Number, and create the Order, its items, and its first status event (`Pending`).
2. THE System SHALL deduct Stock with a conditional update that succeeds only when the Variant's current Stock is at least the ordered quantity.
3. IF any Variant in the Order has insufficient Stock at the moment of deduction, THEN THE System SHALL roll back the whole transaction, create no Order, change no Stock, and tell the Customer which items are short and how many units remain.
4. IF any Variant in the Order is inactive or its Product isn't published, THEN THE System SHALL reject the Order and tell the Customer which item is unavailable.
5. WHEN two or more Customers order the last units of the same Variant concurrently, THE System SHALL accept Orders only up to the available Stock and SHALL reject the rest.
6. THE database SHALL enforce that Variant Stock is never negative, as a constraint independent of application code.
7. THE System SHALL generate Order Numbers that are unique, sequential within each calendar year in `Asia/Dhaka`, and formatted `KK-<year>-<sequence>` with the sequence zero-padded to at least 4 digits.
8. THE System SHALL store a snapshot of each item's product name, Variant name, SKU, and unit price, and the Delivery Zone name and fee, on the Order, so that later catalog edits don't change past Orders.
9. WHEN an Order is created, THE System SHALL refresh the cached Storefront pages of the affected Products so their displayed Stock is current.

### Requirement 10: Order Confirmation

**User Story:** As a Customer, I want a confirmation page after ordering, so that I know my order went through and what I'll pay.

#### Acceptance Criteria

1. WHEN an Order is created, THE System SHALL clear the Cart and redirect the Customer to a confirmation page.
2. THE confirmation page SHALL show the Order Number, the itemized summary, the shipping fee, the total payable on delivery, the shipping details, and a link to `/track-order`.
3. THE confirmation page URL SHALL contain an unguessable random token (at least 128 bits) rather than the Order Number, so that other people can't view an Order's personal details by guessing Order Numbers.
4. THE confirmation page SHALL be marked `noindex` and SHALL NOT be listed in the sitemap.

### Requirement 11: Order Tracking

**User Story:** As a Customer, I want to check my order's status with my order number and phone, so that I know when to expect delivery.

#### Acceptance Criteria

1. THE System SHALL provide an order tracking page at `/track-order` with a form for Order Number and Mobile Number.
2. WHEN both the Order Number and the normalized Mobile Number match the same Order, THE System SHALL show the current Order Status, a status timeline (`Pending` → `Confirmed` → `Packed` → `Shipped` → `Delivered`) with the time each reached step was entered, the items, and the total.
3. IF the Order is `Cancelled`, THEN THE tracking result SHALL show the Cancelled status and the time of cancellation instead of the delivery timeline.
4. IF the Order Number and Mobile Number don't match an Order, THEN THE System SHALL show one generic "We couldn't find an order with those details" message that doesn't reveal whether the Order Number exists.
5. THE Order Number input SHALL accept lowercase letters and surrounding spaces and normalize them before lookup.
6. THE System SHALL limit tracking lookups to 10 per IP address per 10 minutes.
7. THE tracking page SHALL be indexable, but tracking results SHALL NOT be reachable by URL and SHALL NOT be cached.

### Requirement 12: Admin Authentication

**User Story:** As an Admin, I want a secure login for the Admin Panel, so that only staff can manage the store.

#### Acceptance Criteria

1. THE System SHALL authenticate Admins with email and password through Auth.js using the Credentials provider.
2. THE System SHALL store only Argon2id password hashes and SHALL never store, log, or return plaintext passwords.
3. WHEN an unauthenticated visitor requests any `/admin` route other than `/admin/login`, THE System SHALL redirect to `/admin/login` and return to the requested page after a successful sign-in.
4. THE System SHALL verify the Admin session inside every admin Server Action and admin data read, in addition to route protection.
5. IF sign-in fails, THEN THE System SHALL show one generic "Email or password is incorrect" message.
6. WHEN an account has 5 consecutive failed sign-ins, THE System SHALL lock it for 15 minutes.
7. THE Admin session SHALL expire after 8 hours and SHALL be stored in an HTTP-only, Secure, SameSite=Lax cookie.
8. THE System SHALL create the first Admin from environment variables through the seed script. THE System SHALL NOT provide public sign-up.
9. THE Admin Panel SHALL provide a Sign Out control that ends the session.

### Requirement 13: Admin Layout and Dashboard

**User Story:** As an Admin, I want a dashboard showing the store's key numbers, so that I can see what needs attention today.

#### Acceptance Criteria

1. THE Admin Panel SHALL use a dark-mode layout with a sidebar linking to Dashboard, Orders, Products, Categories, Inventory, and Settings. On mobile the sidebar SHALL collapse into a slide-over menu.
2. THE Dashboard SHALL show KPI cards for: total Active Orders, Pending Orders, Collected Revenue in BDT, and the number of Low Stock and Out of Stock active Variants.
3. THE Dashboard SHALL show a table of the 10 most recent Orders with Order Number, customer name, total, status, and time placed, each linking to the Order detail page.
4. WHEN the Admin selects the Low Stock KPI card, THE System SHALL open the Inventory view filtered to Low Stock and Out of Stock Variants.
5. Every Admin Panel page SHALL be marked `noindex, nofollow`.

### Requirement 14: Category Management

**User Story:** As an Admin, I want to manage categories and their SEO fields, so that the catalog is organized and each category page ranks well.

#### Acceptance Criteria

1. THE Admin Panel SHALL let an Admin create, edit, list, and delete Categories with: name, slug, description, banner image with alt text, sort order, active flag, Meta Title, Meta Description, and OG image.
2. THE System SHALL generate the slug from the name by default and SHALL let the Admin edit it. Slugs SHALL contain only lowercase letters, digits, and single hyphens, and SHALL be unique among Categories.
3. IF an Admin tries to delete a Category that has Products, THEN THE System SHALL block the deletion and tell the Admin how many Products must be moved first.
4. THE Admin form SHALL show live character counts for Meta Title (recommended at most 60) and Meta Description (recommended at most 155).
5. WHEN a Category is created, edited, or deleted, THE System SHALL refresh the affected cached Storefront pages and the sitemap.

### Requirement 15: Product and Variant Management

**User Story:** As an Admin, I want full control of products, variants, specs, images, and SEO fields, so that I can keep the catalog accurate and searchable.

#### Acceptance Criteria

1. THE Admin Panel SHALL list Products in a table with image, name, Category, status, price range, total Stock, and last-updated time, with search by name or SKU and filters by status and Category.
2. THE Product form SHALL be organized into tabs: General, Media, Variants, Specs, and SEO.
3. THE General tab SHALL include name, brand (default "KromaKeys"), Product Type, Category, status (Draft, Active, Archived), featured flag, short description, and full description.
4. THE Media tab SHALL let the Admin upload multiple images, reorder them, set one as the primary image, delete them, and edit alt text. THE System SHALL require non-empty alt text for every image before saving.
5. THE Variants tab SHALL let the Admin add, edit, reorder, deactivate, and delete Variants with name, SKU, price in BDT, optional compare-at price, and Stock.
6. THE System SHALL require each SKU to be unique across all Variants, each price to be a whole number greater than 0, and each compare-at price, when set, to be greater than the price.
7. THE Specs tab SHALL show structured fields based on the Product Type: switch fields (switch type, actuation force, bottom-out force, pre-travel, total travel, stem, housing materials, spring, pin count, factory lubed), keycap fields (profile, material, legend type, key count, thickness), and for accessories a list of custom label/value pairs.
8. THE SEO tab SHALL include Meta Title, Meta Description, URL slug, and OG image, with live character counts and a search result preview.
9. IF an Admin changes the slug of a Published Product, THEN THE System SHALL warn that existing links to the old URL will stop working.
10. IF an Admin sets a Product to Active without at least one image and one active Variant, THEN THE System SHALL block the change and say what is missing.
11. IF an Admin deletes a Product that appears in any Order, THEN THE System SHALL archive it instead and explain why. IF it has no Orders, THEN THE System SHALL delete it after confirmation.
12. IF an Admin deletes a Variant that appears in any Order, THEN THE System SHALL deactivate it instead and explain why.
13. WHEN a Product or its Variants are saved, THE System SHALL recompute the Product's starting price from its active Variants and SHALL refresh the affected cached Storefront pages and the sitemap.

### Requirement 16: Image Upload and Delivery

**User Story:** As an Admin, I want to upload product photos that are automatically optimized, so that pages stay fast without manual image work.

#### Acceptance Criteria

1. THE System SHALL accept JPEG, PNG, WebP, and AVIF uploads up to 8 MB each. It SHALL verify the file type from the file content, not only the file name or declared type.
2. THE System SHALL read and store each image's pixel width and height at upload, so that pages reserve space for images and don't shift layout.
3. THE System SHALL store uploads through a storage interface with two implementations: local disk for development and Supabase Storage (S3-compatible) for production, selected by configuration.
4. THE Storefront SHALL render all product and category images with `next/image`, serving AVIF or WebP to browsers that support them, with responsive `sizes`.
5. THE Storefront SHALL lazy-load all images except the largest above-the-fold image on each page.
6. THE System SHALL strip EXIF metadata, including GPS location, from uploaded images.
7. THE Storefront SHALL NOT render an image without alt text.

### Requirement 17: Inventory Management

**User Story:** As an Admin, I want one view of all stock with quick adjustments, so that I can keep stock counts accurate and react to low stock.

#### Acceptance Criteria

1. THE Admin Panel SHALL provide an Inventory view listing every Variant with product name, Variant name, SKU, current Stock, and a stock status badge.
2. THE Inventory view SHALL let the Admin adjust Stock inline, either by setting a new value or by adding or subtracting a number, with an optional reason note.
3. WHEN an Admin adjusts Stock, THE System SHALL apply the change in a transaction, record a Stock Movement with the Admin, the change, and the resulting Stock, and reject any change that would make Stock negative.
4. THE Inventory view SHALL show a Low Stock badge on Variants at or below the Low Stock Threshold and an Out of Stock badge on Variants at zero.
5. THE Inventory view SHALL filter by stock status (All, Low Stock, Out of Stock) and search by product name or SKU.
6. THE Inventory view SHALL show the recent Stock Movements for a Variant on request.
7. WHEN Stock changes, THE System SHALL refresh the affected cached Storefront pages.

### Requirement 18: Order Management

**User Story:** As an Admin, I want to process COD orders through fulfillment, so that customers get their orders and stock stays correct.

#### Acceptance Criteria

1. THE Admin Panel SHALL list all Orders in a table with Order Number, customer name, phone, total, status, Delivery Zone, and time placed, newest first, paginated at 25 per page.
2. THE Orders table SHALL filter by Order Status and search by Order Number or phone number (partial match).
3. THE Order detail page SHALL show the customer details, shipping address, customer note, line items, amounts, the status timeline, and internal notes.
4. THE System SHALL allow these status changes only: `Pending` → `Confirmed`, `Confirmed` → `Packed`, `Packed` → `Shipped`, `Shipped` → `Delivered`, and any of `Pending`, `Confirmed`, `Packed`, `Shipped` → `Cancelled`. `Delivered` and `Cancelled` are final.
5. WHEN an Admin changes an Order's status, THE System SHALL record a status event with the new status, the Admin, the time, and an optional note.
6. WHEN an Admin cancels an Order, THE System SHALL, in one transaction, set the status to `Cancelled`, restore each item's quantity to its Variant's Stock, and record a Stock Movement for each restoration.
7. THE System SHALL restore Stock for a cancelled Order exactly once, even if the cancel request is sent more than once or concurrently.
8. IF an Order item's Variant has been deleted, THEN THE System SHALL skip restoring that item and show this on the Order.
9. THE System SHALL ask the Admin to confirm before cancelling an Order.
10. THE Order detail page SHALL let the Admin add internal notes. Internal notes SHALL never be shown to Customers.
11. THE System SHALL provide a printable packing slip and invoice for each Order with the store details, Order Number, date, customer and shipping details, line items with SKUs, amounts, and total payable on delivery, formatted for A4 paper.

### Requirement 19: Store Settings

**User Story:** As an Admin, I want to configure delivery fees, the announcement bar, and contact details, so that I can run the store without code changes.

#### Acceptance Criteria

1. THE Settings page SHALL let an Admin create, edit, reorder, and deactivate Delivery Zones with name, fee in BDT (whole number, 0 or more), and optional delivery estimate text.
2. THE System SHALL seed two Delivery Zones, Inside Dhaka and Outside Dhaka, with fees set in the seed configuration.
3. THE Settings page SHALL let an Admin set: announcement enabled flag and text (up to 160 characters), store contact phone, email, and address, social profile URLs, and the Low Stock Threshold (whole number, 0–1000).
4. WHEN Store Settings are saved, THE System SHALL refresh every cached Storefront page that shows them.
5. THE checkout page SHALL list only active Delivery Zones. IF no Delivery Zone is active, THEN THE checkout page SHALL tell the Customer that ordering is temporarily unavailable and SHALL NOT accept Orders.

### Requirement 20: Server Rendering and Semantic HTML

**User Story:** As the KromaKeys owner, I want search engines to receive complete HTML for every public page, so that products are indexed quickly and fully.

#### Acceptance Criteria

1. THE Home, Shop, Category, Product, About, and Track Order pages SHALL be React Server Components whose primary content (headings, product names, prices, descriptions, specs, links) is present in the initial HTML response.
2. THE System SHALL pre-render Category and Product pages at build time and refresh them on demand when their data changes.
3. Interactive parts (gallery, variant selector, cart, filters) SHALL be client components nested inside server-rendered pages and SHALL NOT be required to display primary content.
4. Every Storefront page SHALL contain exactly one `<h1>` and a logical heading order without skipped levels.
5. THE Storefront SHALL use `<main>`, `<nav>`, `<article>`, `<section>`, and `<aside>` elements according to their meaning, and breadcrumbs SHALL be a `<nav aria-label="Breadcrumb">` containing an ordered list.
6. THE System SHALL use clean, lowercase, hyphenated URL slugs: `/category/<slug>` and `/product/<slug>`.
7. THE System SHALL return HTTP 404 with a styled not-found page for unknown routes, and SHALL NOT return HTTP 200 for missing content.

### Requirement 21: Dynamic Metadata and Canonicals

**User Story:** As the KromaKeys owner, I want every page to have accurate titles, descriptions, and social previews, so that search results and shared links look right.

#### Acceptance Criteria

1. THE System SHALL generate metadata with `generateMetadata` for every Category and Product page, using the stored Meta Title, Meta Description, and OG image.
2. IF Meta Title is empty, THEN THE System SHALL use `<name> | KromaKeys`, shortened at a word boundary to at most 60 characters.
3. IF Meta Description is empty, THEN THE System SHALL use the short description, or else the description with markup removed, shortened at a word boundary to at most 155 characters.
4. IF the OG image is empty, THEN THE System SHALL use the primary product image (or the Category banner), or else the site default OG image.
5. Every indexable page SHALL have an absolute, self-referencing canonical URL without query parameters, except paginated catalog pages, whose canonical SHALL include the `page` parameter.
6. WHEN a catalog URL is a Filtered URL, THE System SHALL mark it `noindex, follow` and set its canonical to the unfiltered catalog URL. WHEN `/shop` is filtered by a single Category only, THE canonical SHALL point to that Category's page.
7. Product page URLs with `?variant=` SHALL have their canonical set to the product URL without the parameter.
8. Every page SHALL include Open Graph tags (title, description, image, URL, type) and Twitter card tags.
9. THE checkout, order confirmation, and Admin Panel pages SHALL be marked `noindex`.

### Requirement 22: Structured Data (JSON-LD)

**User Story:** As the KromaKeys owner, I want valid structured data on key pages, so that products can earn rich results in search.

#### Acceptance Criteria

1. THE System SHALL render all JSON-LD as `<script type="application/ld+json">` in the initial server-rendered HTML, never injected only by client-side JavaScript.
2. THE Product Page SHALL include `Product` structured data with name, image URLs (absolute), description, SKU, brand, and an `Offer` with price as a number string, `priceCurrency` `BDT`, availability as a full schema.org URL (`InStock` or `OutOfStock`), the product URL, and the seller organization KromaKeys.
3. WHEN a Product has more than one active Variant, THE Product Page SHALL express the variants as a `ProductGroup` whose `hasVariant` entries are `Product` items, each with its own SKU and Offer, with `variesBy` and `productGroupID` set.
4. THE Product and Category pages SHALL include `BreadcrumbList` structured data matching the visible breadcrumb.
5. THE Homepage SHALL include `Organization` structured data (name, URL, logo, contact point from Store Settings, and `sameAs` social URLs when set) and `WebSite` structured data.
6. THE System SHALL escape `<` characters in serialized JSON-LD so that admin-entered text can't close the script tag.
7. THE System SHALL omit a property when its value is unknown. It SHALL NOT output placeholder values, empty strings, or ratings and reviews that don't exist.
8. The structured data on every Product page SHALL pass Google's Rich Results Test with no errors.

### Requirement 23: Sitemap and Robots

**User Story:** As the KromaKeys owner, I want search engines to discover every product and category automatically, so that new products get indexed without manual work.

#### Acceptance Criteria

1. THE System SHALL serve a dynamic `/sitemap.xml` listing the Home, Shop, About, and Track Order pages, every active Category, and every Published Product, with absolute URLs and `lastmod` from each record's last update.
2. THE sitemap SHALL NOT list Draft, Archived, or inactive records, Filtered URLs, checkout, confirmation, or admin URLs.
3. THE System SHALL serve `/robots.txt` that allows crawling of the Storefront, disallows `/admin` and `/api`, and references the sitemap URL.
4. WHEN catalog data changes, THE sitemap SHALL reflect the change within 1 hour.
5. THE System SHALL build all absolute URLs from one configured site URL.
6. WHILE indexing is not enabled by configuration, THE System SHALL serve `robots.txt` with `Disallow: /` and mark every page `noindex`, so that deployments without the final domain are never indexed.

### Requirement 24: Performance and Core Web Vitals

**User Story:** As a Customer on a mobile connection, I want pages to load and respond fast, so that browsing feels instant.

#### Acceptance Criteria

1. THE Home, Category, and Product pages SHALL meet these targets on a Lighthouse mobile run against a production build: Largest Contentful Paint at most 2.5 s, Cumulative Layout Shift at most 0.1, and Total Blocking Time at most 200 ms (the lab proxy for Interaction to Next Paint, which targets at most 200 ms in field data).
2. THE Home, Category, and Product pages SHALL score at least 90 for Performance and 100 for SEO in Lighthouse mobile runs.
3. THE System SHALL keep each Storefront route's first-load client JavaScript at or below 180 KB gzipped.
4. THE System SHALL NOT load animation libraries on pages that don't use them.

### Requirement 25: Accessibility

**User Story:** As a Customer using a keyboard or screen reader, I want to browse and buy without barriers, so that the store works for me too.

#### Acceptance Criteria

1. THE Storefront and Admin Panel SHALL meet WCAG 2.2 Level AA.
2. Every interactive element SHALL be keyboard operable and show a visible focus indicator with at least 3:1 contrast.
3. Touch targets SHALL be at least 24×24 CSS pixels, and primary actions at least 44×44.
4. Form fields SHALL have visible labels, and errors SHALL be announced to assistive technology.
5. Stock status SHALL be conveyed by text, not by color alone.
6. THE Home, Category, and Product pages SHALL score at least 95 for Accessibility in Lighthouse.

### Requirement 26: Security and Abuse Protection

**User Story:** As the KromaKeys owner, I want the store protected against common attacks and fake orders, so that customer data and stock stay safe.

#### Acceptance Criteria

1. THE System SHALL keep all secrets (database URLs, Auth.js secret, Supabase service role key) in environment variables, SHALL validate required variables at startup, and SHALL never expose them to the browser.
2. THE System SHALL validate every Server Action and route handler input with a schema at the server boundary.
3. THE System SHALL use parameterized queries for all database access, including raw SQL.
4. THE System SHALL send security headers: Content-Security-Policy, Strict-Transport-Security, X-Content-Type-Options, Referrer-Policy, and frame protection.
5. THE System SHALL reject an Order WHEN the same normalized phone number has placed 3 or more Orders in the previous 60 minutes, with a message asking the Customer to call the store.
6. THE checkout form SHALL include a hidden honeypot field, and THE System SHALL silently reject submissions that fill it.
7. THE database tables SHALL NOT be readable or writable through Supabase's public Data API with the anonymous or authenticated keys.
8. THE System SHALL NOT log customer phone numbers, addresses, or passwords in application logs.

### Requirement 27: Data Layer, Seed Data, and Hosting

**User Story:** As a developer, I want a clean schema, migrations, and realistic sample data, so that the store can be developed, demoed, and deployed reliably.

#### Acceptance Criteria

1. THE System SHALL use PostgreSQL hosted on an existing Supabase project, in a dedicated `kromakeys` schema, accessed only through Prisma ORM from server code by a database role that has no access to other schemas.
2. THE System SHALL manage the schema with Prisma Migrate, with every migration committed to the repository.
3. THE System SHALL use Supabase's pooled connection for the running application and a direct or session connection for migrations.
4. THE seed script SHALL be idempotent (safe to run twice) and SHALL create: the 3 Categories (Keycaps, Switches, Accessories), at least 6 switch Products covering Linear, Tactile, and Clicky with pack-size Variants (35, 70, 90 pcs), at least 5 keycap Products covering Cherry, MOA, XDA, and OEM profiles in PBT and ABS with kit Variants, at least 4 accessory Products, at least one Low Stock and one Out of Stock Variant, both Delivery Zones, Store Settings, and the first Admin.
5. Seed product images SHALL be placeholder images created for this project, not copied from manufacturers or other stores.
6. THE System SHALL store all money amounts as whole BDT integers, never floating-point numbers.
