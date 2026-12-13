import test from 'node:test';
import assert from 'node:assert/strict';
import { IDBFactory } from 'fake-indexeddb';
import { openDb } from '../../src/data/db.js';
import { createRepo } from '../../src/data/repo.js';
import { buildBackup, parseBackup, canonical, toCsv, zipStore, unzip, crc32, mergeRecord, importMerge, importReplace, dryRun, markdownFiles, buildZip, takeSnapshot, readAll } from '../../src/data/backup.js';

let clock = Date.parse('2026-12-13T21:00:00.000Z');
const now = () => new Date((clock += 1000)).toISOString();
let n = 0;
const id = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;
const mk = async () => createRepo(await openDb({ idb: new IDBFactory(), name: `b${++n}` }), { now, id });

async function seed(r) {
  const b = await r.save('books', { title: 'Le Fondateur', authors: ['Giuliano da Empoli'], isbn13: '9782073134561', status: 'reading', titleKey: 'fondateur', lang: 'fr', owned: 1 });
  const rd = await r.save('readings', { bookId: b.id, ordinal: 1, state: 'reading', startedOn: '2026-12-01' });
  await r.save('sessions', { bookId: b.id, readingId: rd.id, day: '2026-12-13', minutes: 25, at: now() });
  await r.save('quotes', { bookId: b.id, text: 'La France tourne dans son lit.\nSecond vers.', page: '12', lang: 'fr', comment: '=SOMME(A1)', favorite: 0 });
  await r.save('words', { bookId: b.id, term: 'épiphénomène', termKey: 'epiphenomene', lang: 'fr', definition: 'Phénomène secondaire.', definitionOrigin: 'ai', box: 0 });
  await r.save('settings', { id: 'main', weeklyGoal: 210, apiToken: 'secret' }, { event: false });
  return b;
}

test('canonical : clés triées, undefined ignoré', () => {
  assert.equal(canonical({ b: 1, a: [2, { d: undefined, c: 3 }] }), '{"a":[2,{"c":3}],"b":1}');
});

test('crc32 connu', () => { assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926); });

test('CSV : BOM, guillemets, formules neutralisées', () => {
  const c = toCsv([{ a: 'x,y', b: '=1+1', c: 'dit "oui"', d: ['u', 'v'] }], ['a', 'b', 'c', 'd']);
  assert.equal(c, '﻿a,b,c,d\r\n"x,y",\'=1+1,"dit ""oui""",u ; v\r\n');
});

test('ZIP : aller-retour', async () => {
  const blob = zipStore([['a.txt', 'é bonjour'], ['d/b.bin', new Uint8Array([1, 2, 3])]]);
  const out = await unzip(await blob.arrayBuffer());
  assert.equal(new TextDecoder().decode(out.get('a.txt')), 'é bonjour');
  assert.deepEqual([...out.get('d/b.bin')], [1, 2, 3]);
});

test('sauvegarde : jeton exclu, empreinte valide, aller-retour identique', async () => {
  const r = await mk(); await seed(r);
  const { backup } = await buildBackup(r.db, { now });
  assert.ok(!JSON.stringify(backup).includes('secret'));
  const parsed = await parseBackup(JSON.stringify(backup));
  assert.equal(parsed.ok, true);
  const r2 = await mk();
  await importReplace(r2.db, parsed.backup);
  const { backup: again } = await buildBackup(r2.db, { now });
  assert.equal(again.checksum, backup.checksum);
});

test('import : fichier modifié, schéma trop récent, faux format', async () => {
  const r = await mk(); await seed(r);
  const { backup } = await buildBackup(r.db, { now });
  const tampered = structuredClone(backup); tampered.data.books[0].title = 'Autre';
  assert.match((await parseBackup(tampered)).error, /Empreinte/);
  assert.match((await parseBackup({ ...backup, schemaVersion: 99 })).error, /plus récente/);
  assert.match((await parseBackup('{}')).error, /pas une sauvegarde/);
  assert.match((await parseBackup('pas du json')).error, /illisible/);
  const bad = structuredClone(backup); bad.data.sessions[0].minutes = 9999; delete bad.checksum;
  assert.equal((await parseBackup(bad)).ok, false);
});

test('fusion : deux fois le même fichier = 0 modification', async () => {
  const r = await mk(); await seed(r);
  const { backup } = await buildBackup(r.db, { now });
  const r2 = await mk();
  assert.ok((await importMerge(r2.db, backup)) > 0);
  assert.equal(await importMerge(r2.db, backup), 0);
});

test('mergeRecord : plus récent gagne, suppression, égalité = local', () => {
  const a = { id: 'x', updatedAt: '2026-01-01T00:00:00.000Z', deletedAt: null, v: 'local' };
  const b = { id: 'x', updatedAt: '2026-01-02T00:00:00.000Z', deletedAt: null, v: 'incoming' };
  assert.equal(mergeRecord(a, b).v, 'incoming');
  assert.equal(mergeRecord(b, a).v, 'incoming');
  assert.equal(mergeRecord(a, { ...a, v: 'egal' }).v, 'local');
  const del = { ...a, deletedAt: '2026-01-03T00:00:00.000Z', updatedAt: '2026-01-03T00:00:00.000Z' };
  assert.equal(mergeRecord(b, del), del);
  assert.equal(mergeRecord(del, b), del);
  const editAfterDelete = { ...a, updatedAt: '2026-01-05T00:00:00.000Z' };
  assert.equal(mergeRecord(del, editAfterDelete), editAfterDelete);
});

test('rapport à blanc et doublon ISBN', async () => {
  const r = await mk(); await seed(r);
  const { backup } = await buildBackup(r.db, { now });
  const r2 = await mk();
  await r2.save('books', { title: 'Le Fondateur (autre)', isbn13: '9782073134561', status: 'toread', titleKey: 'x' });
  const rep = await dryRun(r2.db, backup);
  assert.equal(rep.isbnDuplicates.length, 1);
  assert.equal(rep.stores.sessions.new, 1);
});

test('Markdown : YAML, citation, injection de formule laissée en clair, IA étiquetée', async () => {
  const r = await mk(); await seed(r);
  const { backup } = await buildBackup(r.db, { now });
  const [[path, md]] = [...markdownFiles(backup.data)].filter(([p]) => p.startsWith('markdown/Livres/'));
  assert.match(path, /^markdown\/Livres\/le-fondateur-0000\.md$|^markdown\/Livres\/le-fondateur-[0-9a-f]{4}\.md$/);
  assert.match(md, /^---\nverso_id: /);
  assert.match(md, /title: Le Fondateur/);
  assert.match(md, /minutes_total: 25/);
  assert.match(md, /> La France tourne dans son lit\.\n> Second vers\./);
  assert.match(md, /p\. 12 · fr/);
  assert.match(md, /\*\*Rédigé par IA\*\*/);
});

test('ZIP complet et snapshots (2 conservés)', async () => {
  const r = await mk(); await seed(r);
  const { blob } = await buildZip(r.db, { now });
  const files = await unzip(await blob.arrayBuffer());
  for (const f of ['verso.json', 'LISEZMOI.txt', 'csv/sessions.csv', 'citations/references.bib']) assert.ok(files.has(f), f);
  const parsed = await parseBackup(new TextDecoder().decode(files.get('verso.json')));
  assert.equal(parsed.ok, true);
  for (let i = 0; i < 4; i++) await takeSnapshot(r.db, { now, id });
  assert.equal((await readAll(r.db)).books.length, 1);
  const snaps = await (await import('../../src/data/db.js')).getAll(r.db, 'snapshots');
  assert.equal(snaps.length, 2);
});

test('importReplace : les images locales et le jeton API survivent au remplacement', async () => {
  const r = await mk();
  const b = await seed(r);
  const m = await r.save('media', { kind: 'cover', ownerKind: 'book', ownerId: b.id, mime: 'image/jpeg', w: 2, h: 3, bytes: 3, sha256: 'x', blob: new Blob(['abc']) }, { event: false });
  await r.save('settings', { id: 'main', weeklyGoal: 210, apiToken: 'secret', apiBase: 'https://x.test/functions/v1', ai: { define: true } }, { event: false });
  const { backup } = await buildBackup(r.db, { now, withMedia: false });
  const evil = JSON.parse(JSON.stringify(backup));
  evil.data.settings = evil.data.settings.map((s) => ({ ...s, apiToken: '', apiBase: 'https://evil.test', ai: { define: false } }));
  await importReplace(r.db, evil);
  const media = await r.get('media', m.id);
  assert.ok(media && media.blob, 'le blob de la couverture est conservé');
  const st = await r.get('settings', 'main');
  assert.equal(st.apiToken, 'secret');
  assert.equal(st.apiBase, 'https://x.test/functions/v1');
  assert.equal(st.ai.define, true);
});
