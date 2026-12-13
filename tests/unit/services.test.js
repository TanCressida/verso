import test from 'node:test';
import assert from 'node:assert/strict';
import { IDBFactory } from 'fake-indexeddb';
import { lookup } from '../../src/services/dictionary.js';
import { init, app, updateSettings } from '../../src/app.js';
import { callAi, aiAvailable, AiError } from '../../src/services/ai.js';

test('Wiktionnaire : extrait la définition sans HTML', async () => {
  const f = async () => ({ ok: true, json: async () => ({ fr: [{ partOfSpeech: 'Nom', definitions: [{ definition: '<a href="x">Phénomène</a> secondaire &amp; accessoire.', examples: ['<i>Un exemple.</i>'] }] }] }) });
  const r = await lookup('épiphénomène', 'fr', { fetchImpl: f });
  assert.equal(r.definition, 'Phénomène secondaire & accessoire.');
  assert.equal(r.example, 'Un exemple.');
  assert.equal(await lookup('x', 'fr', { fetchImpl: async () => ({ ok: false }) }), null);
  assert.equal(await lookup('x', 'fr', { fetchImpl: async () => { throw new Error('off'); } }), null);
});

test('callAi : journal écrit avant l\'appel, erreurs mappées, plafond', async () => {
  globalThis.localStorage = globalThis.localStorage || { getItem() { return null; }, setItem() {}, removeItem() {} };
  await init({ idb: new IDBFactory() });
  await assert.rejects(() => callAi('define-word', { term: 'a' }), (e) => e.code === 'ai_disabled');
  await updateSettings({ ai: { define: true, test: false, resume: false, recommend: false } });
  await assert.rejects(() => callAi('define-word', { term: 'a' }), (e) => e.code === 'bad_token');
  await updateSettings({ apiToken: 'tok', apiBase: 'https://x.test/functions/v1/' });
  assert.equal(aiAvailable('define-word'), true);
  let seenLog;
  const ok = async (url, o) => { seenLog = (await app.repo.list('aiLog'))[0]; assert.equal(url, 'https://x.test/functions/v1/define-word'); assert.equal(o.headers['X-Verso-Token'], 'tok'); return { status: 200, json: async () => ({ ok: true, data: { definition: 'd' }, meta: { model: 'm' } }) }; };
  const data = await callAi('define-word', { term: 'épiphénomène', lang: 'fr' }, { fetchImpl: ok });
  assert.equal(data.definition, 'd');
  assert.equal(seenLog.status, 'pending');
  assert.equal(JSON.parse(seenLog.payloadSent).term, 'épiphénomène');
  const logs = await app.repo.list('aiLog');
  assert.equal(logs[0].status, 'ok');
  const bad = async () => ({ status: 401, json: async () => ({ ok: false, error: { code: 'bad_token' } }) });
  await assert.rejects(() => callAi('define-word', { term: 'a' }, { fetchImpl: bad }), (e) => e instanceof AiError && e.code === 'bad_token');
  const down = async () => { throw new Error('réseau'); };
  await assert.rejects(() => callAi('define-word', { term: 'a' }, { fetchImpl: down }), (e) => e.code === 'network');
  assert.ok((await app.repo.list('aiLog')).some((l) => l.errorCode === 'network'));
  await updateSettings({ aiDailyCap: 1 });
  await assert.rejects(() => callAi('define-word', { term: 'a' }, { fetchImpl: ok }), (e) => e.code === 'daily_cap');
});
