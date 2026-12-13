"""Audit axe-core de chaque écran, en clair et en sombre. Usage : python3 tests/e2e/a11y.py [url]"""
import sys, json, re
from playwright.sync_api import sync_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/'
AXE = open('node_modules/axe-core/axe.min.js').read()
OL = {"docs": [{"title": "Le Fondateur", "author_name": ["Giuliano da Empoli"], "first_publish_year": 2024, "isbn": ["9782073134561"], "publisher": ["Gallimard"], "number_of_pages_median": 318}]}
SCREENS = ['', 'livres', 'livres/ajout', 'citations', 'mots', 'bilan', 'reglages', 'reglages/rythme', 'reglages/apparence', 'reglages/livres', 'reglages/ia', 'reglages/donnees', 'reglages/apropos']
total = 0
with sync_playwright() as p:
    b = p.chromium.launch()
    for scheme in ('light', 'dark'):
        ctx = b.new_context(viewport={'width': 393, 'height': 852}, color_scheme=scheme, locale='fr-FR')
        ctx.route(re.compile(r'https://openlibrary\.org/.*'), lambda r: r.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps(OL)))
        ctx.route(re.compile(r'https://(www\.googleapis|covers\.openlibrary)\.[a-z]+/.*'), lambda r: r.fulfill(status=404, body='', headers={'access-control-allow-origin': '*'}))
        pg = ctx.new_page()
        pg.goto(URL); pg.wait_for_selector('h1')
        for t in ['Commencer', 'Continuer', 'Continuer']: pg.click(f'button:has-text("{t}")'); pg.wait_for_timeout(200)
        pg.click('button:has-text("Plus tard")'); pg.wait_for_timeout(500)
        # un livre + une séance + une citation + un mot, pour auditer des écrans remplis
        pg.goto(URL + '#/livres/ajout'); pg.fill('input[type=search]', 'fondateur'); pg.click('button:has-text("Chercher")')
        pg.wait_for_selector('button.item'); pg.click('button.item'); pg.wait_for_selector('.sheet'); pg.wait_for_timeout(600)
        pg.click('.sheet >> text=Je le lis'); pg.click('.sheet .btn:has-text("Ajouter")'); pg.wait_for_selector('h1:has-text("Le Fondateur")')
        pg.goto(URL + '#/'); pg.wait_for_timeout(400); pg.click('button.btn:has-text("Noter ma lecture")'); pg.wait_for_selector('.sheet'); pg.wait_for_timeout(500)
        pg.click('.sheet footer button'); pg.wait_for_timeout(600)
        for s in SCREENS:
            pg.goto(URL + '#/' + s); pg.wait_for_timeout(450)
            pg.add_script_tag(content=AXE)
            r = pg.evaluate("axe.run(document, {runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa','best-practice']}})")
            for v in r['violations']:
                total += 1
                print(f"[{scheme}] /{s} {v['impact']} {v['id']}: {v['help']}")
                for n in v['nodes'][:3]: print('     ', n['target'], (n.get('failureSummary') or '').split('\n')[1][:140] if n.get('failureSummary') else '')
        ctx.close()
    b.close()
print('TOTAL violations:', total)
sys.exit(1 if total else 0)
