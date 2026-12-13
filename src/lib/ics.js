// Fichier calendrier : un événement quotidien avec alarme, importable dans Calendrier iOS.
const pad = (n) => String(n).padStart(2, '0');
const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
function fold(line) { const out = []; let l = line; while (l.length > 73) { out.push(l.slice(0, 73)); l = ' ' + l.slice(73); } out.push(l); return out.join('\r\n'); }

/** time : "21:30" ; days : [1..7] (lundi = 1) ou null pour tous les jours. */
export function reminderIcs({ time = '21:30', phrase = 'Après le dîner, je lis 20 minutes.', days = null, now = new Date(), uid = 'verso-rappel@verso.local' } = {}) {
  const [hh, mm] = time.split(':').map(Number);
  const d = new Date(now); d.setHours(hh, mm, 0, 0);
  const stamp = (x) => `${x.getUTCFullYear()}${pad(x.getUTCMonth() + 1)}${pad(x.getUTCDate())}T${pad(x.getUTCHours())}${pad(x.getUTCMinutes())}00Z`;
  const local = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(hh)}${pad(mm)}00`;
  const end = new Date(d.getTime() + 20 * 60000);
  const localEnd = `${end.getFullYear()}${pad(end.getMonth() + 1)}${pad(end.getDate())}T${pad(end.getHours())}${pad(end.getMinutes())}00`;
  const byday = days && days.length < 7 ? `;BYDAY=${days.map((x) => ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'][x - 1]).join(',')}` : '';
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Verso//Rappel de lecture//FR', 'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT', `UID:${uid}`, `DTSTAMP:${stamp(now)}`, `DTSTART:${local}`, `DTEND:${localEnd}`, `RRULE:FREQ=DAILY${byday}`,
    `SUMMARY:${esc('Lecture')}`, `DESCRIPTION:${esc(phrase)}`, 'TRANSP:TRANSPARENT',
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(phrase)}`, 'TRIGGER:PT0S', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ];
  return lines.map(fold).join('\r\n') + '\r\n';
}
