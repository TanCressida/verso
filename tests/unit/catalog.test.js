import test from 'node:test';
import assert from 'node:assert/strict';
import { parseOpenLibrary, parseGoogleBooks, searchBooks } from '../../src/services/catalog.js';

const ol = { docs: [{ title: 'Le Fondateur', author_name: ['Giuliano da Empoli'], first_publish_year: 2024, isbn: ['2073134565', '9782073134561'], cover_i: 123, publisher: ['Gallimard'], number_of_pages_median: 318, language: ['fre'] }, { author_name: ['x'] }] };
const gb = { items: [{ volumeInfo: { title: 'Le Fondateur', authors: ['Giuliano da Empoli'], publishedDate: '2024-08-22', pageCount: 320, industryIdentifiers: [{ type: 'ISBN_13', identifier: '9782073134561' }], imageLinks: { thumbnail: 'http://books.google.com/books/content?id=x&printsec=frontcover&img=1&zoom=5&edge=curl' }, language: 'fr' } }, { volumeInfo: { title: 'Autre', authors: ['Z'] } }] };

test('Open Library : ISBN-13 valide, couverture, langue', () => {
  const r = parseOpenLibrary(ol);
  assert.equal(r.length, 1);
  assert.equal(r[0].isbn13, '9782073134561');
  assert.equal(r[0].lang, 'fr');
  assert.match(r[0].coverUrl, /id\/123-L\.jpg\?default=false$/);
});
test('Google Books : https, zoom, année', () => {
  const r = parseGoogleBooks(gb);
  assert.equal(r[0].publishedYear, 2024);
  assert.match(r[0].coverUrl, /^https:.*zoom=1$/);
  assert.ok(!r[0].coverUrl.includes('edge=curl'));
});
test('searchBooks : fusion par ISBN, résiste à une source en panne', async () => {
  const f = async (url) => url.includes('openlibrary') ? { ok: true, json: async () => ol } : { ok: true, json: async () => gb };
  const r = await searchBooks('fondateur empoli', { fetchImpl: f });
  assert.equal(r.length, 2);
  assert.equal(r[0].pageCount, 318);
  assert.ok(r[0].altCover);
  const down = async (url) => { if (url.includes('openlibrary')) throw new Error('réseau'); return { ok: true, json: async () => gb }; };
  assert.equal((await searchBooks('x', { fetchImpl: down })).length, 2);
  const none = async () => { throw new Error('réseau'); };
  assert.deepEqual(await searchBooks('x', { fetchImpl: none }), []);
  assert.deepEqual(await searchBooks('  '), []);
});

import { parseBnf, bnfPerson, bnfUrl } from '../../src/services/catalog.js';

const BNF_XML = `<srw:searchRetrieveResponse xmlns:srw="http://www.loc.gov/zing/srw/"><srw:records><srw:record><srw:recordData><oai_dc:dc xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:oai_dc="x">
<dc:title>Les robots, le Pape, l&apos;IA et nous / David Lisnard, Romain Marsily</dc:title>
<dc:creator>Lisnard, David (1969-....). Auteur du texte</dc:creator>
<dc:creator>Marsily, Romain. Auteur du texte</dc:creator>
<dc:publisher>Fayard (Paris)</dc:publisher>
<dc:date>2026</dc:date>
<dc:identifier>ISBN 9782213736822</dc:identifier>
<dc:format>1 vol. (124 p.) ; 19 cm</dc:format>
<dc:language>fre</dc:language>
</oai_dc:dc></srw:recordData></srw:record></srw:records></srw:searchRetrieveResponse>`;

test('parseBnf lit une notice Dublin Core', () => {
  const [b] = parseBnf(BNF_XML);
  assert.equal(b.title, "Les robots, le Pape, l'IA et nous");
  assert.deepEqual(b.authors, ['David Lisnard', 'Romain Marsily']);
  assert.equal(b.isbn13, '9782213736822');
  assert.equal(b.pageCount, 124);
  assert.equal(b.publisher, 'Fayard');
  assert.equal(b.publishedYear, 2026);
  assert.equal(b.lang, 'fr');
});

test('parseBnf tolère une réponse vide ou cassée', () => {
  assert.deepEqual(parseBnf(''), []);
  assert.deepEqual(parseBnf('<html>erreur</html>'), []);
});

test('bnfPerson et bnfUrl', () => {
  assert.equal(bnfPerson('Camus, Albert (1913-1960)'), 'Albert Camus');
  assert.match(bnfUrl('x', '9782213736822'), /bib\.isbn%20all%20%229782213736822%22/);
});

test('searchBooks ajoute la BnF et reste muet si elle échoue', async () => {
  const ok = async (url) => {
    if (url.includes('catalogue.bnf.fr')) return { ok: true, text: async () => BNF_XML };
    return { ok: true, json: async () => ({ docs: [], items: [] }) };
  };
  const r = await searchBooks('9782213736822', { fetchImpl: ok });
  assert.equal(r.length, 1);
  assert.equal(r[0].pageCount, 124);
  const ko = async (url) => { if (url.includes('bnf')) throw new TypeError('CORS'); return { ok: true, json: async () => ({ docs: [], items: [] }) }; };
  assert.deepEqual(await searchBooks('9782213736822', { fetchImpl: ko }), []);
});

import { cleanSynopsis, fetchSynopsis } from '../../src/services/catalog.js';

test('synopsis : nettoyage, Google Books, repli Open Library', async () => {
  assert.equal(cleanSynopsis('court'), undefined);
  assert.equal(cleanSynopsis('<p>Un texte assez long pour être gardé comme synopsis.</p><br>Suite &amp; fin du résumé.'), 'Un texte assez long pour être gardé comme synopsis.\n\nSuite & fin du résumé.');
  const gb = parseGoogleBooks({ items: [{ volumeInfo: { title: 'X', description: 'Un résumé suffisamment long pour être conservé tel quel.', industryIdentifiers: [] } }] });
  assert.match(gb[0].synopsis, /^Un résumé/);
  const f = async (url) => ({ ok: true, json: async () => (url.includes('/works/') ? { description: { value: 'Description Open Library assez longue pour passer le seuil.' } } : { items: [] }) });
  assert.match(await fetchSynopsis({ olKey: '/works/OL123W' }, { fetchImpl: f }), /^Description Open Library/);
  assert.equal(await fetchSynopsis({ olKey: '/pas/valide' }, { fetchImpl: f }), undefined);
});
