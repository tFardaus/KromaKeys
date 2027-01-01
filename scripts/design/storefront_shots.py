"""Storefront screenshots in light and dark, desktop and mobile, plus console errors."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE = "http://localhost:3100"
OUT = Path(".impeccable/review"); OUT.mkdir(parents=True, exist_ok=True)
pages = sys.argv[1:] or ["/", "/product/kromakeys-midnight-chroma-pbt-cherry", "/category/switches", "/shop?type=linear"]
errors = []
with sync_playwright() as p:
    b = p.chromium.launch(channel="msedge", headless=True)
    for scheme in ["light", "dark"]:
        for label, vp in [("desktop", {"width": 1440, "height": 900}), ("mobile", {"width": 390, "height": 844})]:
            ctx = b.new_context(viewport=vp, color_scheme=scheme, device_scale_factor=1)
            pg = ctx.new_page()
            pg.on("console", lambda m: errors.append(f"{m.type}: {m.text[:200]}") if m.type == "error" else None)
            pg.on("pageerror", lambda e: errors.append(f"pageerror: {str(e)[:200]}"))
            for path in pages:
                r = pg.goto(BASE + path, wait_until="networkidle")
                pg.wait_for_timeout(400)
                name = (path.strip("/").replace("/", "_").replace("?", "_").replace("=", "-") or "home")
                pg.screenshot(path=str(OUT / f"{name}.{scheme}.{label}.png"), full_page=False)
                print(scheme, label, path, r.status if r else "-")
            ctx.close()
    b.close()
print("\n".join(sorted(set(errors))) or "no console errors")

