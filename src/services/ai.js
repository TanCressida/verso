// Appels IA via les Edge Functions de Leroy. Rien ne part sans trace : la ligne de journal est écrite avant l'appel.
import { app } from '../app.js';
import { nowIso } from '../lib/ids.js';
import { DEFAULT_API_BASE } from '../data/defaults.js';
const baseOf = (s) => s.apiBase || DEFAULT_API_BASE;

export const AI_FUNCTIONS = {
  'define-word': { flag: 'define', label: 'Définition d\'un mot' },
  'test-word': { flag: 'test', label: 'Test d\'acquisition' },
  'resume-reading': { flag: 'resume', label: 'Reprise sans spoiler' },
  recommend: { flag: 'recommend', label: 'Recommandation de lecture' },
};

export class AiError extends Error { constructor(code, message) { super(message); this.code = code; } }

export function aiAvailable(fn) {
  const f = AI_FUNCTIONS[fn];
  return !!(f && app.settings.ai[f.flag] && app.settings.apiToken);
}

export function aiTodayCount() {
  const since = new Date(); since.setHours(0, 0, 0, 0);
  return (app.aiLogCache || []).filter((l) => l.at >= since.toISOString()).length;
}

export async function callAi(fn, payload, { fetchImpl = fetch, timeoutMs = 25000 } = {}) {
  const f = AI_FUNCTIONS[fn];
  if (!f) throw new AiError('invalid_input', 'Fonction inconnue');
  const s = app.settings;
  if (!s.ai[f.flag]) throw new AiError('ai_disabled', 'Cette fonction IA est désactivée dans les réglages.');
  if (!s.apiToken) throw new AiError('bad_token', 'Aucun jeton Verso. Ajoute-le dans Réglages, IA.');
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new AiError('offline', 'Hors ligne.');
  const body = JSON.stringify(payload);
  const logs = await app.repo.list('aiLog');
  app.aiLogCache = logs;
  const since = new Date(); since.setHours(0, 0, 0, 0);
  if (logs.filter((l) => l.at >= since.toISOString() && l.status !== 'error').length >= s.aiDailyCap) throw new AiError('daily_cap', `Plafond du jour atteint (${s.aiDailyCap} appels).`);
  const log = await app.repo.save('aiLog', { fn, at: nowIso(), payloadSent: body, bytes: new TextEncoder().encode(body).length, consent: 'per_call', status: 'pending' }, { event: false });
  const finish = (patch) => app.repo.save('aiLog', { ...log, ...patch }, { event: false });
  const attempt = async () => {
    const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), timeoutMs);
    try {
      const r = await fetchImpl(`${baseOf(s).replace(/\/$/, '')}/${fn}`, { method: 'POST', signal: ctl.signal, headers: { 'Content-Type': 'application/json', 'X-Verso-Token': s.apiToken }, body });
      let json = null; try { json = await r.json(); } catch {}
      return { status: r.status, json };
    } finally { clearTimeout(to); }
  };
  try {
    let res = await attempt();
    if ([502, 504].includes(res.status)) { await new Promise((r) => setTimeout(r, 400 + Math.random() * 600)); res = await attempt(); }
    if (res.json && res.json.ok) { await finish({ status: 'ok', model: res.json.meta && res.json.meta.model }); return res.json.data; }
    const code = (res.json && res.json.error && res.json.error.code) || `http_${res.status}`;
    await finish({ status: 'error', errorCode: code });
    throw new AiError(code, message(code));
  } catch (e) {
    if (e instanceof AiError) throw e;
    await finish({ status: 'error', errorCode: e.name === 'AbortError' ? 'timeout' : 'network' });
    throw new AiError(e.name === 'AbortError' ? 'timeout' : 'network', e.name === 'AbortError' ? 'Le service a mis trop de temps à répondre.' : 'Le service est injoignable.');
  }
}

function message(code) {
  return ({ bad_token: 'Le jeton Verso est refusé. Vérifie-le dans Réglages, IA.', origin_not_allowed: 'Ce site n\'est pas autorisé à appeler le service.', daily_cap: 'Plafond du jour atteint côté service.', rate_limited: 'Trop d\'appels d\'affilée. Réessaie dans une minute.', ai_disabled: 'Le service IA est coupé côté serveur.', upstream_error: 'Le modèle n\'a pas répondu. Réessaie.', timeout: 'Le service a mis trop de temps à répondre.', too_large: 'Le message est trop long.', invalid_input: 'La demande est invalide.' })[code] || 'Le service a échoué. Réessaie plus tard.';
}
