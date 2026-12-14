// Système de régularité de Verso (docs/03-systeme-regularite.md, section 2).
// Fonctions pures : aucune horloge cachée, aucune écriture. Les statuts de semaine sont toujours recalculés.
import { round5, weekStart } from './time.js';

export const DEFAULT_WEEKLY_GOAL = 210;
export const DEFAULT_PAGES_GOAL = 100;
export const MAX_SESSION_PAGES = 2000;
export const PRESENCE_MIN = 5;
export const WINDOW_DAYS = 14;
export const MAX_SESSION_MIN = 600;
export const CONFIRM_ABOVE_MIN = 120;
export const CATCHUP_DAYS_BACK = 13;

const live = (s) => !s.deleted;

/** Valeur d'une séance dans l'unité de l'objectif : minutes, ou pages lues (0 si non notées). */
export const sessionValue = (s, unit = 'min') => (unit === 'pages' ? (Number.isFinite(s.pages) ? s.pages : 0) : s.minutes);

/** Valeur lue le jour logique d (minutes par défaut). */
export function dayValue(sessions, d, unit = 'min') {
  let t = 0;
  for (const s of sessions) if (live(s) && s.day === d) t += sessionValue(s, unit);
  return t;
}
export const dayMinutes = (sessions, d) => dayValue(sessions, d, 'min');

/** Index jour -> valeur, utile pour les boucles. */
export function dayIndex(sessions, unit = 'min') {
  const m = new Map();
  for (const s of sessions) if (live(s)) m.set(s.day, (m.get(s.day) || 0) + sessionValue(s, unit));
  return m;
}

export function weekValue(sessions, w, unit = 'min') {
  let t = 0;
  for (const s of sessions) if (live(s) && s.day >= w && s.day <= w + 6) t += sessionValue(s, unit);
  return t;
}
export const weekMinutes = (sessions, w) => weekValue(sessions, w, 'min');

/** Unité de l'objectif en vigueur la semaine w : une semaine se mesure toujours dans l'unité qu'elle avait. */
export function goalUnit(goalHistory, w) {
  let best = null;
  for (const g of goalHistory || []) if (g.fromWeek <= w && (best === null || g.fromWeek >= best.fromWeek)) best = g;
  return best && best.unit === 'pages' ? 'pages' : 'min';
}

/** « 20 min », « 1 page », « 35 pages ». */
export const fmtUnit = (n, unit = 'min') => (unit === 'pages' ? `${n} page${n > 1 ? 's' : ''}` : `${n} min`);

/** Pages lues d'une séance, déduites de la page atteinte et de la précédente. null si impossible (relecture, 1re séance). */
export function derivePages(pageTo, prevPage) {
  if (!Number.isInteger(pageTo) || !Number.isInteger(prevPage)) return null;
  const n = pageTo - prevPage;
  return n >= 1 && n <= MAX_SESSION_PAGES ? n : null;
}

/** Objectif de départ en pages : moyenne des 4 dernières semaines closes qui ont des pages notées, arrondie à 10. */
export function suggestPagesGoal(sessions, t) {
  const w0 = weekStart(t);
  const vals = [];
  for (let i = 1; i <= 4; i++) { const v = weekValue(sessions, w0 - 7 * i, 'pages'); if (v > 0) vals.push(v); }
  if (vals.length < 2) return { weekly: DEFAULT_PAGES_GOAL, fromHistory: false };
  const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
  return { weekly: Math.max(10, Math.round(avg / 10) * 10), fromHistory: true };
}

/**
 * goalHistory : [{ fromWeek, weekly }] trié ou non. Retourne l'objectif hebdomadaire en vigueur la semaine w.
 */
export function goalWeek(goalHistory, w) {
  let best = null;
  for (const g of goalHistory || []) {
    if (g.fromWeek <= w && (best === null || g.fromWeek >= best.fromWeek)) best = g;
  }
  return best ? best.weekly : DEFAULT_WEEKLY_GOAL;
}

export function isLight(lightWeeks, w) {
  return !!lightWeeks && (lightWeeks instanceof Set ? lightWeeks.has(w) : lightWeeks.includes(w));
}

export function goalEff(goalHistory, lightWeeks, w) {
  const g = goalWeek(goalHistory, w);
  return isLight(lightWeeks, w) ? round5(g / 2) : g;
}

export function goalDay(goalHistory, lightWeeks, w) {
  return round5(goalEff(goalHistory, lightWeeks, w) / 7);
}

export const isPresent = (minutes) => minutes >= PRESENCE_MIN;

/** Nombre de jours de présence sur les 14 derniers jours [t-13, t]. */
export function window14(sessions, t) {
  const idx = dayIndex(sessions);
  let n = 0;
  const days = [];
  for (let d = t - (WINDOW_DAYS - 1); d <= t; d++) {
    const p = isPresent(idx.get(d) || 0);
    if (p) n++;
    days.push({ day: d, minutes: idx.get(d) || 0, present: p });
  }
  return { count: n, days };
}

/** Photographie complète du rythme au jour t. */
export function rhythmAt(sessions, settings, t) {
  const { goalHistory = [], lightWeeks = [] } = settings || {};
  const w = weekStart(t);
  const unit = goalUnit(goalHistory, w);
  const W = weekValue(sessions, w, unit);
  const gEff = goalEff(goalHistory, lightWeeks, w);
  const gDay = goalDay(goalHistory, lightWeeks, w);
  const D = dayValue(sessions, t, unit);
  const Dmin = dayMinutes(sessions, t);
  const reste = Math.max(0, gEff - W);
  const left = Math.max(1, w + 6 - t + 1 - (D >= gDay ? 1 : 0));
  const parJour = reste === 0 ? 0 : Math.ceil(reste / left / 5) * 5;
  const light = isLight(lightWeeks, w);
  const suggereAllege = !light && t >= w + 3 && reste > 0 && parJour > 2 * gDay && Math.round(goalWeek(goalHistory, w) / 2 / 5) * 5 > W;
  const win = window14(sessions, t);
  return {
    weekStart: w, unit, weekValue: W, weekMinutes: weekMinutes(sessions, w), goalEff: gEff, goalDay: gDay, goalWeek: goalWeek(goalHistory, w),
    light, dayValue: D, dayMinutes: Dmin, remaining: reste, daysLeft: left, perDay: parJour,
    accomplished: W >= gEff, suggestLight: suggereAllege,
    presentToday: isPresent(Dmin), window: win,
  };
}

/** Résumé d'une semaine close ou en cours. */
export function weekSummary(sessions, settings, w) {
  const { goalHistory = [], lightWeeks = [] } = settings || {};
  const idx = dayIndex(sessions);
  const unit = goalUnit(goalHistory, w);
  let present = 0, minutes = 0;
  for (let d = w; d <= w + 6; d++) {
    const m = idx.get(d) || 0;
    minutes += m;
    if (isPresent(m)) present++;
  }
  const g = goalEff(goalHistory, lightWeeks, w);
  const books = new Set();
  for (const s of sessions) if (live(s) && s.day >= w && s.day <= w + 6 && s.bookId) books.add(s.bookId);
  const value = unit === 'pages' ? weekValue(sessions, w, 'pages') : minutes;
  return { weekStart: w, unit, value, minutes, presentDays: present, goal: g, accomplished: value >= g, light: isLight(lightWeeks, w), booksTouched: books.size };
}

/** Semaines accomplies sur les n dernières semaines closes avant celle de t. */
export function recentWeeks(sessions, settings, t, n = 8) {
  const w0 = weekStart(t);
  const out = [];
  const liv = sessions.filter(live);
  if (!liv.length) return out;
  const first = weekStart(Math.min(...liv.map((x) => x.day)));
  for (let i = n; i >= 1; i--) if (w0 - 7 * i >= first) out.push(weekSummary(sessions, settings, w0 - 7 * i));
  return out;
}

/** Minutes saisies : entier de 1 à 600. */
export function validateMinutes(m) {
  if (!Number.isFinite(m) || !Number.isInteger(m)) return { ok: false, reason: 'integer' };
  if (m < 1) return { ok: false, reason: 'min' };
  if (m > MAX_SESSION_MIN) return { ok: false, reason: 'max' };
  return { ok: true, needsConfirm: m > CONFIRM_ABOVE_MIN };
}

/** Rattrapage : la date visée est-elle atteignable depuis l'accueil ? */
export function canCatchUpFromHome(targetDay, today) {
  return targetDay <= today && today - targetDay <= CATCHUP_DAYS_BACK;
}

/** Puce de durée suggérée : la plus proche de la médiane des 7 dernières séances (défaut 20). */
export function suggestedChip(sessions, chips = [10, 20, 30]) {
  const last = sessions.filter(live).slice().sort((a, b) => (b.day - a.day) || ((b.createdAt ?? b.ts ?? 0) - (a.createdAt ?? a.ts ?? 0))).slice(0, 7).map((s) => s.minutes).sort((a, b) => a - b);
  if (!last.length) return 20;
  const mid = last.length % 2 ? last[(last.length - 1) / 2] : (last[last.length / 2 - 1] + last[last.length / 2]) / 2;
  return chips.reduce((best, c) => (Math.abs(c - mid) < Math.abs(best - mid) ? c : best), chips[0]);
}

/** Minuteur : secondes écoulées hors pauses, arrondies au-dessus, minimum 1 min. */
export function timerMinutes(startMs, endMs, pauses = []) {
  let ms = endMs - startMs;
  for (const p of pauses) ms -= (p.end ?? endMs) - p.start;
  return Math.max(1, Math.ceil(Math.max(0, ms) / 1000 / 60));
}

/** Détection d'un doublon : mêmes minutes, même livre, moins de 60 s d'écart. */
export function isDuplicate(sessions, cand, nowMs) {
  return sessions.some((s) => live(s) && s.minutes === cand.minutes && (s.bookId || null) === (cand.bookId || null) && Math.abs(nowMs - s.createdAt) < 60_000);
}
