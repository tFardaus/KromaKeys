"""
Phase 2 admin smoke test (tasks.md checkpoint 12). Runs against `next start` on BASE_URL.
Creates and then deletes its own test records. Uses the seed admin from .env.local.

  .venv/Scripts/python tests/e2e/admin_phase2.py
"""
import os
import re
import sys
import time
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

# The database is in Mumbai; first requests on a cold server open new pooled connections.
expect.set_options(timeout=15_000)

BASE = os.environ.get("BASE_URL", "http://localhost:3100")
ROOT = Path(__file__).resolve().parents[2]
SHOTS = ROOT / ".preview" / "e2e"
SHOTS.mkdir(parents=True, exist_ok=True)


def env_value(name: str) -> str:
    text = (ROOT / ".env.local").read_text(encoding="utf-8")
    m = re.search(rf'^{name}="([^"]*)"', text, re.M)
    if not m:
        sys.exit(f"{name} missing from .env.local")
    return m.group(1)


EMAIL = env_value("SEED_ADMIN_EMAIL")
PASSWORD = env_value("SEED_ADMIN_PASSWORD")
STAMP = str(int(time.time()))[-6:]
results: list[tuple[str, bool, str]] = []


def check(name: str, fn):
    try:
        fn()
        results.append((name, True, ""))
    except Exception as e:  # noqa: BLE001
        detail = str(e).splitlines()[0][:200]
        results.append((name, False, detail))
        print(f"--- {name} (full error)\n  " + "\n  ".join(str(e).splitlines()[:8]))
        try:
            toasts = page.locator("[data-sonner-toast]").all_inner_texts()
            print(f"--- {name}\n  url: {page.url}\n  toasts: {toasts}\n  " + "\n  ".join(trace[-12:]))
        except Exception:  # noqa: BLE001
            pass


def save_product(page):
    page.get_by_role("button", name=re.compile(r"^Save")).click()


def shot(page, name):
    page.screenshot(path=str(SHOTS / f"{name}.png"), full_page=True)


with sync_playwright() as p:
    browser = p.chromium.launch(channel="msedge", headless=True)
    ctx = browser.new_context(viewport={"width": 1440, "height": 900})
    page = ctx.new_page()
    console_errors: list[str] = []
    page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
    # Diagnostics: every POST (server actions, uploads) and every toast, printed if a check fails.
    trace: list[str] = []
    page.on(
        "requestfinished",
        lambda r: trace.append(f"POST {r.url.replace(BASE, '')} -> {r.response().status if r.response() else '-'}")
        if r.method == "POST"
        else None,
    )
    page.on("requestfailed", lambda r: trace.append(f"FAILED {r.method} {r.url.replace(BASE, '')} {r.failure}"))

    # 1. Route protection
    def protected_redirect():
        page.goto(f"{BASE}/admin/products")
        expect(page).to_have_url(re.compile(r"/admin/login\?next=%2Fadmin%2Fproducts"))

    check("Unauthenticated /admin/* redirects to login with next", protected_redirect)

    def upload_requires_auth():
        r = ctx.request.post(f"{BASE}/api/admin/uploads", multipart={"scope": "products", "ownerId": "abcdefgh12"})
        assert r.status == 401, f"got {r.status}"

    check("Upload route rejects unauthenticated requests (401)", upload_requires_auth)

    # 2. Bad login
    page.on("pageerror", lambda e: console_errors.append(f"pageerror: {e}"))

    def bad_login():
        page.fill("#email", EMAIL)
        page.fill("#password", "definitely-wrong-password")
        page.click("#login-submit")
        # Next.js also renders a route announcer with role=alert, so target the form's alert.
        expect(page.locator("#login-error")).to_have_text("Email or password is incorrect.")

    check("Wrong password shows the generic error", bad_login)
    shot(page, "01-login-error")

    # 3. Good login returns to the requested page
    def good_login():
        page.fill("#password", PASSWORD)
        page.click("#login-submit")
        expect(page).to_have_url(f"{BASE}/admin/products", timeout=15000)
        expect(page.get_by_role("heading", name="Products", level=1)).to_be_visible()

    check("Correct login returns to the requested admin page", good_login)

    def robots_noindex():
        content = page.locator('meta[name="robots"]').first.get_attribute("content") or ""
        assert "noindex" in content and "nofollow" in content, content

    check("Admin pages are noindex, nofollow", robots_noindex)
    shot(page, "02-products")

    # 4. Dashboard
    def dashboard():
        page.goto(f"{BASE}/admin")
        expect(page.get_by_text("Collected revenue")).to_be_visible()
        expect(page.get_by_text("Stock alerts")).to_be_visible()

    check("Dashboard shows KPI cards", dashboard)
    shot(page, "03-dashboard")

    # 5. Category create + duplicate slug + delete
    cat_slug = f"e2e-cat-{STAMP}"

    def category_crud():
        page.goto(f"{BASE}/admin/categories/new")
        page.fill("#name", f"E2E Cat {STAMP}")
        expect(page.locator("#slug")).to_have_value(cat_slug)
        page.click("button:has-text('Create category')")
        expect(page).to_have_url(re.compile(r"/admin/categories/(?!new$)[a-z0-9]{20,}$"), timeout=15000)
        # Duplicate slug on another category is rejected
        page.goto(f"{BASE}/admin/categories/new")
        page.fill("#name", "Dup")
        page.fill("#slug", cat_slug)
        page.click("button:has-text('Create category')")
        expect(page.locator("#slug-error")).to_contain_text("already uses this slug")

    check("Category create, auto slug, duplicate slug rejected", category_crud)

    def category_delete_blocked():
        page.goto(f"{BASE}/admin/categories")
        page.get_by_role("link", name="Switches").click()
        page.get_by_role("button", name="Delete").click()
        page.get_by_role("button", name="Delete category").click()
        expect(page.get_by_text(re.compile(r"This category has \d+ products"))).to_be_visible()

    check("Deleting a category with products is blocked", category_delete_blocked)

    def category_delete():
        page.goto(f"{BASE}/admin/categories")
        page.get_by_role("link", name=f"E2E Cat {STAMP}").click()
        page.get_by_role("button", name="Delete").click()
        page.get_by_role("button", name="Delete category").click()
        expect(page).to_have_url(f"{BASE}/admin/categories", timeout=15000)
        expect(page.get_by_role("link", name=f"E2E Cat {STAMP}")).to_have_count(0)

    check("Empty category can be deleted", category_delete)

    # 6. Product draft → validation → complete → active
    sku = f"E2E-{STAMP}-70"

    def product_create_and_publish():
        page.goto(f"{BASE}/admin/products/new")
        page.fill("#name", f"E2E Test Switch {STAMP}")
        page.click("button:has-text('Create draft')")
        # "new" also matches [a-z0-9]+, so require a real id and the editor itself.
        expect(page).to_have_url(re.compile(r"/admin/products/(?!new$)[a-z0-9]{20,}$"), timeout=15000)
        expect(page.locator("#status")).to_be_visible()

        # Try to publish an empty product: blocked with errors on the right tabs
        page.select_option("#status", "ACTIVE")
        page.fill("#description", "A test switch used by the end-to-end suite. Safe to delete.")
        save_product(page)
        # Media is the leftmost tab with an error (no image), so the editor opens it first.
        expect(page.get_by_role("tab", name=re.compile("Media"))).to_have_attribute("data-state", "active")
        page.get_by_role("tab", name=re.compile("Variants")).click()
        expect(page.get_by_role("alert").filter(has_text="Add at least one variant")).to_be_visible()

        # Variant
        page.get_by_role("button", name="Add variant").click()
        page.fill("[id='variants.0.name']", "70 pcs")
        page.fill("[id='variants.0.sku']", sku.lower())
        page.fill("[id='variants.0.price']", "2350")
        page.fill("[id='variants.0.compareAtPrice']", "2000")
        page.fill("[id='variants.0.stock']", "7")
        save_product(page)
        # The editor opens the leftmost tab with an error (Media: no image yet), so go back to Variants.
        expect(page.get_by_role("tab", name=re.compile("Media"))).to_have_attribute("data-state", "active")
        page.get_by_role("tab", name=re.compile("Variants")).click()
        expect(page.locator("[id='variants.0.compareAtPrice-error']")).to_contain_text("higher than the price")
        page.fill("[id='variants.0.compareAtPrice']", "2600")

        # Specs: switch type is required for switches
        page.get_by_role("tab", name=re.compile("Specs")).click()
        page.select_option("#switchType", "LINEAR")
        page.fill("[id='specs.actuationForceG']", "45")
        page.fill("[id='specs.preTravelMm']", "2.0")

        # Media: upload a real image, alt text required
        page.get_by_role("tab", name=re.compile("Media")).click()
        with page.expect_file_chooser() as fc:
            page.get_by_role("button", name="Upload images").click()
        fc.value.set_files(str(ROOT / ".preview" / "banner.png"))
        expect(page.locator("[id='images.0.alt']")).to_be_visible(timeout=30000)
        save_product(page)
        expect(page.locator("[id='images.0.alt-error']")).to_be_visible()
        page.fill("[id='images.0.alt']", "E2E test switch, front view")

        save_product(page)
        expect(page.get_by_text("Product saved.")).to_be_visible(timeout=20000)
        expect(page.get_by_role("link", name="View")).to_be_visible()

    check("Product: draft → validation errors → publish with image, variant, specs", product_create_and_publish)
    shot(page, "04-product-editor")

    def sku_normalised_and_persisted():
        page.reload()
        page.get_by_role("tab", name=re.compile("Variants")).click()
        expect(page.locator("[id='variants.0.sku']")).to_have_value(sku)

    check("SKU is stored uppercase and survives reload", sku_normalised_and_persisted)

    def published_product_renders():
        # Published after the build, so the storefront renders it on demand (ISR), not from the build.
        slug = f"e2e-test-switch-{STAMP}"
        r = ctx.request.get(f"{BASE}/product/{slug}")
        assert r.status == 200, f"/product/{slug} -> {r.status}"
        assert f"E2E Test Switch {STAMP}" in r.text(), "product name missing from storefront HTML"

    check("Newly published product renders on the storefront (200)", published_product_renders)

    # 7. Inventory adjust
    def inventory_adjust():
        page.goto(f"{BASE}/admin/inventory?q={sku}")
        row = page.get_by_role("row").filter(has_text=sku)
        expect(row).to_have_count(1)
        row.get_by_role("button", name=re.compile("Adjust stock")).click()
        page.get_by_role("radio", name="Remove").click()
        page.get_by_label("Units").fill("10")
        expect(page.get_by_role("button", name="Update stock")).to_be_disabled()
        page.get_by_role("radio", name="Add").click()
        page.get_by_label("Units").fill("5")
        page.get_by_role("button", name="Update stock").click()
        expect(row.get_by_role("cell", name="12", exact=True)).to_be_visible(timeout=15000)
        row.get_by_role("button", name=re.compile("Stock history")).click()
        expect(page.get_by_text("Manual adjustment")).to_be_visible(timeout=15000)
        expect(page.get_by_text("Initial stock")).to_be_visible()
        page.keyboard.press("Escape")

    check("Inventory: negative blocked, +5 applied, history recorded", inventory_adjust)
    shot(page, "05-inventory")

    # 8. Settings
    def settings_save():
        page.goto(f"{BASE}/admin/settings")
        page.fill("#contactEmail", "not-an-email")
        page.click("button:has-text('Save settings')")
        expect(page.locator("#contactEmail-error")).to_be_visible()
        page.fill("#contactEmail", "")
        page.fill("#lowStockThreshold", "5")
        page.click("button:has-text('Save settings')")
        expect(page.get_by_text("Store settings saved.")).to_be_visible(timeout=15000)

    check("Settings: invalid email rejected, valid save succeeds", settings_save)
    shot(page, "06-settings")

    # 9. Clean up: delete the test product (no orders → real delete)
    def product_delete():
        page.goto(f"{BASE}/admin/products?q={STAMP}")
        page.get_by_role("link", name=f"E2E Test Switch {STAMP}").click()
        page.get_by_role("button", name="Delete product").first.click()
        page.get_by_role("alertdialog").get_by_role("button", name="Delete product").click()
        expect(page).to_have_url(f"{BASE}/admin/products", timeout=15000)

    check("Product without orders is deleted", product_delete)

    # 10. Mobile layout
    def mobile_nav():
        m = ctx.new_page()
        m.set_viewport_size({"width": 390, "height": 844})
        m.goto(f"{BASE}/admin/inventory")
        m.get_by_role("button", name="Open menu").click()
        expect(m.get_by_role("dialog").get_by_role("link", name="Settings")).to_be_visible()
        m.screenshot(path=str(SHOTS / "07-mobile-nav.png"))
        m.close()

    check("Mobile admin menu opens", mobile_nav)

    # 11. Sign out
    def sign_out():
        page.goto(f"{BASE}/admin")
        page.get_by_role("button", name="Sign out").first.click()
        expect(page).to_have_url(re.compile(r"/admin/login"), timeout=15000)
        page.goto(f"{BASE}/admin")
        expect(page).to_have_url(re.compile(r"/admin/login"))

    check("Sign out ends the session", sign_out)

    browser.close()

width = max(len(n) for n, _, _ in results)
for name, ok, detail in results:
    print(f"{'PASS' if ok else 'FAIL'}  {name.ljust(width)}  {detail}")
relevant = [e for e in console_errors if "favicon" not in e]
if relevant:
    print("\nConsole errors:")
    for e in relevant[:10]:
        print("  ", e[:200])
sys.exit(0 if all(ok for _, ok, _ in results) else 1)
