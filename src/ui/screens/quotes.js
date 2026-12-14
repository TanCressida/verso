import { h, clear, icon, debounce, autogrow } from '../dom.js';
import { sheet, toast, confirmSheet, go } from '../shell.js';
import { empty, field, segmented } from '../components.js';
import { app, bookById, saveQuote, deleteQuote, undoDelete } from '../../app.js';
import { foldKey } from '../../lib/text.js';
import { apa, chicago, bibtex } from '../../lib/cite.js';
import { resizeImage } from '../../services/catalog.js';

let q = '';

export function quotesScreen() {
  const root = h('div', { class: 'screen' });
  root.append(h('div', { class: 'top' }, h('h1', { class: 'h-large' }, 'Citations'), h('button', { class: 'icon-btn', 'aria-label': 'Ajouter une citation', onclick: () => openQuoteSheet({}) }, icon('plus'))));
  const list = h('div', { class: 'stack' });
  root.append(h('div', { class: 'search' }, icon('search'), h('input', { class: 'input', type: 'search', placeholder: 'Rechercher dans les citations', 'aria-label': 'Rechercher dans les citations', value: q, oninput: debounce((e) => { q = e.target.value; paint(); }, 120) })), list);
  function paint() {
    clear(list);
    const needle = foldKey(q);
    const qs = [...app.quotes].filter((x) => !needle || foldKey(`${x.text} ${x.comment || ''} ${(bookById(x.bookId) || {}).title || ''}`).includes(needle)).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    if (!qs.length) { list.append(needle ? empty('Aucune citation ne correspond.') : empty('Aucune citation. Recopie un passage qui t\'a marqué.', 'Ajouter une citation', () => openQuoteSheet({}))); return; }
    list.append(h('div', { class: 'stack rise' }, qs.map((x) => quoteCard(x, bookById(x.bookId)))));
  }
  paint();
  return root;
}

export function quoteCard(qt, book) {
  return h('article', { class: 'card stack', style: { padding: '20px' } },
    h('blockquote', { class: 'quote', style: { margin: 0 } }, `« ${qt.text} »`),
    qt.comment ? h('p', { class: 'sub ink2', style: { borderLeft: '2px solid var(--line)', paddingLeft: '12px' } }, qt.comment) : null,
    h('div', { class: 'row-flex between' }, h('span', { class: 'ref' }, `${book ? book.title : 'Sans livre'}${qt.page ? `, p. ${qt.page}` : ''}`),
      h('button', { class: 'icon-btn', 'aria-label': 'Actions sur cette citation', onclick: () => openQuoteMenu(qt, book) }, icon('more'))));
}

function openQuoteMenu(qt, book) {
  const sh = sheet({ title: 'Cette citation', content: (body) => {
    const style = app.settings.citationStyle;
    const copy = async (text, ok) => { try { await navigator.clipboard.writeText(text); toast(ok); } catch { toast('La copie a échoué. Sélectionne le texte à la main.'); } };
    const refs = book ? (style === 'bibtex' ? bibtex(book, qt.page).text : style === 'chicago' ? chicago(book, qt.page).note : apa(book, qt.page).inText) : '';
    const act = (label, fn, danger) => h('button', { class: 'item', style: danger ? { color: 'var(--alert)' } : {}, onclick: () => { sh.close(); setTimeout(fn, 260); } }, h('span', { class: 'grow' }, label));
    body.append(h('blockquote', { class: 'quote', style: { margin: 0 } }, `« ${qt.text} »`), book ? h('p', { class: 'ref' }, refs) : null,
      h('div', { class: 'list' },
        act('Copier la citation avec sa référence', () => copy(`« ${qt.text} »${book ? ' ' + refs : ''}`, 'Citation copiée.')),
        book ? act('Copier la référence complète', () => copy(style === 'bibtex' ? bibtex(book, qt.page).text : style === 'chicago' ? chicago(book, qt.page).bibliography : apa(book, qt.page).reference, 'Référence copiée.')) : null,
        act(qt.favorite ? 'Retirer des favorites' : 'Marquer comme favorite', async () => { await saveQuote({ ...qt, favorite: qt.favorite ? 0 : 1 }); }),
        act('Modifier', () => openQuoteSheet({ quote: qt })),
        act('Supprimer', async () => { await deleteQuote(qt.id); toast('Citation supprimée.', { action: 'Annuler', onAction: () => undoDelete('quotes', qt.id), ms: 10000 }); }, true)));
  } });
}

export function openQuoteSheet({ bookId = null, quote = null } = {}) {
  const s = { text: quote ? quote.text : '', page: quote ? quote.page || '' : '', comment: quote ? quote.comment || '' : '', bookId: quote ? quote.bookId : bookId, lang: quote ? quote.lang : 'fr' };
  let err, bookSel, photoId = null;
  sheet({ title: quote ? 'Modifier la citation' : 'Nouvelle citation', full: true, content: (body) => {
    const ta = autogrow(h('textarea', { class: 'input serif', rows: 5, autofocus: '', placeholder: 'Recopie le passage', oninput: (e) => (s.text = e.target.value) }, s.text));
    const photo = h('input', { type: 'file', accept: 'image/*', capture: 'environment', hidden: true, onchange: async (e) => { const f = e.target.files[0]; if (!f) return; try { const r = await resizeImage(f, { maxSide: 1600, quality: 0.8 }); s._photo = r; note.textContent = 'Photo jointe. Pour en tirer le texte : touche le champ, puis « Scanner du texte » dans le menu du clavier.'; ta.focus(); } catch { note.textContent = 'Cette photo n\'a pas pu être lue.'; } } });
    const note = h('p', { class: 'hint', role: 'status' });
    bookSel = h('select', { class: 'input', onchange: (e) => (s.bookId = e.target.value || null) }, h('option', { value: '' }, 'Sans livre'), app.books.filter((b) => b.status !== 'toread' || b.id === s.bookId).concat(app.books.filter((b) => b.status === 'toread' && b.id !== s.bookId)).map((b) => h('option', { value: b.id, selected: b.id === s.bookId }, b.title)));
    const page = h('input', { class: 'input mono', inputmode: 'text', placeholder: 'Ex. 142 ou xii', value: s.page, oninput: (e) => (s.page = e.target.value.trim()) });
    const com = h('textarea', { class: 'input', rows: 3, placeholder: 'Facultatif', oninput: (e) => (s.comment = e.target.value) }, s.comment);
    err = h('p', { class: 'err', role: 'alert' });
    body.append(field('Citation', ta), photo, h('button', { class: 'btn sec block small', onclick: () => photo.click() }, icon('camera'), 'Photographier la page'), note,
      field('Livre', bookSel), field('Page', page), field('Ton commentaire', com), h('div', { class: 'field' }, h('span', { class: 'label' }, 'Langue'), segmented(app.settings.langs.map((l) => [l, l.toUpperCase()]), s.lang, (v) => (s.lang = v), 'Langue de la citation')), err);
  }, footer: (f, api) => f.append(h('button', { class: 'btn block', onclick: async () => {
    if (!s.text.trim()) { err.textContent = 'Écris ou colle le passage.'; return; }
    try {
      const rec = await saveQuote({ ...(quote || {}), text: s.text.trim(), page: s.page || undefined, comment: s.comment.trim() || undefined, bookId: s.bookId || null, lang: s.lang, sourceKind: s._photo ? 'photo' : quote ? quote.sourceKind : 'typed' });
      if (s._photo) await app.repo.save('media', { kind: 'quote_photo', ownerKind: 'quote', ownerId: rec.id, mime: 'image/jpeg', w: s._photo.w, h: s._photo.h, bytes: s._photo.blob.size, sha256: String(s._photo.blob.size), blob: s._photo.blob }, { event: false });
      api.close(); toast('Citation enregistrée.');
    } catch { err.textContent = 'L\'enregistrement a échoué. Réessaie.'; }
  } }, 'Enregistrer')) });
}
