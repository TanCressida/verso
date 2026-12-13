// Statistiques de bilan : fonctions pures sur les enregistrements.
export const THRESHOLDS_H = [10, 25, 50, 100, 250, 500, 1000];

export function totalMinutes(sessions) { return sessions.filter((s) => !s.deletedAt).reduce((a, s) => a + s.minutes, 0); }

/** Jalons cumulés : le dernier franchi et le prochain. */
export function milestones(totalMin) {
  const h = totalMin / 60;
  const passed = THRESHOLDS_H.filter((t) => h >= t);
  const next = THRESHOLDS_H.find((t) => h < t) || null;
  return { passed, last: passed[passed.length - 1] || null, next, hours: Math.floor(h) };
}

/** Minutes par mois (12 entrées) pour une année civile. */
export function monthlyMinutes(sessions, year) {
  const out = Array(12).fill(0);
  for (const s of sessions) if (!s.deletedAt && s.day.startsWith(String(year))) out[Number(s.day.slice(5, 7)) - 1] += s.minutes;
  return out;
}

/** Livres terminés dans l'année : une entrée par lecture terminée. */
export function finishedInYear(books, readings, sessions, year) {
  const byBook = new Map(books.map((b) => [b.id, b]));
  const out = [];
  for (const r of readings) {
    if (r.deletedAt || r.state !== 'finished' || !r.endedOn || !r.endedOn.startsWith(String(year))) continue;
    const b = byBook.get(r.bookId);
    if (!b) continue;
    const minutes = sessions.filter((s) => !s.deletedAt && s.readingId === r.id).reduce((a, s) => a + s.minutes, 0);
    out.push({ book: b, reading: r, minutes, pages: b.pageCount || 0 });
  }
  return out.sort((a, b) => (a.reading.endedOn < b.reading.endedOn ? -1 : 1));
}

export function yearSummary(books, readings, sessions, year) {
  const fin = finishedInYear(books, readings, sessions, year);
  const months = monthlyMinutes(sessions, year);
  return { finished: fin, books: fin.length, pages: fin.reduce((a, f) => a + f.pages, 0), minutes: months.reduce((a, m) => a + m, 0), months, years: [...new Set(sessions.map((s) => s.day.slice(0, 4)))].sort() };
}
