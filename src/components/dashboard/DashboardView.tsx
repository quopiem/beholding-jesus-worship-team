import { AvailabilityDialog } from '../common/Availability';
import { availabilityInfo, scheduleLabel, localDay } from '../../utils/availability';
import { Verified } from '../common/RoleIdentity';
import React, { useState, useEffect, useMemo } from 'react';
import {
  Music2,
  Calendar,
  ArrowRight,
  ListMusic,
  ChevronRight,
  Plus,
  Maximize2,
  ChevronDown,
  X,
  Sun,
  Moon,
  RefreshCw,
  BookOpen,
  Radio,
  Headphones,
  ChartColumn,
  History,
  Clock,
} from 'lucide-react';
import { useWorship } from '../../context/WorshipContext';
import { ServiceLineup, TeamMember } from '../../types';
import { LineupShareModal } from '../lineups/LineupShareModal';
import { FullLineupCard } from './FullLineupCard';
import { UpcomingServicesList } from './UpcomingServicesList';
import { ServiceHistorySection } from './ServiceHistorySection';
import {
  getSortedUpcomingLineups,
  getCompletedServiceHistory,
  parseServiceDateTime,
} from '../../utils/serviceSchedule';
import { formatDisplayTime } from '../../utils/timeFormat';
import './dashboard.css';

const shortcuts = [
  ['songs', 'Songs', Music2],
  ['lineups', 'Lineups', ListMusic],
  ['practice', 'Practice Studio', Headphones],
  ['live', 'Live Worship', Radio],
] as const;

const WORSHIP_VERSES = [
  { ref: 'John 4:24', text: 'Worship the Father in spirit and in truth.' },
  { ref: 'Psalm 95:1', text: 'Come, let us sing for joy to the Lord.' },
  { ref: 'Colossians 3:16', text: 'Sing to God with gratitude in your hearts.' },
  { ref: 'Psalm 100:2', text: 'Worship the Lord with gladness; come with joyful songs.' },
  { ref: 'Hebrews 12:28', text: 'Worship God acceptably with reverence and awe.' },
];

function getTimeGreeting(now: Date): string {
  const hr = now.getHours();
  if (hr < 12) return 'Good morning';
  if (hr < 18) return 'Good afternoon';
  return 'Good evening';
}

function getAvailabilityPillStyle(status: TeamMember['availability']) {
  switch (status) {
    case 'Available':
      return {
        dot: 'bg-[#79BB8B]',
        badge: 'bg-emerald-950/75 text-[#79BB8B] border-[#79BB8B]/40 hover:border-[#79BB8B]',
      };
    case 'Rehearsal Only':
      return {
        dot: 'bg-blue-400',
        badge: 'bg-blue-950/75 text-blue-300 border-blue-400/40 hover:border-blue-300',
      };
    case 'Unavailable':
      return { dot: 'bg-red-400', badge: 'bg-red-950/75 text-red-300 border-red-400/40' };
    case 'Limited Availability':
    case 'Travel':
      return {
        dot: 'bg-theme-gold-light',
        badge: 'bg-amber-950/75 text-theme-gold-light border-theme-gold-light/40 hover:border-theme-gold-light',
      };
    default:
      return {
        dot: 'bg-theme-muted',
        badge: 'bg-theme-card/85 text-theme-muted border-theme-border hover:border-theme-muted',
      };
  }
}

export const DashboardView: React.FC = () => {
  const {
    songs,
    members,
    rehearsals,
    lineups,
    activities,
    duplicateLineup,
    saveMember,

    isAdmin,
    setPracticeSongId,
    setActiveModule,
    setActiveLineupId,
    openCreateLineup,
    currentUser,
  } = useWorship();

  const [sharingLineup, setSharingLineup] = useState<ServiceLineup | null>(null);
  const photoDialog = React.useRef<HTMLDialogElement>(null);
  const [verseOpen, setVerseOpen] = useState(false);
  const [verseIdx, setVerseIdx] = useState(() => new Date().getDate() % WORSHIP_VERSES.length);

  // Real-time timer to trigger automatic promotion/rotation the exact second a service reaches its end time
  const [currentTime, setCurrentTime] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const today = localDay(currentTime);
  const [primaryLineup, ...laterServices] = getSortedUpcomingLineups(lineups, currentTime);
  const historyLineups = getCompletedServiceHistory(lineups, currentTime);
  const recentSongs = useMemo(
    () =>
      songs
        .filter((song) => Number.isFinite(Date.parse(song.created_at)))
        .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
        .slice(0, 3),
    [songs],
  );
  const events = useMemo(
    () =>
      rehearsals
        .filter((event) => event.date >= today)
        .sort(
          (a, b) =>
            parseServiceDateTime(a.date, a.start_time).startDate.getTime() -
            parseServiceDateTime(b.date, b.start_time).startDate.getTime(),
        )
        .slice(0, 3),
    [rehearsals, today],
  );

  const handleCreateLineup = () => {
    openCreateLineup();
  };

  const handleDuplicateLineup = (id: string) => {
    const duplicated = duplicateLineup(id);
    setActiveLineupId(duplicated.id);
    setActiveModule('lineups');
  };

  // Interactive Welcome Banner helpers
  const liveMemberRecord = members.find((m) => m.id === currentUser?.id) || currentUser;
  const rawName = (liveMemberRecord?.name || 'Team').trim();
  const nameParts = rawName.split(/\s+/);
  const displayName = nameParts.length >= 3 ? `${nameParts[0]} ${nameParts[1]}` : nameParts[0] || 'Team';
  const [editingAvailability, setEditingAvailability] = useState(false);
  const { current: userAvailability, description } = availabilityInfo(liveMemberRecord);
  const availStyle = getAvailabilityPillStyle(userAvailability);
  const greetingLabel = getTimeGreeting(currentTime);
  const currentVerse = WORSHIP_VERSES[verseIdx % WORSHIP_VERSES.length];

  const GreetingIcon = currentTime.getHours() >= 18 || currentTime.getHours() < 5 ? Moon : Sun;

  const handleCycleVerse = () => {
    setVerseIdx((prev) => (prev + 1) % WORSHIP_VERSES.length);
  };

  return (
    <div className="space-y-3 md:space-y-4 pb-20 md:pb-8 max-w-7xl mx-auto">
      {editingAvailability && (
        <AvailabilityDialog
          member={liveMemberRecord}
          save={saveMember}
          close={() => setEditingAvailability(false)}
        />
      )}
      <section className="team-welcome" aria-label="Team welcome">
        <div className="team-panorama">
          <svg className="welcome-waves" viewBox="0 0 700 200" preserveAspectRatio="none" aria-hidden="true">
            {Array.from({ length: 6 }, (_, i) => (
              <path key={i} d={`M0 ${183+i*7} C330 ${250-i*15} 320 ${-20+i*19} 700 56`} />
            ))}
          </svg>
          <div className="welcome-copy">
            <p><GreetingIcon size={15} aria-hidden="true" />{greetingLabel},</p>
            <h1 title={rawName}>{displayName}</h1>
            <button
              type="button"
              className={`welcome-status ${availStyle.badge}`}
              onClick={() => setEditingAvailability(true)}
              title={description}
              aria-label={`Change availability, currently ${userAvailability}`}
              aria-haspopup="dialog"
            >
              <span className={availStyle.dot} />
              {userAvailability}
              <ChevronDown size={13} />
            </button>
          </div>
          <button
            type="button"
            className="welcome-expand"
            title="View full team photo"
            aria-label="View full team photo"
            aria-haspopup="dialog"
            onClick={() => photoDialog.current?.showModal()}
          >
            <img className="welcome-photo" src="/images/team_welcome_hero.jpg" alt="Beholding Jesus worship team" />
            <span><Maximize2 size={16} /></span>
          </button>
        </div>
        <dialog
          className="welcome-lightbox"
          aria-label="Worship team photo"
          ref={photoDialog}
          onClick={e => { if (e.target === e.currentTarget) photoDialog.current?.close(); }}
        >
          <img src="/images/team_welcome_hero.jpg" alt="Beholding Jesus worship team" />
          <button type="button" aria-label="Close photo" onClick={() => photoDialog.current?.close()}>
            <X size={20} />
          </button>
        </dialog>
        <div className="welcome-verse">
          <button type="button" aria-expanded={verseOpen} onClick={() => setVerseOpen(!verseOpen)}>
            <BookOpen size={16} aria-hidden="true" />
            <span>{currentVerse.text}</span>
            <strong>{currentVerse.ref}</strong>
            <ChevronDown size={14} aria-hidden="true" />
          </button>
          <button type="button" aria-label="Show another verse" onClick={handleCycleVerse}>
            <RefreshCw size={14} />
          </button>
        </div>
      </section>

      <div className="home-layout">
        <div className="home-column">
          <section id="home-service" aria-label="Featured service" className="scroll-mt-24">
            {primaryLineup ? (
              <FullLineupCard lineup={primaryLineup} now={currentTime} primary onShare={setSharingLineup} />
            ) : (
              <div className="bg-theme-card rounded-3xl p-6 border border-theme-border shadow-soft text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-theme-bg-secondary border border-theme-border text-theme-gold flex items-center justify-center mx-auto">
                  <Calendar className="w-6 h-6 text-theme-gold" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-theme-ivory">No Upcoming Service Lineup</h3>
                  <p className="text-xs text-theme-muted mt-0.5">
                    Your next published lineup will appear here.
                  </p>
                </div>
                <button
                  onClick={handleCreateLineup}
                  className="px-4 py-2.5 rounded-2xl bg-theme-gold text-theme-bg hover:bg-theme-gold-light text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs cursor-pointer transition-colors"
                >
                  <Plus className="w-4 h-4 text-theme-bg" />
                  <span>Create Service Lineup</span>
                </button>
              </div>
            )}
          </section>

          <div className="home-schedule space-y-4">
            {laterServices.length > 0 && (
              <UpcomingServicesList
                lineups={laterServices}
                now={currentTime}
                onShare={setSharingLineup}
                onCreateLineup={handleCreateLineup}
              />
            )}
            <section className="home-panel">
              <header>
                <h2>Team schedule</h2>
                <button onClick={() => setActiveModule('rehearsals')}>
                  Calendar <ArrowRight />
                </button>
              </header>
              {events.length === 0 && <p>No upcoming events.</p>}
              {events.map((event) => (
                <button className="home-row" key={event.id} onClick={() => setActiveModule('rehearsals')}>
                  <time dateTime={event.date}>{scheduleLabel(event.date)}</time>
                  <span>
                    {event.title}
                    <small>
                      {[formatDisplayTime(event.start_time), event.venue].filter(Boolean).join(' · ')}
                    </small>
                  </span>
                  <ChevronRight />
                </button>
              ))}
            </section>
            {historyLineups.length > 0 && (
              <details className="home-panel home-archive">
                <summary>
                  <History />
                  Past services <span>{historyLineups.length}</span>
                  <ChevronRight />
                </summary>
                <ServiceHistorySection
                  historyLineups={historyLineups}
                  songs={songs}
                  onDuplicateLineup={handleDuplicateLineup}
                  onShareLineup={setSharingLineup}
                />
              </details>
            )}
          </div>
        </div>
        <div className="home-column">
          <nav aria-label="Quick actions" className="home-actions">
            {shortcuts.map(([module, label, Icon]) => (
              <button
                key={module}
                onClick={() => {
                  if (module === 'live') setActiveLineupId(primaryLineup?.id || '');
                  setActiveModule(module);
                }}
              >
                <Icon aria-hidden="true" />
                {label}
              </button>
            ))}
          </nav>

          <div className="home-library space-y-4">
            {recentSongs.length > 0 && (
              <section className="home-panel">
                <header>
                  <h2>Recently added songs</h2>
                  <button onClick={() => setActiveModule('songs')}>
                    Library <ArrowRight />
                  </button>
                </header>
                {recentSongs.map((song) => (
                  <button
                    key={song.id}
                    className="home-row"
                    title="Open in Practice Studio"
                    aria-label={'Practice ' + song.title + ' by ' + song.artist}
                    onClick={() => {
                      setPracticeSongId(song.id);
                      setActiveModule('practice');
                    }}
                  >
                    <span>
                      {song.title}
                      <small>{song.artist}</small>
                    </span>
                    {song.original_key && <b>{song.original_key}</b>}
                    <Headphones />
                  </button>
                ))}
              </section>
            )}
            {isAdmin && (
              <button className="home-panel home-row" onClick={() => setActiveModule('admin')}>
                <ChartColumn />
                <span>
                  Admin Center<small>Team access and ministry analytics</small>
                </span>
                <ChevronRight />
              </button>
            )}
            {activities.length > 0 && (
              <details className="home-panel">
                <summary>
                  <Clock />
                  Recent activity
                  <ChevronRight />
                </summary>
                <div className="space-y-3 pb-4">
                  {activities.slice(0, 3).map((act) => (
                    <div key={act.id} className="flex items-start gap-3">
                      <div className="w-8 h-8 rounded-full bg-theme-bg-secondary border border-theme-border text-theme-gold flex items-center justify-center text-xs font-bold shrink-0">
                        {act.user_avatar && act.user_avatar.length <= 3
                          ? act.user_avatar
                          : act.user_name
                              .split(' ')
                              .map((n) => n[0])
                              .join('')
                              .slice(0, 2)
                              .toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs text-theme-ivory leading-tight">
                          <span className="font-semibold text-theme-ivory">
                            {act.action}
                            <Verified id={act.user_id} />
                          </span>
                        </p>
                        <span className="text-[10px] text-theme-muted mt-0.5 block">{act.timestamp}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </details>
            )}
          </div>
        </div>
      </div>
      {/* Share / Save as Photo Modal */}
      {sharingLineup && <LineupShareModal lineup={sharingLineup} onClose={() => setSharingLineup(null)} />}
    </div>
  );
};
