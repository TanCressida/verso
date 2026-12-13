// Coque : routage par hash, onglets, feuilles, toasts, teinte, transitions de vue.
import { h, $, clear, icon, append } from './dom.js';
import { app, onChange, today } from '../app.js';

const TABS = [['/', 'Accueil', 'home'], ['/livres', 'Livres', 'books'], ['/citations', 'Citations', 'quote'], ['/mots', 'Mots', 'word'], ['/bilan', 'Bilan', 'chart']];
const routes = [];
export const route = (pattern, fn, { tab, title } = {}) => routes.push({ re: new RegExp('^' + pattern.replace(/:[a-z]+/g, '([^/]+)') + '$'), fn, tab, title });

let screenEl, tabbarEl, sheetsEl, toastEl;
let current = { path: null, params: [] };
const sheetStack = [];
const reducedMotion = () => document.documentElement.dataset.motion === 'reduced' || (document.documentElement.dataset.motion !== 'full' && matchMedia('(prefers-reduced-motion: reduce)').matches);

export function mountShell(root) {
  screenEl = h('main', { id: 'screen', tabindex: '-1' });
  tabbarEl = h('nav', { id: 'tabbar', 'aria-label': 'Navigation principale' }, TABS.map(([p, label, ic]) => h('a', { href: '#' + p, 'data-path': p, 'aria-label': label }, icon(ic), h('span', { 'aria-hidden': 'true' }, label))));
  sheetsEl = h('div', { id: 'sheets' });
  toastEl = h('div', { id: 'toast', role: 'status', 'aria-live': 'polite' });
  append(root, [screenEl, tabbarEl, sheetsEl, toastEl]);
  addEventListener('hashchange', () => navigateRender(true));
  let shownDay = today();
  const refreshDay = () => { const d = today(); if (d !== shownDay) { shownDay = d; if (!sheetStack.length) renderCurrent(false); } };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshDay(); });
  setInterval(refreshDay, 60000);
  addEventListener('popstate', (e) => { if (pendingBack) { flushGo(); return; } if (sheetStack.length && !(history.state && history.state.sheet >= sheetStack.length)) closeTop(true); });
  onChange(() => { if (app.ready) renderCurrent(false); });
  navigateRender(false);
}

export const path = () => (location.hash.replace(/^#/, '') || '/');
// Une fermeture de feuille déclenche history.back() (asynchrone) : une navigation demandée juste après doit attendre ce retour,
// sinon le retour défait la navigation.
let pendingBack = false, queuedGo = null, backTimer = 0;
const flushGo = () => { pendingBack = false; clearTimeout(backTimer); if (queuedGo !== null) { const p = queuedGo; queuedGo = null; location.hash = '#' + p; } };
export function go(p) { if (pendingBack) queuedGo = p; else location.hash = '#' + p; }
export function back(fallback = '/') { if (history.length > 1 && !sheetStack.length) history.back(); else go(fallback); }

function match(p) {
  for (const r of routes) { const m = r.re.exec(p); if (m) return { r, params: m.slice(1).map(decodeURIComponent) }; }
  return null;
}

function navigateRender(withTransition) {
  const p = path();
  if (p === current.path) return;
  const doRender = () => renderCurrent(true);
  if (withTransition && document.startViewTransition && !reducedMotion()) {
    const t = document.startViewTransition(doRender);
    t.finished.finally(() => document.querySelectorAll('[style*="view-transition-name"]').forEach((e) => (e.style.viewTransitionName = '')));
  } else doRender();
}

export function renderCurrent(focus) {
  const p = path();
  const m = match(p) || match('/');
  const scroll = !focus && p === current.path ? window.scrollY : 0;
  const prev = current;
  current = { path: p, params: m.params };
  if (focus && p !== prev.path && !toastEl.querySelector('button')) clear(toastEl);
  let node;
  try { node = m.r.fn(...m.params); } catch (e) { console.error(e); node = h('div', { class: 'screen' }, h('p', { class: 'err', role: 'alert' }, 'Cet écran n\'a pas pu s\'afficher. Tes données sont intactes.')); }
  clear(screenEl);
  screenEl.append(node);
  const top = [...tabbarEl.children];
  const tab = m.r.tab;
  for (const a of top) a.toggleAttribute('aria-current', false), a.removeAttribute('aria-current');
  const active = top.find((a) => a.dataset.path === (tab || '___'));
  if (active) active.setAttribute('aria-current', 'page');
  tabbarEl.dataset.hidden = m.r.tab ? '0' : '1';
  document.title = (m.r.title ? m.r.title(...m.params) + ' · ' : '') + 'Verso';
  if (focus) {
    window.scrollTo(0, 0);
    const h1 = $('h1', screenEl);
    if (h1) { h1.setAttribute('tabindex', '-1'); h1.focus({ preventScroll: true }); }
  } else window.scrollTo(0, scroll);
}

/* ---------- Teinte ---------- */
export function setTint(t) {
  const root = document.documentElement;
  if (!app.settings.bookTint || !t) { root.style.setProperty('--h', 250); root.style.setProperty('--c', 0); return; }
  root.style.setProperty('--h', t.h); root.style.setProperty('--c', t.c);
}

/* ---------- Feuilles ---------- */
export function sheet({ title, content, footer, full = false, onClose, label }) {
  const prevFocus = document.activeElement;
  const scrim = h('div', { class: 'scrim' });
  const closeBtn = h('button', { class: 'icon-btn', 'aria-label': 'Fermer' }, icon('close'));
  const body = h('div', { class: 'body' });
  const foot = footer ? h('footer') : null;
  const el = h('div', { class: 'sheet' + (full ? ' full' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': label || title }, h('div', { class: 'grab', 'aria-hidden': 'true' }), h('header', null, h('h2', { class: 'h3' }, title || ''), closeBtn), body, foot);
  const entry = { el, scrim, prevFocus, onClose, closed: false };
  const api = { el, body, footer: foot, close: () => closeSheet(entry) };
  closeBtn.addEventListener('click', api.close);
  scrim.addEventListener('click', api.close);
  el.addEventListener('keydown', (e) => { if (e.key === 'Escape') api.close(); trap(e, el); });
  attachDrag(el, api);
  sheetsEl.append(scrim, el);
  sheetStack.push(entry);
  history.pushState({ sheet: sheetStack.length }, '');
  document.getElementById('app').inert = false;
  for (const e of [screenEl, tabbarEl]) e.inert = true;
  content && content(body, api);
  footer && footer(foot, api);
  requestAnimationFrame(() => { const f = el.querySelector('[autofocus]') || closeBtn; f.focus({ preventScroll: true }); });
  return api;
}

function trap(e, el) {
  if (e.key !== 'Tab') return;
  const f = [...el.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter((x) => !x.disabled && x.offsetParent !== null);
  if (!f.length) return;
  const first = f[0], last = f[f.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
}

function closeSheet(entry, fromPop = false) {
  if (entry.closed) return;
  entry.closed = true;
  const i = sheetStack.indexOf(entry);
  if (i >= 0) sheetStack.splice(i, 1);
  entry.el.classList.add('closing'); entry.scrim.classList.add('closing');
  const done = () => { entry.el.remove(); entry.scrim.remove(); };
  setTimeout(done, reducedMotion() ? 0 : 210);
  if (!sheetStack.length) for (const e of [screenEl, tabbarEl]) e.inert = false;
  if (!fromPop) { const s = history.state; if (s && s.sheet) { pendingBack = true; clearTimeout(backTimer); backTimer = setTimeout(flushGo, 500); history.back(); } }
  entry.prevFocus && entry.prevFocus.isConnected && entry.prevFocus.focus({ preventScroll: true });
  entry.onClose && entry.onClose();
}
function closeTop(fromPop) { const e = sheetStack[sheetStack.length - 1]; if (e) closeSheet(e, fromPop); }
export const hasSheet = () => sheetStack.length > 0;

function attachDrag(el, api) {
  const grab = el.querySelector('.grab');
  const header = el.querySelector('header');
  let y0 = null, t0 = 0, dy = 0;
  const start = (e) => { y0 = e.touches[0].clientY; t0 = e.timeStamp; dy = 0; el.style.animation = 'none'; el.style.transition = 'none'; };
  const move = (e) => { if (y0 === null) return; dy = Math.max(0, e.touches[0].clientY - y0); el.style.transform = `translateY(${dy}px)`; };
  const end = (e) => {
    if (y0 === null) return;
    const v = dy / Math.max(1, e.timeStamp - t0);
    y0 = null;
    el.style.transition = 'transform 290ms var(--std)';
    if (dy > el.offsetHeight * 0.25 || v > 0.5) api.close(); else el.style.transform = '';
  };
  for (const t of [grab, header]) { t.addEventListener('touchstart', start, { passive: true }); t.addEventListener('touchmove', move, { passive: true }); t.addEventListener('touchend', end); }
}

/* ---------- Toast ---------- */
let toastTimer;
export function toast(msg, { action, onAction, ms = 6000 } = {}) {
  clear(toastEl);
  const t = h('div', { class: 'toast' }, h('span', null, msg), action && h('button', { onclick: () => { clearTimeout(toastTimer); clear(toastEl); onAction && onAction(); } }, action));
  toastEl.append(t);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => clear(toastEl), ms);
}

export function confirmSheet({ title, message, confirm = 'Confirmer', danger = false, onConfirm }) {
  return sheet({
    title,
    content: (b) => b.append(h('p', null, message)),
    footer: (f, api) => append(f, [h('div', { class: 'stack' }, h('button', { class: 'btn block' + (danger ? ' danger' : ''), autofocus: '', onclick: async () => { api.close(); await onConfirm(); } }, confirm), h('button', { class: 'btn ghost block', onclick: api.close }, 'Annuler'))]),
  });
}

export function fireViewName(el, name = 'cover') { el.style.viewTransitionName = name; }
