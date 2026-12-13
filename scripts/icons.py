"""Génère les icônes PNG et les écrans de lancement à partir des SVG de design/. Usage : python3 scripts/icons.py"""
from playwright.sync_api import sync_playwright
import pathlib
root = pathlib.Path(__file__).resolve().parent.parent
svg = (root / 'design/logo-final.svg').read_text()
launch = (root / 'design/logo-launch.svg').read_text()
SPLASH = [(1170, 2532, 390, 844, 3), (1179, 2556, 393, 852, 3), (1206, 2622, 402, 874, 3), (1284, 2778, 428, 926, 3), (1290, 2796, 430, 932, 3), (1320, 2868, 440, 956, 3)]
with sync_playwright() as p:
    b = p.chromium.launch()
    for size, name in [(1024, 'icon-1024'), (512, 'icon-512'), (192, 'icon-192'), (180, 'apple-touch-icon')]:
        pg = b.new_page(viewport={'width': size, 'height': size})
        pg.set_content(f"<body style='margin:0'><div style='width:{size}px;height:{size}px'>{svg.replace('width=\"1024\" height=\"1024\"', f'width=\"{size}\" height=\"{size}\"')}</div></body>")
        pg.screenshot(path=str(root / f'public/icons/{name}.png'))
    # icône masquable : ruban réduit dans la zone sûre (80 %)
    pg = b.new_page(viewport={'width': 512, 'height': 512})
    pg.set_content(f"<body style='margin:0;background:#0B0B0D'><div style='width:512px;height:512px;display:grid;place-items:center'><div style='width:410px;height:410px'>{svg.replace('width=\"1024\" height=\"1024\"', 'width=\"410\" height=\"410\"')}</div></div></body>")
    pg.screenshot(path=str(root / 'public/icons/icon-maskable-512.png'))
    for w, h, cw, ch, r in SPLASH:
        pg = b.new_page(viewport={'width': cw, 'height': ch}, device_scale_factor=r)
        rib = launch.replace('width="1024" height="1024"', 'width="180" height="180"')
        pg.set_content(f"<body style='margin:0;background:#0B0B0D;width:{cw}px;height:{ch}px;display:grid;place-items:center'>{rib}</body>")
        pg.screenshot(path=str(root / f'public/splash/splash-{w}x{h}.png'))
    b.close()
print('ok')
