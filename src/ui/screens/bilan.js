import { h, clear, icon } from '../dom.js';
import { setTint } from '../shell.js';
import { coverEl, ribbon, empty, segmented, bookTint } from '../components.js';
import { app, today, rhythmSessions, bookById, valueByDay } from '../../app.js';
import { rhythmAt, recentWeeks, weekSummary, fmtUnit } from '../../domain/rhythm.js';
import { weekStart, formatDay, formatMinutes, dayFromISO } from '../../domain/time.js';
import { yearSummary, milestones, totalMinutes } from '../../domain/stats.js';
import { coverBg } from '../../lib/color.js';

let view = 'week';
let year = new Date().getFullYear();
const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

export function bilanScreen() {
  setTint(null);
  const root = h('div', { class: 'screen' });
  root.append(h('div', { class: 'top' }, h('h1', { class: 'h-large' }, 'Bilan'), h('a', { class: 'icon-btn', href: '#/reglages', 'aria-label': 'Réglages' }, icon('gear'))));
  const body = h('div', { class: 'stack', style: { display: 'grid', gap: '32px' } });
  root.append(segmented([['week', 'Semaine'], ['year', 'Année'], ['wall', 'Mur']], view, (v) => { view = v; paint(); }, 'Période du bilan'), body);
  function paint() { clear(body); (view === 'week' ? weekView : view === 'year' ? yearView : wallView)(body); }
  paint();
  return root;
}

function weekView(body) {
  const t = today();
  const w = weekStart(t);
  const settings = { goalHistory: app.settings.goalHistory, lightWeeks: app.settings.lightWeeks };
  const sessions = rhythmSessions();
  const sum = weekSummary(sessions, settings, w);
  const idx = valueByDay(sum.unit);
  const names = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
  const max = Math.max(sum.unit === 'pages' ? 30 : 60, ...[0, 1, 2, 3, 4, 5, 6].map((i) => idx.get(w + i) || 0));
  body.append(h('section', { class: 'card stack', 'aria-label': 'Semaine en cours' },
    h('h2', { class: 'headline' }, `Semaine du ${formatDay(w)} au ${formatDay(w + 6)}`),
    h('div', null, h('span', { class: 'num-hero' }, sum.value), h('span', { class: 'ink2' }, ` ${sum.unit === 'pages' ? 'pages' : 'min'} sur ${sum.goal}`)),
    ribbon(Math.min(100, Math.round((sum.value / Math.max(1, sum.goal)) * 100)), { label: sum.unit === 'pages' ? 'Pages de la semaine' : 'Minutes de la semaine', shine: sum.accomplished }),
    h('div', { class: 'days' }, [0, 1, 2, 3, 4, 5, 6].map((i) => { const m = idx.get(w + i) || 0; return h('div', { class: w + i === t ? 'today' : '', role: 'img', 'aria-label': `${names[i]} : ${m ? (sum.unit === 'pages' ? m + ' pages' : m + ' minutes') : 'rien noté'}` }, h('span', { class: 'spine' + (m ? '' : ' none'), style: { '--bh': m ? Math.max(6, Math.round((m / max) * 48)) : 4 } }), h('span', { class: 'd', 'aria-hidden': 'true' }, names[i])); })),
    h('p', { class: 'ink2' }, `${sum.presentDays} jour${sum.presentDays > 1 ? 's' : ''} lu${sum.presentDays > 1 ? 's' : ''}, ${sum.booksTouched} livre${sum.booksTouched > 1 ? 's' : ''}${sum.light ? ', semaine allégée' : ''}.`),
    sum.accomplished ? h('p', null, 'Semaine accomplie. Une nouvelle semaine s\'ouvre lundi.') : null));

  const weeks = recentWeeks(sessions, settings, t, 8);
    if (weeks.length) body.append(h('section', { class: 'stack', 'aria-label': 'Semaines précédentes' }, h('h2', { class: 'h2' }, 'Semaines précédentes'),
    h('div', { class: 'list' }, weeks.slice().reverse().map((x) => h('div', { class: 'item' }, h('div', { class: 'grow' }, h('div', { class: 'headline' }, `${formatDay(x.weekStart)} au ${formatDay(x.weekStart + 6)}`), h('div', { class: 'sub ink2' }, `${x.unit === 'pages' ? fmtUnit(x.value, 'pages') : formatMinutes(x.minutes)}${x.unit === 'pages' ? ` sur ${x.goal}` : ''}, ${x.presentDays} jour${x.presentDays > 1 ? 's' : ''}${x.light ? ', allégée' : ''}`)),
      h('span', { class: 'cap', style: { padding: '2px 10px', borderRadius: '999px', background: x.accomplished ? 'var(--ink)' : 'var(--fill)', color: x.accomplished ? 'var(--bg)' : 'var(--ink2)' } }, x.accomplished ? 'Accomplie' : 'Ouverte'))))));

  const m = milestones(totalMinutes(app.sessions));
  if (app.settings.congrats !== 'none') body.append(h('section', { class: 'card stack', 'aria-label': 'Cumul de lecture' }, h('h2', { class: 'headline' }, 'Cumul'), h('div', null, h('span', { class: 'num-2' }, m.hours), h('span', { class: 'ink2' }, ' heures de lecture')),
    m.next ? h('p', { class: 'ink2' }, `Prochain jalon : ${m.next} h.${m.last ? ` Dernier franchi : ${m.last} h.` : ''}`) : h('p', { class: 'ink2' }, 'Tous les jalons sont franchis.'),
    h('div', { class: 'chips' }, [10, 25, 50, 100, 250, 500, 1000].map((j) => h('span', { class: 'chip', style: m.passed.includes(j) ? { minHeight: '36px' } : { minHeight: '36px', background: 'transparent', boxShadow: 'inset 0 0 0 1.5px var(--ink3)', color: 'var(--ink2)' }, 'aria-label': `${j} heures ${m.passed.includes(j) ? 'franchies' : 'à venir'}` }, `${j} h${m.passed.includes(j) ? ' ✓' : ''}`)))));
}

function yearView(body) {
  const ys = yearSummary(app.books, app.readings, app.sessions, year);
  const years = [...new Set([...ys.years.map(Number), new Date().getFullYear()])].sort();
  const yy = h('div', { class: 'row-flex', style: { justifyContent: 'space-between' } },
    h('button', { class: 'icon-btn', 'aria-label': 'Année précédente', disabled: year <= years[0], onclick: () => { year--; clear(body); yearView(body); } }, icon('back')),
    h('h2', { class: 'h1' }, String(year)),
    h('button', { class: 'icon-btn', 'aria-label': 'Année suivante', disabled: year >= years[years.length - 1], onclick: () => { year++; clear(body); yearView(body); } }, icon('chev')));
  body.append(yy);
  if (!ys.books && !ys.minutes) { body.append(empty('Ton année commence au premier livre.')); return; }
  body.append(h('section', { class: 'card', 'aria-label': `Résumé ${year}` }, h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', textAlign: 'center', gap: '8px' } },
    st(ys.books, ys.books > 1 ? 'livres' : 'livre'), st(ys.pages ? ys.pages.toLocaleString('fr-FR') : '-', 'pages'), st(Math.round(ys.minutes / 60), 'heures'))));
  if (ys.finished.length) {
    const maxMin = Math.max(60, ...ys.finished.map((f) => f.minutes));
    const maxPg = Math.max(100, ...ys.finished.map((f) => f.pages || 200));
    body.append(h('section', { class: 'stack', 'aria-label': 'Livres de l\'année' }, h('h2', { class: 'h2' }, 'Tes livres'),
      h('div', { style: { display: 'flex', alignItems: 'flex-end', gap: '4px', height: '140px', overflowX: 'auto', paddingBottom: '4px' }, role: 'group', 'aria-label': 'Livres terminés' }, ys.finished.map((f) => h('a', { href: `#/livres/${f.book.id}`, 'aria-label': `${f.book.title}, ${formatMinutes(f.minutes)}, ${f.pages || '?'} pages`, style: { width: `${Math.max(14, Math.round(((f.pages || 200) / maxPg) * 44))}px`, height: `${Math.max(36, Math.round((f.minutes / maxMin) * 130))}px`, background: coverBg(bookTint(f.book)), borderRadius: '3px', flex: 'none' } }))),
      h('p', { class: 'note ink2' }, 'Largeur : nombre de pages. Hauteur : temps de lecture.')));
  }
  const mm = Math.max(60, ...ys.months);
  body.append(h('section', { class: 'stack', 'aria-label': 'Minutes par mois' }, h('h2', { class: 'h2' }, 'Mois par mois'),
    h('div', { class: 'list' }, ys.months.map((m, i) => h('div', { class: 'item', style: { minHeight: '44px' } }, h('span', { style: { width: '3.5rem' }, class: 'ink2' }, MONTHS[i]), h('div', { class: 'grow' }, h('div', { style: { height: '8px', borderRadius: '4px', background: 'var(--ink)', width: `${Math.round((m / mm) * 100)}%`, minWidth: m ? '4px' : '0' } })), h('span', { class: 'num-3', style: { fontSize: '1rem' } }, m ? formatMinutes(m) : '-'))))));
  const quotes = app.quotes.filter((q) => q.createdAt.startsWith(String(year)));
  if (quotes.length) { const q = quotes.find((x) => x.favorite) || quotes[0]; const b = bookById(q.bookId); body.append(h('section', { class: 'stack', 'aria-label': 'Citation de l\'année' }, h('hr', { class: 'hr' }), h('blockquote', { class: 'quote-l', style: { margin: '20px 0 0' } }, `« ${q.text} »`), h('p', { class: 'ref' }, `${b ? b.title : ''}${q.page ? `, p. ${q.page}` : ''}`))); }
}
const st = (n, l) => h('div', null, h('div', { class: 'num-2' }, n), h('div', { class: 'note ink2' }, l));

function wallView(body) {
  const fin = yearSummary(app.books, app.readings, app.sessions, year).years;
  const all = app.readings.filter((r) => r.state === 'finished' && r.endedOn && !r.deletedAt).sort((a, b) => (a.endedOn < b.endedOn ? 1 : -1));
  if (!all.length) { body.append(empty('Ton mur commence avec le premier livre terminé.')); return; }
  const seen = new Set();
  const books = all.map((r) => bookById(r.bookId)).filter((b) => b && !seen.has(b.id) && seen.add(b.id));
  body.append(h('p', { class: 'ink2' }, `${books.length} livre${books.length > 1 ? 's' : ''} terminé${books.length > 1 ? 's' : ''}, du plus récent au plus ancien.`),
    h('div', { class: 'rise', style: { display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '10px' } }, books.map((b) => { const c = coverEl(b, 'm'); c.style.width = '100%'; return h('a', { href: `#/livres/${b.id}`, 'aria-label': b.title, onclick: () => { c.style.viewTransitionName = 'cover'; } }, c); })));
}
