// La fonction Edge, bundlée avec un faux client Supabase, un faux Deno et un faux modèle.
import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const dir = mkdtempSync(join(tmpdir(), 'verso-fn-'));
const out = join(dir, 'fn.mjs');
await build({ entryPoints: ['supabase/functions/verso/index.ts'], bundle: true, format: 'esm', platform: 'neutral', outfile: out, alias: { 'npm:@supabase/supabase-js@2': new URL('../stubs/supabase.mjs', import.meta.url).pathname }, logLevel: 'silent' });
let handler;
const env = { VERSO_TOKEN: 'tok', ANTHROPIC_API_KEY: 'k', VERSO_ALLOWED_ORIGINS: 'https://x.github.io/', SUPABASE_URL: 'u', SUPABASE_SERVICE_ROLE_KEY: 's' };
globalThis.Deno = { env: { get: (k) => env[k] }, serve: (h) => { handler ??= h; } };
let lastModelBody;
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, init) => {
  if (String(url).startsWith('https://api.anthropic.com')) {
    lastModelBody = JSON.parse(init.body);
    return new Response(JSON.stringify({ content: [{ type: 'text', text: '{"definition":"Qui appartient à tous les pays.","partOfSpeech":"adjectif","example":"Tu as déjà croisé une ville cosmopolite en voyage."}' }] }), { status: 200 });
  }
  return realFetch(url, init);
};
await import(pathToFileURL(out).href);
const call = (route, body, { origin = 'https://x.github.io', token = 'tok' } = {}) => handler(new Request(`https://f/functions/v1/verso/${route}`, { method: 'POST', headers: { origin, 'x-verso-token': token, 'content-type': 'application/json' }, body: JSON.stringify(body) }));

test('define-word : réponse normale', async () => {
  const r = await call('define-word', { term: 'cosmopolite', lang: 'fr' });
  assert.equal(r.status, 200);
  const j = await r.json();
  assert.equal(j.ok, true);
  assert.match(j.data.example, /Tu as/);
  assert.doesNotMatch(lastModelBody.messages[0].content, /Profil du lecteur/);
});
test('define-word : le profil et l\'exemple à éviter arrivent au modèle, entre balises', async () => {
  const r = await call('define-word', { term: 'cosmopolite', lang: 'fr', style: { tutoie: true, about: 'Je prends le RER B chaque matin', interests: ['Histoire', 'Polar'] }, avoid: 'Une phrase déjà vue' });
  assert.equal(r.status, 200);
  const u = lastModelBody.messages[0].content;
  assert.match(u, /tutoiement oui/);
  assert.match(u, /<donnees>Je prends le RER B chaque matin<\/donnees>/);
  assert.match(u, /<donnees>Histoire, Polar<\/donnees>/);
  assert.match(u, /Exemple à éviter : <donnees>Une phrase déjà vue<\/donnees>/);
});
test('define-word : profil invalide ou trop long refusé', async () => {
  assert.equal((await call('define-word', { term: 'a', lang: 'fr', style: { about: 'x'.repeat(301) } })).status, 400);
  assert.equal((await call('define-word', { term: 'a', lang: 'fr', style: { interests: new Array(11).fill('x') } })).status, 400);
  assert.equal((await call('define-word', { term: 'a', lang: 'fr', style: 'oups' })).status, 400);
});
test('jeton et origine', async () => {
  assert.equal((await call('define-word', { term: 'a', lang: 'fr' }, { token: 'non' })).status, 401);
  assert.equal((await call('define-word', { term: 'a', lang: 'fr' }, { origin: 'https://autre.io' })).status, 403);
});
