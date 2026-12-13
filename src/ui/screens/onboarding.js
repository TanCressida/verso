import { h, clear, icon } from '../dom.js';
import { go, setTint } from '../shell.js';
import { GENRES } from '../../data/defaults.js';
import { app, updateSettings, setWeeklyGoal, setInterests } from '../../app.js';
import { field } from '../components.js';

export const isStandalone = () => window.navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
export const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent);

const GOALS = [[70, '10 min par jour', 'Pour démarrer sans pression'], [140, '20 min par jour', 'Un chapitre par soir'], [210, '30 min par jour', 'Le rythme d\'un lecteur régulier'], [350, '50 min par jour', 'Pour avancer vite']];

export function onboardingScreen() {
  setTint(null);
  const st = { step: 0, goal: 210, name: app.settings.name || '', interests: new Set(app.interests.map((i) => i.label)) };
  const root = h('div', { class: 'screen', style: { minHeight: '100dvh', display: 'flex', flexDirection: 'column' } });
  const stage = h('div', { class: 'stack', style: { flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '24px' } });
  const dots = h('div', { class: 'dots', style: { justifyContent: 'center' }, 'aria-hidden': 'true' });
  root.append(stage, dots);
  const finish = async () => {
    await updateSettings({ onboarded: true, name: st.name.trim() || undefined });
    await setWeeklyGoal(st.goal);
    await setInterests([...st.interests]);
    go('/');
    // Demande de stockage persistant : peut rester en attente d'une autorisation, donc jamais bloquant.
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().then(async (ok) => { const m = await app.repo.get('meta', 'main'); await app.repo.save('meta', { ...m, storagePersisted: ok }, { event: false }); }).catch(() => {}); } catch {}
  };
  const next = () => { st.step++; paint(); };
  const steps = [
    () => [
      h('div', { 'aria-hidden': 'true', style: { width: '56px', height: '140px', background: 'var(--signet)', clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 82%, 0 100%)', margin: '0 auto', animation: 'drop 380ms var(--open) both' } }),
      h('h1', { class: 'book-title', style: { textAlign: 'center', fontSize: '3rem' } }, 'Verso'),
      h('p', { class: 'quote-l', style: { textAlign: 'center' } }, 'Ton carnet de lecture, sur cet iPhone.'),
      isIos() && !isStandalone() ? h('div', { class: 'banner warn', role: 'note' }, h('div', null, h('div', { class: 'headline' }, 'Ajoute d\'abord Verso à l\'écran d\'accueil'), h('div', { class: 'sub ink2' }, 'Touche le bouton Partager de Safari, puis « Sur l\'écran d\'accueil », puis « Ajouter ». Ouvre ensuite Verso depuis son icône : sinon tes données restent dans Safari et peuvent être effacées.'))) : null,
      h('button', { class: 'btn block', autofocus: '', onclick: next }, 'Commencer'),
    ],
    () => [
      h('h1', { class: 'h1' }, 'Quel rythme veux-tu tenir ?'),
      h('p', { class: 'ink2' }, 'Tu peux le changer à tout moment. Cinq minutes comptent comme une séance.'),
      h('div', { class: 'list', role: 'radiogroup', 'aria-label': 'Objectif hebdomadaire' }, GOALS.map(([v, t, d]) => h('button', { class: 'item', role: 'radio', 'aria-checked': String(v === st.goal), onclick: (e) => { st.goal = v; [...e.currentTarget.parentNode.children].forEach((c) => c.setAttribute('aria-checked', String(c === e.currentTarget))); } }, h('div', { class: 'grow' }, h('div', { class: 'headline' }, t), h('div', { class: 'sub ink2' }, `${v} min par semaine. ${d}`)), h('span', { class: 'sel', 'aria-hidden': 'true' })))),
      field('Ton prénom (facultatif)', h('input', { class: 'input', value: st.name, autocomplete: 'given-name', oninput: (e) => (st.name = e.target.value) })),
      h('button', { class: 'btn block', onclick: next }, 'Continuer'),
    ],
    () => [
      h('h1', { class: 'h1' }, 'Qu\'aimes-tu lire ?'),
      h('p', { class: 'ink2' }, 'Pour les idées de lecture. Facultatif, modifiable dans les réglages.'),
      (() => { const c = h('div', { class: 'chips', role: 'group', 'aria-label': 'Centres d\'intérêt' }); for (const g of GENRES) c.append(h('button', { class: 'chip', 'aria-pressed': String(st.interests.has(g)), onclick: (e) => { st.interests.has(g) ? st.interests.delete(g) : st.interests.size < 15 && st.interests.add(g); e.currentTarget.setAttribute('aria-pressed', String(st.interests.has(g))); } }, g)); return c; })(),
      h('button', { class: 'btn block', onclick: next }, 'Continuer'),
    ],
    () => [
      h('h1', { class: 'h1' }, 'Quel livre ouvres-tu ?'),
      h('p', { class: 'ink2' }, 'Scanne le code-barres, cherche-le par son titre, ou ajoute-le plus tard.'),
      h('button', { class: 'btn block', onclick: async () => { await finish(); go('/livres/ajout'); } }, 'Ajouter un livre'),
      h('button', { class: 'btn ghost block', onclick: finish }, 'Plus tard'),
    ],
  ];
  function paint() { clear(stage); stage.append(...steps[st.step]().filter(Boolean)); clear(dots); steps.forEach((_, i) => dots.append(h('i', { class: i === st.step ? 'on' : '' }))); const f = stage.querySelector('[autofocus]'); const h1 = stage.querySelector('h1'); h1 && h1.setAttribute('tabindex', '-1'); h1 && h1.focus({ preventScroll: true }); }
  paint();
  return root;
}
