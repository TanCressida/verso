// État applicatif en mémoire (rechargé après chaque écriture) et actions métier.
import { openDb } from './data/db.js';
import { createRepo } from './data/repo.js';
import { DEFAULT_SETTINGS } from './data/defaults.js';
import { logicalDayTz, dayFromISO, dayToISO, weekStart } from './domain/time.js';
import { rhythmAt, validateMinutes, isDuplicate, dayIndex, goalUnit, derivePages, MAX_SESSION_PAGES } from './domain/rhythm.js';
import { titleKey, foldKey } from './lib/text.js';
import { toIsbn13 } from './lib/isbn.js';
import { nowIso } from './lib/ids.js';

export const app = {
  db: null, repo: null, ready: false,
  settings: structuredClone(DEFAULT_SETTINGS), meta: { id: 'main' },
  books: [], readings: [], sessions: [], quotes: [], words: [], collections: [], interests: [], recs: [], media: new Map(),
  tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
  error: null,
};

const listeners = new Set();
export const onChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = () => listeners.forEach((f) => { try { f(); } catch (e) { console.error(e); } });

export const today = () => logicalDayTz(Date.now(), app.tz);
export const todayIso = () => dayToISO(today());

export async function init({ idb } = {}) {
  app.db = await openDb({ idb, onVersionChange: () => { app.error = 'update'; emit(); } });
  app.repo = createRepo(app.db);
  const main = await app.repo.get('settings', 'main');
  if (!main) await app.repo.save('settings', { ...DEFAULT_SETTINGS }, { event: false });
  let meta = await app.repo.get('meta', 'main');
  if (!meta) meta = await app.repo.save('meta', { id: 'main', deviceId: crypto.randomUUID(), installedAt: nowIso(), lastBackupAt: null, changesSinceBackup: 0, storagePersisted: false }, { event: false });
  await reload();
  app.ready = true;
  app.repo.purge().catch(() => {});
  // Le journal IA garde le texte exact des envois : on ne le garde que le temps réglé.
  (async () => {
    const lim = new Date(Date.now() - (app.settings.aiLogDays || 180) * 86400000).toISOString();
    for (const l of await app.repo.list('aiLog', { withDeleted: true })) if (l.at < lim) await app.repo.remove('aiLog', l.id);
  })().catch(() => {});
  // Stockage persistant : redemandé à chaque ouverture tant qu'il n'est pas accordé (sans bloquer).
  try { if (navigator.storage && navigator.storage.persisted) navigator.storage.persisted().then((p) => (p ? null : navigator.storage.persist())).catch(() => {}); } catch {}
}

export async function reload() {
  const r = app.repo;
  const [settings, meta, books, readings, sessions, quotes, words, collections, interests, recs] = await Promise.all([
    r.get('settings', 'main'), r.get('meta', 'main'), r.list('books'), r.list('readings'), r.list('sessions'), r.list('quotes'), r.list('words'), r.list('collections'), r.list('interests'), r.list('recommendations'),
  ]);
  app.settings = { ...DEFAULT_SETTINGS, ...(settings || {}), ai: { ...DEFAULT_SETTINGS.ai, ...((settings || {}).ai || {}) }, reminder: { ...DEFAULT_SETTINGS.reminder, ...((settings || {}).reminder || {}) } };
  app.meta = meta || app.meta;
  Object.assign(app, { books, readings, sessions, quotes, words, collections, interests, recs });
  emit();
}

async function touchChanges(n = 1) {
  const meta = await app.repo.get('meta', 'main');
  await app.repo.save('meta', { ...meta, changesSinceBackup: (meta.changesSinceBackup || 0) + n }, { event: false });
}

/* ---------- Sélecteurs ---------- */
export const bookById = (id) => app.books.find((b) => b.id === id);
export const readingsOf = (bookId) => app.readings.filter((r) => r.bookId === bookId).sort((a, b) => a.ordinal - b.ordinal);
export const currentReading = (bookId) => { const rs = readingsOf(bookId); return rs[rs.length - 1] || null; };
export const sessionsOf = (bookId) => app.sessions.filter((s) => s.bookId === bookId).sort((a, b) => (a.at < b.at ? 1 : -1));
export const quotesOf = (bookId) => app.quotes.filter((q) => q.bookId === bookId).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
export const wordsOf = (bookId) => app.words.filter((w) => w.bookId === bookId);

export function bookStats(book) {
  const ss = sessionsOf(book.id);
  const rd = currentReading(book.id);
  const cur = rd ? ss.filter((s) => s.readingId === rd.id) : [];
  const minutes = ss.reduce((a, s) => a + s.minutes, 0);
  const lastPage = cur.filter((s) => Number.isFinite(s.pageTo)).sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : a.at < b.at ? 1 : -1)).map((s) => s.pageTo)[0] ?? null;
  const percent = book.pageCount && lastPage ? Math.min(100, Math.round((lastPage / book.pageCount) * 100)) : book.status === 'finished' ? 100 : 0;
  return { minutes, lastPage, percent, sessions: ss.length, reading: rd };
}
export const readingBooks = () => app.books.filter((b) => b.status === 'reading').sort((a, b) => lastActivity(b) - lastActivity(a));
export const lastActivity = (b) => { const s = sessionsOf(b.id)[0]; return s ? Date.parse(s.at) : Date.parse(b.updatedAt); };

/* ---------- Rythme ---------- */
export function rhythmSessions() { return app.sessions.map((s) => ({ ...s, day: dayFromISO(s.day) })); }
export function rhythm(t = today()) {
  return rhythmAt(rhythmSessions(), { goalHistory: app.settings.goalHistory, lightWeeks: app.settings.lightWeeks }, t);
}
export const minutesByDay = () => dayIndex(rhythmSessions());
export const valueByDay = (unit) => dayIndex(rhythmSessions(), unit);

/* ---------- Réglages ---------- */
export async function updateSettings(patch) {
  const cur = await app.repo.get('settings', 'main');
  await app.repo.save('settings', { ...cur, ...patch }, { event: false });
  await reload();
}
/** Objectif hebdomadaire. Par défaut : la semaine en cours, dans son unité. fromWeek et unit servent au changement d'unité. */
export async function setWeeklyGoal(weekly, { fromWeek, unit } = {}) {
  const w = fromWeek ?? weekStart(today());
  const hist = (app.settings.goalHistory || []).filter((g) => g.fromWeek !== w);
  hist.push({ fromWeek: w, weekly, unit: unit || goalUnit(app.settings.goalHistory, w) });
  await updateSettings({ goalHistory: hist });
}
/** Annule un changement d'objectif programmé (jamais l'entrée de la semaine en cours). */
export async function cancelGoalChange(fromWeek) {
  if (fromWeek <= weekStart(today())) return;
  await updateSettings({ goalHistory: (app.settings.goalHistory || []).filter((g) => g.fromWeek !== fromWeek) });
}
export async function toggleLightWeek() {
  const w = weekStart(today());
  const lw = new Set(app.settings.lightWeeks || []);
  lw.has(w) ? lw.delete(w) : lw.add(w);
  await updateSettings({ lightWeeks: [...lw] });
}

/* ---------- Livres ---------- */
export function newBookDraft(p = {}) {
  const isbn = p.isbn13 ? toIsbn13(p.isbn13) : null;
  return {
    title: (p.title || '').trim(), subtitle: p.subtitle || undefined, authors: (p.authors || []).map((a) => a.trim()).filter(Boolean),
    isbn13: isbn || undefined, publisher: p.publisher || undefined, publishedYear: p.publishedYear || undefined, lang: p.lang || 'fr',
    pageCount: p.pageCount || undefined, format: p.format || app.settings.defaultSupport, status: p.status || 'toread', owned: p.owned ? 1 : 0,
    location: p.location || undefined, coverSource: p.coverSource || 'typo', coverUrl: p.coverUrl || undefined, coverColor: p.coverColor, coverTint: p.coverTint,
    coverStatus: p.coverStatus || 'none', notes: p.notes || undefined, synopsis: p.synopsis || undefined, titleKey: titleKey(p.title || ''),
  };
}
export function findDuplicate(draft) {
  if (draft.isbn13) { const d = app.books.find((b) => b.isbn13 === draft.isbn13 && b.id !== draft.id); if (d) return d; }
  return app.books.find((b) => b.id !== draft.id && b.titleKey === draft.titleKey && foldKey((b.authors || [])[0]) === foldKey((draft.authors || [])[0])) || null;
}
export async function saveBook(draft, { cover } = {}) {
  if (!draft.title) throw new Error('Titre manquant');
  // Une fiche en mémoire peut être périmée : la couverture ne se change que par setCover, on garde donc celle du stockage.
  const fresh = draft.id ? await app.repo.get('books', draft.id) : null;
  const keep = fresh ? { coverMediaId: fresh.coverMediaId, coverSource: fresh.coverSource, coverStatus: fresh.coverStatus } : {};
  const book = await app.repo.save('books', { ...draft, ...keep, titleKey: titleKey(draft.title) });
  if (cover) await setCover(book.id, cover);
  if (book.status === 'reading' && !currentReading(book.id)) await app.repo.save('readings', { bookId: book.id, ordinal: 1, state: 'reading', startedOn: todayIso(), format: book.format });
  await touchChanges(); await reload();
  return book;
}
export async function setCover(bookId, { blob, mime = 'image/jpeg', w, h, source = 'photo', sha256 }) {
  const old = (await app.repo.listBy('media', 'owner', ['book', bookId])).filter((m) => m.kind === 'cover');
  for (const m of old) await app.repo.softDelete('media', m.id).catch(() => {});
  const m = await app.repo.save('media', { kind: 'cover', ownerKind: 'book', ownerId: bookId, mime, w, h, bytes: blob.size, sha256: sha256 || String(blob.size), blob }, { event: false });
  const b = await app.repo.get('books', bookId);
  await app.repo.save('books', { ...b, coverMediaId: m.id, coverSource: source, coverStatus: 'ok' });
  media.delete(bookId);
  await reload();
}
const media = new Map();
export async function coverUrl(book) {
  if (!book) return null;
  if (media.has(book.id)) return media.get(book.id);
  let url = null;
  if (book.coverMediaId) {
    const m = await app.repo.get('media', book.coverMediaId);
    if (m && m.blob && !m.deletedAt) url = URL.createObjectURL(m.blob);
  }
  if (!url && book.coverUrl) url = book.coverUrl;
  media.set(book.id, url);
  return url;
}
export function dropCoverCache() { for (const u of media.values()) if (u && u.startsWith('blob:')) URL.revokeObjectURL(u); media.clear(); }

export async function setStatus(bookId, status, extra = {}) {
  const b = bookById(bookId);
  await app.repo.save('books', { ...b, status });
  const rd = currentReading(bookId);
  if (status === 'reading') {
    if (!rd || ['finished', 'abandoned'].includes(rd.state)) await app.repo.save('readings', { bookId, ordinal: (rd ? rd.ordinal : 0) + 1, state: 'reading', startedOn: todayIso(), format: b.format });
    else await app.repo.save('readings', { ...rd, state: 'reading' });
  } else if (rd && (status === 'finished' || status === 'abandoned')) {
    await app.repo.save('readings', { ...rd, state: status, endedOn: todayIso(), ...extra });
  }
  await touchChanges(); await reload();
}
export async function finishBook(bookId, { rating, review } = {}) {
  await setStatus(bookId, 'finished', { rating: rating || undefined, review: review || undefined });
}
export async function abandonBook(bookId, { page, reason }) {
  await setStatus(bookId, 'abandoned', { stoppedAtPage: page || undefined, abandonReason: reason || undefined });
}
export async function deleteBook(id) { const r = await app.repo.softDelete('books', id); await touchChanges(); await reload(); return r; }
export async function undoDelete(store, id) { await app.repo.restore(store, id); await reload(); }

/* ---------- Séances ---------- */
let sessionLock = Promise.resolve();
export function addSession(args) {
  const run = sessionLock.then(() => addSessionNow(args));
  sessionLock = run.catch(() => {});
  return run;
}
async function addSessionNow({ bookId = null, minutes, pageTo, pages, day, support, mood, at }) {
  const v = validateMinutes(minutes);
  if (!v.ok) throw Object.assign(new Error('Minutes invalides'), { code: v.reason });
  const when = at || nowIso();
  const dayIso = day || dayToISO(logicalDayTz(Date.parse(when), app.tz));
  const cand = { minutes, bookId };
  if (isDuplicate(app.sessions.map((s) => ({ ...s, createdAt: Date.parse(s.createdAt) })), cand, Date.now())) throw Object.assign(new Error('Doublon'), { code: 'duplicate' });
  let readingId = null;
  if (bookId) {
    const b = bookById(bookId);
    if (b && b.status !== 'reading') await setStatus(bookId, 'reading');
    readingId = currentReading(bookId)?.id || null;
  }
  // Pages lues : saisies, sinon déduites de la page atteinte et de la précédente. Jamais inventées.
  let pagesRead = Number.isInteger(pages) && pages >= 1 && pages <= MAX_SESSION_PAGES ? pages : null;
  if (pagesRead === null && bookId && Number.isInteger(pageTo)) { const b = bookById(bookId); pagesRead = b ? derivePages(pageTo, bookStats(b).lastPage) : null; }
  const sess = await app.repo.save('sessions', {
    bookId, readingId, at: when, day: dayIso, tz: app.tz, minutes, pageTo: Number.isFinite(pageTo) ? pageTo : undefined, pages: pagesRead ?? undefined,
    format: support || app.settings.defaultSupport, mood: mood || undefined, backfilled: dayIso !== dayToISO(today()),
  });
  await touchChanges(); await reload();
  return sess;
}
export async function deleteSession(id) { const r = await app.repo.softDelete('sessions', id); await touchChanges(); await reload(); return r; }

/* ---------- Citations, mots ---------- */
export async function saveQuote(q) {
  const out = await app.repo.save('quotes', { favorite: 0, lang: 'fr', sourceKind: 'typed', ...q, searchKey: foldKey(`${q.text} ${q.comment || ''}`) , pageNum: Number.parseInt(q.page, 10) || undefined });
  await touchChanges(); await reload(); return out;
}
export async function deleteQuote(id) { const r = await app.repo.softDelete('quotes', id); await touchChanges(); await reload(); return r; }
export async function saveWord(w) {
  const lang = w.lang || 'fr', termKey = foldKey(w.term);
  // L'index [lang, termKey] inclut les mots supprimés : un mot supprimé puis ressaisi reprend sa fiche.
  const same = (await app.repo.listBy('words', 'langTerm', [lang, termKey], { withDeleted: true })).find((x) => x.id !== w.id);
  if (same && !same.deletedAt) throw Object.assign(new Error('Mot déjà noté'), { code: 'duplicate', existingId: same.id });
  const base = same ? { ...same, deletedAt: null, deletedWith: undefined } : { box: 0, definitionOrigin: 'user' };
  const out = await app.repo.save('words', { ...base, lang, ...w, id: w.id || (same && same.id), termKey });
  await touchChanges(); await reload(); return out;
}
export async function deleteWord(id) { const r = await app.repo.softDelete('words', id); await touchChanges(); await reload(); return r; }

export async function setInterests(labels) {
  const cur = await app.repo.list('interests');
  for (const i of cur) if (!labels.includes(i.label)) await app.repo.softDelete('interests', i.id);
  for (const l of labels) if (!cur.find((i) => i.label === l)) await app.repo.save('interests', { label: l });
  await reload();
}

export async function markBackedUp() {
  const meta = await app.repo.get('meta', 'main');
  await app.repo.save('meta', { ...meta, lastBackupAt: nowIso(), changesSinceBackup: 0 }, { event: false });
  await reload();
}
