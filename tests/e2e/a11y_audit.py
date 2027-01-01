"""Accessibility audit (tasks.md 30): axe-core scans plus a keyboard-only cart and checkout pass.

axe-core is not a project dependency. Fetch it once into .preview (git-ignored):
    cd .preview; mkdir axe; cd axe; npm pack axe-core@4; tar -xzf axe-core-*.tgz
Then, with a production server on :3100:
    .venv\\Scripts\\python tests\\e2e\\a11y_audit.py
Read-only: it never places an order.
"""

import os
import re
from pathlib import Path

from playwright.sync_api import Page, expect, sync_playwright

expect.set_options(timeout=20_000)
BASE = os.environ.get("BASE_URL", "http://localhost:3100")
ROOT = Path(__file__).resolve().parents[2]
AXE = (ROOT / ".preview" / "axe" / "package" / "axe.min.js").read_text(encoding="utf-8")
PRODUCT = "/product/kromakeys-switch-and-keycap-puller"
TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]

results: list[tuple[str, bool, str]] = []


def check(name, fn):
    try:
        fn()
        results.append((name, True, ""))
    except Exception as e:  # noqa: BLE001
        results.append((name, False, str(e).splitlines()[0][:300]))


def axe(page: Page, label: str) -> None:
    page.evaluate(AXE)
    res = page.evaluate(
        "async (tags) => (await axe.run(document, { runOnly: { type: 'tag', values: tags } }))"
        ".violations.map(v => ({ id: v.id, impact: v.impact, n: v.nodes.length,"
        " target: v.nodes[0] && v.nodes[0].target.join(' ') }))",
        TAGS,
    )
    if res:
        detail = "; ".join(f"{v['id']} ({v['impact']}, {v['n']}x) {v['target']}" for v in res)
        raise AssertionError(f"{label}: {detail}")


def focus_visible(page: Page) -> bool:
    return page.evaluate(
        """() => { const el = document.activeElement; if (!el || el === document.body) return false;
        const s = getComputedStyle(el);
        return (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== 'none'; }"""
    )


def active(page: Page) -> str:
    return page.evaluate(
        """() => { const el = document.activeElement; if (!el) return '';
        return (el.getAttribute('aria-label') || el.id || el.getAttribute('name') || el.textContent || '').trim().slice(0, 60); }"""
    )


def tab_to(page: Page, pattern: str, limit: int = 150) -> None:
    rx = re.compile(pattern, re.I)
    for _ in range(limit):
        page.keyboard.press("Tab")
        if rx.search(active(page)):
            return
    raise AssertionError(f"Tab never reached {pattern!r}")


with sync_playwright() as p:
    browser = p.chromium.launch(channel="msedge", headless=True)

    # ---------------------------------------------------------------- axe scans
    pages = ["/", "/shop", "/category/switches", "/category/keycaps",
             "/product/kromakeys-midnight-chroma-pbt-cherry", PRODUCT, "/about",
             "/track-order", "/checkout", "/nope", "/admin/login"]
    for scheme in ("light", "dark"):
        ctx = browser.new_context(viewport={"width": 1280, "height": 900}, color_scheme=scheme)
        page = ctx.new_page()
        for path in pages:
            def scan(path=path, page=page, scheme=scheme):
                page.goto(BASE + path)
                page.wait_for_load_state("networkidle")
                axe(page, f"{path} ({scheme})")
            check(f"axe {scheme}: {path}", scan)

        def drawer_scan(page=page, scheme=scheme):
            page.goto(BASE + PRODUCT)
            page.get_by_role("button", name=re.compile("Add .*to cart")).click()
            expect(page.get_by_role("dialog", name=re.compile("Your cart"))).to_be_visible()
            page.wait_for_timeout(400)
            axe(page, f"cart drawer ({scheme})")
            page.goto(BASE + "/checkout")
            expect(page.get_by_label("Full name")).to_be_visible()
            axe(page, f"checkout with items ({scheme})")
            page.get_by_role("button", name=re.compile("Place order")).click()
            expect(page.locator("#checkout-error")).to_be_visible()
            axe(page, f"checkout with errors ({scheme})")
        check(f"axe {scheme}: cart drawer, filled checkout, checkout errors", drawer_scan)
        ctx.close()

    mobile = browser.new_context(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True)
    mpage = mobile.new_page()

    def mobile_scan():
        mpage.goto(BASE + "/")
        mpage.get_by_role("button", name=re.compile("menu", re.I)).click()
        expect(mpage.get_by_role("dialog")).to_be_visible()
        mpage.wait_for_timeout(400)
        axe(mpage, "mobile nav")
        mpage.keyboard.press("Escape")
        mpage.goto(BASE + "/checkout")
        axe(mpage, "mobile checkout")
    check("axe mobile: nav menu and checkout", mobile_scan)
    mobile.close()

    # ---------------------------------------------------------------- keyboard only
    ctx = browser.new_context(viewport={"width": 1280, "height": 900})
    page = ctx.new_page()
    unfocused: list[str] = []

    def kb_add_to_cart():
        page.goto(BASE + PRODUCT)
        page.keyboard.press("Tab")
        expect(page.get_by_text("Skip to content")).to_be_focused()
        page.keyboard.press("Enter")
        tab_to(page, r"add .*to cart")
        if not focus_visible(page):
            unfocused.append("Add to cart")
        page.keyboard.press("Enter")
        dialog = page.get_by_role("dialog", name=re.compile("Your cart"))
        expect(dialog).to_be_visible()
        page.wait_for_timeout(300)
        inside = page.evaluate("() => !!document.activeElement.closest('[role=dialog]')")
        assert inside, "focus did not move into the cart drawer"
    check("Keyboard: skip link, Tab to Add to cart, Enter opens drawer with focus inside", kb_add_to_cart)

    def kb_trap():
        for i in range(25):
            page.keyboard.press("Tab")
            inside = page.evaluate("() => !!document.activeElement.closest('[role=dialog]')")
            assert inside, f"focus left the drawer after {i + 1} Tabs"
            if not focus_visible(page):
                unfocused.append("drawer: " + active(page))
    check("Keyboard: focus stays trapped in the drawer", kb_trap)

    def kb_to_checkout():
        tab_to(page, r"check out", 25)
        page.keyboard.press("Enter")
        expect(page).to_have_url(f"{BASE}/checkout")
    check("Keyboard: Check out link from the drawer", kb_to_checkout)

    def kb_checkout():
        tab_to(page, r"^customerName$")
        page.keyboard.type("Keyboard Tester")
        page.keyboard.press("Tab")
        assert active(page) == "customerPhone", f"after name, focus is on {active(page)!r}"
        page.keyboard.type("123")
        page.keyboard.press("Tab")
        assert active(page) == "shippingAddress", f"after phone, focus is on {active(page)!r}"
        page.keyboard.type("House 1, Road 2, Dhanmondi, Dhaka")
        for name in ("customerName", "customerPhone", "shippingAddress"):
            page.focus(f"#{name}")
            if not focus_visible(page):
                unfocused.append(name)
        # Zone radios: Tab into the group, arrows move the selection.
        page.focus("#shippingAddress")
        page.keyboard.press("Tab")
        assert page.evaluate("() => document.activeElement.type") == "radio", "Tab after address is not the zone group"
        page.keyboard.press("ArrowDown")
        checked = page.evaluate("() => document.activeElement.checked")
        assert checked, "ArrowDown did not select a zone"
        tab_to(page, r"place order", 20)
        page.keyboard.press("Enter")
        err = page.locator("#customerPhone-error")
        expect(err).to_be_visible()
        expect(page.locator("#customerPhone")).to_have_attribute("aria-invalid", "true")
        desc = page.get_attribute("#customerPhone", "aria-describedby") or ""
        assert "customerPhone-error" in desc, "phone error is not linked with aria-describedby"
        focused = active(page)
        assert focused in ("customerPhone", "checkout-error"), f"focus after error is on {focused!r}"
    check("Keyboard: checkout fields in order, zone by arrows, Enter submits, error focused and linked", kb_checkout)

    def kb_focus_visible():
        assert not unfocused, f"no visible focus on: {unfocused[:5]}"
    check("Keyboard: every stop has a visible focus indicator", kb_focus_visible)

    def kb_track():
        page.goto(BASE + "/track-order")
        tab_to(page, r"^orderNumber$")
        page.keyboard.type("KK-2027-9999")
        page.keyboard.press("Tab")
        page.keyboard.type("01712345678")
        page.keyboard.press("Enter")
        expect(page.get_by_role("alert").filter(has_text=re.compile("couldn|find|match", re.I)).first).to_be_visible()
    check("Keyboard: track order by Enter, result announced", kb_track)
    ctx.close()
    browser.close()

width = max(len(n) for n, _, _ in results)
for name, ok, detail in results:
    print(f"{'PASS' if ok else 'FAIL'}  {name.ljust(width)}  {detail}")
failed = [r for r in results if not r[1]]
print(f"{len(results) - len(failed)}/{len(results)} passed")
raise SystemExit(1 if failed else 0)
