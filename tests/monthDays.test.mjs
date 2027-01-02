import { test } from 'node:test';
import assert from 'node:assert/strict';
import { monthDays } from '../src/utils/monthDays.ts';

test('six-week months keep the final Sunday and align the first Saturday', () => {
  const days = monthDays(2025, 10);
  assert.equal(days.length, 42);
  assert.deepEqual(days[6], { day: 1, date: '2025-11-01' });
  assert.equal(days[35].date, '2025-11-30');
  assert.equal(days[36], null);
});
test('calendar handles leap years, four-week months and January rollover', () => {
  assert.equal(monthDays(2024, 1).filter(Boolean).at(-1).date, '2024-02-29');
  assert.equal(monthDays(2026, 1).length, 28);
  assert.equal(monthDays(2026, 11).filter(Boolean).at(-1).date, '2026-12-31');
  assert.equal(monthDays(2027, 0)[5].date, '2027-01-01');
});
