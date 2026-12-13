import test from 'node:test';
import assert from 'node:assert/strict';
import { isbn13Valid, isbn10Valid, toIsbn13 } from '../../src/lib/isbn.js';
import { foldKey, titleKey, slug } from '../../src/lib/text.js';
import { apa, chicago, bibtex, bibtexKey } from '../../src/lib/cite.js';

const fondateur = { title: 'Le Fondateur', authors: ['Giuliano da Empoli'], publisher: 'Gallimard', publishedYear: 2024, isbn13: '9782073134561', lang: 'fr' };

test('isbn', () => {
  assert.equal(isbn13Valid('9782073134561'), true);
  assert.equal(isbn13Valid('978-2-07-313456-1'), true);
  assert.equal(isbn13Valid('9782073134562'), false);
  assert.equal(isbn10Valid('0306406152'), true);
  assert.equal(toIsbn13('0306406152'), '9780306406157');
  assert.equal(toIsbn13('123'), null);
});

test('clés de texte', () => {
  assert.equal(foldKey('Œuvres Complètes'), 'oeuvres completes');
  assert.equal(titleKey("L'Étranger"), 'etranger');
  assert.equal(titleKey('Le Fondateur'), 'fondateur');
  assert.equal(slug('Le Fondateur : roman !'), 'le-fondateur-roman');
});

test('APA', () => {
  const r = apa(fondateur, '12');
  assert.equal(r.reference, 'da Empoli, G. (2024). *Le Fondateur*. Gallimard.');
  assert.equal(r.inText, '(da Empoli, 2024, p. 12)');
  assert.equal(apa({ title: 'X', authors: [] }, null).inText, '(X, s. d.)');
  assert.equal(apa({ title: 'X', authors: ['A B', 'C D', 'E F'], publishedYear: 2020 }).inText, '(B et al., 2020)');
});

test('Chicago', () => {
  const c = chicago({ ...fondateur, authors: ['Giuliano Da Empoli'] }, '12');
  assert.equal(c.note, 'Giuliano Da Empoli, *Le Fondateur* (Gallimard, 2024), 12.');
});

test('BibTeX : échappement et clé', () => {
  const b = bibtex({ title: 'Mots & Choses', authors: ['Michel Foucault'], publisher: 'Gallimard', publishedYear: 1966, lang: 'fr' }, '12');
  assert.match(b.text, /title = \{Mots \\& Choses\}/);
  assert.match(b.text, /language = \{french\}/);
  assert.equal(b.key, 'foucault1966mots');
  assert.equal(bibtexKey({ title: 'Mots', authors: ['Michel Foucault'], publishedYear: 1966 }, new Set(['foucault1966mots'])), 'foucault1966motsa');
});
