import test from 'node:test';
import assert from 'node:assert/strict';
import { milestones, monthlyMinutes, finishedInYear, yearSummary } from '../../src/domain/stats.js';
test('jalons', () => {
  assert.deepEqual(milestones(0), { passed: [], last: null, next: 10, hours: 0 });
  assert.deepEqual(milestones(26 * 60), { passed: [10, 25], last: 25, next: 50, hours: 26 });
  assert.equal(milestones(1200 * 60).next, null);
});
test('mois et livres terminés', () => {
  const sessions = [{ day: '2026-01-05', minutes: 30, readingId: 'r1' }, { day: '2026-01-06', minutes: 20, readingId: 'r1' }, { day: '2026-12-01', minutes: 10, readingId: 'r2' }, { day: '2025-12-31', minutes: 99, readingId: 'r0' }, { day: '2026-01-07', minutes: 5, deletedAt: 'x', readingId: 'r1' }];
  assert.equal(monthlyMinutes(sessions, 2026)[0], 50);
  const books = [{ id: 'b1', title: 'A', pageCount: 200 }, { id: 'b2', title: 'B' }];
  const readings = [{ id: 'r1', bookId: 'b1', state: 'finished', endedOn: '2026-02-01' }, { id: 'r2', bookId: 'b2', state: 'reading' }, { id: 'r0', bookId: 'b1', state: 'finished', endedOn: '2025-12-31' }];
  const f = finishedInYear(books, readings, sessions, 2026);
  assert.equal(f.length, 1); assert.equal(f[0].minutes, 50);
  const y = yearSummary(books, readings, sessions, 2026);
  assert.equal(y.books, 1); assert.equal(y.pages, 200); assert.equal(y.minutes, 60);
  assert.deepEqual(y.years, ['2025', '2026']);
});
