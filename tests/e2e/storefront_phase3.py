"""
Phase 3 storefront smoke test (tasks.md checkpoint 19). Runs against `next start` on BASE_URL.
Read-only: it never changes data.

  .venv/Scripts/python tests/e2e/storefront_phase3.py
"""
import json
import os
import re
import sys
import urllib.error
import urllib.request

from playwright.sync_api import expect, sync_playwright

expect.set_options(timeout=15_000)
BASE = os.environ.get("BASE_URL", "http://localhost:3100")
HERO = "/product/kromakeys-midnight-chroma-pbt-cherry"
SINGLE = "/product/kromakeys-dune-pbt-moa"
results: list[tuple[str, bool, str]] = []


def check(name, fn):
    try:
        fn()
        results.append((name, True, ""))
    except Exception as e:  # noqa: BLE001
        results.append((name, False, str(e).splitlines()[0][:220]))


def fetch(path):
    """Raw server HTML, exactly what a crawler receives without JavaScript."""
    req = urllib.request.Request(BASE + path, headers={"User-Agent": "Mozilla/5.0 (compatible; Googlebot/2.1)"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status, r.read().decode("utf-8")
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode("utf-8", "replace")


def jsonld(html):
    return [json.loads(m) for m in re.findall(r'<script type="application/ld\+json">(.*?)</script>', html, re.S)]


def canonical(html):
    m = re.search(r'<link rel="canonical" href="([^"]+)"', html)
    return m.group(1) if m else None


# ---------------------------------------------------------------- Server HTML (SEO)

def home_html():
    status, html = fetch("/")
    assert status == 200, status
    assert len(re.findall(r"<h1[\s>]", html)) == 1, "expected exactly one <h1>"
    assert "Midnight Chroma PBT Keycap Set" in html
    types = {d.get("@type") for d in jsonld(html)}
    assert {"Organization", "WebSite"} <= types, types
    assert canonical(html), "no canonical"


check("Home: one h1, hero in HTML, Organization + WebSite JSON-LD, canonical", home_html)


def product_html():
    status, html = fetch(HERO + "?variant=KK-MDC-NOV")
    assert status == 200, status
    assert len(re.findall(r"<h1[\s>]", html)) == 1, "expected exactly one <h1>"
    assert "<article" in html and 'aria-label="Breadcrumb"' in html
    assert canonical(html).endswith(HERO), canonical(html)
    data = {d["@type"]: d for d in jsonld(html)}
    g = data["ProductGroup"]
    assert g["brand"]["name"] == "KromaKeys" and g["productGroupID"]
    assert len(g["hasVariant"]) == 3
    offer = g["hasVariant"][0]["offers"]
    assert offer["priceCurrency"] == "BDT" and re.fullmatch(r"\d+", offer["price"]), offer
    assert offer["availability"].startswith("https://schema.org/"), offer
    assert offer["seller"]["@id"].endswith("/#organization")
    crumbs = data["BreadcrumbList"]["itemListElement"]
    assert [c["name"] for c in crumbs] == ["Home", "Keycaps", "Midnight Chroma PBT Keycap Set"], crumbs
    assert "Technical specs" in html and "Dye-sublimated" in html


check("Product: h1, article, breadcrumb, canonical drops ?variant, ProductGroup + BreadcrumbList", product_html)


def single_variant_jsonld():
    status, html = fetch(SINGLE)
    assert status == 200, status
    types = [d["@type"] for d in jsonld(html)]
    assert "Product" in types and "ProductGroup" not in types, types
    p = next(d for d in jsonld(html) if d["@type"] == "Product")
    assert p["sku"] and p["offers"]["price"] and p["image"][0].startswith("http"), p


check("Single-variant product uses Product JSON-LD with absolute images", single_variant_jsonld)


def category_html():
    status, html = fetch("/category/switches")
    assert status == 200, status
    assert "Gateron Oil King" in html, "results missing from server HTML"
    assert canonical(html).endswith("/category/switches")
    assert "BreadcrumbList" in html
    _, filtered = fetch("/category/switches?type=linear&sort=price-asc")
    assert canonical(filtered).endswith("/category/switches"), canonical(filtered)


check("Category: results in server HTML, canonical, filtered URL canonical is unfiltered", category_html)


def shop_canonicals():
    _, only_cat = fetch("/shop?category=keycaps")
    assert canonical(only_cat).endswith("/category/keycaps"), canonical(only_cat)
    _, bad = fetch("/shop?type=banana&page=-3&min=abc")
    assert canonical(bad).endswith("/shop"), canonical(bad)


check("Shop: ?category only → category canonical; junk params ignored", shop_canonicals)


def not_found():
    for path in ["/product/does-not-exist", "/category/nope", "/nowhere"]:
        status, _ = fetch(path)
        assert status == 404, f"{path} → {status}"


check("Unknown product, category and route return HTTP 404", not_found)


def no_js_filters():
    # The filter panel is a GET form: the markup must carry names and values.
    _, html = fetch("/shop")
    assert 'method="get"' in html and 'name="type"' in html and 'name="instock"' in html


check("Filters render as a GET form in server HTML", no_js_filters)

# ---------------------------------------------------------------- Browser behaviour

with sync_playwright() as p:
    browser = p.chromium.launch(channel="msedge", headless=True)
    ctx = browser.new_context(viewport={"width": 1440, "height": 900}, color_scheme="light")
    page = ctx.new_page()
    errors: list[str] = []
    page.on("pageerror", lambda e: errors.append(str(e)))

    def variant_selection():
        page.goto(BASE + HERO + "?variant=KK-MDC-FULL")
        expect(page.get_by_role("radio", name=re.compile("Full Bundle"))).to_be_checked()
        page.get_by_text("Base + Novelties", exact=True).click()
        expect(page).to_have_url(re.compile(r"variant=KK-MDC-NOV"))
        expect(page.get_by_role("button", name=re.compile(r"Add Base \+ Novelties to cart"))).to_be_visible()
        page.goto(BASE + HERO + "?variant=NOT-A-SKU")
        expect(page.get_by_role("radio", name=re.compile("Base Kit"))).to_be_checked()

    check("Variant: ?variant preselects, selection writes URL, bad SKU falls back", variant_selection)

    def quantity_cap():
        page.goto(BASE + HERO + "?variant=KK-MDC-FULL")  # 3 in stock
        inc = page.get_by_role("button", name="Increase quantity")
        for _ in range(5):
            if inc.is_enabled():
                inc.click()
        expect(page.locator("output")).to_have_text("3")
        expect(inc).to_be_disabled()

    check("Quantity stepper is capped at stock", quantity_cap)

    def add_to_cart():
        page.goto(BASE + HERO)
        page.get_by_role("button", name=re.compile("Add Base Kit to cart")).click()
        drawer = page.get_by_role("dialog", name=re.compile("Your cart"))
        expect(drawer).to_be_visible()
        expect(drawer.get_by_role("link", name="Midnight Chroma PBT Keycap Set")).to_be_visible()
        page.keyboard.press("Escape")
        expect(drawer).to_have_count(0)
        expect(page.get_by_role("button", name="Open cart, 1 item")).to_be_focused()
        page.reload()
        expect(page.get_by_role("button", name="Open cart, 1 item")).to_be_visible()

    check("Add to cart opens the drawer; Escape returns focus to the cart button; count persists", add_to_cart)

    def filters_with_js():
        page.goto(BASE + "/shop")
        page.get_by_label("Tactile").check()
        expect(page).to_have_url(re.compile(r"/shop\?type=tactile$"))
        expect(page.get_by_role("link", name=re.compile("Tactile.*remove filter"))).to_be_visible()
        page.get_by_label("Sort").select_option("price-desc")
        expect(page).to_have_url(re.compile(r"type=tactile&sort=price-desc"))
        page.get_by_role("link", name="Clear all").first.click()
        expect(page).to_have_url(re.compile(r"/shop\?sort=price-desc$"))
        expect(page.get_by_label("Tactile")).not_to_be_checked()

    check("Filters: checkbox and sort replace the URL; Clear all resets the form", filters_with_js)

    def theme_toggle():
        page.goto(BASE + "/")
        html = page.locator("html")
        expect(html).not_to_have_class(re.compile(r"\bdark\b"))
        page.get_by_role("button", name="Switch to dark mode").click()
        expect(html).to_have_class(re.compile(r"\bdark\b"))
        page.reload()
        expect(html).to_have_class(re.compile(r"\bdark\b"))
        page.get_by_role("button", name="Switch to light mode").click()
        expect(html).not_to_have_class(re.compile(r"\bdark\b"))

    check("Theme toggle switches modes and persists", theme_toggle)

    def mobile():
        m = browser.new_context(viewport={"width": 390, "height": 844}, color_scheme="dark").new_page()
        m.goto(BASE + "/category/switches")
        expect(m.locator("html")).to_have_class(re.compile(r"\bdark\b"))
        m.get_by_role("button", name=re.compile("^Filters")).click()
        dialog = m.get_by_role("dialog", name="Filters")
        expect(dialog).to_be_visible()
        m.keyboard.press("Escape")
        expect(dialog).to_have_count(0)
        m.get_by_role("button", name="Open menu").click()
        expect(m.get_by_role("dialog").get_by_role("link", name="Shop all")).to_be_visible()
        m.close()

    check("Mobile: system dark mode, filter slide-over opens and closes, nav menu", mobile)

    def gallery_zoom():
        page.goto(BASE + HERO)
        page.get_by_role("button", name="Show image 2 of 3").click()
        page.get_by_role("button", name=re.compile("^Zoom image")).press("Enter")
        expect(page.get_by_role("dialog")).to_be_visible()
        page.keyboard.press("Escape")
        expect(page.get_by_role("dialog")).to_have_count(0)

    check("Gallery: thumbnail switch and keyboard zoom", gallery_zoom)

    browser.close()

width = max(len(n) for n, _, _ in results)
for name, ok, detail in results:
    print(f"{'PASS' if ok else 'FAIL'}  {name.ljust(width)}  {detail}")
if errors:
    print("\nPage errors:")
    for e in errors[:10]:
        print("  ", e[:200])
sys.exit(0 if all(ok for _, ok, _ in results) else 1)
