// Recherche de livres et de couvertures. Appels directs depuis l'app (Open Library puis Google Books), jamais bloquants.
import { toIsbn13 } from '../lib/isbn.js';

const OL = 'https://openlibrary.org';
const GB = 'https://www.googleapis.com/books/v1/volumes';
const BNF = 'https://catalogue.bnf.fr/api/SRU';

async function getJson(url, { fetchImpl = fetch, signal, timeout = 12000 } = {}) {
  const ctl = new AbortController();
  const to = setTimeout(() => ctl.abort(), timeout);
  signal && signal.addEventListener('abort', () => ctl.abort());
  try {
    const r = await fetchImpl(url, { signal: ctl.signal, headers: { Accept: 'application/json' } });
    if (!r.ok) throw Object.assign(new Error('HTTP ' + r.status), { status: r.status });
    return await r.json();
  } finally { clearTimeout(to); }
}

const LANG = { fre: 'fr', fra: 'fr', fr: 'fr', eng: 'en', en: 'en', spa: 'es', es: 'es', ger: 'de', deu: 'de', de: 'de', ita: 'it', it: 'it', por: 'pt', pt: 'pt' };

/** Texte de quatrième de couverture propre : sans balises, sans excès. */
export function cleanSynopsis(t) {
  if (typeof t !== 'string') return undefined;
  const s = t.replace(/<br\s*\/?>|<\/p>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  if (s.length < 40) return undefined;
  return s.length > 1500 ? s.slice(0, 1500).replace(/\s+\S*$/, '') + '.' : s;
}

export function parseOpenLibrary(json) {
  return (json.docs || []).map((d) => {
    const isbn13 = (d.isbn || []).map(toIsbn13).find(Boolean);
    const lang = (d.language || []).map((l) => LANG[l]).find(Boolean);
    return {
      source: 'ol', olKey: d.key, title: d.title, authors: d.author_name || [], isbn13: isbn13 || undefined, publishedYear: d.first_publish_year,
      publisher: (d.publisher || [])[0], pageCount: d.number_of_pages_median, lang: lang || undefined,
      coverUrl: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-L.jpg?default=false` : isbn13 ? `https://covers.openlibrary.org/b/isbn/${isbn13}-L.jpg?default=false` : undefined,
    };
  }).filter((x) => x.title);
}

export function parseGoogleBooks(json) {
  return (json.items || []).map((it) => {
    const v = it.volumeInfo || {};
    const ids = v.industryIdentifiers || [];
    const isbn13 = ids.map((i) => toIsbn13(i.identifier)).find(Boolean);
    let thumb = v.imageLinks && (v.imageLinks.thumbnail || v.imageLinks.smallThumbnail);
    if (thumb) thumb = thumb.replace(/^http:/, 'https:').replace('&edge=curl', '').replace(/zoom=\d/, 'zoom=1');
    return {
      source: 'gb', title: v.subtitle ? `${v.title}` : v.title, subtitle: v.subtitle, authors: v.authors || [], isbn13: isbn13 || undefined,
      publishedYear: v.publishedDate ? Number(String(v.publishedDate).slice(0, 4)) || undefined : undefined,
      publisher: v.publisher, pageCount: v.pageCount || undefined, lang: LANG[v.language] || v.language, coverUrl: thumb, synopsis: cleanSynopsis(v.description),
    };
  }).filter((x) => x.title);
}

const decodeXml = (t) => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const tagValues = (xml, tag) => [...xml.matchAll(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'g'))].map((m) => decodeXml(m[1]));

/** « Lisnard, David (1969-....). Auteur du texte » devient « David Lisnard ». */
export function bnfPerson(raw) {
  let n = raw.replace(/\(.*?\)/g, ' ').split(/\.\s+[A-ZÉ][^,]*$/)[0].replace(/\.$/, '').trim();
  const m = n.match(/^([^,]+),\s*(.+)$/);
  if (m) n = `${m[2].trim()} ${m[1].trim()}`;
  return n.replace(/\s+/g, ' ');
}

/** Réponse SRU de la BnF (Dublin Core) : le dépôt légal couvre les parutions françaises récentes. */
export function parseBnf(xml) {
  return String(xml || '').split(/<srw:record>/).slice(1).map((rec) => {
    const title = (tagValues(rec, 'dc:title')[0] || '').split(/\s+\/\s+/)[0].replace(/\s+:\s+.*$/, '').trim();
    const ids = tagValues(rec, 'dc:identifier').join(' ');
    const isbn13 = [...ids.matchAll(/\b(97[89][\d-]{10,14}|\d{9}[\dXx])\b/g)].map((m) => toIsbn13(m[1])).find(Boolean);
    const fmt = tagValues(rec, 'dc:format').join(' ');
    const pages = Number((fmt.match(/(\d{1,4})\s*(?:p\.|pages?)/) || [])[1]) || undefined;
    const authors = [...new Set(tagValues(rec, 'dc:creator').map(bnfPerson).filter(Boolean))];
    const year = Number((tagValues(rec, 'dc:date').join(' ').match(/\b(1[5-9]\d\d|20\d\d)\b/) || [])[1]) || undefined;
    const lang = LANG[tagValues(rec, 'dc:language')[0]];
    const publisher = (tagValues(rec, 'dc:publisher')[0] || '').replace(/\s*\(.*$/, '').trim() || undefined;
    return { source: 'bnf', title, authors, isbn13, publishedYear: year, publisher, pageCount: pages, lang, synopsis: cleanSynopsis(tagValues(rec, 'dc:description').join('\n')) };
  }).filter((x) => x.title);
}

async function getText(url, { fetchImpl = fetch, signal, timeout = 12000 } = {}) {
  const ctl = new AbortController();
  const to = setTimeout(() => ctl.abort(), timeout);
  signal && signal.addEventListener('abort', () => ctl.abort());
  try {
    const r = await fetchImpl(url, { signal: ctl.signal });
    if (!r.ok) throw Object.assign(new Error('HTTP ' + r.status), { status: r.status });
    return await r.text();
  } finally { clearTimeout(to); }
}

export function bnfUrl(q, isbn) {
  const cql = isbn ? `bib.isbn all "${isbn}"` : `bib.anywhere all "${q.replace(/"/g, ' ')}"`;
  return `${BNF}?version=1.2&operation=searchRetrieve&recordSchema=dublincore&maximumRecords=10&query=${encodeURIComponent(cql)}`;
}

export async function searchBooks(query, opts = {}) {
  const q = query.trim();
  if (!q) return [];
  const isbn = toIsbn13(q);
  const out = [];
  const tasks = [];
  const olQ = isbn ? `isbn=${isbn}` : `q=${encodeURIComponent(q)}`;
  tasks.push(getJson(`${OL}/search.json?${olQ}&limit=10&fields=key,title,author_name,first_publish_year,isbn,cover_i,publisher,number_of_pages_median,language`, opts).then(parseOpenLibrary).catch(() => []));
  tasks.push(getJson(`${GB}?q=${isbn ? 'isbn:' + isbn : encodeURIComponent(q)}&maxResults=10&printType=books`, opts).then(parseGoogleBooks).catch(() => []));
  tasks.push(getText(bnfUrl(q, isbn), opts).then(parseBnf).catch(() => []));
  const [a, b, c] = await Promise.all(tasks);
  const seen = new Set();
  // Fusion : on garde la notice la plus riche par ISBN ou titre+auteur
  for (const r of [...a, ...b, ...c]) {
    const k = r.isbn13 || `${r.title.toLowerCase()}|${(r.authors[0] || '').toLowerCase()}`;
    const ex = out.find((x) => (x.isbn13 && x.isbn13 === r.isbn13) || `${x.title.toLowerCase()}|${(x.authors[0] || '').toLowerCase()}` === k);
    if (ex) { for (const f of ['pageCount', 'publisher', 'isbn13', 'coverUrl', 'lang', 'publishedYear', 'synopsis', 'olKey']) if (!ex[f] && r[f]) ex[f] = r[f]; ex.altCover = ex.altCover || (r.coverUrl !== ex.coverUrl ? r.coverUrl : undefined); continue; }
    if (!seen.has(k)) { seen.add(k); out.push({ ...r }); }
  }
  return out;
}

/** Cherche le synopsis quand la recherche n'en a pas donné : fiche Open Library, puis Google Books par ISBN. */
export async function fetchSynopsis(r, opts = {}) {
  if (r.synopsis) return r.synopsis;
  if (r.olKey && /^\/works\/OL\d+W$/.test(r.olKey)) {
    try { const j = await getJson(`${OL}${r.olKey}.json`, opts); const d = typeof j.description === 'string' ? j.description : j.description && j.description.value; const s = cleanSynopsis(d); if (s) return s; } catch {}
  }
  if (r.isbn13) {
    try { const j = await getJson(`${GB}?q=isbn:${r.isbn13}&maxResults=3&printType=books`, opts); const s = parseGoogleBooks(j).map((x) => x.synopsis).find(Boolean); if (s) return s; } catch {}
  }
  return undefined;
}

/** Récupère une image et vérifie qu'elle ressemble à une vraie couverture. Renvoie {blob,w,h} ou null. */
export async function fetchCover(url, { fetchImpl = fetch, minW = 120, minH = 180 } = {}) {
  if (!url) return null;
  try {
    const r = await fetchImpl(url, { mode: 'cors' });
    if (!r.ok) return null;
    const blob = await r.blob();
    if (!/^image\//.test(blob.type) || blob.size < 1500) return null;
    const bmp = await createImageBitmap(blob);
    const ratio = bmp.width / bmp.height;
    const ok = bmp.width >= minW && bmp.height >= minH && ratio > 0.5 && ratio < 0.8;
    const w = bmp.width, h = bmp.height;
    bmp.close && bmp.close();
    return ok ? { blob, w, h } : null;
  } catch { return null; }
}

/** Vérifie qu'une URL d'image se charge (sans lire ses pixels). */
export function probeImage(url, timeout = 8000) {
  return new Promise((resolve) => {
    const img = new Image();
    const to = setTimeout(() => resolve(null), timeout);
    img.onload = () => { clearTimeout(to); resolve(img.naturalWidth >= 120 && img.naturalHeight >= 180 ? img : null); };
    img.onerror = () => { clearTimeout(to); resolve(null); };
    img.src = url;
  });
}

/** Redimensionne une image (File ou Blob) en JPEG, côté long limité. */
export async function resizeImage(file, { maxSide = 720, quality = 0.82 } = {}) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * k), h = Math.round(bmp.height * k);
  const cv = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
  cv.getContext('2d').drawImage(bmp, 0, 0, w, h);
  const blob = cv.convertToBlob ? await cv.convertToBlob({ type: 'image/jpeg', quality }) : await new Promise((res) => cv.toBlob(res, 'image/jpeg', quality));
  bmp.close && bmp.close();
  return { blob, w, h, canvas: cv };
}
