/**
 * Sample catalog for development and demos (Requirement 27.4).
 *
 * Third-party switch specs are typical published values and must be checked against
 * the supplier's sheet before the store goes live. Keycap sets and accessories are
 * KromaKeys house products invented for this seed.
 */
import type { AccessorySpecs, KeycapSpecs, SwitchSpecs } from "../../src/lib/specs";

export type SeedPalette = {
  /** Main body color of the illustrated item */
  body: string;
  /** Secondary color (stem, legends, detail) */
  detail: string;
  /** Background tint */
  glow: string;
};

type Base = {
  slug: string;
  name: string;
  brand: string;
  categorySlug: "switches" | "keycaps" | "accessories";
  shortDescription: string;
  description: string;
  isFeatured?: boolean;
  isHero?: boolean;
  variantLabel: string;
  variantAxis?: "SIZE" | "COLOR" | "PATTERN" | "MATERIAL";
  metaTitle?: string;
  metaDescription?: string;
  palette: SeedPalette;
  /** Days before seed time the product was published; controls "Newest" order. */
  publishedDaysAgo: number;
  variants: { name: string; sku: string; price: number; compareAtPrice?: number; stock: number }[];
};

export type SeedProduct =
  | (Base & { type: "SWITCH"; switchType: "LINEAR" | "TACTILE" | "CLICKY"; specs: SwitchSpecs })
  | (Base & {
      type: "KEYCAP";
      keycapProfile: "CHERRY" | "MOA" | "XDA" | "OEM";
      keycapMaterial: "PBT" | "ABS";
      specs: KeycapSpecs;
    })
  | (Base & { type: "ACCESSORY"; specs: AccessorySpecs });

export const categories = [
  {
    slug: "keycaps",
    name: "Keycaps",
    sortOrder: 0,
    description:
      "PBT and ABS keycap sets in Cherry, MOA, XDA and OEM profiles. Every set is checked for warping and legend quality before it ships.",
    metaTitle: "Keycap Sets in Bangladesh: PBT & ABS, Cherry, MOA, XDA | KromaKeys",
    metaDescription:
      "Shop PBT and ABS keycap sets in Cherry, MOA, XDA and OEM profiles. Quality checked in Dhaka, cash on delivery across Bangladesh.",
  },
  {
    slug: "switches",
    name: "Switches",
    sortOrder: 1,
    description:
      "Linear, tactile and clicky mechanical switches in 35, 70 and 90 piece packs. Authentic stock from Akko, Gateron and Kailh.",
    metaTitle: "Mechanical Keyboard Switches: Linear, Tactile, Clicky | KromaKeys",
    metaDescription:
      "Authentic Akko, Gateron and Kailh switches in 35, 70 and 90 piece packs. Compare actuation force and travel, pay cash on delivery.",
  },
  {
    slug: "accessories",
    name: "Accessories",
    sortOrder: 2,
    description: "Pullers, openers, lube and cables for building and maintaining your board.",
    metaTitle: "Keyboard Modding Tools & Accessories | KromaKeys",
    metaDescription:
      "Switch pullers, openers, lube stations, 205g0 lube and coiled cables for mechanical keyboards. Cash on delivery in Bangladesh.",
  },
] as const;

const packs = (
  code: string,
  prices: [number, number, number],
  stock: [number, number, number],
) => [
  { name: "35 pcs", sku: `${code}-35`, price: prices[0], stock: stock[0] },
  { name: "70 pcs", sku: `${code}-70`, price: prices[1], stock: stock[1] },
  { name: "90 pcs", sku: `${code}-90`, price: prices[2], stock: stock[2] },
];

export const products: SeedProduct[] = [
  // ---------------------------------------------------------------- Switches
  {
    slug: "akko-v3-cream-yellow-pro",
    name: "Akko V3 Cream Yellow Pro",
    brand: "Akko",
    type: "SWITCH",
    switchType: "LINEAR",
    categorySlug: "switches",
    isFeatured: true,
    variantLabel: "Pack size",
    variantAxis: "SIZE",
    publishedDaysAgo: 3,
    palette: { body: "#F3E6B3", detail: "#E8C547", glow: "#3A3420" },
    shortDescription:
      "A smooth, factory-lubed linear with a soft, muted bottom-out. An easy first upgrade from stock switches.",
    description: `The Cream Yellow Pro is a light linear with no bump and no click, so each press feels the same from top to bottom.

## Why people pick it

- **Smooth out of the box.** Factory lubed, so there's no need to open and lube each switch.
- **Light but not twitchy.** Around 50 g to actuate, comfortable for long typing sessions.
- **5-pin.** Sits firmly in hot-swap PCBs without wobble.

## Sound

A soft, rounded bottom-out. Quieter than most stock switches, with a slightly deeper tone in a foam-filled case.`,
    specs: {
      actuationForceG: 50,
      bottomOutForceG: 58,
      preTravelMm: 2.0,
      totalTravelMm: 3.5,
      stem: "POM",
      topHousing: "PC",
      bottomHousing: "Nylon",
      spring: "Gold-plated, single-stage",
      pins: 5,
      factoryLubed: true,
    },
    variants: packs("AKK-V3CYP", [1250, 2350, 2950], [40, 24, 12]),
  },
  {
    slug: "gateron-milky-yellow-pro",
    name: "Gateron Milky Yellow Pro",
    brand: "Gateron",
    type: "SWITCH",
    switchType: "LINEAR",
    categorySlug: "switches",
    variantLabel: "Pack size",
    variantAxis: "SIZE",
    publishedDaysAgo: 20,
    palette: { body: "#F1EFE8", detail: "#E9C23C", glow: "#2E2C24" },
    shortDescription:
      "The budget linear the community keeps recommending. Milky housing, pre-lubed, with a fuller sound.",
    description: `A pre-lubed linear with milky nylon housings that give a fuller, lower sound than clear housings.

## Good for

- First builds on a budget
- Thocky, muted builds with a foam or gasket mount
- Anyone who wants smooth linears without lubing by hand`,
    specs: {
      actuationForceG: 50,
      bottomOutForceG: 63,
      preTravelMm: 2.0,
      totalTravelMm: 4.0,
      stem: "POM",
      topHousing: "Nylon",
      bottomHousing: "Nylon",
      spring: "Single-stage",
      pins: 5,
      factoryLubed: true,
    },
    variants: packs("GAT-MYP", [990, 1850, 2290], [60, 30, 0]),
  },
  {
    slug: "gateron-oil-king",
    name: "Gateron Oil King",
    brand: "Gateron",
    type: "SWITCH",
    switchType: "LINEAR",
    categorySlug: "switches",
    isFeatured: true,
    variantLabel: "Pack size",
    variantAxis: "SIZE",
    publishedDaysAgo: 8,
    palette: { body: "#2B2B30", detail: "#1C1C1C", glow: "#22232A" },
    shortDescription:
      "A heavier, deep-sounding linear with a long spring. Known for a marbly, low-pitched bottom-out.",
    description: `Oil King is a heavier linear built around a long spring and tight housings, which gives it a deep, marbly sound.

## Feel

Around 55 g to actuate with a noticeable ramp near the bottom, so fast typists bottom out less.`,
    specs: {
      actuationForceG: 55,
      bottomOutForceG: 65,
      preTravelMm: 2.0,
      totalTravelMm: 4.0,
      stem: "POM",
      topHousing: "PA/Nylon",
      bottomHousing: "PA/Nylon",
      spring: "22 mm long spring",
      pins: 5,
      factoryLubed: true,
    },
    variants: packs("GAT-OILK", [2150, 4050, 5090], [15, 4, 2]),
  },
  {
    slug: "akko-v3-lavender-purple-pro",
    name: "Akko V3 Lavender Purple Pro",
    brand: "Akko",
    type: "SWITCH",
    switchType: "TACTILE",
    categorySlug: "switches",
    isFeatured: true,
    variantLabel: "Pack size",
    variantAxis: "SIZE",
    publishedDaysAgo: 5,
    palette: { body: "#E6E0F3", detail: "#9B7BD4", glow: "#2B2438" },
    shortDescription:
      "A light tactile with a clear bump at the top of the press. Crisp feedback without the noise of a clicky.",
    description: `The bump comes right at the start of the press, so you feel each key register without bottoming out.

## Good for

- Typing-first boards
- Anyone moving from laptop keyboards who misses feedback
- Quiet offices where clicky switches aren't welcome`,
    specs: {
      actuationForceG: 36,
      bottomOutForceG: 45,
      preTravelMm: 1.9,
      totalTravelMm: 3.5,
      stem: "POM",
      topHousing: "PC",
      bottomHousing: "Nylon",
      spring: "Gold-plated, single-stage",
      pins: 5,
      factoryLubed: true,
    },
    variants: packs("AKK-V3LPP", [1250, 2350, 2950], [30, 18, 9]),
  },
  {
    slug: "gateron-brown-pro-3",
    name: "Gateron Brown Pro 3.0",
    brand: "Gateron",
    type: "SWITCH",
    switchType: "TACTILE",
    categorySlug: "switches",
    variantLabel: "Pack size",
    variantAxis: "SIZE",
    publishedDaysAgo: 35,
    palette: { body: "#F1EFE8", detail: "#7A4E2D", glow: "#2C241E" },
    shortDescription:
      "A gentle, rounded tactile and a familiar all-rounder for typing and gaming.",
    description: `A soft, rounded bump that's easy to get used to. Pre-lubed from the factory, with a smoother stroke than the classic brown.`,
    specs: {
      actuationForceG: 55,
      bottomOutForceG: 60,
      preTravelMm: 2.0,
      totalTravelMm: 4.0,
      stem: "POM",
      topHousing: "PC",
      bottomHousing: "Nylon",
      pins: 5,
      factoryLubed: true,
    },
    variants: packs("GAT-BRP3", [890, 1690, 2090], [50, 25, 14]),
  },
  {
    slug: "kailh-box-jade",
    name: "Kailh Box Jade",
    brand: "Kailh",
    type: "SWITCH",
    switchType: "CLICKY",
    categorySlug: "switches",
    variantLabel: "Pack size",
    variantAxis: "SIZE",
    publishedDaysAgo: 12,
    palette: { body: "#E9EEEA", detail: "#2FA57A", glow: "#1C2B26" },
    shortDescription:
      "A loud, crisp clicky with a click bar instead of a click jacket. Sharp, consistent click on every press.",
    description: `Box Jade uses a separate click bar, so the click is louder and more consistent than jacket-style clicky switches. The box stem also keeps dust and spills away from the contacts.`,
    specs: {
      actuationForceG: 50,
      bottomOutForceG: 65,
      preTravelMm: 1.8,
      totalTravelMm: 3.6,
      stem: "Box (POM)",
      topHousing: "PC",
      bottomHousing: "Nylon",
      pins: 3,
      factoryLubed: false,
    },
    variants: packs("KLH-BXJD", [1350, 2550, 3190], [20, 10, 5]),
  },
  {
    slug: "kailh-box-white",
    name: "Kailh Box White",
    brand: "Kailh",
    type: "SWITCH",
    switchType: "CLICKY",
    categorySlug: "switches",
    variantLabel: "Pack size",
    variantAxis: "SIZE",
    publishedDaysAgo: 40,
    palette: { body: "#F4F4F2", detail: "#FFFFFF", glow: "#26272C" },
    shortDescription: "A lighter clicky with a bright, high-pitched click.",
    description: `Lighter than Box Jade, with a bright click that's satisfying for typing. A popular choice for a first clicky board.`,
    specs: {
      actuationForceG: 45,
      bottomOutForceG: 55,
      preTravelMm: 1.8,
      totalTravelMm: 3.6,
      stem: "Box (POM)",
      topHousing: "PC",
      bottomHousing: "Nylon",
      pins: 3,
      factoryLubed: false,
    },
    variants: packs("KLH-BXWT", [1190, 2250, 2790], [25, 0, 0]),
  },

  // ---------------------------------------------------------------- Keycaps
  {
    slug: "kromakeys-midnight-chroma-pbt-cherry",
    name: "Midnight Chroma PBT Keycap Set",
    brand: "KromaKeys",
    type: "KEYCAP",
    keycapProfile: "CHERRY",
    keycapMaterial: "PBT",
    categorySlug: "keycaps",
    isHero: true,
    isFeatured: true,
    variantLabel: "Kit",
    publishedDaysAgo: 1,
    palette: { body: "#1B1D24", detail: "#8B5CF6", glow: "#2A1F45" },
    shortDescription:
      "Charcoal PBT with violet dye-sub legends, in Cherry profile. Our first in-house set.",
    description: `Midnight Chroma is a charcoal PBT set with violet dye-sublimated legends, designed in Dhaka and cut in Cherry profile.

## What's in each kit

- **Base Kit:** alphas, modifiers and arrows for 60%, 65% and 75% boards
- **Base + Novelties:** adds 12 icon keys and violet accent Escape and Enter
- **Full Bundle:** adds a numpad kit and split-spacebar support

## Build quality

1.5 mm thick PBT that resists shine. Dye-sub legends are part of the plastic, so they won't wear off.`,
    metaTitle: "Midnight Chroma PBT Cherry Keycap Set | KromaKeys",
    specs: {
      legendType: "Dye-sublimated",
      keyCount: 143,
      thicknessMm: 1.5,
      layoutSupport: "ANSI, 60% to full size",
    },
    variants: [
      { name: "Base Kit", sku: "KK-MDC-BASE", price: 4900, stock: 18 },
      { name: "Base + Novelties", sku: "KK-MDC-NOV", price: 5900, compareAtPrice: 6400, stock: 7 },
      { name: "Full Bundle", sku: "KK-MDC-FULL", price: 7500, stock: 3 },
    ],
  },
  {
    slug: "kromakeys-ivory-doubleshot-pbt-cherry",
    name: "Ivory Doubleshot PBT Keycap Set",
    brand: "KromaKeys",
    type: "KEYCAP",
    keycapProfile: "CHERRY",
    keycapMaterial: "PBT",
    categorySlug: "keycaps",
    isFeatured: true,
    variantLabel: "Kit",
    publishedDaysAgo: 9,
    palette: { body: "#F3EFE6", detail: "#2A2C33", glow: "#2E2B24" },
    shortDescription: "Warm ivory doubleshot PBT with charcoal legends. A clean classic that suits any case.",
    description: `Ivory keycaps with charcoal doubleshot legends, molded from two layers of PBT so the legends can never fade.`,
    specs: { legendType: "Doubleshot", keyCount: 129, thicknessMm: 1.5, layoutSupport: "ANSI" },
    variants: [
      { name: "Base Kit", sku: "KK-IVD-BASE", price: 5200, stock: 11 },
      { name: "Full Bundle", sku: "KK-IVD-FULL", price: 6900, stock: 4 },
    ],
  },
  {
    slug: "kromakeys-dune-pbt-moa",
    name: "Dune PBT MOA Keycap Set",
    brand: "KromaKeys",
    type: "KEYCAP",
    keycapProfile: "MOA",
    keycapMaterial: "PBT",
    categorySlug: "keycaps",
    variantLabel: "Kit",
    publishedDaysAgo: 15,
    palette: { body: "#D9C3A0", detail: "#6B4F33", glow: "#30281D" },
    shortDescription: "Sand and clay tones on rounded MOA keycaps. Soft, low-pitched sound.",
    description: `MOA keycaps have a rounded, spherical top that cradles your fingertips. The Dune colorway mixes sand alphas with clay modifiers.`,
    specs: { legendType: "Dye-sublimated", keyCount: 136, thicknessMm: 1.5, layoutSupport: "ANSI, ISO" },
    variants: [{ name: "Base Kit", sku: "KK-DUN-BASE", price: 4500, stock: 9 }],
  },
  {
    slug: "kromakeys-sakura-pbt-xda",
    name: "Sakura PBT XDA Keycap Set",
    brand: "KromaKeys",
    type: "KEYCAP",
    keycapProfile: "XDA",
    keycapMaterial: "PBT",
    categorySlug: "keycaps",
    variantLabel: "Kit",
    publishedDaysAgo: 25,
    palette: { body: "#F6D9DF", detail: "#C2456B", glow: "#38232A" },
    shortDescription: "Pink-white XDA keycaps with cherry blossom novelties. Flat, uniform profile.",
    description: `XDA is a flat, uniform profile: every row is the same height, so any key can go anywhere. Sakura pairs soft pink alphas with white modifiers.`,
    specs: { legendType: "Dye-sublimated", keyCount: 140, thicknessMm: 1.4, layoutSupport: "ANSI, ISO" },
    variants: [
      { name: "Base Kit", sku: "KK-SAK-BASE", price: 3900, stock: 0 },
      { name: "Base + Novelties", sku: "KK-SAK-NOV", price: 4600, stock: 0 },
    ],
  },
  {
    slug: "kromakeys-graphite-abs-oem",
    name: "Graphite ABS OEM Keycap Set",
    brand: "KromaKeys",
    type: "KEYCAP",
    keycapProfile: "OEM",
    keycapMaterial: "ABS",
    categorySlug: "keycaps",
    variantLabel: "Kit",
    publishedDaysAgo: 30,
    palette: { body: "#3A3D46", detail: "#E6E3DC", glow: "#23252C" },
    shortDescription: "Shine-through ABS in OEM profile. Works with RGB backlighting.",
    description: `Graphite is a doubleshot ABS set in the familiar OEM profile, with translucent legends so RGB lighting shows through.`,
    specs: { legendType: "Doubleshot, shine-through", keyCount: 104, thicknessMm: 1.2, layoutSupport: "ANSI full size" },
    variants: [{ name: "Full Set", sku: "KK-GRA-FULL", price: 2400, compareAtPrice: 2800, stock: 22 }],
  },
  {
    slug: "kromakeys-arcade-abs-xda",
    name: "Arcade ABS XDA Keycap Set",
    brand: "KromaKeys",
    type: "KEYCAP",
    keycapProfile: "XDA",
    keycapMaterial: "ABS",
    categorySlug: "keycaps",
    variantLabel: "Kit",
    publishedDaysAgo: 45,
    palette: { body: "#20222A", detail: "#F2C14E", glow: "#2E2A1C" },
    shortDescription: "Retro arcade colors on a flat XDA profile. Bright yellow and red accent keys.",
    description: `A playful ABS set inspired by arcade cabinets: dark alphas, yellow modifiers and a red Escape.`,
    specs: { legendType: "Doubleshot", keyCount: 124, thicknessMm: 1.3, layoutSupport: "ANSI" },
    variants: [{ name: "Base Kit", sku: "KK-ARC-BASE", price: 2900, stock: 6 }],
  },

  // ---------------------------------------------------------------- Accessories
  {
    slug: "kromakeys-switch-and-keycap-puller",
    name: "2-in-1 Switch and Keycap Puller",
    brand: "KromaKeys",
    type: "ACCESSORY",
    categorySlug: "accessories",
    variantLabel: "Option",
    publishedDaysAgo: 18,
    palette: { body: "#B8BCC6", detail: "#6D28D9", glow: "#24222E" },
    shortDescription: "Steel wire keycap puller and switch tweezers in one tool.",
    description: `A steel wire keycap puller on one end and switch-removal tweezers on the other, for hot-swap boards.`,
    specs: {
      custom: [
        { label: "Material", value: "Stainless steel, ABS grip" },
        { label: "Length", value: "112 mm" },
      ],
    },
    variants: [{ name: "Standard", sku: "KK-ACC-PULL", price: 350, stock: 80 }],
  },
  {
    slug: "kromakeys-aluminium-switch-opener",
    name: "Aluminium Switch Opener",
    brand: "KromaKeys",
    type: "ACCESSORY",
    categorySlug: "accessories",
    variantLabel: "Fits",
    publishedDaysAgo: 22,
    palette: { body: "#8F95A3", detail: "#C9CDD6", glow: "#23252C" },
    shortDescription: "CNC aluminium opener for MX-style and Kailh box switches.",
    description: `Opens switch housings in one press, for lubing and spring swaps. Magnetic halves keep the two sides aligned.`,
    specs: {
      custom: [
        { label: "Material", value: "CNC aluminium" },
        { label: "Compatible", value: "MX-style, Kailh Box" },
      ],
    },
    variants: [{ name: "MX + Kailh Box", sku: "KK-ACC-OPEN", price: 650, stock: 5 }],
  },
  {
    slug: "kromakeys-205g0-switch-lube",
    name: "205g0 Switch Lube, 5 ml",
    brand: "KromaKeys",
    type: "ACCESSORY",
    categorySlug: "accessories",
    variantLabel: "Option",
    publishedDaysAgo: 28,
    palette: { body: "#E7E4DD", detail: "#6D28D9", glow: "#26222E" },
    shortDescription: "A 5 ml tub of grade 0 switch grease with a fine brush, enough for about 200 switches.",
    description: `The common grease for linear switches: thick enough to quiet scratch, thin enough to keep the stroke fast. Includes a fine brush.`,
    specs: {
      custom: [
        { label: "Volume", value: "5 ml" },
        { label: "Grade", value: "205g0" },
        { label: "Use on", value: "Linear stems and housings, springs" },
      ],
    },
    variants: [
      { name: "Lube only", sku: "KK-ACC-LUBE", price: 450, stock: 40 },
      { name: "Lube + brush kit", sku: "KK-ACC-LUBEKIT", price: 590, stock: 12 },
    ],
  },
  {
    slug: "kromakeys-coiled-usb-c-cable",
    name: "Coiled USB-C Aviator Cable",
    brand: "KromaKeys",
    type: "ACCESSORY",
    categorySlug: "accessories",
    isFeatured: true,
    variantLabel: "Color",
    variantAxis: "COLOR",
    publishedDaysAgo: 6,
    palette: { body: "#6D28D9", detail: "#F8F7F4", glow: "#25193F" },
    shortDescription: "1.5 m coiled USB-C to USB-A cable with a detachable aviator connector.",
    description: `A braided coiled cable with a GX16 aviator connector in the middle, so you can unplug your board without reaching behind the desk.`,
    specs: {
      custom: [
        { label: "Length", value: "1.5 m (coil 20 cm)" },
        { label: "Connectors", value: "USB-C to USB-A, GX16 aviator" },
      ],
    },
    variants: [
      { name: "Chroma Violet", sku: "KK-ACC-CBL-VIO", price: 1450, stock: 14 },
      { name: "Midnight Black", sku: "KK-ACC-CBL-BLK", price: 1450, stock: 2 },
    ],
  },
];

export const deliveryZones = [
  { name: "Inside Dhaka", fee: 80, estimate: "1–2 days", sortOrder: 0 },
  { name: "Outside Dhaka", fee: 150, estimate: "2–4 days", sortOrder: 1 },
];

export const storeSettings = {
  storeName: "KromaKeys",
  announcementEnabled: true,
  announcementText: "Cash on delivery across Bangladesh. Inside Dhaka delivery in 1–2 days.",
  lowStockThreshold: 5,
};
