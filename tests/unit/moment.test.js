import test from 'node:test';
import assert from 'node:assert/strict';
import { momentPhrase, greeting } from '../../src/domain/moment.js';
import { rhythmAt } from '../../src/domain/rhythm.js';
import { dayFromISO } from '../../src/domain/time.js';

const MON = dayFromISO('2026-12-07');
const s = (day, minutes) => ({ day, minutes, id: String(day) + minutes });
const phrase = (sessions, t, ctx = {}) => {
  const r = rhythmAt(sessions, {}, t);
  const last = sessions.length ? Math.max(...sessions.map((x) => x.day)) : null;
  return momentPhrase(r, { today: t, lastDay: last, hour: 9, minute: 0, name: 'Leroy', ...ctx });
};

test('jamais de point d\'exclamation, d\'emoji ni de tiret cadratin', () => {
  const cases = [[[], MON], [[s(MON, 20)], MON], [[s(MON, 40)], MON], [[s(MON - 20, 20)], MON], [[s(MON - 5, 20)], MON], [[s(MON, 250)], MON + 3], [[s(MON, 250)], MON + 5], [[s(MON, 20)], MON + 5]];
  for (const [ss, t] of cases) { const p = phrase(ss, t); assert.ok(!/[!—–]|[\u{1F300}-\u{1FAFF}]/u.test(p), p); assert.ok(p.length > 10); }
});
test('première fois', () => assert.match(phrase([], MON), /commence ici/));
test('retours', () => {
  assert.match(phrase([s(MON - 12, 20)], MON), /Bon retour, Leroy/);
  assert.match(phrase([s(MON - 4, 20)], MON), /210 min restent possibles/);
  assert.match(phrase([s(MON - 1 - 1, 20)], MON + 0), /10 minutes suffisent/);
});
test('après séance et objectifs', () => {
  assert.match(phrase([s(MON, 20)], MON), /Noté\. 20 min aujourd'hui, 20 sur 210/);
  assert.match(phrase([s(MON, 40)], MON), /Journée tenue : 40 min/);
  assert.match(phrase([s(MON, 250)], MON + 3), /210 min|déjà accomplie/);
  assert.match(phrase([s(MON, 250), s(MON + 3, 5)], MON + 3), /Objectif atteint dès jeudi/);
  assert.match(phrase([s(MON, 230), s(MON + 5, 5)], MON + 5), /Semaine accomplie : 3 h 55/);
});
test('allègement et soir', () => {
  assert.match(phrase([s(MON + 4, 5), s(MON, 20)], MON + 5, { hour: 9 }), /alléger|Cette semaine est chargée/i);
  assert.match(phrase([s(MON, 20)], MON + 1, { hour: 22, minute: 40 }), /22:40\. Cinq minutes/);
});
test('salutation', () => { assert.equal(greeting(8), 'Bonjour'); assert.equal(greeting(15), 'Bon après-midi'); assert.equal(greeting(20), 'Bonsoir'); });
