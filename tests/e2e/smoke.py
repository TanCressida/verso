"""Parcours complet sur un viewport iPhone (Chromium : WebKit indisponible ici). Usage : python3 tests/e2e/smoke.py [url] [dossier]"""
import sys, json, re
from playwright.sync_api import sync_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/'
OUT = sys.argv[2] if len(sys.argv) > 2 else '/tmp/shots'
errors = []
OL = {"docs": [{"title": "Le Fondateur", "author_name": ["Giuliano da Empoli"], "first_publish_year": 2024, "isbn": ["9782073134561"], "cover_i": 1, "publisher": ["Gallimard"], "number_of_pages_median": 318, "language": ["fre"]}]}
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 393, 'height': 852}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='fr-FR', timezone_id='Europe/Paris')
    ctx.route(re.compile(r'https://openlibrary\.org/.*'), lambda r: r.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps(OL)))
    ctx.route(re.compile(r'https://www\.googleapis\.com/.*'), lambda r: r.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body='{"items":[]}'))
    ctx.route(re.compile(r'https://covers\.openlibrary\.org/.*'), lambda r: r.fulfill(status=404, body=''))
    pg = ctx.new_page()
    pg.on('console', lambda m: m.type == 'error' and errors.append('console: ' + m.text))
    pg.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
    def shot(n):
        pg.wait_for_timeout(250); pg.screenshot(path=f'{OUT}/{n}.png', timeout=15000)
    pg.goto(URL); pg.wait_for_selector('h1')
    assert '#/bienvenue' in pg.url, pg.url
    shot('01-bienvenue')
    pg.click('button:has-text("Commencer")'); pg.wait_for_selector('text=Quel rythme')
    shot('02-rythme'); pg.click('button:has-text("Continuer")'); pg.wait_for_selector("text=Qu'aimes-tu lire")
    pg.click('text=Essai'); pg.click('text=Histoire'); shot('03-interets'); pg.click('button:has-text("Continuer")')
    pg.wait_for_selector('text=Quel livre ouvres-tu'); pg.click('button:has-text("Plus tard")')
    pg.wait_for_selector('text=Noter ma lecture'); shot('04-accueil-vide')
    # Ajout par recherche
    pg.goto(URL + '#/livres/ajout'); pg.wait_for_selector('input[type=search]')
    pg.fill('input[type=search]', 'fondateur empoli'); pg.click('text=Chercher')
    pg.wait_for_selector('text=Le Fondateur'); shot('05-recherche')
    pg.click('button.item:has-text("Le Fondateur")'); pg.wait_for_selector('text=Ajouter ce livre'); pg.wait_for_timeout(600)
    pg.click('.sheet button:has-text("Je le lis")'); shot('06-ajout-sheet'); pg.click('.sheet button:has-text("Ajouter"):not([aria-label])', timeout=5000)
    pg.wait_for_selector('h1:has-text("Le Fondateur")'); pg.wait_for_timeout(500); shot('07-fiche-livre')
    # Saisie d'une séance
    pg.goto(URL + '#/'); pg.wait_for_selector('text=Noter ma lecture'); pg.wait_for_timeout(400)
    pg.click('button.btn:has-text("Noter ma lecture")'); pg.wait_for_selector('.sheet'); pg.wait_for_timeout(600); shot('08-saisie')
    pg.fill('input[aria-label="Minutes lues"]', '25')
    pg.fill('input[inputmode=numeric][placeholder=Facultatif]', '142')
    pg.click('.sheet footer button'); pg.wait_for_selector('text=Séance enregistrée'); shot('09-saisie-ok')
    pg.wait_for_selector('.toast'); pg.wait_for_timeout(500); shot('10-accueil')
    # Citation
    pg.goto(URL + '#/citations'); pg.wait_for_selector('h1:has-text("Citations")')
    pg.click('button[aria-label="Ajouter une citation"]'); pg.wait_for_selector('.sheet textarea')
    pg.fill('.sheet textarea.serif', 'La France tourne dans son lit, cherchant une position qui lui fera le moins mal.')
    pg.fill('.sheet input[placeholder^="Ex. 142"]', '12')
    pg.select_option('.sheet select', index=1)
    pg.click('.sheet footer button'); pg.wait_for_selector('.toast'); pg.wait_for_timeout(500); shot('11-citations')
    # Mot
    pg.goto(URL + '#/mots'); pg.click('button[aria-label="Ajouter un mot"]'); pg.wait_for_selector('.sheet input')
    pg.fill('.sheet input[autofocus], .sheet input.input', 'épiphénomène'); pg.fill('.sheet textarea', 'Phénomène secondaire qui accompagne le principal.')
    pg.click('.sheet footer button'); pg.wait_for_selector('.toast'); pg.wait_for_timeout(500); shot('12-mots')
    pg.click('a.item:has-text("épiphénomène")'); pg.wait_for_selector('h1:has-text("épiphénomène")'); shot('13-mot')
    # Bilan, livres, réglages
    for name, h in [('bilan', 'Bilan'), ('livres', 'Livres'), ('reglages', 'Réglages'), ('reglages/rythme', 'Rythme'), ('reglages/apparence', 'Apparence'), ('reglages/livres', 'Livres'), ('reglages/ia', 'Intelligence'), ('reglages/donnees', 'Données')]:
        pg.goto(URL + '#/' + name); pg.wait_for_selector(f'h1:has-text("{h}")'); pg.wait_for_timeout(300); shot('20-' + name.replace('/', '-'))
    pg.goto(URL + '#/bilan'); pg.click('button:has-text("Année")'); pg.wait_for_timeout(300); shot('21-bilan-annee')
    print('ERREURS:', errors or 'aucune')
    b.close()
