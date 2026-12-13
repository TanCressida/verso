import { h } from '../dom.js';
import { sheet } from '../shell.js';
import { app } from '../../app.js';
import { AI_FUNCTIONS } from '../../services/ai.js';

/** Aperçu exact de ce qui part, puis envoi explicite. Résout true/false. */
export function confirmAiSend(fn, payload, { always = false } = {}) {
  const mode = app.settings.aiConfirm;
  const sensitive = fn === 'recommend' || fn === 'resume-reading';
  if (!always && (mode === 'never' || (mode === 'sensitive' && !sensitive))) return Promise.resolve(true);
  return new Promise((resolve) => {
    let decided = false;
    const done = (v) => { if (!decided) { decided = true; resolve(v); } };
    sheet({ title: 'Ce qui sera envoyé', onClose: () => done(false), content: (body) => {
      body.append(h('p', { class: 'ink2' }, `${AI_FUNCTIONS[fn].label} : ce texte part vers ton service Verso, puis vers le fournisseur du modèle. Rien d'autre n'est envoyé.`),
        h('pre', { class: 'mono', style: { whiteSpace: 'pre-wrap', wordBreak: 'break-word', background: 'var(--fill)', padding: '12px', borderRadius: '12px', fontSize: '.8rem', margin: 0 }, tabindex: '0', 'aria-label': 'Contenu envoyé' }, JSON.stringify(payload, null, 2)));
    }, footer: (f, api) => f.append(h('div', { class: 'stack' }, h('button', { class: 'btn block', autofocus: '', onclick: () => { done(true); api.close(); } }, 'Envoyer'), h('button', { class: 'btn ghost block', onclick: () => api.close() }, 'Ne rien envoyer'))) });
  });
}
