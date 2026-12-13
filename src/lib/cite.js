// Formats de citation : APA 7, Chicago (notes), BibTeX. Le lieu d'édition n'est pas stocké.
import { foldKey } from './text.js';

function splitName(full) {
  const parts = String(full).trim().split(/\s+/);
  if (parts.length === 1) return { first: '', last: parts[0] };
  // particules françaises et anglaises : de, du, des, van, von, da, di, le, la
  let i = parts.length - 1;
  while (i > 1 && /^(de|du|des|d'|van|von|da|di|del|della|le|la)$/i.test(parts[i - 1])) i--;
  return { first: parts.slice(0, i).join(' '), last: parts.slice(i).join(' ') };
}
const initials = (first) => first.split(/[\s-]+/).filter(Boolean).map((p) => p[0].toUpperCase() + '.').join(' ');

function apaAuthors(authors) {
  const a = authors.map(splitName).map((n) => (n.first ? `${n.last}, ${initials(n.first)}` : n.last));
  if (a.length <= 1) return a[0] || '';
  if (a.length === 2) return `${a[0]} & ${a[1]}`;
  return `${a.slice(0, -1).join(', ')}, & ${a[a.length - 1]}`;
}

export function apa(book, page) {
  const au = apaAuthors(book.authors || []);
  const year = book.publishedYear ? `(${book.publishedYear})` : '(s. d.)';
  const parts = [au && `${au} ${year}.`, `*${book.title}*.`, book.publisher && `${book.publisher}.`].filter(Boolean);
  if (!au) parts.unshift(year + '.');
  return { reference: parts.join(' '), inText: inTextApa(book, page) };
}
function inTextApa(book, page) {
  const names = (book.authors || []).map((n) => splitName(n).last);
  const who = names.length === 0 ? book.title : names.length === 1 ? names[0] : names.length === 2 ? `${names[0]} & ${names[1]}` : `${names[0]} et al.`;
  const y = book.publishedYear || 's. d.';
  return `(${who}, ${y}${page ? `, p. ${page}` : ''})`;
}

export function chicago(book, page) {
  const au = (book.authors || []).join(', ').replace(/, ([^,]*)$/, ' et $1');
  const pub = [book.publisher, book.publishedYear].filter(Boolean).join(', ');
  const note = `${au ? au + ', ' : ''}*${book.title}*${pub ? ` (${pub})` : ''}${page ? `, ${page}` : ''}.`;
  const lastFirst = (book.authors || []).map((n, i) => { const s = splitName(n); return i === 0 && s.first ? `${s.last}, ${s.first}` : n; }).join(', ').replace(/, ([^,]*)$/, ' et $1');
  const bib = `${lastFirst ? lastFirst + '. ' : ''}*${book.title}*. ${[book.publisher, book.publishedYear].filter(Boolean).join(', ')}.`.replace(/\. \.$/, '.');
  return { note, bibliography: bib };
}

const BIB_ESC = { '&': '\\&', '%': '\\%', $: '\\$', '#': '\\#', _: '\\_', '{': '\\{', '}': '\\}', '~': '\\textasciitilde{}', '^': '\\textasciicircum{}', '\\': '\\textbackslash{}' };
const bibEsc = (s) => String(s).replace(/[&%$#_{}~^\\]/g, (c) => BIB_ESC[c]);

export function bibtexKey(book, taken = new Set()) {
  const last = foldKey((book.authors && book.authors[0] ? splitName(book.authors[0]).last : 'anon')).replace(/ /g, '');
  const first = foldKey(book.title).split(' ').find((w) => w.length > 2 && !['les', 'des', 'the', 'une', 'and'].includes(w)) || 'x';
  const base = `${last}${book.publishedYear || ''}${first}`;
  let key = base, i = 0;
  while (taken.has(key)) key = base + String.fromCharCode(97 + i++);
  return key;
}

const LANG = { fr: 'french', en: 'english', es: 'spanish', de: 'german', it: 'italian', pt: 'portuguese' };
export function bibtex(book, page, taken) {
  const key = bibtexKey(book, taken);
  const f = [];
  if (book.authors?.length) f.push(`  author = {${book.authors.map((n) => { const s = splitName(n); return bibEsc(s.first ? `${s.last}, ${s.first}` : s.last); }).join(' and ')}}`);
  f.push(`  title = {${bibEsc(book.title)}}`);
  if (book.publisher) f.push(`  publisher = {${bibEsc(book.publisher)}}`);
  if (book.publishedYear) f.push(`  year = {${book.publishedYear}}`);
  if (book.isbn13) f.push(`  isbn = {${book.isbn13}}`);
  const lang = LANG[String(book.lang || '').slice(0, 2)];
  if (lang) f.push(`  language = {${lang}}`);
  if (page) f.push(`  note = {p. ${bibEsc(page)}}`);
  return { key, text: `@book{${key},\n${f.join(',\n')}\n}` };
}
