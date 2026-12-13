// Recherche de livres et de couvertures. Appels directs depuis l'app (Open Library puis Google Books), jamais bloquants.
import { toIsbn13 } from '../lib/isbn.js';

const OL = 'https://openlibrary.org';
const GB = 'https://www.googleapis.com/books/v1/volumes';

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

export function parseOpenLibrary(json) {
  return (json.docs || []).map((d) => {
    const isbn13 = (d.isbn || []).map(toIsbn13).find(Boolean);
    const lang = (d.language || []).map((l) => LANG[l]).find(Boolean);
    return {
      source: 'ol', title: d.title, authors: d.author_name || [], isbn13: isbn13 || undefined, publishedYear: d.first_publish_year,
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
      publisher: v.publisher, pageCount: v.pageCount || undefined, lang: LANG[v.language] || v.language, coverUrl: thumb,
    };
  }).filter((x) => x.title);
}

export async function searchBooks(query, opts = {}) {
  const q = query.trim();
  if (!q) return [];
  const isbn = toIsbn13(q);
  const out = [];
  const tasks = [];
  const olQ = isbn ? `isbn=${isbn}` : `q=${encodeURIComponent(q)}`;
  tasks.push(getJson(`${OL}/search.json?${olQ}&limit=10&fields=title,author_name,first_publish_year,isbn,cover_i,publisher,number_of_pages_median,language`, opts).then(parseOpenLibrary).catch(() => []));
  tasks.push(getJson(`${GB}?q=${isbn ? 'isbn:' + isbn : encodeURIComponent(q)}&maxResults=10&printType=books`, opts).then(parseGoogleBooks).catch(() => []));
  const [a, b] = await Promise.all(tasks);
  const seen = new Set();
  // Fusion : on garde la notice la plus riche par ISBN ou titre+auteur
  for (const r of [...a, ...b]) {
    const k = r.isbn13 || `${r.title.toLowerCase()}|${(r.authors[0] || '').toLowerCase()}`;
    const ex = out.find((x) => (x.isbn13 && x.isbn13 === r.isbn13) || `${x.title.toLowerCase()}|${(x.authors[0] || '').toLowerCase()}` === k);
    if (ex) { for (const f of ['pageCount', 'publisher', 'isbn13', 'coverUrl', 'lang', 'publishedYear']) if (!ex[f] && r[f]) ex[f] = r[f]; ex.altCover = ex.altCover || (r.coverUrl !== ex.coverUrl ? r.coverUrl : undefined); continue; }
    if (!seen.has(k)) { seen.add(k); out.push({ ...r }); }
  }
  return out;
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
