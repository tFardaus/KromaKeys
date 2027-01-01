/**
 * Original placeholder product photography for the seed (Requirement 27.5).
 * Vector illustrations rendered to 1200×1200 WebP with sharp. No text, so the
 * output doesn't depend on fonts installed on the machine.
 */
import sharp from "sharp";
import type { SeedPalette } from "./data";

const SIZE = 1200;

type Kind = "SWITCH" | "KEYCAP" | "ACCESSORY";

function frame(p: SeedPalette, inner: string, glowX = 50, glowY = 45): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">
  <defs>
    <radialGradient id="glow" cx="${glowX}%" cy="${glowY}%" r="65%">
      <stop offset="0%" stop-color="${p.glow}"/>
      <stop offset="100%" stop-color="#15171D"/>
    </radialGradient>
    <linearGradient id="sheen" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#000000" stop-opacity="0"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0.35"/>
    </linearGradient>
    <filter id="soft" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="28"/>
    </filter>
  </defs>
  <rect width="${SIZE}" height="${SIZE}" fill="url(#glow)"/>
  <rect x="0.5" y="0.5" width="${SIZE - 1}" height="${SIZE - 1}" fill="none" stroke="#272A34"/>
  ${inner}
</svg>`;
}

/** Front elevation of an MX-style switch, centered at (cx, cy), scaled by s. */
function switchFront(p: SeedPalette, cx: number, cy: number, s: number): string {
  const w = 300 * s;
  return `<g transform="translate(${cx - w / 2} ${cy - 210 * s}) scale(${s})">
    <ellipse cx="150" cy="430" rx="170" ry="26" fill="#000" opacity="0.45" filter="url(#soft)"/>
    <!-- pins -->
    <rect x="96" y="380" width="10" height="46" rx="3" fill="#C9A227"/>
    <rect x="196" y="380" width="10" height="38" rx="3" fill="#C9A227"/>
    <!-- bottom housing -->
    <path d="M22 250 H278 L262 388 H38 Z" fill="${p.body}" opacity="0.92"/>
    <path d="M22 250 H278 L262 388 H38 Z" fill="url(#shade)"/>
    <!-- top housing -->
    <path d="M10 160 Q10 146 24 146 H276 Q290 146 290 160 V250 H10 Z" fill="${p.body}"/>
    <path d="M10 160 Q10 146 24 146 H276 Q290 146 290 160 V190 H10 Z" fill="url(#sheen)"/>
    <rect x="10" y="244" width="280" height="8" fill="#000" opacity="0.18"/>
    <!-- stem -->
    <rect x="112" y="40" width="76" height="112" rx="6" fill="${p.detail}"/>
    <rect x="140" y="8" width="20" height="60" rx="3" fill="${p.detail}"/>
    <rect x="112" y="40" width="76" height="30" rx="6" fill="url(#sheen)"/>
  </g>`;
}

/** Top-down view of a switch: square housing with a cross stem. */
function switchTop(p: SeedPalette): string {
  return `<g transform="translate(600 600)">
    <rect x="-330" y="-330" width="660" height="660" rx="48" fill="#000" opacity="0.4" filter="url(#soft)"/>
    <rect x="-300" y="-300" width="600" height="600" rx="40" fill="${p.body}"/>
    <rect x="-300" y="-300" width="600" height="260" rx="40" fill="url(#sheen)"/>
    <rect x="-190" y="-190" width="380" height="380" rx="28" fill="#000" opacity="0.12"/>
    <rect x="-150" y="-150" width="300" height="300" rx="30" fill="${p.detail}"/>
    <rect x="-24" y="-110" width="48" height="220" rx="8" fill="#000" opacity="0.28"/>
    <rect x="-110" y="-24" width="220" height="48" rx="8" fill="#000" opacity="0.28"/>
    <circle cx="210" cy="-210" r="26" fill="#000" opacity="0.14"/>
  </g>`;
}

/** Side view of a sculpted keycap with a dished top. */
function keycapSide(p: SeedPalette, cx: number, cy: number, s: number, accent = false): string {
  const body = accent ? p.detail : p.body;
  const legend = accent ? p.body : p.detail;
  return `<g transform="translate(${cx - 180 * s} ${cy - 160 * s}) scale(${s})">
    <ellipse cx="180" cy="330" rx="200" ry="28" fill="#000" opacity="0.45" filter="url(#soft)"/>
    <path d="M20 300 L60 40 Q64 20 86 20 H274 Q296 20 300 40 L340 300 Q342 316 326 316 H34 Q18 316 20 300 Z" fill="${body}"/>
    <path d="M20 300 L60 40 Q64 20 86 20 H274 Q296 20 300 40 L340 300 Q342 316 326 316 H34 Q18 316 20 300 Z" fill="url(#shade)"/>
    <path d="M66 46 Q180 86 294 46 L288 60 Q180 100 72 60 Z" fill="#000" opacity="0.16"/>
    <path d="M60 40 Q64 20 86 20 H274 Q296 20 300 40 L296 60 H64 Z" fill="url(#sheen)"/>
    <rect x="150" y="120" width="60" height="12" rx="6" fill="${legend}" opacity="0.9"/>
  </g>`;
}

/** Top view of keycaps in a 3×3 grid with one accent key. */
function keycapGrid(p: SeedPalette): string {
  const cells: string[] = [];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const accent = r === 1 && c === 2;
      const x = 180 + c * 290;
      const y = 180 + r * 290;
      const fill = accent ? p.detail : p.body;
      const legend = accent ? p.body : p.detail;
      cells.push(`<g>
        <rect x="${x + 8}" y="${y + 14}" width="260" height="260" rx="30" fill="#000" opacity="0.35" filter="url(#soft)"/>
        <rect x="${x}" y="${y}" width="260" height="260" rx="30" fill="${fill}"/>
        <rect x="${x + 34}" y="${y + 30}" width="192" height="192" rx="40" fill="#000" opacity="0.1"/>
        <rect x="${x}" y="${y}" width="260" height="110" rx="30" fill="url(#sheen)"/>
        <rect x="${x + 58}" y="${y + 62}" width="34" height="10" rx="5" fill="${legend}" opacity="0.85"/>
      </g>`);
    }
  }
  return cells.join("\n");
}

function accessoryHero(p: SeedPalette): string {
  return `<g transform="translate(600 620) rotate(-28)">
    <rect x="-360" y="-70" width="720" height="140" rx="70" fill="#000" opacity="0.4" filter="url(#soft)"/>
    <rect x="-360" y="-80" width="720" height="140" rx="70" fill="${p.body}"/>
    <rect x="-360" y="-80" width="720" height="60" rx="30" fill="url(#sheen)"/>
    <rect x="-120" y="-80" width="240" height="140" fill="${p.detail}"/>
    <circle cx="280" cy="-10" r="26" fill="#000" opacity="0.2"/>
  </g>`;
}

function accessoryDetail(p: SeedPalette): string {
  return `<g transform="translate(600 600)">
    <circle r="330" fill="#000" opacity="0.35" filter="url(#soft)"/>
    <circle r="300" fill="${p.body}"/>
    <circle r="300" fill="url(#shade)"/>
    <circle r="210" fill="none" stroke="${p.detail}" stroke-width="28"/>
    <circle r="80" fill="${p.detail}"/>
    <path d="M-300 0 A300 300 0 0 1 300 0" fill="url(#sheen)"/>
  </g>`;
}

function accessoryFlat(p: SeedPalette): string {
  return `<g>
    <rect x="200" y="300" width="800" height="600" rx="48" fill="#000" opacity="0.35" filter="url(#soft)"/>
    <rect x="200" y="280" width="800" height="600" rx="48" fill="#1F232C" stroke="#353947" stroke-width="3"/>
    <rect x="300" y="380" width="260" height="400" rx="28" fill="${p.body}"/>
    <rect x="640" y="380" width="260" height="180" rx="28" fill="${p.detail}"/>
    <rect x="640" y="600" width="260" height="180" rx="28" fill="${p.body}" opacity="0.6"/>
  </g>`;
}

function compositions(kind: Kind, p: SeedPalette): string[] {
  switch (kind) {
    case "SWITCH":
      return [
        frame(p, switchFront(p, 600, 620, 1.55)),
        frame(p, switchTop(p), 50, 50),
        frame(
          p,
          [switchFront(p, 300, 660, 0.8), switchFront(p, 600, 620, 0.95), switchFront(p, 900, 660, 0.8)].join(""),
        ),
      ];
    case "KEYCAP":
      return [
        frame(p, keycapSide(p, 600, 600, 1.6)),
        frame(p, keycapGrid(p), 50, 50),
        frame(
          p,
          [keycapSide(p, 320, 640, 0.72), keycapSide(p, 600, 610, 0.86, true), keycapSide(p, 880, 640, 0.72)].join(""),
        ),
      ];
    case "ACCESSORY":
      return [frame(p, accessoryHero(p)), frame(p, accessoryDetail(p), 50, 50), frame(p, accessoryFlat(p))];
  }
}

export type RenderedImage = { buffer: Buffer; width: number; height: number; contentType: "image/webp" };

export async function renderProductImages(kind: Kind, palette: SeedPalette): Promise<RenderedImage[]> {
  return Promise.all(
    compositions(kind, palette).map(async (svg) => {
      const buffer = await sharp(Buffer.from(svg)).webp({ quality: 86 }).toBuffer();
      return { buffer, width: SIZE, height: SIZE, contentType: "image/webp" as const };
    }),
  );
}

/** Wide banner for category pages and the default Open Graph image. */
export async function renderBanner(palette: SeedPalette, kind: Kind): Promise<RenderedImage> {
  const width = 1600;
  const height = 840;
  const inner =
    kind === "SWITCH"
      ? [switchFront(palette, 520, 470, 0.9), switchFront(palette, 800, 440, 1.05), switchFront(palette, 1080, 470, 0.9)].join("")
      : kind === "KEYCAP"
        ? [keycapSide(palette, 520, 450, 0.8), keycapSide(palette, 800, 420, 0.95, true), keycapSide(palette, 1080, 450, 0.8)].join("")
        : `<g transform="translate(200 -180)">${accessoryHero(palette)}</g>`;
  const svg = frame(palette, inner)
    .replace(`width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}"`, `width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"`)
    .replace(`<rect width="${SIZE}" height="${SIZE}" fill="url(#glow)"/>`, `<rect width="${width}" height="${height}" fill="url(#glow)"/>`)
    .replace(
      `<rect x="0.5" y="0.5" width="${SIZE - 1}" height="${SIZE - 1}" fill="none" stroke="#272A34"/>`,
      `<rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" fill="none" stroke="#272A34"/>`,
    );
  const buffer = await sharp(Buffer.from(svg)).webp({ quality: 86 }).toBuffer();
  return { buffer, width, height, contentType: "image/webp" };
}
