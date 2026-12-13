import test from 'node:test';
import assert from 'node:assert/strict';
import { toOklch, tintFromPixels, tintFromTitle } from '../../src/lib/color.js';

const px = (r, g, b, n = 50) => new Uint8ClampedArray(Array.from({ length: n }, () => [r, g, b, 255]).flat());

test('toOklch : rouge ~ 29°, blanc sans chroma', () => {
  const [L, C, H] = toOklch(255, 0, 0);
  assert.ok(Math.abs(H - 29.2) < 1, H);
  assert.ok(C > 0.25);
  assert.ok(toOklch(255, 255, 255)[1] < 0.001);
});
test('tintFromPixels : couleur dominante, gris = neutre', () => {
  const t = tintFromPixels(px(30, 90, 220));
  assert.ok(t.h > 240 && t.h < 280, t.h);
  assert.ok(t.c > 0.1 && t.c <= 0.16);
  assert.deepEqual(tintFromPixels(px(128, 128, 128)), { h: 250, c: 0 });
  const mix = new Uint8ClampedArray([...px(200, 30, 30, 10), ...px(30, 200, 30, 90)]);
  assert.ok(Math.abs(tintFromPixels(mix).h - 142) < 20);
});
test('tintFromTitle : stable', () => {
  assert.deepEqual(tintFromTitle('Le Fondateur'), tintFromTitle('Le Fondateur'));
  assert.notEqual(tintFromTitle('A').h, tintFromTitle('Le Fondateur').h);
});
