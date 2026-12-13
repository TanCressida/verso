// Retour haptique par l'astuce <input switch> (Safari 17.4+). Sans effet ailleurs, jamais bloquant.
let el;
function ensure() {
  if (el || typeof document === 'undefined') return;
  const label = document.createElement('label');
  label.setAttribute('aria-hidden', 'true');
  label.style.cssText = 'position:fixed;left:-99px;top:0;opacity:0;pointer-events:none';
  const input = document.createElement('input');
  input.type = 'checkbox'; input.setAttribute('switch', ''); input.tabIndex = -1;
  label.append(input); document.body.append(label); el = label;
}
export function tick() { try { ensure(); el && el.click(); } catch {} }
export function tickDouble() { tick(); setTimeout(tick, 70); }
