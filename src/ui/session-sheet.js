import { h, clear, icon, append } from './dom.js';
import { sheet, toast, go } from './shell.js';
import { field, segmented } from './components.js';
import { app, rhythmSessions, addSession, deleteSession, undoDelete, readingBooks, bookById, bookStats, today, rhythm, saveBook } from '../app.js';
import { suggestedChip, validateMinutes, timerMinutes, CATCHUP_DAYS_BACK, goalUnit, derivePages, fmtUnit, MAX_SESSION_PAGES } from '../domain/rhythm.js';
import { dayToISO, formatDay, dayName, weekStart } from '../domain/time.js';
import { SUPPORTS } from '../data/defaults.js';
import { tick, tickDouble } from './haptic.js';

const TIMER_KEY = 'verso.timer';
export const getTimer = () => { try { return JSON.parse(localStorage.getItem(TIMER_KEY)); } catch { return null; } };
const setTimer = (t) => { try { t ? localStorage.setItem(TIMER_KEY, JSON.stringify(t)) : localStorage.removeItem(TIMER_KEY); } catch {} };
const fmtClock = (ms) => { const s = Math.floor(ms / 1000); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };

/** Ouvre la feuille de saisie. opts : { bookId, day (entier), minutes } */
export function openSessionSheet(opts = {}) {
  const books = readingBooks();
  const t0 = getTimer();
  const sessionsForChip = rhythmSessions().map((x) => ({ ...x, createdAt: Date.parse(x.createdAt) }));
  const state = {
    bookId: opts.bookId !== undefined ? opts.bookId : t0?.bookId ?? (books[0] ? books[0].id : null),
    minutes: opts.minutes ?? suggestedChip(sessionsForChip),
    page: '', pages: '', pagesTouched: false, pageTouched: false, day: opts.day ?? today(), support: app.settings.defaultSupport, confirmBig: false, confirmNoPages: false,
  };
  let minutesInput, ruler, pageInput, pagesInput, saveBtn, msg, timerBox, timerTick;
  const prevPage = () => (state.bookId && bookById(state.bookId) ? bookStats(bookById(state.bookId)).lastPage : null);
  const unitOfDay = () => goalUnit(app.settings.goalHistory, weekStart(state.day));
  let syncing = false;

  const setMinutes = (m, fromRuler = false) => {
    state.minutes = Math.max(0, Math.min(600, Math.round(m)));
    state.confirmBig = false;
    minutesInput.value = state.minutes || '';
    if (!fromRuler && ruler) { syncing = true; ruler.scrollTo({ left: Math.min(state.minutes, 120) * 10 + 5, behavior: (matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'reduce') ? 'auto' : 'smooth' }); setTimeout(() => (syncing = false), 350); }
    updateSave();
  };
  const updateSave = () => {
    if (!saveBtn) return;
    const v = validateMinutes(state.minutes);
    saveBtn.disabled = !v.ok;
    saveBtn.textContent = v.ok && v.needsConfirm ? (state.confirmBig ? `Oui, enregistrer ${state.minutes} min` : `Enregistrer ${state.minutes} min`) : 'Enregistrer';
  };

  const content = (body, api) => {
    if (books.length > 0 || state.bookId) {
      const chips = h('div', { class: 'chips', role: 'radiogroup', 'aria-label': 'Livre lu' });
      const allBooks = [...books];
      if (state.bookId && !allBooks.find((b) => b.id === state.bookId) && bookById(state.bookId)) allBooks.unshift(bookById(state.bookId));
      for (const b of allBooks.slice(0, 6)) chips.append(h('button', { class: 'chip', role: 'radio', 'aria-checked': String(b.id === state.bookId), onclick: (e) => { state.bookId = b.id; for (const c of chips.children) c.setAttribute('aria-checked', String(c === e.currentTarget)); } }, b.title.length > 24 ? b.title.slice(0, 23) + '…' : b.title));
      chips.append(h('button', { class: 'chip', role: 'radio', 'aria-checked': String(state.bookId === null), onclick: (e) => { state.bookId = null; for (const c of chips.children) c.setAttribute('aria-checked', String(c === e.currentTarget)); } }, 'Autre lecture'));
      body.append(chips);
    }

    minutesInput = h('input', { class: 'num-hero', type: 'text', inputmode: 'numeric', pattern: '[0-9]*', 'aria-label': 'Minutes lues', value: String(state.minutes), style: { width: '3.2ch', background: 'transparent', border: '0', textAlign: 'center', padding: '0', color: 'var(--ink)' }, oninput: (e) => { const v = parseInt(e.target.value.replace(/\D/g, ''), 10); state.minutes = Number.isFinite(v) ? Math.min(600, v) : 0; state.confirmBig = false; if (ruler) { syncing = true; ruler.scrollLeft = Math.min(state.minutes, 120) * 10 + 5; setTimeout(() => (syncing = false), 120); } updateSave(); } });
    const minus = h('button', { class: 'icon-btn', 'aria-label': 'Retirer 5 minutes', onclick: () => setMinutes(Math.max(0, state.minutes - 5)) }, h('span', { class: 'num-3', 'aria-hidden': 'true' }, '−5'));
    const plus = h('button', { class: 'icon-btn', 'aria-label': 'Ajouter 5 minutes', onclick: () => setMinutes(state.minutes + 5) }, h('span', { class: 'num-3', 'aria-hidden': 'true' }, '+5'));
    body.append(h('div', { class: 'row-flex between', style: { justifyContent: 'center', gap: '20px' } }, minus, h('div', { style: { textAlign: 'center' } }, minutesInput, h('div', { class: 'ink2' }, 'minutes')), plus));

    const track = h('div', { class: 'track', 'aria-hidden': 'true' });
    for (let i = 0; i <= 120; i++) track.append(h('div', { class: 'tick' + (i % 5 === 0 ? ' five' : '') }));
    ruler = h('div', { class: 'ruler', 'aria-hidden': 'true', onscroll: () => { if (syncing) return; const v = Math.max(0, Math.round((ruler.scrollLeft - 5) / 10)); if (v !== state.minutes) { state.minutes = v; state.confirmBig = false; minutesInput.value = v || ''; tick(); updateSave(); } } }, track);
    body.append(h('div', { class: 'ruler-wrap' }, ruler));
    syncing = true; requestAnimationFrame(() => { ruler.scrollLeft = Math.min(state.minutes, 120) * 10 + 5; setTimeout(() => (syncing = false), 200); });

    const chipRow = h('div', { class: 'chips', style: { justifyContent: 'center' } });
    for (const m of [5, 10, 20, 30, 45]) chipRow.append(h('button', { class: 'chip', onclick: () => setMinutes(m) }, `${m} min`));
    body.append(chipRow);

    const pagesSlot = h('div', { class: 'stack' });
    body.append(pagesSlot);
    // Chronomètre facultatif
    timerBox = h('div', { class: 'card stack' });
    body.append(timerBox);
    renderTimer();

    pageInput = h('input', { class: 'input mono', type: 'text', inputmode: 'numeric', pattern: '[0-9]*', placeholder: 'Facultatif', oninput: (e) => {
      state.page = e.target.value.replace(/\D/g, ''); state.pageTouched = true; state.confirmNoPages = false;
      if (!state.pagesTouched) { const d = derivePages(parseInt(state.page, 10), prevPage()); state.pages = d ? String(d) : ''; pagesInput.value = state.pages; }
    } });
    pagesInput = h('input', { class: 'input mono', type: 'text', inputmode: 'numeric', pattern: '[0-9]*', placeholder: unitOfDay() === 'pages' ? 'À noter' : 'Facultatif', 'aria-label': 'Pages lues', oninput: (e) => {
      state.pages = e.target.value.replace(/\D/g, ''); state.pagesTouched = true; state.confirmNoPages = false;
      const pv = prevPage();
      if (!state.pageTouched && pv && state.pages) { state.page = String(pv + parseInt(state.pages, 10)); pageInput.value = state.page; }
    } });
    const dayOpts = [];
    for (let i = 0; i <= CATCHUP_DAYS_BACK; i++) { const d = today() - i; dayOpts.push(h('option', { value: String(d), selected: d === state.day }, i === 0 ? 'Aujourd\'hui' : i === 1 ? 'Hier' : `${dayName(d)} ${formatDay(d)}`)); }
    const daySel = h('select', { class: 'input', onchange: (e) => (state.day = Number(e.target.value)) }, dayOpts);
    const lastPage = state.bookId ? bookStats(bookById(state.bookId) || {}).lastPage : null;
    const pagesField = field('Pages lues', pagesInput, unitOfDay() === 'pages' ? 'Elles comptent dans ton objectif de la semaine.' : undefined);
    const pageField = field(lastPage ? `Page atteinte (dernière : ${lastPage})` : 'Page atteinte', pageInput);
    if (unitOfDay() === 'pages') pagesSlot.append(pagesField, pageField);
    body.append(h('div', { class: 'stack' }, ...(unitOfDay() === 'pages' ? [] : [pageField, pagesField]), field('Jour', daySel), h('div', { class: 'field' }, h('span', { class: 'label', id: 'sup-l' }, 'Support'), segmented(SUPPORTS, state.support, (v) => (state.support = v), 'Support de lecture'))));
    msg = h('p', { class: 'err', role: 'alert', style: { margin: '0 0 10px', textAlign: 'center' } });
    body._api = api;
  };

  function renderTimer() {
    clear(timerBox);
    clearInterval(timerTick);
    const t = getTimer();
    if (!t) {
      timerBox.append(h('div', { class: 'row-flex between' }, h('div', null, h('div', { class: 'headline' }, 'Chronomètre'), h('div', { class: 'hint' }, 'Facultatif. Il continue si tu quittes l\'app.')), h('button', { class: 'btn sec small', onclick: () => { setTimer({ start: Date.now(), pauses: [], bookId: state.bookId }); tickDouble(); renderTimer(); } }, icon('timer'), 'Démarrer')));
      return;
    }
    const clock = h('div', { class: 'num-2', 'aria-live': 'off' });
    const elapsed = () => { const e = Date.now(); let ms = e - t.start; for (const p of t.pauses) ms -= (p.end ?? e) - p.start; return ms; };
    const paused = t.pauses.length && t.pauses[t.pauses.length - 1].end === undefined;
    const upd = () => (clock.textContent = fmtClock(elapsed()));
    upd();
    timerTick = setInterval(() => { if (!clock.isConnected) return clearInterval(timerTick); upd(); }, 1000);
    timerBox.append(h('div', { class: 'row-flex between' }, h('div', null, h('div', { class: 'hint' }, paused ? 'En pause' : 'Chronomètre en cours'), clock),
      h('div', { class: 'row-flex' },
        h('button', { class: 'btn sec small', onclick: () => { const x = getTimer(); if (paused) x.pauses[x.pauses.length - 1].end = Date.now(); else x.pauses.push({ start: Date.now() }); setTimer(x); renderTimer(); } }, paused ? 'Reprendre' : 'Pause'),
        h('button', { class: 'btn small', onclick: () => { const x = getTimer(); const m = timerMinutes(x.start, Date.now(), x.pauses); setTimer(null); setMinutes(Math.min(m, 600)); renderTimer(); } }, 'Arrêter'))));
  }

  const footer = (foot, api) => {
    saveBtn = h('button', { class: 'btn block', onclick: () => save(api) }, 'Enregistrer');
    foot.append(msg, saveBtn);
    updateSave();
  };

  async function save(api) {
    msg.textContent = '';
    const v = validateMinutes(state.minutes);
    if (!v.ok) { msg.textContent = 'Indique entre 1 et 600 minutes.'; return; }
    if (v.needsConfirm && !state.confirmBig) { state.confirmBig = true; updateSave(); msg.textContent = `${state.minutes} min, c'est long. Touche encore pour confirmer.`; return; }
    const page = state.page ? parseInt(state.page, 10) : undefined;
    const pagesIn = state.pages ? parseInt(state.pages, 10) : undefined;
    if (pagesIn !== undefined && (pagesIn < 1 || pagesIn > MAX_SESSION_PAGES)) { msg.textContent = `Pages lues : entre 1 et ${MAX_SESSION_PAGES}.`; return; }
    const unit = unitOfDay();
    if (unit === 'pages' && !pagesIn && !(page && derivePages(page, prevPage())) && !state.confirmNoPages) { state.confirmNoPages = true; msg.textContent = 'Sans pages lues, cette séance ne compte pas dans ton objectif en pages. Touche encore pour l\'enregistrer quand même.'; return; }
    saveBtn.disabled = true;
    const book = state.bookId ? bookById(state.bookId) : null;
    const prevPageV = prevPage();
    try {
      const day = dayToISO(state.day);
      const s = await addSession({ bookId: state.bookId, minutes: state.minutes, pageTo: page, pages: pagesIn, day, support: state.support });
      tickDouble();
      setTimer(null);
      const r = rhythm();
      saveBtn.replaceChildren(svgCheck(), ' Enregistré');
      msg.replaceWith(h('p', { role: 'status', class: 'headline', style: { textAlign: 'center' } }, `Séance enregistrée : ${state.minutes} minutes${s.pages ? `, ${fmtUnit(s.pages, 'pages')}` : ''}.`));
      setTimeout(() => {
        api.close();
        const rel = page && prevPageV && page < prevPageV ? ` Page ${page}, relecture ?` : '';
        const tail = r.accomplished ? 'Semaine accomplie.' : r.remaining ? `Il reste ${fmtUnit(r.remaining, r.unit)} d'ici dimanche.` : '';
        toast(`Séance notée.${rel} ${tail}`.trim(), { action: 'Annuler', onAction: async () => { await deleteSession(s.id); toast('Séance supprimée.'); } });
        if (book && page && book.pageCount && page >= book.pageCount) { import('./screens/book.js').then((m) => m.openFinishSheet(book.id)); }
      }, 750);
    } catch (e) {
      saveBtn.disabled = false;
      msg.textContent = e.code === 'duplicate' ? 'Cette séance vient d\'être notée. Attends une minute pour en ajouter une identique.' : 'L\'enregistrement a échoué. Exporte tes données depuis les réglages, puis réessaie.';
    }
  }

  return sheet({ title: 'Noter ma lecture', content, footer, full: false });
}

function svgCheck() {
  const ns = 'http://www.w3.org/2000/svg';
  const s = document.createElementNS(ns, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'ico check'); s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(ns, 'path'); p.setAttribute('d', 'M5 12.5l4.5 4.5L19 7.5'); s.append(p); return s;
}
