import sys
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':1024,'height':1024})
    for n in sys.argv[1:]:
        svg=open(n).read()
        pg.set_content(f"<body style='margin:0;background:#888'><div style='width:1024px;height:1024px;border-radius:230px;overflow:hidden'>{svg}</div></body>")
        pg.screenshot(path=n.replace('.svg','.png'))
