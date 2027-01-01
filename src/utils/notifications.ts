import type { NotificationItem } from '../types';

export function noticeMessage(item: NotificationItem) {
  if (item.type === 'song') return item.message;
  return item.message.replace(/\b(\d{4}-\d\d-\d\d)\b/g, (value) => {
    const date = new Date(value + 'T12:00:00');
    if (!Number.isFinite(date.getTime())) return value;
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  });
}

// Older clients saved "Just now" or localized dates, but stamped the event ID in milliseconds.
export function noticeTime(item: NotificationItem) {
  const stamp = item.id.match(/(?:^notif-|-pub-)(\d{13})$/);
  if (stamp) return Number(stamp[1]);
  if (!/^\d{4}-\d\d-\d\dT/.test(item.created_at)) return 0;
  return Date.parse(item.created_at) || 0;
}

export function memberNotices(items: NotificationItem[], memberId: string) {
  const unique = new Map<string, NotificationItem>();
  for (const item of items) {
    const previous = unique.get(item.id);
    const read = !!(previous?.is_read || item.is_read || item.read_by?.includes(memberId));
    unique.set(item.id, { ...(previous ?? item), is_read: read });
  }
  return [...unique.values()].sort((a, b) => noticeTime(b) - noticeTime(a));
}

export function noticeDate(stamp: number, now: Date) {
  if (!stamp) return { group: 'Earlier', label: '', full: '' };
  const date = new Date(stamp);
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const today = date.toDateString() === now.toDateString();
  const group = today ? 'Today' : date.toDateString() === yesterday.toDateString() ? 'Yesterday' : 'Earlier';
  const elapsed = now.getTime() - stamp;
  const label =
    today && elapsed >= 0 && elapsed < 3600000
      ? elapsed < 60000
        ? 'Just now'
        : Math.floor(elapsed / 60000) + ' min ago'
      : group === 'Earlier'
        ? date.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
          })
        : date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return { group, label, full: date.toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }) };
}
