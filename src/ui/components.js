import { h, icon } from './dom.js';
import { app, coverUrl } from '../app.js';
import { tintFromTitle, tintFromImage, coverBg } from '../lib/color.js';

export function bookTint(book) {
  if (book.coverTint) return book.coverTint;
  return tintFromTitle(book.title || '');
}

export function coverEl(book, size = 'm', { eager = false } = {}) {
  const t = bookTint(book);
  const el = h('div', { class: `cover ${size}`, style: { background: coverBg(t) } });
  const typo = h('div', { class: 'typo', 'aria-hidden': 'true' }, h('b', null, book.title), h('i', null, (book.authors || [])[0] || ''));
  el.append(typo);
  const alt = `Couverture de ${book.title}`;
  el.setAttribute('role', 'img'); el.setAttribute('aria-label', alt);
  coverUrl(book).then((url) => {
    if (!url) return;
    const img = new Image();
    img.alt = ''; img.decoding = 'async'; img.crossOrigin = 'anonymous';
    img.onload = () => { typo.remove(); el.style.background = 'var(--fill)'; el.prepend(img); };
    img.onerror = () => {};
    img.src = url;
  }).catch(() => {});
  return el;
}

export function ribbon(percent, { shine = false, label } = {}) {
  const el = h('div', { class: 'ribbon' + (shine ? ' shine' : ''), role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(Math.round(percent)), 'aria-label': label || 'Progression' }, h('i', { style: { '--p': Math.max(0, Math.min(100, percent)) } }));
  return el;
}

export function empty(text, actionLabel, onAction, href) {
  return h('div', { class: 'empty' }, h('p', null, text), actionLabel && (href ? h('a', { class: 'btn', href }, actionLabel) : h('button', { class: 'btn', onclick: onAction }, actionLabel)));
}

export function segmented(options, value, onChange, label) {
  const el = h('div', { class: 'seg', role: 'group', 'aria-label': label });
  for (const [v, text] of options) {
    el.append(h('button', { 'aria-pressed': String(v === value), onclick: () => { for (const b of el.children) b.setAttribute('aria-pressed', 'false'); el.querySelector(`[data-v="${v}"]`).setAttribute('aria-pressed', 'true'); onChange(v); }, 'data-v': v }, text));
  }
  return el;
}

export function field(label, input, hint) {
  const id = 'f' + Math.random().toString(36).slice(2, 8);
  input.id = id;
  return h('div', { class: 'field' }, h('label', { for: id }, label), input, hint && h('p', { class: 'hint' }, hint));
}

export function switchRow(label, checked, onChange, hint) {
  const input = h('input', { type: 'checkbox', role: 'switch', class: 'switch', checked, onchange: (e) => onChange(e.target.checked) });
  input.setAttribute('switch', '');
  const id = 'sw' + Math.random().toString(36).slice(2, 8);
  input.id = id;
  return h('label', { class: 'item', for: id }, h('div', { class: 'grow' }, h('div', null, label), hint && h('div', { class: 'hint' }, hint)), h('span', { class: 'switch-wrap' }, input));
}

export function aiBadge() { return h('span', { class: 'ai-badge' }, 'Rédigé par IA'); }

export const plural = (n, one, many) => `${n} ${n > 1 ? many || one + 's' : one}`;
