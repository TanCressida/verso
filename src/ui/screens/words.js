import { h, clear, icon, debounce, autogrow } from '../dom.js';
import { sheet, toast, go, confirmSheet } from '../shell.js';
import { empty, field, segmented, aiBadge } from '../components.js';
import { app, bookById, saveWord, deleteWord, undoDelete, today } from '../../app.js';
import { foldKey } from '../../lib/text.js';
import { lookup, wiktionaryUrl } from '../../services/dictionary.js';
import { callAi, aiAvailable, AiError } from '../../services/ai.js';
import { confirmAiSend } from './ai-consent.js';
import { activeProfile, styleFor } from '../../services/examples.js';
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
  root.append(h('header', { class: 'stack word-head' }, h('h1', { class: 'book-title' }, w.term),
    h('div', { class: 'row-flex', style: { gap: '8px', flexWrap: 'wrap' } }, w.partOfSpeech ? h('span', { class: 'pill' }, w.partOfSpeech) : null, w.lang ? h('span', { class: 'pill' }, w.lang.toUpperCase()) : null, w.definitionOrigin === 'ai' ? aiBadge() : null)));
  root.append(h('section', { class: 'word-card stack', 'aria-label': 'Définition et exemple' },
    w.definition ? h('p', { class: `${w.definition.length > 140 ? 'quote' : 'quote-l'} word-def` }, w.definition) : h('p', { class: 'ink2' }, 'Pas encore de définition.'),
    w.example ? h('figure', { class: 'word-example' }, h('figcaption', { class: 'ref' }, 'Exemple'), h('blockquote', { class: 'quote' }, w.example)) : null));
  root.append(h('div', { class: 'stack' },
    b ? h('p', { class: 'ref' }, `Rencontré dans ${b.title}`) : null,
    h('a', { class: 'link-btn', href: wiktionaryUrl(w.term, w.lang), target: '_blank', rel: 'noopener' }, 'Voir dans le Wiktionnaire')));
  if (!app.settings.simpleMode) root.append(testCard(w));
  return root;
}

function testCard(w) {
  const box = h('section', { class: 'card stack', 'aria-label': 'Test d\'acquisition' });
  box.append(h('h2', { class: 'headline' }, w.acquiredAt ? 'Mot acquis' : 'L\'employer pour de vrai'),
    h('p', { class: 'ink2' }, w.acquiredAt ? 'Tu peux le retester quand tu veux.' : 'Écris une phrase à toi avec ce mot. Il est acquis après deux phrases justes.'));
  const ta = autogrow(h('textarea', { class: 'input serif', rows: 3, 'aria-label': 'Ta phrase', placeholder: `Une phrase avec « ${w.term} »` }));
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
  const s = { term: word ? word.term : term, definition: word ? word.definition || '' : '', example: word ? word.example || '' : '', exAuto: false, bookId: word ? word.bookId : bookId, lang: word ? word.lang : 'fr', origin: word ? word.definitionOrigin : 'user', pos: word ? word.partOfSpeech : undefined };
  let status, defTa, exTa;
  let exBtn;
  const setExample = (v, auto) => { s.example = v; s.exAuto = auto; exTa.value = v; exTa.fit(); if (exBtn) exBtn.lastChild.textContent = v ? 'Autre exemple' : 'Proposer un exemple'; };
  const setDefinition = (v) => { s.definition = v; defTa.value = v; defTa.fit(); };
  sheet({ title: word ? 'Modifier le mot' : 'Nouveau mot', full: true, content: (body) => {
    const t = h('input', { class: 'input serif term-input', value: s.term, autofocus: '', autocapitalize: 'off', autocomplete: 'off', oninput: (e) => (s.term = e.target.value) });
    defTa = autogrow(h('textarea', { class: 'input serif', rows: 3, placeholder: 'Ce que le mot veut dire', oninput: (e) => { s.definition = e.target.value; s.origin = 'user'; } }, s.definition));
    exTa = autogrow(h('textarea', { class: 'input serif', rows: 2, placeholder: 'Une phrase qui te parle (facultatif)', oninput: (e) => { s.example = e.target.value; s.exAuto = false; } }, s.example));
    status = h('p', { class: 'hint', role: 'status', 'aria-live': 'polite' });
    const bookSel = h('select', { class: 'input', onchange: (e) => (s.bookId = e.target.value || null) }, h('option', { value: '' }, 'Sans livre'), app.books.map((b) => h('option', { value: b.id, selected: b.id === s.bookId }, b.title)));
    const needTerm = () => { if (!s.term.trim()) { status.textContent = 'Écris d\'abord le mot.'; return true; } return false; };
    const getDef = h('button', { class: 'chip', onclick: async () => {
      if (needTerm()) return;
      status.textContent = 'Recherche en cours';
      const r = await lookup(s.term, s.lang);
      if (r) { setDefinition(r.definition); if (r.example && (!s.example || s.exAuto)) setExample(r.example, true); s.pos = r.partOfSpeech; s.origin = 'user'; status.textContent = 'Définition du Wiktionnaire. Modifie-la si besoin.'; }
      else status.textContent = 'Rien trouvé. Écris ta propre définition.';
    } }, 'Chercher la définition');
    const row = h('div', { class: 'chips' }, getDef);
    const payload = (extra = {}) => { const style = styleFor(activeProfile()); return { term: s.term.trim().slice(0, 60), lang: s.lang, ...(style ? { style } : {}), ...extra }; };
    const askAi = async (p, apply, done) => {
      if (!(await confirmAiSend('define-word', p))) return;
      status.textContent = 'Recherche en cours';
      try { apply(await callAi('define-word', p)); status.textContent = done; }
      catch (e) { status.textContent = (e instanceof AiError ? e.message : 'La demande a échoué.') + ' Tu peux la chercher au Wiktionnaire.'; }
    };
    const exampleRow = h('div', { class: 'chips' });
    if (aiAvailable('define-word')) {
      row.append(h('button', { class: 'chip', onclick: () => { if (needTerm()) return; askAi(payload(), (r) => { setDefinition(r.definition); s.pos = r.partOfSpeech; if (r.example && (!s.example || s.exAuto)) setExample(r.example, true); s.origin = 'ai'; }, 'Définition rédigée par IA. Relis-la, elle sera étiquetée.'); } }, icon('sparkle'), 'Définir avec l\'IA'));
      exBtn = h('button', { class: 'chip', onclick: () => { if (needTerm()) return; askAi(payload(s.example ? { avoid: s.example.slice(0, 200) } : {}), (r) => { if (r.example) setExample(r.example, true); }, `Nouvel exemple, profil « ${activeProfile().name} ». Change de profil dans Réglages, IA.`); } }, icon('sparkle'), s.example ? 'Autre exemple' : 'Proposer un exemple');
      exampleRow.append(exBtn);
    }
    body.append(field('Mot', t), row, status,
      h('div', { class: 'word-card stack' }, field('Définition', defTa), field('Exemple', exTa), exampleRow.children.length ? exampleRow : null),
      field('Livre', bookSel), h('div', { class: 'field' }, h('span', { class: 'label' }, 'Langue'), segmented(app.settings.langs.map((l) => [l, l.toUpperCase()]), s.lang, (v) => (s.lang = v), 'Langue du mot')));
  }, footer: (f, api) => f.append(h('button', { class: 'btn block', onclick: async () => {
    const term = s.term.trim();
    if (!term) { status.textContent = 'Le mot est obligatoire.'; return; }
    try {
      await saveWord({ ...(word || {}), term, definition: s.definition.trim() || undefined, example: s.example.trim() || undefined, bookId: s.bookId || null, lang: s.lang, definitionOrigin: s.origin, partOfSpeech: s.pos });
      api.close(); toast('Mot enregistré.');
    } catch (e) { status.textContent = e && (e.code === 'duplicate' || e.name === 'ConstraintError') ? 'Ce mot existe déjà dans cette langue.' : 'L\'enregistrement a échoué.'; }
  } }, 'Enregistrer')) });
}
