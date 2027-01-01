"""Times the admin login action. Diagnostics only."""
import re
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
text = (ROOT / ".env.local").read_text(encoding="utf-8")
EMAIL = re.search(r'^SEED_ADMIN_EMAIL="([^"]*)"', text, re.M).group(1)
PASSWORD = re.search(r'^SEED_ADMIN_PASSWORD="([^"]*)"', text, re.M).group(1)

with sync_playwright() as p:
    b = p.chromium.launch(channel="msedge", headless=True)
    page = b.new_page()
    timings = []
    page.on("requestfinished", lambda r: timings.append((r.method, r.url.replace("http://localhost:3100", ""), r.timing.get("responseEnd", 0))))
    page.on("console", lambda m: print("  console:", m.type, m.text[:200]))
    page.on("pageerror", lambda e: print("  pageerror:", str(e)[:300]))
    for label, pw in (("wrong", "nope-nope-nope"), ("right", PASSWORD)):
        page.goto("http://localhost:3100/admin/products")
        page.fill("#email", EMAIL)
        page.fill("#password", pw)
        t = time.time()
        page.click("button[type=submit]")
        try:
            page.wait_for_function(
                "() => !document.querySelector('button[type=submit]')?.disabled || !location.pathname.endsWith('/login')",
                timeout=60000,
            )
        except Exception as e:  # noqa: BLE001
            print(label, "timeout", e)
        print(label, f"{time.time() - t:.1f}s", page.url, (page.locator("[role=alert]").first.text_content() or "").strip())
    for m, u, ms in timings:
        if m == "POST":
            print("  POST", u[:60], f"{ms:.0f}ms")
    b.close()
