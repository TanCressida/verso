// Sauvegarde : JSON canonique (source de vérité), CSV, Markdown, ZIP sans compression, import à blanc, fusion.
import { run, getAll, STORE_NAMES } from './db.js';
import { SCHEMA_VERSION } from './db.js';
import { slug } from '../lib/text.js';
import { apa, bibtex } from '../lib/cite.js';

export const BACKUP_FORMAT = 'verso-backup';
const DATA_STORES = ['books', 'readings', 'sessions', 'quotes', 'words', 'wordTests', 'collections', 'interests', 'recommendations', 'aiLog', 'events', 'settings'];

/* ---------- JSON canonique et empreinte ---------- */
export function canonical(v) {
  if (Array.isArray(v)) return `[${v.map(canonical).join(',')}]`;
  if (v && typeof v === 'object') {
    return `{${Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${canonical(v[k])}`).join(',')}}`;
  }
  return JSON.stringify(v);
}
export async function sha256Hex(data) {
  const buf = typeof data === 'string' ? new TextEncoder().encode(data) : data;
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', buf));
  return [...h].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/* ---------- Lecture complète ---------- */
export async function readAll(db) {
  const data = {};
  for (const st of DATA_STORES) data[st] = await getAll(db, st);
  // Les réglages ne sortent jamais avec le jeton.
  data.settings = data.settings.map((s) => { const c = { ...s }; delete c.apiToken; return c; });
  return data;
}

export async function buildBackup(db, { appVersion = 'dev', deviceId = null, now = () => new Date().toISOString(), withMedia = true } = {}) {
  const data = await readAll(db);
  const mediaRows = withMedia ? await getAll(db, 'media') : [];
  const media = mediaRows.map(({ blob, ...m }) => ({ ...m, path: `media/${m.kind === 'cover' ? 'covers' : 'quotes'}/${m.id}.jpg` }));
  data.media = media;
  const counts = Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v.length]));
  const checksum = 'sha256:' + (await sha256Hex(canonical(data)));
  return { backup: { format: BACKUP_FORMAT, schemaVersion: SCHEMA_VERSION, appVersion, exportedAt: now(), deviceId, counts, checksum, data }, blobs: new Map(mediaRows.map((m) => [m.id, m.blob]).filter(([, b]) => b)) };
}

/* ---------- CSV ---------- */
const FORMULA = /^[=+\-@]/;
function csvCell(v) {
  if (v === null || v === undefined) return '';
  let s = Array.isArray(v) ? v.join(' ; ') : typeof v === 'object' ? JSON.stringify(v) : String(v);
  if (FORMULA.test(s)) s = "'" + s;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
export function toCsv(rows, columns) {
  const cols = columns || [...new Set(rows.flatMap((r) => Object.keys(r)))];
  return '﻿' + [cols.join(','), ...rows.map((r) => cols.map((c) => csvCell(r[c])).join(','))].join('\r\n') + '\r\n';
}

/* ---------- Markdown ---------- */
const yamlStr = (s) => (/^[\w .\-/]+$/.test(s) && !/^(true|false|null|yes|no|\d+)$/i.test(s) ? s : JSON.stringify(s));
const ymd = (iso) => (iso ? String(iso).slice(0, 10) : '');
export function bookMarkdown(book, { readings = [], sessions = [], quotes = [], words = [], collections = [] }) {
  const minutes = sessions.filter((s) => !s.deletedAt).reduce((a, s) => a + s.minutes, 0);
  const y = [
    '---',
    `verso_id: ${book.id}`,
    'verso_schema: 1',
    `title: ${yamlStr(book.title)}`,
    'authors:', ...(book.authors || []).map((a) => `  - ${yamlStr(a)}`),
    book.isbn13 ? `isbn13: ${book.isbn13}` : null,
    book.publisher ? `publisher: ${yamlStr(book.publisher)}` : null,
    book.editionLabel ? `edition: ${yamlStr(book.editionLabel)}` : null,
    `lang: ${book.lang || 'fr'}`,
    book.pageCount ? `pages: ${book.pageCount}` : null,
    `status: ${book.status}`,
    `owned: ${book.owned ? 'true' : 'false'}`,
    `minutes_total: ${minutes}`,
    'readings:',
    ...readings.map((r) => `  - { n: ${r.ordinal}${r.startedOn ? `, started: ${ymd(r.startedOn)}` : ''}${r.endedOn ? `, ended: ${ymd(r.endedOn)}` : ''}, state: ${r.state}${r.rating ? `, rating: ${r.rating}` : ''}${r.stoppedAtPage ? `, stopped_at_page: ${r.stoppedAtPage}` : ''}${r.abandonReason ? `, abandon_reason: ${r.abandonReason}` : ''} }`),
    collections.length ? 'collections:' : null, ...collections.map((c) => `  - ${yamlStr(c.name)}`),
    `created: ${ymd(book.createdAt)}`,
    `modified: ${ymd(book.updatedAt)}`,
    '---', '',
  ].filter((l) => l !== null);
  const out = [...y, `# ${book.title}`, ''];
  if (book.synopsis) out.push('## Synopsis', '', book.synopsis, '');
  const review = readings.map((r) => r.review).filter(Boolean);
  if (review.length) out.push('## Avis', '', ...review, '');
  const qs = quotes.filter((q) => !q.deletedAt);
  if (qs.length) {
    out.push('## Citations', '');
    for (const q of qs) {
      out.push(...q.text.split('\n').map((l) => `> ${l}`), '', `p. ${q.page || '?'} · ${q.lang}`);
      if (q.comment) out.push('', q.comment);
      out.push('');
    }
  }
  const ws = words.filter((w) => !w.deletedAt);
  if (ws.length) {
    out.push('## Mots', '');
    for (const w of ws) out.push(`- **${w.term}**${w.definition ? `. ${w.definitionOrigin === 'ai' ? '**Rédigé par IA** ' : ''}${w.definition}` : ''}`);
    out.push('');
  }
  return out.join('\n');
}

export function markdownFiles(data) {
  const files = new Map();
  const used = new Set();
  for (const b of data.books.filter((x) => !x.deletedAt)) {
    let name = `${slug(b.title)}-${b.id.slice(0, 4)}`;
    while (used.has(name)) name += 'x';
    used.add(name);
    const readings = data.readings.filter((r) => r.bookId === b.id && !r.deletedAt).sort((a, c) => a.ordinal - c.ordinal);
    const md = bookMarkdown(b, {
      readings,
      sessions: data.sessions.filter((s) => s.bookId === b.id),
      quotes: data.quotes.filter((q) => q.bookId === b.id),
      words: data.words.filter((w) => w.bookId === b.id),
      collections: data.collections.filter((c) => (c.bookIds || []).includes(b.id) && !c.deletedAt),
    });
    files.set(`markdown/Livres/${name}.md`, md);
  }
  const loose = data.words.filter((w) => !w.bookId && !w.deletedAt);
  if (loose.length) files.set('markdown/Mots.md', '# Mots\n\n' + loose.map((w) => `- **${w.term}**${w.definition ? `. ${w.definition}` : ''}`).join('\n') + '\n');
  return files;
}

export function bibFile(data) {
  const taken = new Set();
  return data.books.filter((b) => !b.deletedAt && (b.authors || []).length).map((b) => { const r = bibtex(b, null, taken); taken.add(r.key); return r.text; }).join('\n\n') + '\n';
}

/* ---------- ZIP, méthode 0 (stockage) ---------- */
const CRC_TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
export function crc32(bytes) { let c = 0xffffffff; for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }

export function zipStore(entries, date = new Date()) {
  const enc = new TextEncoder();
  const dosTime = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);
  const dosDate = ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  const locals = [], centrals = [];
  let offset = 0;
  for (const [name, content] of entries) {
    const nameB = enc.encode(name);
    const data = typeof content === 'string' ? enc.encode(content) : content;
    const crc = crc32(data);
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
    lh.setUint16(10, dosTime, true); lh.setUint16(12, dosDate, true); lh.setUint32(14, crc, true);
    lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, nameB.length, true); lh.setUint16(28, 0, true);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true);
    ch.setUint16(12, dosTime, true); ch.setUint16(14, dosDate, true); ch.setUint32(16, crc, true);
    ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, nameB.length, true);
    ch.setUint32(42, offset, true);
    locals.push(new Uint8Array(lh.buffer), nameB, data);
    centrals.push(new Uint8Array(ch.buffer), nameB);
    offset += 30 + nameB.length + data.length;
  }
  const cdSize = centrals.reduce((a, b) => a + b.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, entries.length, true); end.setUint16(10, entries.length, true);
  end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
  return new Blob([...locals, ...centrals, new Uint8Array(end.buffer)], { type: 'application/zip' });
}

/** Lecture d'un ZIP (méthodes 0 et 8 si DecompressionStream existe). Renvoie Map nom -> Uint8Array. */
export async function unzip(buffer) {
  const u8 = new Uint8Array(buffer);
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  let eocd = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('Archive ZIP invalide');
  const n = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  const dec = new TextDecoder();
  const out = new Map();
  for (let i = 0; i < n; i++) {
    if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('Archive ZIP corrompue');
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true);
    const nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true);
    const off = dv.getUint32(p + 42, true);
    const name = dec.decode(u8.subarray(p + 46, p + 46 + nl));
    const lnl = dv.getUint16(off + 26, true), lel = dv.getUint16(off + 28, true);
    const start = off + 30 + lnl + lel;
    let data = u8.subarray(start, start + csize);
    if (method === 8) {
      if (typeof DecompressionStream === 'undefined') throw new Error('Archive compressée non prise en charge');
      data = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    } else if (method !== 0) throw new Error('Méthode de compression inconnue');
    if (!name.endsWith('/')) out.set(name, data);
    p += 46 + nl + el + cl;
  }
  return out;
}

export async function buildZip(db, opts = {}) {
  const { backup, blobs } = await buildBackup(db, opts);
  const entries = [['LISEZMOI.txt', LISEZMOI(backup)], ['verso.json', JSON.stringify(backup, null, 2)]];
  for (const [p, md] of markdownFiles(backup.data)) entries.push([p, md]);
  const d = backup.data;
  entries.push(['csv/books.csv', toCsv(d.books)], ['csv/readings.csv', toCsv(d.readings)], ['csv/sessions.csv', toCsv(d.sessions)], ['csv/quotes.csv', toCsv(d.quotes)], ['csv/words.csv', toCsv(d.words)]);
  entries.push(['citations/references.bib', bibFile(d)]);
  for (const m of backup.data.media) { const b = blobs.get(m.id); if (b) entries.push([m.path, new Uint8Array(await b.arrayBuffer())]); }
  return { blob: zipStore(entries), backup };
}

const LISEZMOI = (b) => `Sauvegarde Verso du ${b.exportedAt.slice(0, 10)}

verso.json     La sauvegarde complète. C'est le seul fichier que Verso sait relire.
markdown/      Une note par livre, lisible dans Obsidian ou n'importe quel éditeur.
csv/           Tableaux à plat pour Excel, Numbers ou une base de données.
citations/     Références BibTeX pour Zotero ou LaTeX.
media/         Couvertures et photos de citations.

Pour restaurer : Verso, Réglages, Données, Importer une sauvegarde.
Livres : ${b.counts.books}, séances : ${b.counts.sessions}, citations : ${b.counts.quotes}, mots : ${b.counts.words}.
`;

export const exportName = (ext, d = new Date()) => {
  const p = (n) => String(n).padStart(2, '0');
  return `verso-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.${ext}`;
};

/* ---------- Import ---------- */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const ENUM = {
  books: { status: ['toread', 'reading', 'finished', 'abandoned'] },
  readings: { state: ['reading', 'paused', 'finished', 'abandoned'] },
};

export function validateRecord(store, r) {
  const errs = [];
  if (!r || typeof r !== 'object') return ['enregistrement invalide'];
  if (store !== 'settings' && store !== 'meta' && !UUID.test(r.id || '')) errs.push('id invalide');
  if (store === 'settings' && !r.id) errs.push('id manquant');
  for (const k of ['createdAt', 'updatedAt']) if (r[k] && !ISO.test(r[k])) errs.push(`${k} invalide`);
  if (r.deletedAt && !ISO.test(r.deletedAt)) errs.push('deletedAt invalide');
  for (const [k, vals] of Object.entries(ENUM[store] || {})) if (!vals.includes(r[k])) errs.push(`${k} hors liste`);
  if (store === 'sessions') {
    if (!Number.isInteger(r.minutes) || r.minutes < 1 || r.minutes > 600) errs.push('minutes hors bornes');
    if (!DAY.test(r.day || '')) errs.push('day invalide');
    if (r.pages !== undefined && (!Number.isInteger(r.pages) || r.pages < 1 || r.pages > 2000)) errs.push('pages hors bornes');
  }
  if (store === 'books' && (typeof r.title !== 'string' || !r.title.trim())) errs.push('titre manquant');
  if (store === 'quotes' && typeof r.text !== 'string') errs.push('texte manquant');
  return errs;
}

export async function parseBackup(json) {
  let b;
  try { b = typeof json === 'string' ? JSON.parse(json) : json; } catch { return { ok: false, error: 'Fichier illisible : ce n\'est pas un JSON valide.' }; }
  if (!b || b.format !== BACKUP_FORMAT) return { ok: false, error: 'Ce fichier n\'est pas une sauvegarde Verso.' };
  if (b.schemaVersion > SCHEMA_VERSION) return { ok: false, error: `Sauvegarde faite par une version plus récente de Verso (schéma ${b.schemaVersion}). Mets l'app à jour.` };
  if (!b.data || typeof b.data !== 'object') return { ok: false, error: 'Sauvegarde vide ou tronquée.' };
  const sum = 'sha256:' + (await sha256Hex(canonical(b.data)));
  if (b.checksum && b.checksum !== sum) return { ok: false, error: 'Empreinte incorrecte : le fichier a été modifié ou abîmé.' };
  const problems = [];
  const seen = new Set();
  for (const st of DATA_STORES.concat('media')) {
    for (const r of b.data[st] || []) {
      const e = st === 'media' ? [] : validateRecord(st, r);
      const key = `${st}:${r.id}`;
      if (seen.has(key)) e.push('id en double');
      seen.add(key);
      if (e.length) problems.push({ store: st, id: r && r.id, errors: e });
    }
  }
  if (problems.length) return { ok: false, error: `${problems.length} enregistrement(s) invalide(s).`, problems };
  const bookIds = new Set((b.data.books || []).map((x) => x.id));
  const orphans = [];
  for (const st of ['readings', 'sessions', 'quotes']) for (const r of b.data[st] || []) if (r.bookId && !bookIds.has(r.bookId)) orphans.push({ store: st, id: r.id });
  return { ok: true, backup: b, orphans };
}

/** Rapport à blanc : nouveaux, modifiés, identiques, plus anciens, doublons ISBN. */
export async function dryRun(db, backup) {
  const report = { stores: {}, isbnDuplicates: [] };
  const localBooks = await getAll(db, 'books');
  for (const st of DATA_STORES) {
    if (st === 'settings') continue;
    const local = new Map((await getAll(db, st)).map((r) => [r.id, r]));
    const c = { new: 0, newer: 0, same: 0, older: 0 };
    for (const r of backup.data[st] || []) {
      const l = local.get(r.id);
      if (!l) c.new++;
      else if (r.updatedAt > l.updatedAt || (r.deletedAt && !l.deletedAt && r.deletedAt > l.updatedAt)) c.newer++;
      else if (r.updatedAt < l.updatedAt) c.older++;
      else c.same++;
    }
    report.stores[st] = c;
  }
  const localIsbn = new Map(localBooks.filter((b) => b.isbn13 && !b.deletedAt).map((b) => [b.isbn13, b]));
  for (const b of backup.data.books || []) if (b.isbn13 && !b.deletedAt) { const l = localIsbn.get(b.isbn13); if (l && l.id !== b.id) report.isbnDuplicates.push({ isbn13: b.isbn13, title: b.title }); }
  return report;
}

/** Règle de fusion : updatedAt le plus récent gagne ; une suppression gagne si son deletedAt dépasse l'updatedAt adverse ; égalité = local. */
export function mergeRecord(local, incoming) {
  if (!local) return incoming;
  const delWins = (a, b) => a.deletedAt && a.deletedAt > b.updatedAt && !b.deletedAt;
  if (delWins(incoming, local)) return incoming;
  if (delWins(local, incoming)) return local;
  return incoming.updatedAt > local.updatedAt ? incoming : local;
}

export async function importMerge(db, backup, blobs = new Map()) {
  const names = DATA_STORES.filter((s) => s !== 'settings').concat('media');
  let changes = 0;
  await run(db, names, 'readwrite', async (s, w) => {
    for (const st of names) {
      const local = new Map((await w(s[st].getAll())).map((r) => [r.id, r]));
      const rows = st === 'media' ? backup.data.media || [] : backup.data[st] || [];
      for (const r of rows) {
        const l = local.get(r.id);
        const win = mergeRecord(l, r);
        if (win !== l) {
          const rec = st === 'media' ? { ...r, blob: blobs.get(r.id) || (l && l.blob) || null } : r;
          await w(s[st].put(rec));
          changes++;
        }
      }
    }
  });
  return changes;
}

export async function importReplace(db, backup, blobs = new Map()) {
  const names = DATA_STORES.concat('media');
  await run(db, names, 'readwrite', async (s, w) => {
    // Les images locales et les réglages propres à l'appareil (jeton, adresse du service, interrupteurs IA) survivent au remplacement.
    const oldMedia = new Map((await w(s.media.getAll())).map((m) => [m.id, m]));
    const oldSettings = await w(s.settings.get('main'));
    for (const st of names) await w(s[st].clear());
    for (const st of names) for (const r of (st === 'media' ? backup.data.media : backup.data[st]) || []) {
      if (st === 'media') await w(s[st].put({ ...r, blob: blobs.get(r.id) || (oldMedia.get(r.id) && oldMedia.get(r.id).blob) || null }));
      else if (st === 'settings' && oldSettings && r.id === 'main') await w(s[st].put({ ...r, apiToken: oldSettings.apiToken || '', apiBase: oldSettings.apiBase || '', ai: oldSettings.ai || r.ai }));
      else await w(s[st].put(r));
    }
    // Images absentes du fichier (export JSON sans médias) : on garde celles dont le livre ou la citation existe encore.
    const inBackup = new Set(((backup.data.media) || []).map((m) => m.id));
    const owners = new Set([...(backup.data.books || []), ...(backup.data.quotes || [])].map((o) => o.id));
    for (const [mid, m] of oldMedia) if (!inBackup.has(mid) && owners.has(m.ownerId) && m.blob) await w(s.media.put(m));
  });
}

/** Sauvegarde interne avant import ou migration : 2 conservées. */
export async function takeSnapshot(db, { now = () => new Date().toISOString(), id = () => crypto.randomUUID() } = {}) {
  const { backup } = await buildBackup(db, { now, withMedia: false });
  await run(db, 'snapshots', 'readwrite', async (s, w) => {
    await w(s.snapshots.put({ id: id(), at: now(), backup }));
    const all = (await w(s.snapshots.getAll())).sort((a, b) => (a.at < b.at ? 1 : -1));
    for (const old of all.slice(2)) await w(s.snapshots.delete(old.id));
  });
}
