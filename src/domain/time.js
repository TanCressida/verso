// Calendrier logique de Verso : des jours entiers depuis le 1er janv. 1970, jamais d'objet Date dans les calculs de rythme.
// Le jour logique change à 04:00 : une lecture qui finit à 00:20 compte pour la veille.

export const DAY_MS = 86_400_000;
export const DAY_CUTOFF_H = 4;

/** Décalage UTC (minutes, positif à l'est) d'un fuseau IANA à un instant donné. */
export function tzOffsetMin(tsMs, tz) {
  if (!tz) return -new Date(tsMs).getTimezoneOffset();
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(new Date(tsMs));
  const g = (t) => Number(parts.find((p) => p.type === t).value);
  const asUtc = Date.UTC(g('year'), g('month') - 1, g('day'), g('hour'), g('minute'), g('second'));
  return Math.round((asUtc - Math.floor(tsMs / 1000) * 1000) / 60000);
}

/** Jour logique d'un horodatage (ms UTC) pour un décalage UTC en minutes. */
export function logicalDay(tsMs, offMin) {
  return Math.floor((tsMs + offMin * 60_000 - DAY_CUTOFF_H * 3_600_000) / DAY_MS);
}

export function logicalDayTz(tsMs, tz) {
  return logicalDay(tsMs, tzOffsetMin(tsMs, tz));
}

/** Lundi de la semaine contenant le jour d. (le 1er janv. 1970 est un jeudi.) */
export function weekStart(d) {
  return d - ((((d + 3) % 7) + 7) % 7);
}

/** Arrondi à 5 minutes, la moitié vers le haut. */
export function round5(x) {
  return 5 * Math.floor(x / 5 + 0.5);
}

export function dayFromISO(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / DAY_MS);
}

export function dayToISO(d) {
  return new Date(d * DAY_MS).toISOString().slice(0, 10);
}

/** 0 = lundi … 6 = dimanche */
export function weekdayIndex(d) {
  return (((d + 3) % 7) + 7) % 7;
}

const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

export function formatDay(d, { weekday = false, year = false } = {}) {
  const dt = new Date(d * DAY_MS);
  const base = `${dt.getUTCDate()} ${MOIS[dt.getUTCMonth()]}`;
  const s = weekday ? `${JOURS[weekdayIndex(d)]} ${base}` : base;
  return year ? `${s} ${dt.getUTCFullYear()}` : s;
}

export function dayName(d) { return JOURS[weekdayIndex(d)]; }

/** Durée en français : 45 min, 3 h 45, 5 h. */
export function formatMinutes(min) {
  const m = Math.max(0, Math.round(min));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60), r = m % 60;
  return r ? `${h} h ${String(r).padStart(2, '0')}` : `${h} h`;
}
