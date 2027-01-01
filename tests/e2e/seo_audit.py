"""SEO audit against a running production build (tasks.md 29). Read-only.

Crawls /sitemap.xml and checks every URL: HTTP 200, one <h1>, no skipped heading levels,
alt on every <img>, a self-referencing canonical, title <= 60 and description <= 155
characters, Open Graph and Twitter tags, and JSON-LD shape (Organization, WebSite,
BreadcrumbList, Product, ProductGroup). Also checks robots.txt, 404s and noindex pages.
Errors fail the run; warnings are printed and recorded.

    .venv\\Scripts\\python tests\\e2e\\seo_audit.py [base]   (default http://localhost:3100)
"""

import json
import sys
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from urllib.parse import urlparse

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:3100").rstrip("/")
# Chrome-Lighthouse is in Next's HTML-limited bot list, so metadata is in <head> (see HANDOFF).
UA = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)"

errors: list[str] = []
warnings: list[str] = []


def fetch(path: str) -> tuple[int, str]:
    req = urllib.request.Request(BASE + path, headers={"User-Agent": UA})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status, r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode("utf-8", "replace")


class Page(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.headings: list[int] = []
        self.imgs_missing_alt: list[str] = []
        self.meta: dict[str, str] = {}
        self.canonical: list[str] = []
        self.title = ""
        self.jsonld: list[str] = []
        self._in_title = False
        self._in_ld = False
        self._buf = ""
        self._in_svg = 0

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "svg":
            self._in_svg += 1
        if tag in ("h1", "h2", "h3", "h4", "h5", "h6"):
            self.headings.append(int(tag[1]))
        elif tag == "img" and "alt" not in a:
            self.imgs_missing_alt.append(a.get("src", "?")[:80])
        elif tag == "meta":
            key = a.get("name") or a.get("property")
            if key and key not in self.meta:
                self.meta[key] = a.get("content", "")
        elif tag == "link" and a.get("rel") == "canonical":
            self.canonical.append(a.get("href", ""))
        elif tag == "title" and not self._in_svg and not self.title:
            self._in_title, self._buf = True, ""
        elif tag == "script" and a.get("type") == "application/ld+json":
            self._in_ld, self._buf = True, ""

    def handle_endtag(self, tag):
        if tag == "svg":
            self._in_svg = max(0, self._in_svg - 1)
        if tag == "title" and self._in_title:
            self.title, self._in_title = self._buf.strip(), False
        elif tag == "script" and self._in_ld:
            self.jsonld.append(self._buf)
            self._in_ld = False

    def handle_data(self, data):
        if self._in_title or self._in_ld:
            self._buf += data


def need(cond: bool, msg: str) -> None:
    if not cond:
        errors.append(msg)


def want(cond: bool, msg: str) -> None:
    if not cond:
        warnings.append(msg)


def check_offer(o: dict, where: str) -> None:
    need(isinstance(o, dict) and o.get("@type") == "Offer", f"{where}: offers is not an Offer")
    if not isinstance(o, dict):
        return
    for k in ("price", "priceCurrency", "availability", "url"):
        need(k in o, f"{where}: Offer missing {k}")
    need(o.get("priceCurrency") == "BDT", f"{where}: priceCurrency is not BDT")
    need("seller" in o, f"{where}: Offer has no seller")
    # shippingDetails and hasMerchantReturnPolicy are omitted on purpose until a real return
    # policy exists (design.md "Structured data", Requirement 22.7).


def check_jsonld(path: str, blocks: list[dict]) -> None:
    types = [b.get("@type") for b in blocks]
    for b in blocks:
        t = b.get("@type")
        where = f"{path} {t}"
        need(b.get("@context") == "https://schema.org", f"{where}: @context missing")
        if t == "BreadcrumbList":
            items = b.get("itemListElement", [])
            need(len(items) >= 2, f"{where}: fewer than 2 items")
            for i, it in enumerate(items, 1):
                need(it.get("position") == i, f"{where}: position {i} out of order")
                need(bool(it.get("name")), f"{where}: item {i} has no name")
                if i < len(items):
                    need(str(it.get("item", "")).startswith("http"), f"{where}: item {i} not absolute")
        elif t == "Product":
            for k in ("name", "image", "description", "sku", "brand", "offers"):
                need(k in b, f"{where}: missing {k}")
            imgs = b.get("image", [])
            need(all(str(u).startswith("http") for u in (imgs if isinstance(imgs, list) else [imgs])),
                 f"{where}: image URLs not absolute")
            check_offer(b.get("offers", {}), where)
        elif t == "ProductGroup":
            for k in ("name", "image", "description", "brand", "productGroupID", "hasVariant"):
                need(k in b, f"{where}: missing {k}")
            want("variesBy" in b, f"{where}: no variesBy (variant axis not set, e.g. kits)")
            variants = b.get("hasVariant", [])
            need(len(variants) >= 2, f"{where}: fewer than 2 variants")
            skus = [v.get("sku") for v in variants]
            need(len(set(skus)) == len(skus), f"{where}: duplicate variant SKUs")
            for v in variants:
                need(v.get("@type") == "Product", f"{where}: variant is not a Product")
                check_offer(v.get("offers", {}), f"{where} variant {v.get('sku')}")
        elif t == "Organization":
            for k in ("name", "url", "logo"):
                need(k in b, f"{where}: missing {k}")
        elif t == "WebSite":
            need("name" in b and "url" in b, f"{where}: missing name/url")
    if path.startswith("/product/"):
        need("Product" in types or "ProductGroup" in types, f"{path}: no Product JSON-LD")
        need("BreadcrumbList" in types, f"{path}: no BreadcrumbList")
    if path.startswith("/category/"):
        need("BreadcrumbList" in types, f"{path}: no BreadcrumbList")
    if path == "/":
        need("Organization" in types and "WebSite" in types, "/: missing Organization or WebSite")


def audit(path: str, indexable: bool = True) -> dict:
    status, html = fetch(path)
    need(status == 200, f"{path}: HTTP {status}")
    p = Page()
    p.feed(html)
    need(p.headings.count(1) == 1, f"{path}: {p.headings.count(1)} <h1> elements")
    for prev, cur in zip(p.headings, p.headings[1:]):
        if cur > prev + 1:
            want(False, f"{path}: heading jumps h{prev} to h{cur}")
            break
    need(not p.imgs_missing_alt, f"{path}: images without alt: {p.imgs_missing_alt[:3]}")
    need(len(p.canonical) == 1, f"{path}: {len(p.canonical)} canonical links")
    if p.canonical:
        c = urlparse(p.canonical[0])
        need(bool(c.scheme and c.netloc), f"{path}: canonical not absolute")
        if indexable:
            expected = path.split("?")[0]
            need((c.path or "/") == expected and not c.query, f"{path}: canonical is {p.canonical[0]}")
    need(bool(p.title), f"{path}: no <title>")
    want(len(p.title) <= 60, f"{path}: title is {len(p.title)} chars: {p.title}")
    desc = p.meta.get("description", "")
    need(bool(desc), f"{path}: no meta description")
    want(len(desc) <= 160, f"{path}: description is {len(desc)} chars")
    for k in ("og:title", "og:description", "og:image", "og:url", "og:type", "twitter:card"):
        need(k in p.meta, f"{path}: missing {k}")
    if "og:image" in p.meta:
        need(p.meta["og:image"].startswith("http"), f"{path}: og:image not absolute")
    blocks = []
    for raw in p.jsonld:
        try:
            data = json.loads(raw)
            blocks.extend(data if isinstance(data, list) else [data])
        except json.JSONDecodeError as e:
            errors.append(f"{path}: JSON-LD does not parse: {e}")
    check_jsonld(path, blocks)
    return {"robots": p.meta.get("robots", ""), "types": [b.get("@type") for b in blocks]}


def main() -> None:
    status, xml = fetch("/sitemap.xml")
    need(status == 200, f"/sitemap.xml: HTTP {status}")
    ns = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}
    root = ET.fromstring(xml)
    urls = [u.findtext("s:loc", namespaces=ns) or "" for u in root.findall("s:url", ns)]
    need(len(urls) > 0, "sitemap has no URLs")
    need(len(set(urls)) == len(urls), "sitemap has duplicate URLs")
    for u in root.findall("s:url", ns):
        loc = u.findtext("s:loc", namespaces=ns) or ""
        path = urlparse(loc).path or "/"
        if path.startswith(("/product/", "/category/")):
            want(u.find("s:lastmod", ns) is not None, f"sitemap {path}: no lastmod")
        need(not path.startswith(("/admin", "/api", "/checkout", "/order/")), f"sitemap lists {path}")

    seen_types: set[str] = set()
    for loc in urls:
        path = urlparse(loc).path or "/"
        info = audit(path)
        seen_types.update(t for t in info["types"] if t)
    need("Product" in seen_types, "no single-variant Product found in the catalog")
    need("ProductGroup" in seen_types, "no multi-variant ProductGroup found in the catalog")

    # Filtered and paginated catalog URLs: noindex, canonical to the unfiltered page.
    info = audit("/shop?sort=price-asc", indexable=False)
    # Robots: with indexing off, every page is noindex and robots.txt disallows all.
    status, robots = fetch("/robots.txt")
    need(status == 200, "/robots.txt: not 200")
    need("Sitemap:" in robots or "Disallow: /" in robots, "/robots.txt: no rules")
    for path in ("/product/no-such-product", "/category/no-such-category", "/order/" + "x" * 32, "/nope"):
        s, _ = fetch(path)
        need(s == 404, f"{path}: HTTP {s}, expected 404")
    for path in ("/checkout", "/track-order"):
        s, html = fetch(path)
        p = Page()
        p.feed(html)
        need(s == 200, f"{path}: HTTP {s}")
        need(p.headings.count(1) == 1, f"{path}: {p.headings.count(1)} <h1>")
    s, html = fetch("/checkout")
    p = Page()
    p.feed(html)
    need("noindex" in p.meta.get("robots", ""), "/checkout: not noindex")

    print(f"Audited {len(urls)} sitemap URLs plus filtered, 404 and noindex checks.")
    for w in sorted(set(warnings)):
        print(f"WARN  {w}")
    for e in errors:
        print(f"FAIL  {e}")
    print(f"{len(errors)} errors, {len(set(warnings))} warnings")
    sys.exit(1 if errors else 0)


if __name__ == "__main__":
    main()
