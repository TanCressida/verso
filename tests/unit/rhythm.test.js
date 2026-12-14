import test from 'node:test';
import assert from 'node:assert/strict';
import {
  logicalDay, logicalDayTz, tzOffsetMin, weekStart, round5, dayFromISO, dayToISO, weekdayIndex, formatDay, formatMinutes,
} from '../../src/domain/time.js';
import {
  dayMinutes, weekMinutes, goalEff, goalDay, window14, rhythmAt, validateMinutes, canCatchUpFromHome,
  suggestedChip, timerMinutes, isDuplicate, recentWeeks, weekSummary,
} from '../../src/domain/rhythm.js';

const D = dayFromISO;
const MON = D('2026-12-07');
const utc = (iso) => Date.parse(iso);
let n = 0;
const sess = (day, minutes, extra = {}) => ({ id: `s${++n}`, day, minutes, ts: day * 86400000, createdAt: 0, ...extra });

test('calendrier : le 7 déc. 2026 est un lundi, semaine du lundi au dimanche', () => {
  assert.equal(weekdayIndex(MON), 0);
  assert.equal(weekStart(MON), MON);
  assert.equal(weekStart(MON + 6), MON);
  assert.equal(weekStart(MON + 7), MON + 7);
  assert.equal(dayToISO(MON), '2026-12-07');
  assert.equal(formatDay(MON, { weekday: true }), 'lundi 7 déc.');
});

test('formatMinutes', () => {
  assert.equal(formatMinutes(45), '45 min');
  assert.equal(formatMinutes(225), '3 h 45');
  assert.equal(formatMinutes(300), '5 h');
});

test('round5 : moitié vers le haut', () => {
  assert.equal(round5(87.5), 90);
  assert.equal(round5(12.86), 15);
  assert.equal(round5(102), 100);
  assert.equal(round5(102.5), 105);
});

// Cas 1 et 2
test('cas 1-2 : 30 min le lundi, en une ou deux séances', () => {
  const settings = {};
  for (const ss of [[sess(MON, 30)], [sess(MON, 10), sess(MON, 20)]]) {
    const r = rhythmAt(ss, settings, MON);
    assert.equal(r.dayMinutes, 30);
    assert.equal(r.weekMinutes, 30);
    assert.equal(r.remaining, 180);
    assert.equal(r.daysLeft, 6);
    assert.equal(r.perDay, 30);
    assert.equal(r.presentToday, true);
  }
});

// Cas 3, 4, 9, 20 : jour logique
test('cas 3 : lecture 23:50 à 00:20 compte pour la veille', () => {
  assert.equal(logicalDay(utc('2026-12-07T23:20:00Z'), 60), MON); // mar. 00:20 Paris
});

test('cas 4 : bascule à 04:00', () => {
  assert.equal(logicalDay(utc('2026-12-08T02:59:00Z'), 60), MON); // 03:59 Paris
  assert.equal(logicalDay(utc('2026-12-08T03:00:00Z'), 60), MON + 1); // 04:00 Paris
});

test('cas 9 : changement de fuseau, les deux séances tombent le lundi', () => {
  assert.equal(logicalDayTz(utc('2026-12-07T21:00:00Z'), 'Europe/Paris'), MON); // 22:00 Paris
  assert.equal(logicalDayTz(utc('2026-12-08T01:00:00Z'), 'America/New_York'), MON); // 20:00 NY
  const ss = [sess(MON, 30), sess(MON, 30)];
  assert.equal(dayMinutes(ss, MON), 60);
});

test('tzOffsetMin : Paris hiver +60, été +120, New York hiver -300', () => {
  assert.equal(tzOffsetMin(utc('2026-12-07T12:00:00Z'), 'Europe/Paris'), 60);
  assert.equal(tzOffsetMin(utc('2026-07-07T12:00:00Z'), 'Europe/Paris'), 120);
  assert.equal(tzOffsetMin(utc('2026-12-07T12:00:00Z'), 'America/New_York'), -300);
});

test('cas 20 : fin dim. 23:50 puis lun. 01:30 restent dans la même semaine', () => {
  const sun = logicalDay(utc('2026-12-13T22:50:00Z'), 60);
  const mon = logicalDay(utc('2026-12-14T00:30:00Z'), 60); // 01:30 Paris, avant 04:00
  assert.equal(sun, MON + 6);
  assert.equal(mon, MON + 6);
  assert.equal(weekStart(sun), MON);
});

// Cas 5, 6
test('cas 5-6 : seuil de présence à 5 min', () => {
  const r4 = rhythmAt([sess(MON, 4)], {}, MON);
  assert.equal(r4.presentToday, false);
  assert.equal(r4.weekMinutes, 4);
  assert.equal(rhythmAt([sess(MON, 5)], {}, MON).presentToday, true);
});

// Cas 7
test('cas 7 : semaine accomplie à 210, pas à 209', () => {
  assert.equal(rhythmAt([sess(MON, 210)], {}, MON + 3).accomplished, true);
  assert.equal(rhythmAt([sess(MON, 209)], {}, MON + 3).accomplished, false);
});

// Cas 8
test('cas 8 : semaine allégée, 210 -> 105, 175 -> 90, jour 15', () => {
  const light = [MON];
  assert.equal(goalEff([{ fromWeek: 0, weekly: 210 }], light, MON), 105);
  assert.equal(goalEff([{ fromWeek: 0, weekly: 175 }], light, MON), 90);
  assert.equal(goalDay([{ fromWeek: 0, weekly: 210 }], light, MON), 15);
  assert.equal(goalDay([{ fromWeek: 0, weekly: 175 }], light, MON), 15);
});

// Cas 10
test('cas 10 : séance ajoutée au jeudi depuis le samedi', () => {
  const ss = [sess(MON + 3, 20)];
  ss.push(sess(MON + 3, 25));
  assert.equal(dayMinutes(ss, MON + 3), 45);
  assert.equal(weekMinutes(ss, MON), 45);
});

// Cas 11
test('cas 11 : rattrapage limité à 13 jours depuis l\'accueil', () => {
  const today = MON + 5; // sam. 12 déc.
  assert.equal(canCatchUpFromHome(D('2026-11-29'), today), true); // 13 jours en arrière
  assert.equal(canCatchUpFromHome(D('2026-11-28'), today), false); // 14 jours : via l'historique
  assert.equal(canCatchUpFromHome(today, today), true);
  assert.equal(canCatchUpFromHome(today + 1, today), false);
});

test('cas 11 : une semaine close se recalcule avec une saisie rétroactive', () => {
  const w = D('2026-11-23');
  const ss = [sess(w, 200)];
  assert.equal(weekSummary(ss, {}, w).accomplished, false);
  ss.push(sess(w + 4, 15));
  assert.equal(weekSummary(ss, {}, w).accomplished, true);
});

// Cas 12
test('cas 12 : supprimer la séance qui faisait 210', () => {
  const a = sess(MON, 180), b = sess(MON + 1, 30);
  assert.equal(rhythmAt([a, b], {}, MON + 2).accomplished, true);
  b.deleted = true;
  const r = rhythmAt([a, b], {}, MON + 2);
  assert.equal(r.weekMinutes, 180);
  assert.equal(r.accomplished, false);
});

// Cas 13
test('cas 13 : 300 min demande confirmation, 601 est refusé', () => {
  assert.deepEqual(validateMinutes(300), { ok: true, needsConfirm: true });
  assert.deepEqual(validateMinutes(120), { ok: true, needsConfirm: false });
  assert.equal(validateMinutes(601).ok, false);
  assert.equal(validateMinutes(0).ok, false);
  assert.equal(validateMinutes(2.5).ok, false);
  assert.equal(validateMinutes(NaN).ok, false);
});

// Cas 14
test('cas 14 : fenêtre de 14 jours, 9 présences, 3 min ne comptent pas', () => {
  const t = D('2026-12-13');
  const days = ['2026-12-01', '2026-12-02', '2026-12-04', '2026-12-05', '2026-12-07', '2026-12-08', '2026-12-10', '2026-12-11', '2026-12-13'];
  const ss = days.map((d) => sess(D(d), 25));
  ss.push(sess(D('2026-11-30'), 3));
  const w = window14(ss, t);
  assert.equal(w.count, 9);
  assert.equal(w.days.length, 14);
  assert.equal(w.days[0].day, D('2026-11-30'));
  assert.equal(w.days[0].present, false);
});

// Cas 15
test('cas 15 : jeudi matin, 120 min lues, il faut 25 min par jour', () => {
  const r = rhythmAt([sess(MON, 120)], {}, MON + 3);
  assert.equal(r.remaining, 90);
  assert.equal(r.daysLeft, 4);
  assert.equal(r.perDay, 25);
});

// Cas 16
test('cas 16 : samedi à 20 min, suggestion d\'alléger, puis 45 min par jour une fois allégée', () => {
  const ss = [sess(MON, 20)];
  const r = rhythmAt(ss, {}, MON + 5);
  assert.equal(r.remaining, 190);
  assert.equal(r.daysLeft, 2);
  assert.equal(r.perDay, 95);
  assert.equal(r.suggestLight, true);
  const l = rhythmAt(ss, { lightWeeks: [MON] }, MON + 5);
  assert.equal(l.remaining, 85);
  assert.equal(l.perDay, 45);
  assert.equal(l.suggestLight, false);
});

// Cas 17
test('cas 17 : l\'objectif changé en cours de semaine ne touche pas les semaines closes', () => {
  const hist = [{ fromWeek: 0, weekly: 210 }, { fromWeek: MON, weekly: 140 }];
  assert.equal(goalEff(hist, [], MON), 140);
  assert.equal(goalEff(hist, [], MON - 7), 210);
  const ss = [sess(MON, 140), sess(MON - 7, 150)];
  assert.equal(weekSummary(ss, { goalHistory: hist }, MON).accomplished, true);
  assert.equal(weekSummary(ss, { goalHistory: hist }, MON - 7).accomplished, false);
});

// Cas 18, 19
test('cas 18-19 : audio et autre lecture comptent minute pour minute', () => {
  const ss = [sess(MON, 40, { support: 'audio', bookId: 'b1' }), sess(MON, 15, { support: 'paper', bookId: null })];
  assert.equal(weekMinutes(ss, MON), 55);
  assert.equal(weekSummary(ss, {}, MON).booksTouched, 1);
});

// Cas 21
test('cas 21 : deux touchers à 20 min en moins de 60 s sur le même livre', () => {
  const a = sess(MON, 20, { bookId: 'b1', createdAt: 10_000 });
  assert.equal(isDuplicate([a], { minutes: 20, bookId: 'b1' }, 13_000), true);
  assert.equal(isDuplicate([a], { minutes: 20, bookId: 'b1' }, 71_000), false);
  assert.equal(isDuplicate([a], { minutes: 20, bookId: 'b2' }, 13_000), false);
  assert.equal(isDuplicate([a], { minutes: 25, bookId: 'b1' }, 13_000), false);
});

// Cas 22
test('cas 22 : minuteur 34 min 20 s hors pause de 5 min', () => {
  const start = 0;
  const end = (39 * 60 + 20) * 1000; // 39 min 20 s au total
  assert.equal(timerMinutes(start, end, [{ start: 10 * 60000, end: 15 * 60000 }]), 35);
  assert.equal(timerMinutes(0, 5000), 1);
  assert.equal(timerMinutes(0, 60000), 1);
  assert.equal(timerMinutes(0, 60001), 2);
});

test('puce suggérée : médiane des 7 dernières séances, défaut 20', () => {
  assert.equal(suggestedChip([]), 20);
  const ss = [30, 30, 25, 35, 30, 28, 32].map((m, i) => sess(MON, m, { ts: i }));
  assert.equal(suggestedChip(ss), 30);
  const ss2 = [10, 12, 8, 10, 15, 10, 9].map((m, i) => sess(MON, m, { ts: i }));
  assert.equal(suggestedChip(ss2), 10);
});

test('recentWeeks : semaines closes, à partir de la 1ère lecture', () => {
  const ss = [sess(MON - 7, 210), sess(MON - 14, 100)];
  const r = recentWeeks(ss, {}, MON + 2, 8);
  assert.equal(r.length, 2);
  assert.equal(r[1].weekStart, MON - 7);
  assert.equal(r[1].accomplished, true);
  assert.equal(r[0].accomplished, false);
  assert.equal(recentWeeks([], {}, MON + 2, 8).length, 0);
  const longue = recentWeeks([sess(MON - 70, 30)], {}, MON + 2, 8);
  assert.equal(longue.length, 8);
});

test('rhythmAt : jour accompli ne compte plus dans les jours restants', () => {
  const r = rhythmAt([sess(MON + 2, 35), sess(MON, 100)], {}, MON + 2);
  // mercredi, goalDay 30, D=35 >= 30 : jours restants = (ven.-dim. + jeu.) = 4
  assert.equal(r.daysLeft, 4);
});

// ---- Objectif en pages ----
import { goalUnit, weekValue, derivePages, suggestPagesGoal, fmtUnit, sessionValue } from '../../src/domain/rhythm.js';
{
  const T = 20000; // un jour quelconque
  const W = weekStart(T);
  const sess = (day, minutes, pages) => ({ id: `${day}-${minutes}`, day, minutes, pages });
  test('pages : une semaine se mesure dans l\'unité qu\'elle avait, le passé garde ses minutes', () => {
    const hist = [{ fromWeek: 0, weekly: 210 }, { fromWeek: W, weekly: 100, unit: 'pages' }];
    assert.equal(goalUnit(hist, W - 7), 'min');
    assert.equal(goalUnit(hist, W), 'pages');
    const sessions = [sess(W - 3, 60, 20), sess(W + 1, 30, 25), sess(W + 2, 20)];
    const past = weekSummary(sessions, { goalHistory: hist, lightWeeks: [] }, W - 7);
    assert.equal(past.unit, 'min'); assert.equal(past.value, 60); assert.equal(past.accomplished, false);
    const cur = weekSummary(sessions, { goalHistory: hist, lightWeeks: [] }, W);
    assert.equal(cur.unit, 'pages'); assert.equal(cur.value, 25); assert.equal(cur.minutes, 50);
  });
  test('pages : rhythmAt compte les pages, la présence reste fondée sur les minutes', () => {
    const hist = [{ fromWeek: 0, weekly: 100, unit: 'pages' }];
    const r = rhythmAt([sess(W, 30, 40), sess(W + 1, 20)], { goalHistory: hist, lightWeeks: [] }, W + 1);
    assert.equal(r.unit, 'pages'); assert.equal(r.weekValue, 40); assert.equal(r.remaining, 60);
    assert.equal(r.dayValue, 0); assert.equal(r.dayMinutes, 20); assert.equal(r.presentToday, true);
    assert.equal(r.accomplished, false);
  });
  test('pages : semaine allégée à la moitié, arrondie à 5', () => {
    const hist = [{ fromWeek: 0, weekly: 130, unit: 'pages' }];
    const r = rhythmAt([sess(W, 30, 70)], { goalHistory: hist, lightWeeks: [W] }, W);
    assert.equal(r.goalEff, 65); assert.equal(r.accomplished, true);
  });
  test('pages : une séance sans pages vaut 0 en pages, et ses minutes restent entières', () => {
    assert.equal(sessionValue({ minutes: 30 }, 'pages'), 0);
    assert.equal(sessionValue({ minutes: 30 }, 'min'), 30);
    assert.equal(weekValue([sess(W, 30)], W, 'pages'), 0);
  });
  test('pages : derivePages ne devine jamais', () => {
    assert.equal(derivePages(142, 120), 22);
    assert.equal(derivePages(100, 120), null);
    assert.equal(derivePages(120, 120), null);
    assert.equal(derivePages(50, null), null);
    assert.equal(derivePages(5000, 1), null);
  });
  test('pages : objectif de départ tiré de l\'historique, sinon 100', () => {
    assert.deepEqual(suggestPagesGoal([], T), { weekly: 100, fromHistory: false });
    const w0 = weekStart(T);
    const s = [sess(w0 - 7, 30, 80), sess(w0 - 14, 30, 120), sess(w0 - 21, 30, 100)];
    assert.deepEqual(suggestPagesGoal(s, T), { weekly: 100, fromHistory: true });
    assert.deepEqual(suggestPagesGoal([sess(w0 - 7, 30, 80)], T), { weekly: 100, fromHistory: false });
  });
  test('pages : fmtUnit', () => {
    assert.equal(fmtUnit(1, 'pages'), '1 page'); assert.equal(fmtUnit(35, 'pages'), '35 pages'); assert.equal(fmtUnit(20), '20 min');
  });
}
