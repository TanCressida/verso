import { h, icon, clear } from '../dom.js';
import { go, setTint } from '../shell.js';
import { coverEl, ribbon, empty, bookTint } from '../components.js';
import { fmtUnit } from '../../domain/rhythm.js';
import { app, rhythmSessions, readingBooks, bookStats, rhythm, today, todayIso, minutesByDay, valueByDay, sessionsOf, addSession, toggleLightWeek } from '../../app.js';
import { momentPhrase, greeting } from '../../domain/moment.js';
import { formatMinutes, dayName, weekdayIndex, formatDay, weekStart } from '../../domain/time.js';
import { openSessionSheet } from '../session-sheet.js';
import { toast } from '../shell.js';
import { openRecoSheet } from './reco.js';

let heroIndex = 0;

export function homeScreen() {
  const now = new Date();
  const t = today();
  const r = rhythm(t);
  const sessions = app.sessions;
  const lastDay = sessions.length ? Math.max(...sessions.map((s) => Date.parse(s.day) / 86400000)) : null;
  const books = readingBooks();
  const root = h('div', { class: 'screen' });

  // En-tête
  root.append(h('div', { class: 'top' },
    h('div', { class: 'stack-s' }, h('p', { class: 'note ink2' }, `${dayName(t)} ${formatDay(t)}`), h('h1', { class: 'h-large' }, greeting(now.getHours()) + (app.settings.name ? `, ${app.settings.name}` : ''))),
    h('a', { class: 'icon-btn', href: '#/reglages', 'aria-label': 'Réglages' }, icon('gear'))));

  root.append(h('p', { class: 'quote-l', style: { marginTop: '12px' } }, momentPhrase(r, { today: t, lastDay, hour: now.getHours(), minute: now.getMinutes(), name: app.settings.name || '' })));

  // Héros : livres en cours
  if (books.length === 0) {
    root.append(h('section', { class: 'card', 'aria-label': 'Aucun livre en cours' }, empty('Quel livre ouvres-tu ?', 'Ajouter un livre', null, '#/livres/ajout')));
    setTint(null);
  } else {
    if (heroIndex >= books.length) heroIndex = 0;
    const scroller = h('div', { class: 'hero', role: 'group', 'aria-label': 'Livres en cours', style: { display: 'flex', gap: '16px', overflowX: 'auto', scrollSnapType: 'x mandatory', margin: '0 calc(-1 * var(--m))', padding: '4px var(--m) 12px', scrollbarWidth: 'none' } });
    books.forEach((b, i) => {
      const st = bookStats(b);
      const pct = st.percent;
      const cover = coverEl(b, 'l');
      scroller.append(h('a', { href: `#/livres/${b.id}`, 'data-i': i, style: { display: 'flex', gap: '16px', flex: books.length > 1 ? '0 0 88%' : '1 1 100%', scrollSnapAlign: 'center', textDecoration: 'none', color: 'inherit' }, onclick: () => { cover.style.viewTransitionName = 'cover'; } },
        cover,
        h('div', { class: 'grow', style: { display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '6px' } },
          h('div', { class: 'h3 serif', style: { fontWeight: 600, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' } }, b.title),
          h('div', { class: 'sub ink2' }, (b.authors || []).join(', ')),
          h('div', { class: 'ref' }, st.lastPage ? (b.pageCount ? `p. ${st.lastPage} sur ${b.pageCount}` : `p. ${st.lastPage}`) : b.pageCount ? `${b.pageCount} pages` : ''))));
    });
    root.append(h('section', { class: 'tight', 'aria-label': 'En cours' }, scroller));
    const prog = h('div', { class: 'tight', style: { marginTop: '4px' } });
    const paint = (i) => {
      const b = books[i]; const st = bookStats(b);
      clear(prog);
      prog.append(ribbon(st.percent, { label: `Progression de ${b.title}` }), h('p', { class: 'note ink2', style: { marginTop: '6px' } }, b.pageCount ? `${st.percent}% lu` : `${formatMinutes(st.minutes)} de lecture`));
      setTint(bookTint(b));
    };
    paint(heroIndex);
    root.append(prog);
    requestAnimationFrame(() => { const w = scroller.firstChild.offsetWidth + 16; scroller.scrollLeft = heroIndex * w; });
    let raf;
    scroller.addEventListener('scroll', () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const w = scroller.firstChild.offsetWidth + 16;
        const i = Math.max(0, Math.min(books.length - 1, Math.round(scroller.scrollLeft / w)));
        if (i !== heroIndex) { heroIndex = i; paint(i); }
      });
    }, { passive: true });
  }

  // Action principale
  const yesterdayEmpty = !(minutesByDay().get(t - 1) > 0);
  root.append(h('div', { class: 'stack' },
    h('button', { class: 'btn block', onclick: () => openSessionSheet({ bookId: books[heroIndex]?.id ?? null }) }, 'Noter ma lecture'),
    yesterdayEmpty ? h('div', { style: { textAlign: 'center' } }, h('button', { class: 'link-btn', onclick: () => openSessionSheet({ bookId: books[heroIndex]?.id ?? null, day: t - 1 }) }, 'Ajouter une séance d\'hier')) : null));

  // Carte conditionnelle (une seule)
  const cond = conditionalCard(r, t, books);
  if (cond) root.append(cond);

  // Cette semaine
  root.append(weekCard(r, t));

  // Un passage
  const q = pickQuote(t);
  if (q) {
    const b = app.books.find((x) => x.id === q.bookId);
    root.append(h('section', { 'aria-label': 'Un passage' }, h('hr', { class: 'hr' }), h('div', { class: 'stack', style: { paddingTop: '20px' } },
      h('h2', { class: 'cap ink2', style: { textTransform: 'uppercase', letterSpacing: '.04em' } }, 'Un passage'),
      h('blockquote', { class: 'quote-l', style: { margin: 0 } }, `« ${q.text} »`),
      h('p', { class: 'ref' }, `${b ? b.title : ''}${q.page ? `, p. ${q.page}` : ''}`))));
  }

  // À lire ensuite
  const next = app.books.filter((b) => b.status === 'toread').slice(0, 8);
  if (next.length) {
    root.append(h('section', { 'aria-label': 'À lire ensuite' }, h('div', { class: 'section-title' }, h('h2', { class: 'h2' }, 'À lire ensuite'), h('a', { class: 'link-btn', href: '#/livres' }, 'Tout voir')),
      h('div', { style: { display: 'flex', gap: '12px', overflowX: 'auto', margin: '0 calc(-1 * var(--m))', padding: '4px var(--m) 12px', scrollbarWidth: 'none' } }, next.map((b) => h('a', { href: `#/livres/${b.id}`, style: { display: 'block', textDecoration: 'none' }, 'aria-label': b.title }, coverEl(b, 'm'))))));
  }
  return root;
}

function conditionalCard(r, t, books) {
  const idx = minutesByDay();
  // 1. Rattrapage : hier sans note, après un jour vide, si on lisait la veille de la veille
  if ((app.meta.changesSinceBackup || 0) >= (app.settings.suggestAfter || 30)) {
    return h('section', { class: 'card stack', 'aria-label': 'Sauvegarde' },
      h('p', { class: 'headline' }, app.meta.lastBackupAt ? 'Ta dernière sauvegarde date. Tes données vivent sur cet iPhone.' : 'Aucune sauvegarde pour l\'instant. Tes données vivent sur cet iPhone.'),
      h('div', { class: 'chips' }, h('a', { class: 'chip', href: '#/reglages/donnees' }, 'Sauvegarder maintenant')));
  }
  const y = t - 1;
  if (!(idx.get(y) > 0) && app.sessions.length > 3 && (idx.get(y - 1) > 0 || idx.get(y - 2) > 0) && r.dayMinutes === 0 && !sessionStorage.getItem('verso.catch.' + y)) {
    const card = h('section', { class: 'card stack', 'aria-label': 'Rattrapage' }, h('p', { class: 'headline' }, 'Rien noté hier. Tu as lu sans le noter ?'));
    const row = h('div', { class: 'chips' });
    for (const m of [10, 20, 30]) row.append(h('button', { class: 'chip', onclick: async () => { try { await addSession({ bookId: books[heroIndex]?.id ?? null, minutes: m, day: dayIso(y) }); toast(`Séance ajoutée à ${dayName(y)} ${formatDay(y)}.`); } catch { toast('Cette séance existe déjà.'); } } }, `${m} min`));
    row.append(h('button', { class: 'chip', onclick: () => { sessionStorage.setItem('verso.catch.' + y, '1'); card.remove(); } }, 'Non'));
    card.append(row);
    return card;
  }
  // 2. Suggestion d'alléger
  const firstDay = rhythmSessions().reduce((m, x) => Math.min(m, x.day), Infinity);
  if (r.suggestLight && firstDay < r.weekStart) {
    return h('section', { class: 'card stack', 'aria-label': 'Semaine chargée' },
      h('p', { class: 'headline' }, `Cette semaine est chargée. L'alléger à ${fmtUnit(Math.round(r.goalWeek / 2 / 5) * 5, r.unit)} la rendrait atteignable.`),
      h('div', { class: 'chips' }, h('button', { class: 'chip', onclick: async () => { await toggleLightWeek(); toast('Semaine allégée. Elle compte autant.'); } }, 'Alléger la semaine')));
  }
  // 3. Recommandation proche de la fin d'un livre
  const thr = app.settings.recoThreshold || 85;
  const b = books[heroIndex];
  if (b && b.pageCount && !app.settings.simpleMode) {
    const st = bookStats(b);
    if (st.percent >= thr && !app.recs.find((x) => x.triggerBookId === b.id && x.status !== 'dismissed')) {
      return h('section', { class: 'card stack', 'aria-label': 'Proposition de suite' }, h('p', { class: 'headline' }, `Tu approches de la fin de ${b.title}.`), h('p', { class: 'ink2' }, 'Veux-tu une idée de suite ? Rien n\'est envoyé sans ton accord.'), h('div', { class: 'chips' }, h('button', { class: 'chip', onclick: () => openRecoSheet(b.id) }, icon('sparkle'), 'Proposer une suite')));
    }
  }
  return null;
}
const dayIso = (d) => new Date(d * 86400000).toISOString().slice(0, 10);

function weekCard(r, t) {
  const u = r.unit;
  const uTxt = u === 'pages' ? 'pages' : 'min';
  const idx = valueByDay(u);
  const w = r.weekStart;
  const days = [];
  const max = Math.max(u === 'pages' ? 30 : 60, ...[0, 1, 2, 3, 4, 5, 6].map((i) => idx.get(w + i) || 0));
  const names = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
  for (let i = 0; i < 7; i++) {
    const m = idx.get(w + i) || 0;
    const hgt = m ? Math.max(6, Math.round((m / max) * 48)) : 4;
    days.push(h('div', { class: w + i === t ? 'today' : '', role: 'img', 'aria-label': `${dayName(w + i)} : ${m ? (u === 'pages' ? m + ' pages' : m + ' minutes') : 'rien noté'}` }, h('span', { class: 'spine' + (m ? '' : ' none'), style: { '--bh': hgt } }), h('span', { class: 'd', 'aria-hidden': 'true' }, names[i])));
  }
  const dots = h('div', { class: 'dots', 'aria-hidden': 'true' }, r.window.days.map((d) => h('i', { class: d.present ? 'on' : '' })));
  const pct = Math.min(100, Math.round((r.weekValue / Math.max(1, r.goalEff)) * 100));
  return h('section', { class: 'card stack', 'aria-label': 'Cette semaine' },
    h('div', { class: 'row-flex between' }, h('h2', { class: 'headline' }, r.light ? 'Cette semaine, allégée' : 'Cette semaine'), h('span', { class: 'num-3' }, h('span', null, r.weekValue), h('span', { class: 'ink2', style: { fontSize: '.8em', fontWeight: 500 } }, ` / ${r.goalEff} ${uTxt}`))),
    ribbon(pct, { label: u === 'pages' ? 'Pages de la semaine' : 'Minutes de la semaine', shine: r.accomplished }),
    h('div', { class: 'days' }, days),
    h('div', { class: 'row-flex between' }, h('span', { class: 'note ink2' }, `${r.window.count} jours sur 14`), dots),
    r.accomplished ? h('p', { class: 'note' }, `Semaine accomplie. Les ${u === 'pages' ? 'pages' : 'minutes'} en plus restent dans ton cumul.`) : r.remaining > 0 ? h('p', { class: 'note ink2' }, `Il reste ${u === 'pages' ? fmtUnit(r.remaining, u) : formatMinutes(r.remaining)} d'ici dimanche${r.perDay ? `, soit ${fmtUnit(r.perDay, u)} par jour` : ''}.`) : null,
    u === 'pages' && r.dayMinutes > 0 && r.dayValue === 0 ? h('p', { class: 'note ink2' }, 'Tu as lu aujourd\'hui, mais sans noter de pages : elles ne comptent pas dans ton objectif.') : null,
    h('p', { class: 'sr' }, `${r.window.count} jours lus sur les 14 derniers jours.`));
}

function pickQuote(t) {
  const qs = app.quotes;
  if (!qs.length) return null;
  const fav = qs.filter((q) => q.favorite);
  const pool = fav.length ? fav : qs;
  return pool[Math.abs(t * 2654435761) % pool.length];
}
