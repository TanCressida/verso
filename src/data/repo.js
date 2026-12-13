// Dépôt de données : écritures horodatées, suppression douce en cascade, journal d'événements, corbeille.
import { run, getAll, getOne, getAllByIndex } from './db.js';
import { uuid, nowIso } from '../lib/ids.js';

const TRASH_DAYS = 30;
const EVENT_MONTHS = 24;
const EVENT_MAX = 20000;

export function createRepo(db, { now = nowIso, id = uuid } = {}) {
  const live = (rows) => rows.filter((r) => !r.deletedAt);

  async function logEvent(stores, wrap, type, entityType, entityId, before) {
    const ev = { id: id(), at: now(), type, entityType, entityId };
    if (before) ev.before = before;
    await wrap(stores.events.put(ev));
  }

  /** Crée ou met à jour un enregistrement. Renvoie la version écrite. */
  async function save(store, record, { event = true } = {}) {
    return run(db, event ? [store, 'events'] : [store], 'readwrite', async (s, w) => {
      const prev = record.id ? await w(s[store].get(record.id)) : undefined;
      const t = now();
      const next = {
        ...record,
        id: record.id || id(),
        createdAt: prev ? prev.createdAt : record.createdAt || t,
        updatedAt: t,
        deletedAt: record.deletedAt ?? null,
        rev: (prev ? prev.rev : 0) + 1,
      };
      await w(s[store].put(next));
      if (event) await logEvent(s, w, `${store}.${prev ? 'updated' : 'created'}`, store, next.id);
      return next;
    });
  }

  const get = (store, key) => getOne(db, store, key);
  const list = async (store, { withDeleted = false } = {}) => {
    const rows = await getAll(db, store);
    return withDeleted ? rows : live(rows);
  };
  const listBy = async (store, index, query, { withDeleted = false } = {}) => {
    const rows = await getAllByIndex(db, store, index, query);
    return withDeleted ? rows : live(rows);
  };

  /** Suppression douce. Un livre entraîne ses lectures, séances et citations (deletedWith). */
  async function softDelete(store, key) {
    const names = store === 'books' ? ['books', 'readings', 'sessions', 'quotes', 'events'] : [store, 'events'];
    return run(db, names, 'readwrite', async (s, w) => {
      const rec = await w(s[store].get(key));
      if (!rec || rec.deletedAt) return null;
      const t = now();
      const touched = [];
      const mark = async (st, r, withId) => {
        const nr = { ...r, deletedAt: t, updatedAt: t, rev: r.rev + 1, ...(withId ? { deletedWith: key } : {}) };
        await w(s[st].put(nr));
        touched.push([st, r.id]);
      };
      await mark(store, rec, false);
      if (store === 'books') {
        for (const st of ['readings', 'sessions', 'quotes']) {
          const rows = (await w(s[st].getAll())).filter((r) => r.bookId === key);
          for (const r of rows) if (!r.deletedAt) await mark(st, r, true);
        }
      }
      await logEvent(s, w, `${store}.deleted`, store, key, { id: rec.id });
      return { store, id: key, at: t, touched };
    });
  }

  /** Annule une suppression douce (et sa cascade). */
  async function restore(store, key) {
    const names = store === 'books' ? ['books', 'readings', 'sessions', 'quotes', 'events'] : [store, 'events'];
    return run(db, names, 'readwrite', async (s, w) => {
      const rec = await w(s[store].get(key));
      if (!rec || !rec.deletedAt) return false;
      const t = now();
      await w(s[store].put({ ...rec, deletedAt: null, updatedAt: t, rev: rec.rev + 1 }));
      if (store === 'books') {
        for (const st of ['readings', 'sessions', 'quotes']) {
          const rows = (await w(s[st].getAll())).filter((r) => r.deletedWith === key && r.deletedAt);
          for (const r of rows) {
            const nr = { ...r, deletedAt: null, updatedAt: t, rev: r.rev + 1 };
            delete nr.deletedWith;
            await w(s[st].put(nr));
          }
        }
      }
      await logEvent(s, w, `${store}.restored`, store, key);
      return true;
    });
  }

  /** Purge physique : corbeille > 30 jours, médias orphelins, événements anciens. */
  async function purge(nowMs = Date.parse(now())) {
    const limit = nowMs - TRASH_DAYS * 86400000;
    const evLimit = new Date(nowMs); evLimit.setUTCMonth(evLimit.getUTCMonth() - EVENT_MONTHS);
    const names = ['books', 'readings', 'sessions', 'quotes', 'words', 'collections', 'recommendations', 'media', 'events'];
    return run(db, names, 'readwrite', async (s, w) => {
      let removed = 0;
      const alive = new Map();
      for (const st of names.slice(0, 8).filter((n) => n !== 'media')) {
        const rows = await w(s[st].getAll());
        for (const r of rows) {
          if (r.deletedAt && Date.parse(r.deletedAt) < limit) { await w(s[st].delete(r.id)); removed++; }
          else alive.set(`${st}:${r.id}`, true);
        }
      }
      const ownerStore = { book: 'books', cover: 'books', quote: 'quotes' };
      for (const m of await w(s.media.getAll())) {
        const st = ownerStore[m.ownerKind] || m.ownerKind;
        if (!alive.has(`${st}:${m.ownerId}`)) { await w(s.media.delete(m.id)); removed++; }
      }
      const evs = await w(s.events.getAll());
      evs.sort((a, b) => (a.at < b.at ? 1 : -1));
      for (let i = 0; i < evs.length; i++) {
        if (evs[i].at < evLimit.toISOString() || i >= EVENT_MAX) { await w(s.events.delete(evs[i].id)); removed++; }
      }
      return removed;
    });
  }

  async function trash() {
    const out = [];
    for (const st of ['books', 'quotes', 'words', 'sessions']) {
      for (const r of await getAll(db, st)) if (r.deletedAt && !r.deletedWith) out.push({ store: st, record: r });
    }
    return out.sort((a, b) => (a.record.deletedAt < b.record.deletedAt ? 1 : -1));
  }

  /** Suppression définitive (journal IA, jamais pour les contenus de l'utilisateur). */
  async function remove(store, key) { return run(db, store, 'readwrite', (s, w) => w(s[store].delete(key))); }
  return { save, get, list, listBy, softDelete, restore, purge, trash, remove, db };
}
