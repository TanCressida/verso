// Teinte d'un livre : couleur dominante de la couverture en OKLCH, ou teinte déterministe tirée du titre.
const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
export function toOklch(r, g, b) {
  const R = lin(r), G = lin(g), B = lin(b);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const C = Math.hypot(a, bb);
  let H = (Math.atan2(bb, a) * 180) / Math.PI; if (H < 0) H += 360;
  return [L, C, H];
}

/** data : Uint8ClampedArray RGBA. Renvoie {h, c} (c plafonné à .16, 0 si image grise). */
export function tintFromPixels(data) {
  const bins = Array.from({ length: 12 }, () => ({ w: 0, h: 0, c: 0 }));
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    const [L, C, H] = toOklch(data[i], data[i + 1], data[i + 2]);
    if (C < 0.04 || L < 0.15 || L > 0.95) continue;
    const k = Math.floor(H / 30) % 12, w = C * C;
    bins[k].w += w; bins[k].h += H * w; bins[k].c += C * w;
  }
  const t = bins.reduce((m, o) => (o.w > m.w ? o : m));
  if (t.w < 0.02) return { h: 250, c: 0 };
  return { h: Math.round(t.h / t.w), c: Math.min(+(t.c / t.w).toFixed(3), 0.16) };
}

export function tintFromImage(img) {
  const W = 24, H = 36;
  const cv = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(W, H) : Object.assign(document.createElement('canvas'), { width: W, height: H });
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, W, H);
  return tintFromPixels(ctx.getImageData(0, 0, W, H).data);
}

export function hashStr(s) { let x = 2166136261; for (const ch of String(s)) { x ^= ch.charCodeAt(0); x = Math.imul(x, 16777619); } return x >>> 0; }
/** Teinte stable pour couverture typographique : {h, c} ; fond de couverture assez sombre pour du texte blanc (>= 4,5:1). */
export function tintFromTitle(title) { return { h: hashStr(title) % 360, c: 0.1 }; }
export const coverBg = (t) => `oklch(.42 ${Math.max(t.c, 0.06)} ${t.h})`;
