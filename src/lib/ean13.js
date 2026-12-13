// Décodeur EAN-13 minimal (codes-barres des livres) : sans dépendance, sur des lignes de pixels en niveaux de gris.
import { isbn13Valid } from './isbn.js';

const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const R = L.map((c) => [...c].map((b) => (b === '0' ? '1' : '0')).join(''));
const G = R.map((c) => [...c].reverse().join(''));
const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];

export function ean13Checksum(d12) { let s = 0; for (let i = 0; i < 12; i++) s += Number(d12[i]) * (i % 2 ? 3 : 1); return (10 - (s % 10)) % 10; }

function decodeBits(bits) {
  if (bits.length !== 95) return null;
  const str = bits.join('');
  if (str.slice(0, 3) !== '101' || str.slice(45, 50) !== '01010' || str.slice(92) !== '101') return null;
  let parity = '', digits = '';
  for (let i = 0; i < 6; i++) {
    const code = str.slice(3 + i * 7, 10 + i * 7);
    const l = L.indexOf(code), g = G.indexOf(code);
    if (l >= 0) { parity += 'L'; digits += l; } else if (g >= 0) { parity += 'G'; digits += g; } else return null;
  }
  const first = PARITY.indexOf(parity);
  if (first < 0) return null;
  let right = '';
  for (let i = 0; i < 6; i++) { const r = R.indexOf(str.slice(50 + i * 7, 57 + i * 7)); if (r < 0) return null; right += r; }
  const code = `${first}${digits}${right}`;
  return Number(code[12]) === ean13Checksum(code) ? code : null;
}

/** gray : tableau de luminances (0-255) d'une ligne. Renvoie un code à 13 chiffres ou null. */
export function decodeRow(gray) {
  return decodeOneWay(gray) || decodeOneWay(Uint8Array.from(gray).reverse());
}

function decodeOneWay(gray) {
  const n = gray.length;
  if (n < 95) return null;
  // seuil local : moyenne glissante sur une fenêtre large, pour tolérer les ombres
  const win = Math.max(31, Math.round(n / 8)) | 1;
  const prefix = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) prefix[i + 1] = prefix[i] + gray[i];
  const bin = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - (win >> 1)), b = Math.min(n, i + (win >> 1) + 1);
    bin[i] = gray[i] < (prefix[b] - prefix[a]) / (b - a) * 0.96 ? 1 : 0;
  }
  const starts = [], widths = [], vals = [];
  let s = 0;
  for (let i = 1; i <= n; i++) if (i === n || bin[i] !== bin[s]) { starts.push(s); widths.push(i - s); vals.push(bin[s]); s = i; }
  for (let i = 0; i + 59 <= widths.length; i++) {
    if (vals[i] !== 1) continue;
    const x0 = starts[i], x1 = starts[i + 58] + widths[i + 58];
    const m = (x1 - x0) / 95;
    if (m < 0.8) continue;
    const g0 = widths[i], g1 = widths[i + 1], g2 = widths[i + 2];
    if (Math.max(g0, g1, g2) > m * 2.4) continue;
    const bits = [];
    for (let k = 0; k < 95; k++) bits.push(bin[Math.min(n - 1, Math.floor(x0 + (k + 0.5) * m))]);
    const code = decodeBits(bits);
    if (code) return code;
  }
  return null;
}

/** Cherche un code dans une image (RGBA ImageData), lignes multiples et sens inverse. Renvoie un ISBN-13 valide ou null. */
export function scanImageData({ data, width, height }, rows = 11) {
  const gray = new Uint8Array(width);
  for (let r = 0; r < rows; r++) {
    const y = Math.floor(height * (0.2 + 0.6 * (rows === 1 ? 0.5 : r / (rows - 1))));
    for (let x = 0; x < width; x++) { const o = (y * width + x) * 4; gray[x] = (data[o] * 299 + data[o + 1] * 587 + data[o + 2] * 114) / 1000; }
    const c = decodeRow(gray);
    if (c && (c.startsWith('978') || c.startsWith('979')) && isbn13Valid(c)) return c;
  }
  return null;
}

/** Pour les tests : encode un EAN-13 en modules (95 bits). */
export function encodeEan13(code) {
  const parity = PARITY[Number(code[0])];
  let s = '101';
  for (let i = 0; i < 6; i++) s += (parity[i] === 'L' ? L : G)[Number(code[1 + i])];
  s += '01010';
  for (let i = 0; i < 6; i++) s += R[Number(code[7 + i])];
  return s + '101';
}
