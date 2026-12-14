import { h, clear, icon, debounce } from '../dom.js';
import { go, toast, sheet } from '../shell.js';
import { coverEl, ribbon, empty, segmented } from '../components.js';
import { app, bookStats, setStatus } from '../../app.js';
import { searchBooks, fetchSynopsis, fetchCover, probeImage, resizeImage } from '../../services/catalog.js';
import { foldKey } from '../../lib/text.js';
import { toIsbn13 } from '../../lib/isbn.js';
import { openBookForm } from './book.js';
import { tintFromImage } from '../../lib/color.js';
import { setCover, saveBook, newBookDraft, findDuplicate } from '../../app.js';
import { openScanner } from './scanner.js';

let seg = 'reading';
let q = '';
const SEGS = [['reading', 'En cours'], ['toread', 'À lire'], ['finished', 'Lus'], ['abandoned', 'Rangés']];

export function booksScreen() {
  const root = h('div', { class: 'screen' });
  root.append(h('div', { class: 'top' }, h('h1', { class: 'h-large' }, 'Livres'), h('a', { class: 'icon-btn', href: '#/livres/ajout', 'aria-label': 'Ajouter un livre' }, icon('plus'))));
  const list = h('div', { class: 'stack' });
  const search = h('div', { class: 'search' }, icon('search'), h('input', { class: 'input', type: 'search', placeholder: 'Rechercher un titre ou un auteur', 'aria-label': 'Rechercher dans mes livres', value: q, oninput: debounce((e) => { q = e.target.value; paint(); }, 120) }));
  const counts = Object.fromEntries(SEGS.map(([k]) => [k, app.books.filter((b) => b.status === k).length]));
  const tabs = segmented(SEGS.map(([k, t]) => [k, `${t} ${counts[k]}`]), seg, (v) => { seg = v; paint(); }, 'Filtrer par statut');
  root.append(search, tabs, list);
  function paint() {
    clear(list);
    const needle = foldKey(q);
    let books = app.books.filter((b) => (needle ? true : b.status === seg)).filter((b) => !needle || foldKey(`${b.title} ${(b.authors || []).join(' ')}`).includes(needle));
    books = books.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
    if (!books.length) {
      list.append(needle ? empty('Aucun livre ne correspond.') : empty(seg === 'reading' ? 'Aucun livre en cours.' : seg === 'toread' ? 'Ta pile à lire est vide.' : seg === 'finished' ? 'Ton mur commence avec le premier livre terminé.' : 'Rien n\'est rangé.', 'Ajouter un livre', null, '#/livres/ajout'));
      return;
    }
    if (seg === 'finished' && !needle) {
      list.append(h('div', { class: 'rise', style: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' } }, books.map((b) => h('a', { href: `#/livres/${b.id}`, 'aria-label': b.title, onclick: (e) => { e.currentTarget.firstChild.style.viewTransitionName = 'cover'; } }, gridCover(b)))));
      return;
    }
    list.append(h('div', { class: 'list rise' }, books.map((b) => {
      const st = bookStats(b);
      const c = coverEl(b, 's');
      return h('a', { class: 'item', href: `#/livres/${b.id}`, onclick: () => { c.style.viewTransitionName = 'cover'; } }, c,
        h('div', { class: 'grow' }, h('div', { class: 'headline serif', style: { fontWeight: 600, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' } }, b.title), h('div', { class: 'sub ink2' }, (b.authors || []).join(', ')),
          b.status === 'reading' && b.pageCount ? h('div', { style: { marginTop: '6px' } }, ribbon(st.percent, { label: `Progression de ${b.title}` })) : null),
        icon('chev', 'chev'));
    })));
  }
  paint();
  return root;
}
function gridCover(b) { const c = coverEl(b, 'm'); c.style.width = '100%'; return c; }

/* ---------- Ajout ---------- */
export function addBookScreen() {
  const root = h('div', { class: 'screen' });
  const results = h('div', { class: 'stack', 'aria-live': 'polite' });
  const status = h('p', { class: 'hint', role: 'status' });
  let ctl;
  const manualFrom = (q) => { const t = (q || '').trim(); const isbn = toIsbn13(t); return openBookForm(null, { draft: isbn ? { isbn13: isbn } : t ? { title: t } : undefined, onSaved: (b) => { toast('Livre ajouté.'); go(`/livres/${b.id}`); } }); };
  const run = async (query) => {
    clear(results); status.textContent = '';
    if (!query.trim()) return;
    if (!navigator.onLine) { status.textContent = 'Hors ligne. Tu peux saisir le livre à la main.'; return; }
    status.textContent = 'Recherche en cours';
    ctl && ctl.abort(); ctl = new AbortController();
    try {
      const rs = await searchBooks(query, { signal: ctl.signal });
      status.textContent = rs.length ? '' : 'Aucun résultat. Les parutions récentes arrivent avec retard dans les catalogues gratuits.';
      if (!rs.length) results.append(h('button', { class: 'btn block', onclick: () => manualFrom(query) }, toIsbn13(query.trim()) ? 'Ajouter ce livre à la main, ISBN déjà rempli' : `Ajouter « ${query.trim().slice(0, 40)} » à la main`));
      results.append(h('div', { class: 'list rise' }, rs.map((r) => h('button', { class: 'item', onclick: () => pick(r) },
        resultCover(r), h('div', { class: 'grow' }, h('div', { class: 'headline serif', style: { fontWeight: 600 } }, r.title), h('div', { class: 'sub ink2' }, (r.authors || []).join(', ')), h('div', { class: 'ref' }, [r.publisher, r.publishedYear, r.pageCount && `${r.pageCount} p.`].filter(Boolean).join(', '))), icon('chev', 'chev')))));
    } catch (e) { if (e.name !== 'AbortError') status.textContent = 'La recherche n\'a pas abouti. Réessaie ou saisis le livre à la main.'; }
  };
  const input = h('input', { class: 'input', type: 'search', enterkeyhint: 'search', placeholder: 'Titre, auteur ou ISBN', 'aria-label': 'Rechercher un livre à ajouter', autofocus: '', onkeydown: (e) => { if (e.key === 'Enter') run(e.target.value); } });
  root.append(h('div', { class: 'top' }, h('a', { class: 'icon-btn', href: '#/livres', 'aria-label': 'Retour aux livres' }, icon('back')), h('h1', { class: 'h2', style: { alignSelf: 'center' } }, 'Ajouter un livre'), h('span', { style: { width: '44px' } })),
    h('div', { class: 'stack' },
      h('div', { class: 'search' }, icon('search'), input),
      h('div', { class: 'row-flex' }, h('button', { class: 'btn small grow', onclick: () => run(input.value) }, 'Chercher'), h('button', { class: 'btn sec small grow', onclick: () => openScanner((code) => { input.value = code; run(code); }) }, icon('barcode'), 'Scanner')),
      status, results,
      h('hr', { class: 'hr' }),
      h('button', { class: 'btn ghost block', onclick: () => manualFrom(input.value) }, 'Saisir à la main')));
  return root;
}

function resultCover(r) {
  const el = h('div', { class: 'cover s', style: { background: 'var(--fill)' } });
  if (r.coverUrl) { const img = new Image(); img.alt = ''; img.src = r.coverUrl; img.onload = () => el.append(img); }
  return el;
}

async function pick(r) {
  const draft = { ...r };
  const sh = sheet({ title: 'Ajouter ce livre', content: (body, api) => {
    const stat = h('p', { class: 'hint', role: 'status' }, 'Récupération de la couverture');
    let chosen = 'toread';
    const syn = h('p', { class: 'ink2 syn-preview', hidden: '' }, r.synopsis || '');
    if (r.synopsis) syn.hidden = false;
    body.append(h('div', { class: 'row-flex', style: { alignItems: 'flex-start' } }, resultCover(r), h('div', { class: 'grow' }, h('div', { class: 'h3 serif' }, r.title), h('div', { class: 'ink2' }, (r.authors || []).join(', ')), h('div', { class: 'ref' }, [r.publisher, r.publishedYear, r.pageCount && `${r.pageCount} p.`, r.isbn13].filter(Boolean).join(' · ')))),
      syn, h('div', { class: 'field' }, h('span', { class: 'label' }, 'Statut'), segmented([['toread', 'À lire'], ['reading', 'Je le lis']], chosen, (v) => (chosen = v), 'Statut')), stat);
    (async () => {
      fetchSynopsis(r).then((s) => { if (s) { draft.synopsis = s; syn.textContent = s; syn.hidden = false; } });
      let cover = null;
      for (const u of [r.coverUrl, r.altCover, r.isbn13 && `https://covers.openlibrary.org/b/isbn/${r.isbn13}-L.jpg?default=false`].filter(Boolean)) { cover = await fetchCover(u); if (cover) { cover.url = u; break; } }
      if (cover) stat.textContent = 'Couverture trouvée.'; else {
        for (const u of [r.coverUrl, r.altCover].filter(Boolean)) { const img = await probeImage(u); if (img) { draft.coverUrl = u; cover = { hotlink: true }; break; } }
        stat.textContent = cover ? 'Couverture trouvée.' : 'Pas de couverture en ligne. Tu pourras la photographier, sinon Verso en dessine une.';
      }
      draft._cover = cover; draft._chosen = () => chosen;
      draft._ready = true;
    })();
    api.footer.append(h('button', { class: 'btn block', onclick: async () => {
      const base = newBookDraft({ ...r, status: chosen, coverUrl: draft.coverUrl, synopsis: draft.synopsis || r.synopsis, coverSource: draft._cover ? (draft._cover.hotlink ? 'hotlink' : 'online') : 'typo', coverStatus: draft._cover ? 'ok' : 'none' });
      const dup = findDuplicate(base);
      if (dup && !api.footer.dataset.ok) { stat.textContent = `« ${dup.title} » est déjà dans ta bibliothèque. Touche encore pour l'ajouter quand même.`; api.footer.dataset.ok = '1'; return; }
      let tint;
      if (draft._cover && draft._cover.blob) { try { const bmp = await createImageBitmap(draft._cover.blob); tint = tintFromImage(bmp); } catch {} }
      const saved = await saveBook({ ...base, coverTint: tint }, { cover: draft._cover && draft._cover.blob ? { blob: draft._cover.blob, w: draft._cover.w, h: draft._cover.h, source: 'online' } : undefined });
      api.close(); toast('Livre ajouté.'); go(`/livres/${saved.id}`);
    } }, 'Ajouter'));
  }, footer: () => {} });
}
