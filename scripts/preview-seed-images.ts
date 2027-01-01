// Renders a sample of seed images to .preview/ for visual review. Not part of the app.
import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";
import { products } from "../prisma/seed/data";
import { renderBanner, renderProductImages } from "../prisma/seed/images";

async function main() {
  await mkdir(".preview", { recursive: true });
  const picks = ["akko-v3-cream-yellow-pro", "kromakeys-midnight-chroma-pbt-cherry", "kromakeys-coiled-usb-c-cable"];
  const tiles: Buffer[] = [];
  for (const slug of picks) {
    const p = products.find((x) => x.slug === slug)!;
    const imgs = await renderProductImages(p.type, p.palette);
    for (const img of imgs) tiles.push(await sharp(img.buffer).resize(400, 400).png().toBuffer());
  }
  const sheet = await sharp({ create: { width: 1200, height: 1200, channels: 3, background: "#000" } })
    .composite(tiles.map((input, i) => ({ input, left: (i % 3) * 400, top: Math.floor(i / 3) * 400 })))
    .png()
    .toBuffer();
  await writeFile(".preview/contact-sheet.png", sheet);
  const banner = await renderBanner(products[7]!.palette, "KEYCAP");
  await writeFile(".preview/banner.png", await sharp(banner.buffer).png().toBuffer());
  console.log("ok");
}
main();
