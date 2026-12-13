import test from 'node:test';
import assert from 'node:assert/strict';
import { IDBFactory } from 'fake-indexeddb';
import { openDb, STORE_NAMES, getAll } from '../../src/data/db.js';
import { createRepo } from '../../src/data/repo.js';

let clock = Date.parse('2026-12-13T21:00:00.000Z');
const now = () => new Date((clock += 1000)).toISOString();
let n = 0;
const id = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;

async function fresh() {
  const db = await openDb({ idb: new IDBFactory(), name: `t${++n}` });
  return createRepo(db, { now, id });
}

test('ouverture : tous les stores existent', async () => {
  const r = await fresh();
  for (const s of STORE_NAMES) assert.ok(r.db.objectStoreNames.contains(s), s);
});

test('save : id, createdAt, updatedAt, rev', async () => {
  const r = await fresh();
  const a = await r.save('books', { title: 'Le Fondateur', status: 'reading', titleKey: 'le fondateur' });
  assert.equal(a.rev, 1);
  assert.ok(a.id && a.createdAt && a.updatedAt);
  const b = await r.save('books', { ...a, status: 'finished' });
  assert.equal(b.rev, 2);
  assert.equal(b.createdAt, a.createdAt);
  assert.ok(b.updatedAt > a.updatedAt);
  assert.equal((await r.get('books', a.id)).status, 'finished');
});

test('softDelete en cascade, restore, listes sans supprimés', async () => {
  const r = await fresh();
  const bk = await r.save('books', { title: 'A', status: 'reading', titleKey: 'a' });
  const rd = await r.save('readings', { bookId: bk.id, ordinal: 1, state: 'reading' });
  const s1 = await r.save('sessions', { bookId: bk.id, readingId: rd.id, day: '2026-12-13', minutes: 20, at: now() });
  const q = await r.save('quotes', { bookId: bk.id, text: 'x', lang: 'fr', favorite: 0 });
  const other = await r.save('sessions', { bookId: null, day: '2026-12-13', minutes: 10, at: now() });
  await r.softDelete('books', bk.id);
  assert.equal((await r.list('books')).length, 0);
  assert.equal((await r.list('sessions')).length, 1);
  assert.equal((await r.list('quotes')).length, 0);
  assert.equal((await r.list('sessions', { withDeleted: true })).length, 2);
  assert.equal((await r.get('sessions', s1.id)).deletedWith, bk.id);
  await r.restore('books', bk.id);
  assert.equal((await r.list('books')).length, 1);
  assert.equal((await r.list('sessions')).length, 2);
  assert.equal((await r.list('quotes')).length, 1);
  assert.equal((await r.get('quotes', q.id)).deletedWith, undefined);
  assert.equal((await r.get('sessions', other.id)).deletedAt, null);
});

test('softDelete deux fois : sans effet', async () => {
  const r = await fresh();
  const bk = await r.save('books', { title: 'A', status: 'reading', titleKey: 'a' });
  assert.ok(await r.softDelete('books', bk.id));
  assert.equal(await r.softDelete('books', bk.id), null);
});

test('événements écrits à la création et à la suppression', async () => {
  const r = await fresh();
  const bk = await r.save('books', { title: 'A', status: 'reading', titleKey: 'a' });
  await r.softDelete('books', bk.id);
  const evs = await getAll(r.db, 'events');
  assert.deepEqual(evs.map((e) => e.type).sort(), ['books.created', 'books.deleted']);
});

test('purge : corbeille > 30 jours et médias orphelins', async () => {
  const r = await fresh();
  const bk = await r.save('books', { title: 'A', status: 'reading', titleKey: 'a' });
  const keep = await r.save('books', { title: 'B', status: 'reading', titleKey: 'b' });
  await r.save('media', { ownerKind: 'book', ownerId: bk.id, kind: 'cover', mime: 'image/jpeg', bytes: 1, sha256: 'x', blob: null }, { event: false });
  await r.save('media', { ownerKind: 'book', ownerId: keep.id, kind: 'cover', mime: 'image/jpeg', bytes: 1, sha256: 'y', blob: null }, { event: false });
  await r.softDelete('books', bk.id);
  assert.equal(await r.purge(clock + 10 * 86400000), 0);
  const removed = await r.purge(clock + 31 * 86400000);
  assert.ok(removed >= 2);
  assert.equal((await r.list('books', { withDeleted: true })).length, 1);
  assert.equal((await r.list('media')).length, 1);
});

test('écriture atomique : une erreur annule tout', async () => {
  const r = await fresh();
  await assert.rejects(() => r.save('words', { term: 'a', termKey: 'a', lang: 'fr', box: 0 }).then(() => r.save('words', { term: 'a', termKey: 'a', lang: 'fr', box: 0 })));
  assert.equal((await r.list('words')).length, 1);
});
