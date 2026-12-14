// Mini-helper DOM. Tout le texte passe par textContent : aucune injection HTML possible.
export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === false || v === null || v === undefined) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style' && typeof v === 'object') for (const [p, val] of Object.entries(v)) (p.includes('-') ? el.style.setProperty(p, val) : (el.style[p] = val));
      else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === 'value' || k === 'checked' || k === 'disabled' || k === 'hidden' || k === 'selected') el[k] = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
  }
  append(el, kids);
  return el;
}
export function append(el, kids) {
  for (const k of kids.flat(Infinity)) {
    if (k === null || k === undefined || k === false) continue;
    el.append(k.nodeType ? k : document.createTextNode(String(k)));
  }
  return el;
}
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }

const NS = 'http://www.w3.org/2000/svg';
export function svg(paths, { cls = 'ico', viewBox = '0 0 24 24', label } = {}) {
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', viewBox);
  s.setAttribute('class', cls);
  if (label) { s.setAttribute('role', 'img'); s.setAttribute('aria-label', label); } else s.setAttribute('aria-hidden', 'true');
  for (const d of [].concat(paths)) {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', d);
    s.append(p);
  }
  return s;
}

export const ICONS = {
  home: ['M4 11.5 12 4l8 7.5', 'M6 10v9.5h4.5v-5h3v5H18V10'],
  books: ['M5 4h4v16H5z', 'M11 4h4v16h-4z', 'M17.2 5.6l3.4 1-3.6 13.4-3.4-1'],
  quote: ['M5 17.5c0-4 1-7.5 4.5-9.5', 'M5 17.5h4.5V13H5', 'M14 17.5c0-4 1-7.5 4.5-9.5', 'M14 17.5h4.5V13H14'],
  word: ['M4.5 19 10 5h1l5.5 14', 'M6.6 14.2h7.8', 'M18 8.5h2.5M19.2 7v3'],
  chart: ['M5 20V11', 'M10 20V5', 'M15 20v-7', 'M20 20V9'],
  gear: ['M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', 'M19.4 13.5a7.7 7.7 0 0 0 0-3l1.8-1.4-1.8-3.1-2.1.8a7.6 7.6 0 0 0-2.6-1.5L14.4 3h-3.6l-.3 2.3a7.6 7.6 0 0 0-2.6 1.5l-2.1-.8-1.8 3.1 1.8 1.4a7.7 7.7 0 0 0 0 3l-1.8 1.4 1.8 3.1 2.1-.8a7.6 7.6 0 0 0 2.6 1.5l.3 2.3h3.6l.3-2.3a7.6 7.6 0 0 0 2.6-1.5l2.1.8 1.8-3.1z'],
  plus: ['M12 5v14', 'M5 12h14'],
  back: ['M15 5l-7 7 7 7'],
  chev: ['M9 5l7 7-7 7'],
  close: ['M6 6l12 12', 'M18 6 6 18'],
  check: ['M5 12.5l4.5 4.5L19 7.5'],
  search: ['M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z', 'M20 20l-4-4'],
  timer: ['M12 7v5l3 2', 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z', 'M10 2h4'],
  camera: ['M4 8h3l1.5-2h7L17 8h3v11H4z', 'M12 10.5a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4z'],
  more: ['M5 12h.01', 'M12 12h.01', 'M19 12h.01'],
  share: ['M12 15V4', 'M8 8l4-4 4 4', 'M6 12H5v8h14v-8h-1'],
  link: ['M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1', 'M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1'],
  sparkle: ['M12 4l1.8 5.2L19 11l-5.2 1.8L12 18l-1.8-5.2L5 11l5.2-1.8z'],
  barcode: ['M4 6v12', 'M7.5 6v12', 'M11 6v12', 'M14 6v12', 'M17.5 6v12', 'M20 6v12'],
  star: ['M12 4l2.5 5.2 5.7.8-4.1 4 1 5.7L12 17l-5.1 2.7 1-5.7-4.1-4 5.7-.8z'],
  trash: ['M5 7h14', 'M10 7V4.5h4V7', 'M7 7l1 13h8l1-13'],
  book: ['M5 4.5h10a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3z', 'M8 17h10'],
};
export const icon = (name, cls) => svg(ICONS[name], { cls: cls || 'ico' });

export function debounce(fn, ms = 200) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }

/** Zone de texte qui grandit avec son contenu : tout le texte reste visible, sans défilement interne. */
export function autogrow(ta) {
  const fit = () => { ta.style.height = 'auto'; ta.style.height = `${ta.scrollHeight + 2}px`; };
  ta.addEventListener('input', fit);
  ta.classList.add('grow-ta');
  requestAnimationFrame(() => { fit(); setTimeout(fit, 320); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  ta.fit = fit;
  return ta;
}
