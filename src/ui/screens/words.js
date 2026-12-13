import { h, clear, icon, debounce } from '../dom.js';
import { sheet, toast, go, confirmSheet } from '../shell.js';
import { empty, field, segmented, aiBadge } from '../components.js';
import { app, bookById, saveWord, deleteWord, undoDelete, today } from '../../app.js';
import { foldKey } from '../../lib/text.js';
import { lookup, wiktionaryUrl } from '../../services/dictionary.js';
import { callAi, aiAvailable, AiError } from '../../services/ai.js';
import { confirmAiSend } from './ai-consent.js';
import { dayToISO, dayFromISO } from '../../domain/time.js';

let q = '';
const BOX_DAYS = [1, 3, 7, 16, 35];

export function wordsScreen() {
  const root = h('div', { class: 'screen' });
  root.append(h('div', { class: 'top' }, h('h1', { class: 'h-large' }, 'Mots'), h('button', { class: 'icon-btn', 'aria-label': 'Ajouter un mot', onclick: () => openWordSheet({}) }, icon('plus'))));
  const list = h('div', { class: 'stack' });
  root.append(h('div', { class: 'search' }, icon('search'), h('input', { class: 'input', type: 'search', placeholder: 'Rechercher un mot', 'aria-label': 'Rechercher un mot', value: q, oninput: debounce((e) => { q = e.target.value; paint(); }, 120) })), list);
  const due = app.words.filter((w) => w.nextReviewDay && w.nextReviewDay <= dayToISO(today()));
  function paint() {
    clear(list);
    const needle = foldKey(q);
    const ws = app.words.filter((w) => !needle || foldKey(`${w.term} ${w.definition || ''}`).includes(needle)).sort((a, b) => a.termKey.localeCompare(b.termKey));
    if (!needle && due.length) list.append(h('section', { class: 'card stack' }, h('p', { class: 'headline' }, `${due.length} mot${due.length > 1 ? 's' : ''} à réviser`), h('a', { class: 'btn small', href: `#/mots/${due[0].id}` }, 'Réviser')));
    if (!ws.length) { list.append(needle ? empty('Aucun mot ne correspond.') : empty('Aucun mot. Note ceux que tu veux garder.', 'Ajouter un mot', () => openWordSheet({}))); return; }
    list.append(h('div', { class: 'list rise' }, ws.map((w) => h('a', { class: 'item', href: `#/mots/${w.id}` }, h('div', { class: 'grow' }, h('div', { class: 'headline' }, w.term), h('div', { class: 'sub ink2', style: { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' } }, w.definition || 'Sans définition')), w.acquiredAt ? h('span', { class: 'note ink2' }, 'Acquis') : null, icon('chev', 'chev')))));
  }
  paint();
  return root;
}

export function wordScreen(id) {
  const w = app.words.find((x) => x.id === id);
  if (!w) return h('div', { class: 'screen' }, h('a', { class: 'btn ghost', href: '#/mots' }, icon('back'), 'Mots'), empty('Ce mot n\'existe plus.'));
  const b = w.bookId ? bookById(w.bookId) : null;
  const root = h('div', { class: 'screen' });
  root.append(h('div', { class: 'top' }, h('a', { class: 'icon-btn', href: '#/mots', 'aria-label': 'Retour aux mots' }, icon('back')), h('button', { class: 'icon-btn', 'aria-label': 'Plus d\'actions', onclick: () => { const sh = sheet({ title: w.term, content: (body) => body.append(h('div', { class: 'list' }, h('button', { class: 'item', onclick: () => { sh.close(); setTimeout(() => openWordSheet({ word: w }), 260); } }, 'Modifier'), h('button', { class: 'item', style: { color: 'var(--alert)' }, onclick: async () => { sh.close(); await deleteWord(w.id); go('/mots'); toast('Mot supprimé.', { action: 'Annuler', onAction: () => undoDelete('words', w.id), ms: 10000 }); } }, 'Supprimer')))}); } }, icon('more'))));
  root.append(h('header', { class: 'stack' }, h('h1', { class: 'book-title' }, w.term), w.partOfSpeech ? h('p', { class: 'ink2' }, w.partOfSpeech) : null,
    w.definition ? h('div', { class: 'stack' }, w.definitionOrigin === 'ai' ? aiBadge() : null, h('p', { class: 'quote' }, w.definition)) : h('p', { class: 'ink2' }, 'Pas encore de définition.'),
    w.example ? h('p', { class: 'ink2 serif' }, `Exemple : ${w.example}`) : null,
    b ? h('p', { class: 'ref' }, `Rencontré dans ${b.title}`) : null,
    h('a', { class: 'link-btn', href: wiktionaryUrl(w.term, w.lang), target: '_blank', rel: 'noopener' }, 'Voir dans le Wiktionnaire')));
  if (!app.settings.simpleMode) root.append(testCard(w));
  return root;
}

function testCard(w) {
  const box = h('section', { class: 'card stack', 'aria-label': 'Test d\'acquisition' });
  box.append(h('h2', { class: 'headline' }, w.acquiredAt ? 'Mot acquis' : 'L\'employer pour de vrai'),
    h('p', { class: 'ink2' }, w.acquiredAt ? 'Tu peux le retester quand tu veux.' : 'Écris une phrase à toi avec ce mot. Il est acquis après deux phrases justes.'));
  const ta = h('textarea', { class: 'input serif', rows: 3, 'aria-label': 'Ta phrase', placeholder: `Une phrase avec « ${w.term} »` });
  const out = h('div', { class: 'stack', role: 'status', 'aria-live': 'polite' });
  const mark = async (ok, sentence) => {
    const box0 = ok ? Math.min(4, (w.box || 0) + 1) : 0;
    const acquired = ok && box0 >= 2 && !w.acquiredAt ? new Date().toISOString() : w.acquiredAt;
    await saveWord({ ...w, box: box0, nextReviewDay: dayToISO(today() + BOX_DAYS[box0]), acquiredAt: acquired });
    await app.repo.save('wordTests', { wordId: w.id, at: new Date().toISOString(), sentences: [sentence], verdict: ok ? 'ok' : 'to_fix', feedbackOrigin: 'user' }, { event: false });
    toast(ok ? 'Noté. Prochaine révision plus tard.' : 'Noté. On le revoit demain.');
  };
  const self = () => {
    const s = ta.value.trim(); if (!s) { out.replaceChildren(h('p', { class: 'err' }, 'Écris d\'abord ta phrase.')); return; }
    out.replaceChildren(h('p', { class: 'ink2' }, `Rappel : ${w.definition || 'pas de définition notée'}`), h('p', null, 'Ta phrase rend-elle bien le sens du mot ?'), h('div', { class: 'chips' }, h('button', { class: 'chip', onclick: () => mark(true, s) }, 'Oui, elle tient'), h('button', { class: 'chip', onclick: () => mark(false, s) }, 'À revoir')));
  };
  const actions = h('div', { class: 'stack' }, h('button', { class: 'btn small', onclick: self }, 'Vérifier moi-même'));
  if (aiAvailable('test-word') && w.definition) actions.append(h('button', { class: 'btn sec small', onclick: async () => {
    const s = ta.value.trim(); if (!s) { out.replaceChildren(h('p', { class: 'err' }, 'Écris d\'abord ta phrase.')); return; }
    const payload = { term: w.term, lang: w.lang, definition: w.definition, sentences: [s] };
    if (!(await confirmAiSend('test-word', payload))) return;
    out.replaceChildren(h('p', { class: 'ink2' }, 'Recherche en cours'));
    try {
      const r = await callAi('test-word', payload);
      const v = r.verdicts && r.verdicts[0];
      out.replaceChildren(aiBadge(), h('p', null, v ? v.comment : r.overall), h('div', { class: 'chips' }, h('button', { class: 'chip', onclick: () => mark(!!(v && v.ok), s) }, 'Enregistrer ce verdict')));
    } catch (e) { out.replaceChildren(h('p', { class: 'err' }, e instanceof AiError ? e.message : 'Le test a échoué.')); }
  } }, icon('sparkle'), 'Faire vérifier par l\'IA'));
  box.append(ta, actions, out);
  return box;
}

export function openWordSheet({ bookId = null, word = null, term = '' } = {}) {
  const s = { term: word ? word.term : term, definition: word ? word.definition || '' : '', example: word ? word.example || '' : '', bookId: word ? word.bookId : bookId, lang: word ? word.lang : 'fr', origin: word ? word.definitionOrigin : 'user', pos: word ? word.partOfSpeech : undefined };
  let status, defTa, exInput;
  sheet({ title: word ? 'Modifier le mot' : 'Nouveau mot', full: true, content: (body) => {
    const t = h('input', { class: 'input', value: s.term, autofocus: '', autocapitalize: 'off', oninput: (e) => (s.term = e.target.value) });
    defTa = h('textarea', { class: 'input', rows: 4, placeholder: 'Définition', oninput: (e) => { s.definition = e.target.value; s.origin = 'user'; } }, s.definition);
    exInput = h('input', { class: 'input serif', value: s.example, placeholder: 'Facultatif', oninput: (e) => (s.example = e.target.value) });
    status = h('p', { class: 'hint', role: 'status', 'aria-live': 'polite' });
    const bookSel = h('select', { class: 'input', onchange: (e) => (s.bookId = e.target.value || null) }, h('option', { value: '' }, 'Sans livre'), app.books.map((b) => h('option', { value: b.id, selected: b.id === s.bookId }, b.title)));
    const getDef = h('button', { class: 'btn sec small', onclick: async () => {
      if (!s.term.trim()) { status.textContent = 'Écris d\'abord le mot.'; return; }
      status.textContent = 'Recherche en cours';
      const r = await lookup(s.term, s.lang);
      if (r) { s.definition = r.definition; defTa.value = r.definition; if (r.example && !s.example) { s.example = r.example; exInput.value = r.example; } s.pos = r.partOfSpeech; s.origin = 'user'; status.textContent = 'Définition du Wiktionnaire. Modifie-la si besoin.'; }
      else status.textContent = 'Rien trouvé. Écris ta propre définition.';
    } }, 'Chercher la définition');
    const row = h('div', { class: 'stack' }, getDef);
    if (aiAvailable('define-word')) row.append(h('button', { class: 'btn sec small', onclick: async () => {
      if (!s.term.trim()) { status.textContent = 'Écris d\'abord le mot.'; return; }
      const payload = { term: s.term.trim().slice(0, 60), lang: s.lang };
      if (!(await confirmAiSend('define-word', payload))) return;
      status.textContent = 'Recherche en cours';
      try { const r = await callAi('define-word', payload); s.definition = r.definition; defTa.value = r.definition; s.pos = r.partOfSpeech; if (r.example && !s.example) { s.example = r.example; exInput.value = r.example; } s.origin = 'ai'; status.textContent = 'Définition rédigée par IA. Relis-la, elle sera étiquetée.'; }
      catch (e) { status.textContent = (e instanceof AiError ? e.message : 'La définition a échoué.') + ' Tu peux la chercher au Wiktionnaire.'; }
    } }, icon('sparkle'), 'Définir avec l\'IA'));
    body.append(field('Mot', t), row, status, field('Définition', defTa), field('Exemple', exInput), field('Livre', bookSel), h('div', { class: 'field' }, h('span', { class: 'label' }, 'Langue'), segmented(app.settings.langs.map((l) => [l, l.toUpperCase()]), s.lang, (v) => (s.lang = v), 'Langue du mot')));
  }, footer: (f, api) => f.append(h('button', { class: 'btn block', onclick: async () => {
    const term = s.term.trim();
    if (!term) { status.textContent = 'Le mot est obligatoire.'; return; }
    try {
      await saveWord({ ...(word || {}), term, definition: s.definition.trim() || undefined, example: s.example.trim() || undefined, bookId: s.bookId || null, lang: s.lang, definitionOrigin: s.origin, partOfSpeech: s.pos });
      api.close(); toast('Mot enregistré.');
    } catch (e) { status.textContent = e && (e.code === 'duplicate' || e.name === 'ConstraintError') ? 'Ce mot existe déjà dans cette langue.' : 'L\'enregistrement a échoué.'; }
  } }, 'Enregistrer')) });
}
