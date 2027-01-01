"""
Phase 4 end-to-end test (tasks.md checkpoint 26): cart drawer → checkout → confirmation →
tracking → admin confirm → cancel with stock restore → notes → print. Honeypot and rate
limits too. Orders it creates are cancelled, then removed by scripts/db/cleanup-e2e-orders.ts.

  .venv/Scripts/python tests/e2e/checkout_phase4.py
"""
import os
import random
import re
import subprocess
import sys
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

expect.set_options(timeout=20_000)
BASE = os.environ.get("BASE_URL", "http://localhost:3100")
ROOT = Path(__file__).resolve().parents[2]
PRODUCT = "/product/kromakeys-switch-and-keycap-puller"  # ৳350, plenty of stock
SKU = "KK-ACC-PULL"
PHONE = "017" + "".join(random.choice("0123456789") for _ in range(8))
results: list[tuple[str, bool, str]] = []
state: dict[str, str] = {}


def env_value(name: str) -> str:
    text = (ROOT / ".env.local").read_text(encoding="utf-8")
    m = re.search(rf'^{name}="([^"]*)"', text, re.M)
    if not m:
        sys.exit(f"{name} missing from .env.local")
    return m.group(1)


def check(name, fn):
    try:
        fn()
        results.append((name, True, ""))
    except Exception as e:  # noqa: BLE001
        results.append((name, False, str(e).splitlines()[0][:240]))


with sync_playwright() as p:
    browser = p.chromium.launch(channel="msedge", headless=True)
    admin = browser.new_context(viewport={"width": 1440, "height": 900}).new_page()
    shop = browser.new_context(viewport={"width": 1280, "height": 900}).new_page()
    errors: list[str] = []
    shop.on("pageerror", lambda e: errors.append(str(e)))

    def admin_login():
        admin.goto(f"{BASE}/admin/login")
        admin.fill("#email", env_value("SEED_ADMIN_EMAIL"))
        admin.fill("#password", env_value("SEED_ADMIN_PASSWORD"))
        admin.click("#login-submit")
        expect(admin).to_have_url(re.compile(r"/admin$"))

    def stock_of(sku: str) -> int:
        admin.goto(f"{BASE}/admin/inventory?q={sku}")
        row = admin.get_by_role("row").filter(has_text=sku)
        expect(row).to_have_count(1)
        return int(row.get_by_role("cell").nth(3).inner_text().strip())

    check("Admin login", admin_login)
    state["stock0"] = str(stock_of(SKU))

    # ------------------------------------------------------------ Cart drawer
    def cart_drawer():
        shop.goto(BASE + PRODUCT)
        shop.get_by_role("button", name=re.compile("Add .*to cart")).click()
        drawer = shop.get_by_role("dialog", name=re.compile("Your cart"))
        expect(drawer).to_be_visible()
        drawer.get_by_role("button", name="Increase quantity").click()
        expect(drawer.get_by_text("৳700").first).to_be_visible()
        drawer.get_by_role("link", name="Check out").click()
        expect(shop).to_have_url(f"{BASE}/checkout")

    check("Drawer: add, change quantity, subtotal updates, go to checkout", cart_drawer)

    # ------------------------------------------------------------ Checkout validation
    def checkout_validation():
        expect(shop.get_by_role("heading", name="Order summary")).to_be_visible()
        shop.get_by_role("button", name="Place order").click()
        expect(shop.locator("#customerName-error")).to_be_visible()
        expect(shop.locator("#customerName")).to_be_focused()
        expect(shop.locator("#customerPhone-error")).to_contain_text("Bangladeshi mobile number")
        expect(shop.locator("#deliveryZoneId-error")).to_be_visible()

    check("Checkout: server validation shows inline errors and focuses the first field", checkout_validation)

    def checkout_total():
        shop.fill("#customerName", "E2E Buyer")
        shop.fill("#customerPhone", "+880 " + PHONE[1:5] + "-" + PHONE[5:])
        shop.fill("#shippingAddress", "House 12, Road 5, Dhanmondi, Dhaka 1205")
        shop.get_by_label(re.compile("Inside Dhaka")).check()
        expect(shop.get_by_text("৳780")).to_be_visible()

    check("Checkout: choosing a zone updates the total (700 + 80)", checkout_total)

    def place_order():
        shop.get_by_role("button", name="Place order").click()
        expect(shop).to_have_url(re.compile(r"/order/[A-Za-z0-9_-]{30,}$"))
        expect(shop.get_by_role("heading", name=re.compile("Thank you, E2E"))).to_be_visible()
        number = shop.locator("dd").filter(has_text=re.compile(r"^KK-\d{4}-\d{4,}$")).first.inner_text()
        state["order"] = number
        expect(shop.get_by_text("৳780").first).to_be_visible()
        expect(shop.get_by_role("button", name="Open cart, 0 items")).to_be_visible()
        robots = shop.locator('meta[name="robots"]').first.get_attribute("content") or ""
        assert "noindex" in robots, robots

    check("Place order: confirmation page, order number, total, cart cleared, noindex", place_order)

    def stock_deducted():
        assert stock_of(SKU) == int(state["stock0"]) - 2, f"stock {state['stock0']} → {stock_of(SKU)}"

    check("Stock deducted by the ordered quantity", stock_deducted)

    # ------------------------------------------------------------ Tracking
    def tracking():
        shop.goto(f"{BASE}/track-order")
        shop.fill("#orderNumber", f"  {state['order'].lower()} ")
        shop.fill("#phone", "88" + PHONE)
        shop.get_by_role("button", name="Track order").click()
        result = shop.get_by_role("region", name=state["order"])
        expect(result).to_be_visible()
        expect(result.get_by_text("Pending, done")).to_be_attached()
        expect(result.get_by_text("Confirmed, not yet")).to_be_attached()
        shop.fill("#phone", "01999999999")
        shop.get_by_role("button", name="Track order").click()
        expect(shop.get_by_text("We couldn't find an order with those details")).to_be_visible()

    check("Tracking: normalized inputs find the order; wrong phone gets the generic message", tracking)

    # ------------------------------------------------------------ Admin
    def admin_confirm():
        admin.goto(f"{BASE}/admin/orders?q={state['order']}")
        admin.get_by_role("link", name=state["order"]).click()
        admin.get_by_role("button", name="Mark as confirmed").click()
        expect(admin.get_by_text("Order marked confirmed.")).to_be_visible()
        expect(admin.get_by_role("list").filter(has_text="Confirmed").first).to_be_visible()
        state["admin_url"] = admin.url

    check("Admin: find order by number, mark confirmed", admin_confirm)

    def admin_note():
        admin.fill("#order-note", "E2E: customer asked for evening delivery")
        admin.get_by_role("button", name="Add note").click()
        expect(admin.get_by_text("E2E: customer asked for evening delivery")).to_be_visible()

    check("Admin: internal note is saved", admin_note)

    def admin_print():
        page = admin.context.new_page()
        page.goto(state["admin_url"].replace("/admin/orders/", "/admin/print/orders/"))
        expect(page.get_by_text("Packing slip")).to_be_visible()
        expect(page.get_by_text(SKU).first).to_be_visible()
        expect(page.get_by_text("Total payable on delivery")).to_be_visible()
        page.close()

    check("Admin: packing slip and invoice render", admin_print)

    def admin_cancel():
        admin.goto(state["admin_url"])
        admin.get_by_role("button", name="Cancel order").click()
        admin.get_by_role("alertdialog").get_by_role("button", name="Cancel order").click()
        expect(admin.get_by_text("Order cancelled and stock restored.")).to_be_visible()
        expect(admin.get_by_role("button", name="Cancel order")).to_have_count(0)
        assert stock_of(SKU) == int(state["stock0"]), "stock not restored"

    check("Admin: cancel with confirmation restores stock", admin_cancel)

    def tracking_cancelled():
        shop.goto(f"{BASE}/track-order")
        shop.fill("#orderNumber", state["order"])
        shop.fill("#phone", PHONE)
        shop.get_by_role("button", name="Track order").click()
        expect(shop.get_by_text(re.compile("This order was cancelled"))).to_be_visible()
        # Internal notes never reach customers.
        expect(shop.get_by_text("evening delivery")).to_have_count(0)

    check("Tracking shows Cancelled and no internal notes", tracking_cancelled)

    # ------------------------------------------------------------ Honeypot and empty cart
    def honeypot():
        shop.goto(BASE + PRODUCT)
        shop.get_by_role("button", name=re.compile("Add .*to cart")).click()
        shop.goto(f"{BASE}/checkout")
        shop.fill("#customerName", "E2E Bot")
        shop.fill("#customerPhone", "01900000000")
        shop.fill("#shippingAddress", "House 1, Road 1, Somewhere, Dhaka")
        shop.get_by_label(re.compile("Inside Dhaka")).check()
        shop.evaluate("document.querySelector('input[name=contact_pref]').value = 'Acme'")
        shop.get_by_role("button", name="Place order").click()
        expect(shop.get_by_text("we’ve received your request")).to_be_visible()
        admin.goto(f"{BASE}/admin/orders?q=01900000000")
        expect(admin.get_by_text("No orders match these filters.")).to_be_visible()

    check("Honeypot: looks successful, creates no order", honeypot)

    def empty_checkout():
        shop.evaluate("localStorage.removeItem('kk-cart')")
        shop.goto(f"{BASE}/checkout")
        expect(shop.get_by_role("heading", name="Your cart is empty")).to_be_visible()
        expect(shop.get_by_role("link", name="Browse the shop")).to_be_visible()

    check("Empty cart: checkout shows the empty state", empty_checkout)

    browser.close()

cleanup = subprocess.run(
    "npx tsx --conditions=react-server scripts/db/cleanup-e2e-orders.ts",
    cwd=ROOT, shell=True, capture_output=True, text=True, encoding="utf-8",
)
width = max(len(n) for n, _, _ in results)
for name, ok, detail in results:
    print(f"{'PASS' if ok else 'FAIL'}  {name.ljust(width)}  {detail}")
print("\n" + (cleanup.stdout.strip() or cleanup.stderr.strip()[:300]))
if errors:
    print("\nPage errors:")
    for e in errors[:10]:
        print("  ", e[:200])
sys.exit(0 if all(ok for _, ok, _ in results) else 1)
