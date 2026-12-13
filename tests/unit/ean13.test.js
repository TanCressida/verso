import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeRow, encodeEan13, scanImageData, ean13Checksum } from '../../src/lib/ean13.js';

function render(code, { scale = 3, quiet = 12, noise = 0, blur = 0, shade = false } = {}) {
  const bits = encodeEan13(code);
  const row = [];
  for (let i = 0; i < quiet * scale; i++) row.push(255);
  for (const b of bits) for (let k = 0; k < scale; k++) row.push(b === '1' ? 30 : 235);
  for (let i = 0; i < quiet * scale; i++) row.push(255);
  let out = row.map((v, i) => Math.max(0, Math.min(255, v + (noise ? (Math.sin(i * 12.9898) * 43758.5453 % 1) * noise : 0) - (shade ? i * 0.25 : 0))));
  if (blur) out = out.map((_, i) => { let s = 0, c = 0; for (let k = -blur; k <= blur; k++) if (out[i + k] !== undefined) { s += out[i + k]; c++; } return s / c; });
  return Uint8Array.from(out);
}

test('checksum', () => assert.equal(ean13Checksum('978207313456'), 1));
test('aller-retour sur plusieurs ISBN', () => {
  for (const c of ['9782073134561', '9780306406157', '9791032700112'.slice(0, 12) + ean13Checksum('979103270011')]) assert.equal(decodeRow(render(c)), c);
});
test('échelles, bruit, flou, ombre, sens inverse', () => {
  const c = '9782073134561';
  for (const scale of [2, 3, 5]) assert.equal(decodeRow(render(c, { scale })), c, 'scale ' + scale);
  assert.equal(decodeRow(render(c, { noise: 20 })), c);
  assert.equal(decodeRow(render(c, { scale: 4, blur: 2 })), c);
  assert.equal(decodeRow(render(c, { scale: 3, shade: true })), c);
  assert.equal(decodeRow(render(c).reverse()), c);
});
test('faux positifs : texture aléatoire et mauvais chiffre', () => {
  const rnd = Uint8Array.from({ length: 600 }, (_, i) => (Math.sin(i * 7.31) * 1000 % 1 > 0.5 ? 255 : 0));
  assert.equal(decodeRow(rnd), null);
  const bad = render('9782073134561');
  for (let i = 40; i < 60; i++) bad[i] = 255 - bad[i];
  assert.equal(decodeRow(bad), null);
});
test('scanImageData sur une image RGBA', () => {
  const row = render('9782073134561', { scale: 3 });
  const w = row.length, h = 60;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * 4; data[o] = data[o + 1] = data[o + 2] = row[x]; data[o + 3] = 255; }
  assert.equal(scanImageData({ data, width: w, height: h }), '9782073134561');
});
