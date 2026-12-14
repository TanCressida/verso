import { h, clear, icon, append, autogrow } from '../dom.js';
import { go, back, sheet, toast, setTint, confirmSheet } from '../shell.js';
import { coverEl, ribbon, empty, segmented, field, switchRow } from '../components.js';
import { app, bookById, bookStats, sessionsOf, quotesOf, wordsOf, readingsOf, currentReading, setStatus, finishBook, abandonBook, deleteBook, undoDelete, saveBook, setCover, newBookDraft, findDuplicate, deleteSession, dropCoverCache, saveQuote, deleteQuote } from '../../app.js';
import { formatDay, dayFromISO, formatMinutes } from '../../domain/time.js';
import { openSessionSheet } from '../session-sheet.js';
import { openQuoteSheet, quoteCard } from './quotes.js';
import { openWordSheet } from './words.js';
import { openRecoSheet } from './reco.js';
import { bookTint } from '../components.js';
import { SUPPORTS, ABANDON } from '../../data/defaults.js';
import { resizeImage } from '../../services/catalog.js';
import { tintFromImage } from '../../lib/color.js';
import { tickDouble } from '../haptic.js';

const STATUS = { toread: 'À lire', reading: 'En cours', finished: 'Terminé', abandoned: 'Rangé pour plus tard' };
let tab = 'quotes';

export function bookScreen(id) {
  const b = bookById(id);
  if (!b) return h('div', { class: 'screen' }, h('div', { class: 'top' }, h('a', { class: 'btn ghost back', href: '#/livres' }, icon('back'), 'Livres')), empty('Ce livre n\'existe plus.', 'Retour aux livres', null, '#/livres'));
  setTint(bookTint(b));
  const st = bookStats(b);
  const rd = st.reading;
  const cover = coverEl(b, 'xl');
  cover.style.viewTransitionName = 'cover';
  const root = h('div', { class: 'screen' });
  root.append(h('div', { class: 'top' }, h('a', { class: 'icon-btn back', href: '#/livres', 'aria-label': 'Retour aux livres', style: { marginLeft: '0' } }, icon('back')), h('button', { class: 'icon-btn', 'aria-label': 'Plus d\'actions', onclick: () => openMenu(b) }, icon('more'))));
  root.append(h('header', { class: 'stack', style: { display: 'grid', justifyItems: 'center', textAlign: 'center', gap: '12px' } }, cover,
    h('h1', { class: 'book-title' }, b.title),
    h('p', { class: 'ink2' }, (b.authors || []).join(', ')),
    h('span', { class: 'chip', style: { minHeight: '32px', cursor: 'default' } }, STATUS[b.status] + (rd && rd.ordinal > 1 ? ` · lecture ${rd.ordinal}` : ''))));

  const start = rd && rd.startedOn;
  root.append(h('section', { class: 'card', 'aria-label': 'Repères' }, h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', textAlign: 'center' } },
    stat('Page', st.lastPage ? (b.pageCount ? `${st.lastPage}/${b.pageCount}` : String(st.lastPage)) : b.pageCount ? `0/${b.pageCount}` : '-'),
    stat('Lu', st.minutes ? formatMinutes(st.minutes) : '-'),
    stat('Début', start ? formatDay(dayFromISO(start)) : '-')),
    b.pageCount ? h('div', { style: { marginTop: '16px' } }, ribbon(st.percent, { label: 'Progression du livre' })) : null));

  if (b.synopsis) {
    const long = b.synopsis.length > 260;
    const p = h('p', { class: 'serif syn-text' + (long ? ' clamp' : '') }, b.synopsis);
    const more = long ? h('button', { class: 'plain', 'aria-expanded': 'false', onclick: (e) => { const open = p.classList.toggle('clamp') === false; e.currentTarget.setAttribute('aria-expanded', String(open)); e.currentTarget.textContent = open ? 'Réduire' : 'Lire la suite'; } }, 'Lire la suite') : null;
    root.append(h('section', { class: 'card stack', 'aria-label': 'Synopsis' }, h('span', { class: 'label' }, 'Synopsis'), p, more));
  }

  // Action principale
  const acts = h('div', { class: 'stack' });
  if (b.status === 'reading') acts.append(h('button', { class: 'btn block', onclick: () => openSessionSheet({ bookId: b.id }) }, 'Noter ma lecture'), h('button', { class: 'btn sec block', onclick: () => openFinishSheet(b.id) }, 'J\'ai terminé ce livre'));
  else if (b.status === 'toread') acts.append(h('button', { class: 'btn block', onclick: async () => { await setStatus(b.id, 'reading'); toast('Lecture commencée.'); } }, 'Commencer ce livre'));
  else if (b.status === 'finished') acts.append(h('button', { class: 'btn sec block', onclick: async () => { await setStatus(b.id, 'reading'); toast('Nouvelle lecture ouverte. L\'ancienne reste dans l\'historique.'); } }, 'Relire ce livre'));
  else acts.append(h('button', { class: 'btn block', onclick: async () => { await setStatus(b.id, 'reading'); toast('Lecture reprise.'); } }, 'Reprendre ce livre'));
  root.append(acts);
  if (b.status === 'finished' && !app.settings.simpleMode) root.append(h('button', { class: 'btn sec block', onclick: () => openRecoSheet(b.id) }, icon('sparkle'), 'Idée de suite'));

  // Segments
  const quotes = quotesOf(b.id), words = wordsOf(b.id), sess = sessionsOf(b.id);
  const panel = h('div', { class: 'stack', role: 'tabpanel' });
  const seg = segmented([['quotes', `Citations ${quotes.length}`], ['words', `Mots ${words.length}`], ['sessions', `Séances ${sess.length}`]], tab, (v) => { tab = v; paint(); }, 'Contenu du livre');
  root.append(h('section', { class: 'stack' }, seg, panel));
  function paint() {
    clear(panel);
    if (tab === 'quotes') {
      panel.append(h('button', { class: 'btn sec block small', onclick: () => openQuoteSheet({ bookId: b.id }) }, icon('plus'), 'Ajouter une citation'));
      if (!quotes.length) panel.append(empty('Aucune citation. Photographie un passage ou recopie-le.'));
      quotes.forEach((q) => panel.append(quoteCard(q, b)));
    } else if (tab === 'words') {
      panel.append(h('button', { class: 'btn sec block small', onclick: () => openWordSheet({ bookId: b.id }) }, icon('plus'), 'Ajouter un mot'));
      if (!words.length) panel.append(empty('Aucun mot noté pour ce livre.'));
      if (words.length) panel.append(h('div', { class: 'list' }, words.map((w) => h('a', { class: 'item', href: `#/mots/${w.id}` }, h('div', { class: 'grow' }, h('div', { class: 'headline' }, w.term), h('div', { class: 'sub ink2' }, w.definition || 'Sans définition')), icon('chev', 'chev')))));
    } else {
      if (!sess.length) panel.append(empty('Aucune séance notée pour ce livre.'));
      else panel.append(h('div', { class: 'list' }, sess.slice(0, 30).map((s) => h('div', { class: 'item' }, h('div', { class: 'grow' }, h('div', { class: 'headline' }, `${s.minutes} min`), h('div', { class: 'sub ink2' }, `${formatDay(dayFromISO(s.day))}${s.pageTo ? `, jusqu'à la page ${s.pageTo}` : ''}`)), h('button', { class: 'btn ghost', 'aria-label': `Supprimer la séance du ${formatDay(dayFromISO(s.day))}`, onclick: async () => { await deleteSession(s.id); toast('Séance supprimée.', { action: 'Annuler', onAction: () => undoDelete('sessions', s.id), ms: 10000 }); } }, icon('trash'))))));
    }
  }
  paint();
  return root;
}
const stat = (label, value) => h('div', null, h('div', { class: 'num-3' }, value), h('div', { class: 'note ink2' }, label));

function openMenu(b) {
  const sh = sheet({ title: b.title.length > 28 ? b.title.slice(0, 27) + '…' : b.title, label: 'Actions du livre', content: (body) => {
    const item = (label, fn, danger) => h('button', { class: 'item' + (danger ? ' danger' : ''), style: danger ? { color: 'var(--alert)' } : {}, onclick: () => { sh.close(); setTimeout(fn, 260); } }, h('span', { class: 'grow' }, label));
    body.append(h('div', { class: 'list' },
      item('Modifier la fiche', () => openBookForm(b)),
      item('Changer la couverture', () => openCoverSheet(b)),
      b.status === 'reading' ? item('Ranger pour plus tard', () => openAbandonSheet(b.id)) : null,
      item('Supprimer ce livre', () => confirmSheet({ title: 'Supprimer ce livre ?', message: 'Ses séances et citations partent avec lui. Tu pourras annuler pendant 10 secondes, puis le retrouver 30 jours dans la corbeille.', confirm: 'Supprimer', danger: true, onConfirm: async () => { await deleteBook(b.id); go('/livres'); toast('Livre supprimé.', { action: 'Annuler', onAction: () => undoDelete('books', b.id), ms: 10000 }); } }), true)));
  } });
}

export function openFinishSheet(bookId) {
  const b = bookById(bookId);
  let rating = 0, review = '';
  sheet({ title: 'Livre terminé', content: (body) => {
    const stars = h('div', { class: 'chips', role: 'radiogroup', 'aria-label': 'Note' });
    for (let i = 1; i <= 5; i++) stars.append(h('button', { class: 'chip', role: 'radio', 'aria-checked': 'false', 'aria-label': `${i} sur 5`, onclick: () => { rating = rating === i ? 0 : i; [...stars.children].forEach((c, k) => c.setAttribute('aria-checked', String(k + 1 === rating))); } }, String(i)));
    body.append(h('p', { class: 'h3 serif' }, b.title), field('Ta note (facultative)', stars), field('Ton avis en une phrase', h('textarea', { class: 'input', placeholder: 'Facultatif', oninput: (e) => (review = e.target.value) })));
  }, footer: (f, api) => f.append(h('button', { class: 'btn block', autofocus: '', onclick: async () => { await finishBook(bookId, { rating, review }); tickDouble(); api.close(); toast(`${b.title} rejoint ta bibliothèque des livres lus.`); if (!app.settings.simpleMode) setTimeout(() => offerReco(bookId), 400); } }, 'Marquer comme terminé')) });
}
function offerReco(bookId) { if (!app.recs.find((x) => x.triggerBookId === bookId && x.status !== 'dismissed')) toast('Une idée de suite ?', { action: 'Voir', onAction: () => openRecoSheet(bookId), ms: 8000 }); }

export function openAbandonSheet(bookId) {
  const b = bookById(bookId);
  const last = bookStats(b).lastPage;
  let reason = null, page = last ? String(last) : '';
  sheet({ title: 'Ranger pour plus tard', content: (body) => {
    const chips = h('div', { class: 'chips', role: 'radiogroup', 'aria-label': 'Raison' });
    for (const [v, t] of ABANDON) chips.append(h('button', { class: 'chip', role: 'radio', 'aria-checked': 'false', onclick: (e) => { reason = v; [...chips.children].forEach((c) => c.setAttribute('aria-checked', String(c === e.currentTarget))); } }, t));
    body.append(h('p', { class: 'ink2' }, 'Ce livre sort de « terminés » mais ses minutes restent dans ton cumul. Tu pourras le reprendre.'), field('Arrêté à la page', h('input', { class: 'input mono', inputmode: 'numeric', value: page, oninput: (e) => (page = e.target.value.replace(/\D/g, '')) })), field('Pourquoi (facultatif)', chips));
  }, footer: (f, api) => f.append(h('button', { class: 'btn block', onclick: async () => { await abandonBook(bookId, { page: page ? parseInt(page, 10) : undefined, reason }); api.close(); toast('Livre rangé. Il reste dans « Rangés ».'); } }, 'Ranger ce livre')) });
}

export function openBookForm(book, { onSaved, draft: pre } = {}) {
  const d = book ? { ...book } : { ...newBookDraft(pre || {}), ...(pre || {}) };
  const authorsStr = (d.authors || []).join(', ');
  const state = { title: d.title || '', authors: authorsStr, pages: d.pageCount ? String(d.pageCount) : '', isbn: d.isbn13 || '', publisher: d.publisher || '', year: d.publishedYear ? String(d.publishedYear) : '', format: d.format || app.settings.defaultSupport, owned: !!d.owned, location: d.location || '', status: d.status || 'toread', synopsis: d.synopsis || '' };
  let err;
  const sh = sheet({ title: book ? 'Modifier la fiche' : 'Nouveau livre', full: true, content: (body) => {
    const t = h('input', { class: 'input serif', value: state.title, autofocus: '', oninput: (e) => (state.title = e.target.value) });
    const a = h('input', { class: 'input', value: state.authors, placeholder: 'Séparés par une virgule', oninput: (e) => (state.authors = e.target.value) });
    const p = h('input', { class: 'input mono', inputmode: 'numeric', value: state.pages, oninput: (e) => (state.pages = e.target.value.replace(/\D/g, '')) });
    const i = h('input', { class: 'input mono', inputmode: 'numeric', value: state.isbn, placeholder: '13 ou 10 chiffres', oninput: (e) => (state.isbn = e.target.value) });
    const pub = h('input', { class: 'input', value: state.publisher, oninput: (e) => (state.publisher = e.target.value) });
    const y = h('input', { class: 'input mono', inputmode: 'numeric', value: state.year, oninput: (e) => (state.year = e.target.value.replace(/\D/g, '').slice(0, 4)) });
    const loc = h('input', { class: 'input', value: state.location, placeholder: 'Ex. salon, étagère 2', maxlength: 60, oninput: (e) => (state.location = e.target.value) });
    const syn = h('textarea', { class: 'input grow-ta serif', rows: 3, maxlength: 1500, placeholder: 'Quatrième de couverture, en quelques lignes', oninput: (e) => (state.synopsis = e.target.value) }, state.synopsis);
    autogrow(syn);
    err = h('p', { class: 'err', role: 'alert' });
    body.append(field('Titre', t), field('Auteur ou autrice', a), h('div', { class: 'row-flex' }, h('div', { class: 'grow' }, field('Pages', p)), h('div', { class: 'grow' }, field('Année', y))), field('ISBN', i), field('Éditeur', pub), field('Synopsis', syn),
      h('div', { class: 'field' }, h('span', { class: 'label' }, 'Support'), segmented(SUPPORTS, state.format, (v) => (state.format = v), 'Support')),
      !book ? h('div', { class: 'field' }, h('span', { class: 'label' }, 'Statut'), segmented([['toread', 'À lire'], ['reading', 'En cours']], state.status, (v) => (state.status = v), 'Statut')) : null,
      !app.settings.simpleMode ? h('div', { class: 'list' }, switchRow('Je possède ce livre', state.owned, (v) => (state.owned = v))) : null,
      !app.settings.simpleMode ? field('Emplacement', loc) : null, err);
  }, footer: (f, api) => f.append(h('button', { class: 'btn block', onclick: async () => {
    if (!state.title.trim()) { err.textContent = 'Le titre est obligatoire.'; return; }
    const draft = { ...d, ...newBookDraft({ ...d, title: state.title, authors: state.authors.split(',').map((s) => s.trim()).filter(Boolean), isbn13: state.isbn, pageCount: state.pages ? parseInt(state.pages, 10) : undefined, publisher: state.publisher, publishedYear: state.year ? parseInt(state.year, 10) : undefined, format: state.format, owned: state.owned, location: state.location, status: state.status, synopsis: state.synopsis.trim() || undefined }), id: d.id, coverMediaId: d.coverMediaId, coverUrl: d.coverUrl, coverTint: d.coverTint, coverSource: d.coverSource, coverStatus: d.coverStatus, createdAt: d.createdAt, rev: d.rev };
    if (state.isbn && !draft.isbn13) { err.textContent = 'Cet ISBN n\'est pas valide. Vérifie les chiffres ou laisse le champ vide.'; return; }
    const dup = !book && findDuplicate(draft);
    if (dup && !f.dataset.dupOk) { err.textContent = `« ${dup.title} » est déjà dans ta bibliothèque. Touche encore pour l'ajouter quand même.`; f.dataset.dupOk = '1'; return; }
    try { const saved = await saveBook(draft, { cover: pre && pre._cover }); api.close(); onSaved ? onSaved(saved) : toast(book ? 'Fiche mise à jour.' : 'Livre ajouté.'); } catch { err.textContent = 'L\'enregistrement a échoué. Réessaie.'; }
  } }, book ? 'Enregistrer' : 'Ajouter')) });
  return sh;
}

export function openCoverSheet(b) {
  let input;
  sheet({ title: 'Couverture', content: (body, api) => {
    input = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try {
        const { blob, w, h: hh, canvas } = await resizeImage(f, { maxSide: 720 });
        const tint = (() => { try { return tintFromImage(canvas); } catch { return undefined; } })();
        await setCover(b.id, { blob, w, h: hh, source: 'photo' });
        const cur = bookById(b.id); await saveBook({ ...cur, coverTint: tint, coverColor: undefined });
        dropCoverCache(); api.close(); toast('Couverture enregistrée.');
      } catch { toast('Cette image n\'a pas pu être lue.'); }
    } });
    body.append(h('p', { class: 'ink2' }, 'Photographie la couverture ou choisis une image. Sans image, Verso dessine une couverture typographique.'), input, h('button', { class: 'btn block', onclick: () => input.click() }, icon('camera'), 'Photo ou image'),
      b.coverMediaId || b.coverUrl ? h('button', { class: 'btn sec block', onclick: async () => { await saveBook({ ...b, coverMediaId: undefined, coverUrl: undefined, coverSource: 'typo', coverStatus: 'none' }); dropCoverCache(); api.close(); toast('Couverture typographique rétablie.'); } }, 'Utiliser la couverture typographique') : null);
  } });
}
