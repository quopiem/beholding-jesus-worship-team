import test from 'node:test';
import assert from 'node:assert/strict';
import { memberNotices, noticeDate, noticeTime, noticeMessage } from '../src/utils/notifications.ts';

test('deduplicates events, preserves prior reads, and separates new reads by member', () => {
  const entry = { id: 'notif-1700000000000', is_read: false, read_by: ['a'], created_at: 'Just now' };
  const latest = { id: 'lineup-1-pub-1700100000000', is_read: true, created_at: '12/1/2026' };
  const items = [entry, latest, { ...entry, read_by: [] }];
  const first = memberNotices(items, 'a');
  assert.deepEqual(
    first.map((n) => n.id),
    [latest.id, entry.id],
  );
  assert.equal(first[1].is_read, true);
  assert.equal(memberNotices(items, 'b')[1].is_read, false);
  assert.equal(noticeTime(first[0]), 1700100000000);
  assert.equal(noticeTime(first[1]), 1700000000000);
});

test('uses local calendar days across a year boundary and never invents a date', () => {
  const now = new Date(2027, 0, 1, 0, 5);
  assert.equal(noticeDate(+now - 600000, now).group, 'Yesterday');
  assert.equal(noticeDate(+now - 120000, now).label, '2 min ago');
  assert.equal(noticeDate(+now - 2000, now).label, 'Just now');
  assert.equal(noticeDate(noticeTime({ id: 'old', created_at: 'Just now' }), now).label, '');
  assert.equal(noticeMessage({ type: 'lineup', message: 'Sunday · 2027-01-03' }), 'Sunday · Jan 3, 2027');
});
