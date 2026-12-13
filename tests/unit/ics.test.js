import test from 'node:test';
import assert from 'node:assert/strict';
import { reminderIcs } from '../../src/lib/ics.js';
test('ics : structure, alarme, échappement, jours', () => {
  const s = reminderIcs({ time: '21:30', phrase: 'Après le dîner, sur le canapé; je lis.', now: new Date('2026-12-13T10:00:00Z') });
  assert.match(s, /^BEGIN:VCALENDAR\r\n/);
  assert.match(s, /RRULE:FREQ=DAILY\r\n/);
  assert.match(s, /DTSTART:20261213T213000\r\n/);
  assert.match(s, /BEGIN:VALARM[\s\S]*TRIGGER:PT0S[\s\S]*END:VALARM/);
  assert.match(s, /DESCRIPTION:Après le dîner\\, sur le canapé\; je lis\./);
  assert.match(reminderIcs({ days: [1, 3, 5] }), /BYDAY=MO,WE,FR/);
  for (const l of s.split('\r\n')) assert.ok(l.length <= 75, l);
});
