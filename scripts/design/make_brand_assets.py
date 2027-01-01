from pathlib import Path
from playwright.sync_api import sync_playwright
FONTS = '<link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@700&family=JetBrains+Mono:wght@400&family=Inter:wght@400&display=block" rel="stylesheet">'
og = f"""<!doctype html><html><head>{FONTS}<style>
*{{margin:0;box-sizing:border-box}}body{{width:1200px;height:630px;background:#111318;color:#F8F7F4;font-family:Inter;display:flex;flex-direction:column;justify-content:space-between;padding:72px 80px}}
.top{{display:flex;justify-content:space-between;font:400 20px 'JetBrains Mono';color:#9CA3AF;border-bottom:1px solid #272A34;padding-bottom:22px}}
h1{{font:700 112px/0.95 'Space Grotesk';letter-spacing:-0.04em}}
p{{font-size:30px;color:#9CA3AF;margin-top:22px}}
.rule{{display:flex;gap:0;border-top:1px solid #272A34;font:400 20px 'JetBrains Mono'}}
.rule span{{padding:20px 28px 0 0;margin-right:28px;border-right:1px solid #272A34}}.rule span:last-child{{border:0}}
.dot{{display:inline-block;width:14px;height:14px;background:#6D28D9;border-radius:3px;margin-right:12px;vertical-align:middle}}
</style></head><body>
<div class="top"><span><i class="dot"></i>kromakeys</span><span>Bangladesh · BDT</span></div>
<div><h1>KromaKeys</h1><p>Keycaps, switches and accessories for mechanical keyboards.</p></div>
<div class="rule"><span>Sourced direct from the brands</span><span>Cash on delivery</span><span>Specs on every product</span></div>
</body></html>"""
logo = f"""<!doctype html><html><head>{FONTS}<style>*{{margin:0}}body{{width:512px;height:512px;background:#6D28D9;display:grid;place-items:center}}
.k{{width:360px;height:360px;border-radius:64px;background:#111318;box-shadow:inset 0 -18px 0 #0a0b0f;display:grid;place-items:center;font:700 230px/1 'Space Grotesk';color:#F8F7F4;letter-spacing:-0.04em;padding-bottom:18px;box-sizing:border-box}}</style></head>
<body><div class="k">K</div></body></html>"""
out = Path("public")
with sync_playwright() as p:
    b = p.chromium.launch(channel="msedge", headless=True)
    for name, html, w, h in [("og-default.png", og, 1200, 630), ("logo.png", logo, 512, 512)]:
        pg = b.new_page(viewport={"width": w, "height": h})
        pg.set_content(html); pg.wait_for_load_state("networkidle"); pg.evaluate("document.fonts.ready"); pg.wait_for_timeout(500)
        pg.screenshot(path=str(out / name)); pg.close()
    b.close()
print("ok")
