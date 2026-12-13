import { app } from '../app.js';
let baseFs = null;
export function applyAppearance() {
  const r = document.documentElement;
  const s = app.settings;
  r.dataset.theme = s.theme === 'auto' ? '' : s.theme;
  if (s.theme === 'auto') delete r.dataset.theme;
  r.dataset.motion = s.motion === 'auto' ? '' : s.motion;
  if (s.motion === 'auto') delete r.dataset.motion;
  s.bold === 'on' ? (r.dataset.bold = '1') : delete r.dataset.bold;
  r.style.fontSize = '';
  if (baseFs === null) baseFs = parseFloat(getComputedStyle(r).fontSize) || 17;
  if (s.textScale !== 100) r.style.fontSize = `${(baseFs * s.textScale) / 100}px`;
  const eff = parseFloat(getComputedStyle(r).fontSize) || 17;
  eff >= 17 * 1.5 ? (r.dataset.big = '1') : delete r.dataset.big;
  const meta = document.querySelector('meta[name="theme-color"]');
}
