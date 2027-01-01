import React, { useState, useEffect } from 'react';
import { Plus, ChevronDown } from 'lucide-react';
import { useWorship } from '../../context/WorshipContext';
import type { ServiceLineup } from '../../types';
import { LineupCard } from './LineupCard';
import { LineupBuilderView } from './LineupBuilderView';
import { LineupPrintModal } from './LineupPrintModal';
import { LineupShareModal } from './LineupShareModal';
import { getLineupLifecycleStatus, getLineupSchedule } from '../../utils/serviceSchedule';

const filters = ['All', 'Upcoming', 'Drafts', 'Completed', 'Cancelled'] as const;
type Filter = (typeof filters)[number];
type Entry = ReturnType<typeof getLineupSchedule>[number];

export const LineupsListView: React.FC = () => {
  const { lineups, activeLineupId, setActiveLineupId, shouldOpenLineupBuilder, clearOpenLineupBuilder, notificationTarget } =
    useWorship();
  const [isBuilding, setIsBuilding] = useState(false);
  const [filter, setFilter] = useState<Filter>('All');
  const [printing, setPrinting] = useState<ServiceLineup | null>(null);
  const [sharing, setSharing] = useState<ServiceLineup | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [shared, setShared] = useState(() => notificationTarget ?? new URLSearchParams(location.search).get('lineup'));
  useEffect(() => {
    if (shouldOpenLineupBuilder) {
      setIsBuilding(true);
      clearOpenLineupBuilder();
    }
  }, [shouldOpenLineupBuilder, clearOpenLineupBuilder]);
  useEffect(() => {
    if (isBuilding) return;
    const refresh = () => setNow(new Date());
    refresh();
    const timer = window.setInterval(refresh, 30000);
    window.addEventListener('focus', refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [isBuilding]);
  const publishedId = React.useRef<string | null>(null);
  React.useLayoutEffect(() => {
    if (isBuilding || !publishedId.current) return;
    const card = document.getElementById('service-' + publishedId.current);
    publishedId.current = null;
    card?.focus({ preventScroll: true });
    card?.scrollIntoView({ block: 'center' });
  }, [isBuilding]);

  const clearShared = () => {
    const url = new URL(location.href);
    url.searchParams.delete('lineup');
    history.replaceState(history.state, '', url);
    setShared(null);
  };
  const finishPublish = (lineup: ServiceLineup) => {
    const publishedAt = new Date();
    if (shared && shared !== lineup.id) clearShared();
    setNow(publishedAt);
    setFilter(getLineupLifecycleStatus(lineup, publishedAt) === 'completed' ? 'Completed' : 'Upcoming');
    publishedId.current = lineup.id;
    setIsBuilding(false);
  };
  if (isBuilding) return (
    <LineupBuilderView lineupId={activeLineupId} onBack={() => setIsBuilding(false)} onPublished={finishPublish} />
  );
  const edit = (id: string | null) => {
    setActiveLineupId(id);
    setIsBuilding(true);
  };
  const schedule = getLineupSchedule(lineups, now);
  const next = schedule.find((e) => e.status === 'upcoming');
  const groups = {
    Upcoming: schedule.filter((e) => e.status === 'ongoing' || e.status === 'upcoming'),
    Drafts: schedule.filter((e) => e.status === 'draft'),
    Completed: schedule.filter((e) => e.status === 'completed'),
    Cancelled: schedule.filter((e) => e.status === 'cancelled'),
  };
  const cards = (entries: Entry[]) => (
    <div className="set-grid">
      {entries.map((entry) => {
        const l = entry.lineup;
        return (
          <LineupCard
            key={l.id}
            entry={entry}
            next={entry === next}
            onEdit={() => edit(l.id)}
            onPrint={() => setPrinting(l)}
            onShare={setSharing}
          />
        );
      })}
    </div>
  );
  const visible = shared
    ? schedule.filter((e) => e.lineup.id === shared)
    : groups[filter === 'All' ? 'Upcoming' : filter];
  return (
    <div className="set-page">
      <div className="set-top">
        <h1>Service Lineups</h1>
        {shared ? (
          <button onClick={clearShared}>
            All lineups
          </button>
        ) : (
          <button onClick={() => edit(null)}>
            <Plus />
            New lineup
          </button>
        )}
      </div>
      {!shared && (
        <div className="set-tabs" aria-label="Filter lineups">
          {filters.map((tab) => (
            <button key={tab} aria-pressed={filter === tab} onClick={() => setFilter(tab)}>
              {tab} <span>{tab === 'All' ? schedule.length : groups[tab].length}</span>
            </button>
          ))}
        </div>
      )}
      {visible.length ? (
        cards(visible)
      ) : (
        <p className="set-none">
          {shared
            ? 'Shared lineup unavailable. Check your connection or open All lineups.'
            : filter === 'All' || filter === 'Upcoming'
              ? 'No upcoming services scheduled.'
              : 'No ' + filter.toLowerCase() + ' lineups.'}
        </p>
      )}
      {!shared &&
        filter === 'All' &&
        (['Drafts', 'Completed', 'Cancelled'] as const).map(
          (group) =>
            groups[group].length > 0 && (
              <details className="set-fold" key={group}>
                <summary>
                  {group} <span>{groups[group].length}</span>
                  <ChevronDown />
                </summary>
                {cards(groups[group])}
              </details>
            )
        )}
      {sharing && <LineupShareModal lineup={sharing} onClose={() => setSharing(null)} />}
      {printing && <LineupPrintModal lineup={printing} onClose={() => setPrinting(null)} />}
    </div>
  );
};
