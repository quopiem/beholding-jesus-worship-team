import type { NotificationItem, ServiceLineup } from '../types';

export function cleanLineupNotes(notes?: string) {
  return (notes || '').replace(/\[(?:COMPLETED|CANCELLED)\]\s*/g, '').trim();
}

// The cloud table stores only draft/published. Legacy clients also wrote status tags in notes.
export function normalizeLineup(lineup: ServiceLineup, start: Date): ServiceLineup {
  const history = lineup.history || [];
  const last = [...history]
    .reverse()
    .find((h) => /^(published|completed|cancelled|canceled)\b/i.test(h.action));
  const published = last && /publish/i.test(last.action);
  if (
    lineup.status === 'draft' &&
    (lineup.notes?.includes('[CANCELLED]') || (last && /cancel/i.test(last.action)))
  ) {
    return { ...lineup, status: 'cancelled' };
  }
  if (lineup.status !== 'published') return lineup;
  // A published service edited before its start may have inherited a completed tag
  // from a duplicated service. Explicit completion events still take precedence.
  if (published && Date.parse(lineup.updated_at) < start.getTime()) {
    return { ...lineup, notes: cleanLineupNotes(lineup.notes) };
  }
  if (lineup.notes?.includes('[COMPLETED]') || (last && /complet/i.test(last.action))) {
    return { ...lineup, status: 'completed' };
  }
  return lineup;
}

export function publicationNotice(lineup: ServiceLineup): NotificationItem | undefined {
  if (lineup.status !== 'published') return;
  const event = [...(lineup.history || [])].reverse().find((h) => h.action === 'Published worship set');
  if (!event) return;
  return {
    id: 'lineup-' + lineup.id + '-' + event.id,
    target_id: lineup.id,
    title: 'Service lineup published',
    message:
      lineup.title + ' · ' + lineup.service_date + ' · ' + lineup.service_time + ' · ' + event.user_name,
    type: 'lineup',
    link_module: 'lineups',
    is_read: false,
    created_at: event.timestamp,
  };
}
