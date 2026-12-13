import { h, icon } from '../dom.js';
import { sheet, toast, go } from '../shell.js';
import { aiBadge, coverEl } from '../components.js';
import { app, bookById, bookStats, saveBook, newBookDraft, findDuplicate } from '../../app.js';
import { callAi, aiAvailable, AiError } from '../../services/ai.js';
import { confirmAiSend } from './ai-consent.js';
import { foldKey, titleKey } from '../../lib/text.js';

const olLink = (r) => (r.isbn13 ? `https://openlibrary.org/isbn/${r.isbn13}` : `https://openlibrary.org/search?q=${encodeURIComponent(`${r.title} ${(r.authors || [])[0] || ''}`)}`);
const gbLink = (r) => `https://www.google.com/books?q=${encodeURIComponent(r.isbn13 ? 'isbn:' + r.isbn13 : `${r.title} ${(r.authors || [])[0] || ''}`)}`;

/** Exclusions : tout ce qui est déjà dans la bibliothèque (lus, possédés, abandonnés, à lire). */
export function buildExclusions() { return app.books.map((b) => `${b.title}, ${(b.authors || [])[0] || ''}`).slice(0, 200); }
export function buildPayload(triggerBookId) {
  const trig = bookById(triggerBookId);
  const liked = app.books.filter((b) => b.status === 'finished').filter((b) => { const rd = app.readings.filter((r) => r.bookId === b.id).map((r) => r.rating).filter(Boolean); return rd.length && Math.max(...rd) >= 4; }).slice(0, 30);
  const books = liked.map((b) => ({ title: b.title, authors: (b.authors || []).slice(0, 2) }));
  if (trig && !books.find((x) => x.title === trig.title)) books.unshift({ title: trig.title, authors: (trig.authors || []).slice(0, 2) });
  return { interests: app.interests.map((i) => i.label).slice(0, 15), books: books.slice(0, 30), exclude: buildExclusions() };
}
export function filterCandidates(cands) {
  const have = new Set(app.books.map((b) => b.isbn13).filter(Boolean));
  const keys = new Set(app.books.map((b) => `${titleKey(b.title)}|${foldKey((b.authors || [])[0] || '')}`));
  const dismissed = new Set(app.recs.filter((r) => r.status === 'dismissed').map((r) => `${titleKey(r.title)}|${foldKey((r.authors || [])[0] || '')}`));
  return cands.filter((c) => { const k = `${titleKey(c.title)}|${foldKey((c.authors || [])[0] || '')}`; return !(c.isbn13 && have.has(c.isbn13)) && !keys.has(k) && !dismissed.has(k); }).slice(0, 3);
}

/** Sans IA : 3 livres de la pile « À lire », critère affiché. */
export function pileSuggestions() {
  const interests = app.interests.map((i) => foldKey(i.label));
  const pile = app.books.filter((b) => b.status === 'toread');
  const scored = pile.map((b) => ({ b, s: interests.some((i) => foldKey(`${b.title} ${b.notes || ''}`).includes(i)) ? 1 : 0, t: Date.parse(b.createdAt) }));
  scored.sort((a, c) => c.s - a.s || a.t - c.t);
  return scored.slice(0, 3).map((x) => x.b);
}

export function openRecoSheet(triggerBookId) {
  const trig = bookById(triggerBookId);
  sheet({ title: 'Idée de suite', full: true, content: (body, api) => {
    const box = h('div', { class: 'stack', 'aria-live': 'polite' });
    const piles = () => {
      box.replaceChildren(h('p', { class: 'ink2' }, 'Voici trois livres de ta pile « à lire », classés selon tes centres d\'intérêt puis par ancienneté.'));
      const ps = pileSuggestions();
      if (!ps.length) box.append(h('p', null, 'Ta pile est vide. Ajoute un livre, ou active l\'IA dans les réglages pour recevoir des idées.'), h('a', { class: 'btn', href: '#/livres/ajout', onclick: () => api.close() }, 'Ajouter un livre'));
      else ps.forEach((b) => box.append(h('a', { class: 'card row-flex', href: `#/livres/${b.id}`, style: { textDecoration: 'none', color: 'inherit' }, onclick: () => api.close() }, coverEl(b, 's'), h('div', { class: 'grow' }, h('div', { class: 'headline serif' }, b.title), h('div', { class: 'sub ink2' }, (b.authors || []).join(', '))))));
    };
    if (!aiAvailable('recommend')) {
      body.append(box); piles();
      if (!app.settings.ai.recommend) body.append(h('p', { class: 'hint' }, 'Pour des idées hors de ta pile, active la recommandation IA dans Réglages, IA.'));
      return;
    }
    const payload = buildPayload(triggerBookId);
    box.append(h('p', null, trig ? `Tu approches de la fin de ${trig.title}.` : 'Prêt pour la suite ?'), h('p', { class: 'ink2' }, 'Je peux demander des idées de lecture à partir de tes centres d\'intérêt et de tes livres bien notés. Tu verras d\'abord exactement ce qui part.'),
      h('button', { class: 'btn block', onclick: async () => {
        if (!(await confirmAiSend('recommend', payload, { always: true }))) return;
        box.replaceChildren(h('p', { class: 'ink2', role: 'status' }, 'Recherche en cours'));
        try {
          const r = await callAi('recommend', payload);
          const cands = filterCandidates(r.books || r.recommendations || []);
          if (!cands.length) { box.replaceChildren(h('p', null, 'Rien de nouveau cette fois : tout ce qui a été proposé est déjà chez toi.'), h('button', { class: 'btn sec block', onclick: piles }, 'Voir ma pile à lire')); return; }
          box.replaceChildren(h('p', { class: 'ink2' }, 'Trois pistes. Les titres sont vérifiés auprès d\'Open Library quand c\'est possible.'));
          for (const c of cands) {
            const rec = await app.repo.save('recommendations', { triggerBookId, title: c.title, authors: c.authors || [], isbn13: c.isbn13, why: c.why, basedOn: { interests: payload.interests.length, books: payload.books.length }, status: 'proposed', linkUrl: olLink(c) });
            box.append(h('article', { class: 'card stack' }, aiBadge(), h('div', { class: 'h3 serif' }, c.title), h('div', { class: 'ink2' }, (c.authors || []).join(', ')), h('p', null, c.why),
              h('div', { class: 'chips' },
                h('a', { class: 'chip', href: olLink(c), target: '_blank', rel: 'noopener' }, icon('link'), 'Open Library'), h('a', { class: 'chip', href: gbLink(c), target: '_blank', rel: 'noopener' }, icon('link'), 'Google Books'),
                h('button', { class: 'chip', onclick: async (e) => { const draft = newBookDraft({ title: c.title, authors: c.authors, isbn13: c.isbn13, status: 'toread' }); await saveBook(draft); await app.repo.save('recommendations', { ...rec, status: 'added' }, { event: false }); e.currentTarget.textContent = 'Ajouté'; e.currentTarget.disabled = true; toast('Ajouté à ta pile.'); } }, 'Ajouter à ma pile'),
                h('button', { class: 'chip', onclick: async (e) => { await app.repo.save('recommendations', { ...rec, status: 'dismissed' }, { event: false }); e.currentTarget.closest('article').remove(); } }, 'Pas pour moi'))));
          }
        } catch (e) { box.replaceChildren(h('p', { class: 'err', role: 'alert' }, e instanceof AiError ? e.message : 'La recommandation a échoué.'), h('button', { class: 'btn sec block', onclick: piles }, 'Voir ma pile à lire')); }
      } }, icon('sparkle'), 'Voir ce qui sera envoyé'), h('button', { class: 'btn ghost block', onclick: piles }, 'Plutôt ma pile à lire'));
    body.append(box);
  } });
}
