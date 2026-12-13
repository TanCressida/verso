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
