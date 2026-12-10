import React, { useState, useEffect } from 'react';
import {
  Music2,
  Users,
  Calendar,
  CheckSquare,
  Play,
  ArrowRight,
  PlusCircle,
  ListMusic,
  FileText,
  Clock,
  Sparkles,
  ChevronRight,
  Share2,
  CheckCircle2,
  Plus,
  CalendarPlus,
  Megaphone,
  History,
  AlertCircle,
  Eye,
  EyeOff,
  RefreshCw,
  BookOpen
} from 'lucide-react';
import { useWorship } from '../../context/WorshipContext';
import { ServiceLineup, TeamMember } from '../../types';
import { LineupShareModal } from '../lineups/LineupShareModal';
import { FullLineupCard } from './FullLineupCard';
import { UpcomingServicesList } from './UpcomingServicesList';
import { ServiceHistorySection } from './ServiceHistorySection';
import { AnnouncementModal } from '../announcements/AnnouncementModal';
import {
  getSortedUpcomingLineups,
  getCompletedServiceHistory,
  getLineupLifecycleStatus
} from '../../utils/serviceSchedule';
import { formatDisplayTime } from '../../utils/timeFormat';

function formatServiceDate(dateStr?: string, timeStr?: string): string {
  if (!dateStr) return '';
  const displayTime = timeStr ? formatDisplayTime(timeStr) : null;
  try {
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      const year = parseInt(parts[0], 10);
      const monthIndex = parseInt(parts[1], 10) - 1;
      const day = parseInt(parts[2], 10);
      const d = new Date(year, monthIndex, day);
      const weekday = d.toLocaleDateString('en-US', { weekday: 'short' });
      const month = d.toLocaleDateString('en-US', { month: 'short' });
      return `${weekday}, ${month} ${day}, ${year}${displayTime ? ` • ${displayTime}` : ''}`;
    }
    return dateStr;
  } catch {
    return dateStr;
  }
}

const AVAILABILITY_ORDER: TeamMember['availability'][] = [
  'Available',
  'Rehearsal Only',
  'Traveling',
  'On Break'
];

const WORSHIP_VERSES = [
  { ref: 'John 4:24', text: 'Worship the Father in spirit and in truth.' },
  { ref: 'Psalm 95:1', text: 'Come, let us sing for joy to the Lord.' },
  { ref: 'Colossians 3:16', text: 'Sing to God with gratitude in your hearts.' },
  { ref: 'Psalm 100:2', text: 'Worship the Lord with gladness; come with joyful songs.' },
  { ref: 'Hebrews 12:28', text: 'Worship God acceptably with reverence and awe.' },
];

function getTimeGreeting(now: Date): string {
  const hr = now.getHours();
  if (hr < 12) return 'Good Morning';
  if (hr < 18) return 'Good Afternoon';
  return 'Good Evening';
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
    case 'Traveling':
      return {
        dot: 'bg-[#FFC85C]',
        badge: 'bg-amber-950/75 text-[#FFC85C] border-[#FFC85C]/40 hover:border-[#FFC85C]',
      };
    default:
      return {
        dot: 'bg-[#B8ADA0]',
        badge: 'bg-[#211C17]/85 text-[#B8ADA0] border-[#393027] hover:border-[#B8ADA0]',
      };
  }
}

export const DashboardView: React.FC = () => {
  const {
    songs,
    members,
    rehearsals,
    tasks,
    lineups,
    announcements,
    activities,
    saveAnnouncement,
    duplicateLineup,
    saveMember,
    setCurrentUser,
    setIsAuthModalOpen,
    setActiveModule,
    setActiveLineupId,
    openCreateLineup,
    playVideo,
    openChords,
    currentUser
  } = useWorship();

  const [sharingLineup, setSharingLineup] = useState<ServiceLineup | null>(null);
  const [isAddingAnnouncement, setIsAddingAnnouncement] = useState(false);
  const [isPhotoPeek, setIsPhotoPeek] = useState(false);
  const [verseIdx, setVerseIdx] = useState(() => new Date().getDate() % WORSHIP_VERSES.length);

  // Real-time timer to trigger automatic promotion/rotation the exact second a service reaches its end time
  const [currentTime, setCurrentTime] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // 1. Automatic upcoming lineup detection: sorted chronologically (1st and 2nd positions)
  const upcomingLineups = getSortedUpcomingLineups(lineups, currentTime);
  const primaryLineup = upcomingLineups[0];
  const secondaryLineup = upcomingLineups[1];
  const remainingUpcomingLineups = upcomingLineups.slice(2);

  // 2. Completed services history (reverse chronological)
  const historyLineups = getCompletedServiceHistory(lineups);

  // 3. User announcements (only published ones shown on dashboard)
  const publishedAnnouncements = announcements.filter(a => !a.status || a.status === 'published');

  // Next upcoming rehearsal / schedule
  const nextRehearsal = rehearsals[0];
  const pendingTasksCount = tasks.filter(t => t.status !== 'Completed').length;
  const vocalistsCount = members.filter(m => m.vocal_range !== 'Instrumentalist').length || members.length;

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
  const rawRole = (liveMemberRecord?.role_title || '').trim();
  const displayRole =
    rawRole && !['random', 'test', 'none', 'n/a', 'na', '-'].includes(rawRole.toLowerCase())
      ? rawRole
      : 'Worship Team';
  const userAvailability: TeamMember['availability'] = liveMemberRecord?.availability || 'Available';
  const availStyle = getAvailabilityPillStyle(userAvailability);
  const greetingLabel = getTimeGreeting(currentTime);
  const currentVerse = WORSHIP_VERSES[verseIdx % WORSHIP_VERSES.length];

  const isUserAssignedNext = Boolean(
    primaryLineup &&
      (primaryLineup.worship_leader_id === liveMemberRecord?.id ||
        primaryLineup.worship_leaders?.some((l) => l.id === liveMemberRecord?.id) ||
        primaryLineup.assigned_vocalists?.some((v) => v.id === liveMemberRecord?.id))
  );

  const nextShortLabel = primaryLineup
    ? isUserAssignedNext
      ? "You're On Deck"
      : `${primaryLineup.service_date.slice(5)} • ${primaryLineup.songs.length} Songs`
    : 'Plan Lineup';

  const handleCycleAvailability = () => {
    if (!liveMemberRecord) return;
    const idx = AVAILABILITY_ORDER.indexOf(userAvailability);
    const nextStatus = AVAILABILITY_ORDER[(idx + 1) % AVAILABILITY_ORDER.length];
    const updatedMember: TeamMember = {
      ...liveMemberRecord,
      availability: nextStatus
    };
    setCurrentUser(updatedMember);
    if (members.some((m) => m.id === updatedMember.id)) {
      saveMember(updatedMember);
    }
  };

  const handleCycleVerse = () => {
    setVerseIdx((prev) => (prev + 1) % WORSHIP_VERSES.length);
  };

  const handleOpenNextService = () => {
    if (primaryLineup) {
      setActiveLineupId(primaryLineup.id);
      setActiveModule('lineups');
    } else {
      handleCreateLineup();
    }
  };

  return (
    <div className="space-y-6 pb-20 md:pb-8 max-w-7xl mx-auto">
      {/* =========================================================================
          DESKTOP INTERACTIVE WELCOME HERO BANNER (Face-Safe Layout)
         ========================================================================= */}
      <div className="hidden md:block group relative overflow-hidden rounded-3xl border border-[#393027] hover:border-[#E5AF45]/45 shadow-card bg-[#181510] min-h-[228px] text-[#FFF5E6] transition-colors duration-300">
        <div
          className="absolute inset-0 bg-cover bg-[center_20%] transition-transform duration-700 ease-out group-hover:scale-[1.02]"
          style={{ backgroundImage: `url('/images/team_welcome_hero.jpg')` }}
        />
        {/* Left-anchored gradient keeps team faces on the right bright & visible; fades out completely in Photo Peek mode */}
        <div
          className={`absolute inset-0 bg-gradient-to-r from-[#100E0B]/95 via-[#100E0B]/70 via-42% to-transparent transition-opacity duration-300 ${
            isPhotoPeek ? 'opacity-0' : 'opacity-100'
          }`}
        />

        {/* Top-Right Photo Peek Toggle (Always reachable without covering faces) */}
        <button
          type="button"
          onClick={() => setIsPhotoPeek((prev) => !prev)}
          className="absolute top-4 right-4 z-20 px-3 py-1.5 rounded-full bg-[#100E0B]/75 hover:bg-[#100E0B] backdrop-blur-md border border-[#E5AF45]/35 text-[11px] font-bold text-[#FFF5E6] hover:text-[#FFC85C] flex items-center gap-1.5 transition-all cursor-pointer shadow-sm"
          title={isPhotoPeek ? 'Show Welcome Controls' : 'View Full Team Photo'}
        >
          {isPhotoPeek ? <EyeOff className="w-3.5 h-3.5 text-[#E5AF45]" /> : <Eye className="w-3.5 h-3.5 text-[#E5AF45]" />}
          <span>{isPhotoPeek ? 'Show Controls' : 'View Photo'}</span>
        </button>

        {/* Left Content Column (Never covers faces on right) */}
        <div
          className={`relative z-10 p-7 sm:p-8 flex flex-col justify-between min-h-[228px] max-w-lg transition-all duration-300 ${
            isPhotoPeek ? 'opacity-0 pointer-events-none translate-y-1' : 'opacity-100'
          }`}
        >
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[#E5AF45] text-[11px] tracking-widest uppercase font-bold drop-shadow-xs">
                {greetingLabel}
              </span>
              <button
                type="button"
                onClick={() => setIsAuthModalOpen(true)}
                className="px-2 py-0.5 rounded-full bg-[#211C17]/85 hover:bg-[#29231C] border border-[#E5AF45]/30 text-[10px] font-bold text-[#FFC85C] transition-colors cursor-pointer"
                title="View or switch account"
              >
                {displayRole}
              </button>
            </div>

            <h1 className="text-2xl sm:text-[28px] font-extrabold tracking-tight text-[#FFF5E6] mt-1 leading-snug drop-shadow-sm">
              Welcome, {displayName}!
            </h1>
            <p className="text-xs font-semibold text-[#E5AF45]/90 mt-0.5 drop-shadow-xs">
              Beholding Jesus Worship Team
            </p>

            {/* Tappable Worship Verse Pill */}
            <button
              type="button"
              onClick={handleCycleVerse}
              className="mt-2 inline-flex items-center gap-1.5 text-left text-[#B8ADA0] hover:text-[#FFF5E6] text-xs italic font-serif transition-colors cursor-pointer group/verse"
              title="Tap to see another worship verse"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#E5AF45] shrink-0" />
              <span>
                "{currentVerse.text}" — <strong className="not-italic text-[#E5AF45]">{currentVerse.ref}</strong>
              </span>
            </button>
          </div>

          {/* Interactive Action Pills Row */}
          <div className="flex items-center gap-2 flex-wrap pt-4">
            <button
              type="button"
              onClick={handleCycleAvailability}
              className={`px-3 py-1.5 rounded-full text-[11px] font-bold border backdrop-blur-md flex items-center gap-1.5 transition-all cursor-pointer active:scale-95 ${availStyle.badge}`}
              title="Tap to update your availability status"
            >
              <span className={`w-2 h-2 rounded-full ${availStyle.dot}`} />
              <span>{userAvailability}</span>
              <RefreshCw className="w-3 h-3 opacity-70" />
            </button>

            <button
              type="button"
              onClick={handleOpenNextService}
              className="px-3 py-1.5 rounded-full text-[11px] font-bold bg-[#211C17]/85 hover:bg-[#29231C] text-[#FFF5E6] border border-[#E5AF45]/40 hover:border-[#E5AF45] backdrop-blur-md flex items-center gap-1.5 transition-all cursor-pointer active:scale-95"
            >
              <Calendar className="w-3.5 h-3.5 text-[#E5AF45]" />
              <span>{nextShortLabel}</span>
              <ArrowRight className="w-3 h-3 text-[#E5AF45]" />
            </button>

            <button
              type="button"
              onClick={() => setActiveModule('vocalists')}
              className="px-3 py-1.5 rounded-full text-[11px] font-bold bg-[#211C17]/85 hover:bg-[#29231C] text-[#FFF5E6] border border-[#393027] hover:border-[#E5AF45]/40 backdrop-blur-md flex items-center gap-1.5 transition-all cursor-pointer active:scale-95"
            >
              <Users className="w-3.5 h-3.5 text-[#E5AF45]" />
              <span>Team ({members.length})</span>
            </button>
          </div>
        </div>
      </div>

      {/* =========================================================================
          MOBILE INTERACTIVE HERO & NEXT SERVICE CARDS (Faces Kept Clear Above)
         ========================================================================= */}
      <div className="block md:hidden space-y-4">
        {/* Mobile Hero Banner */}
        <div className="relative overflow-hidden rounded-3xl border border-[#393027] shadow-card bg-[#181510] text-[#FFF5E6] min-h-[240px] flex flex-col justify-between p-4">
          <div
            className="absolute inset-0 bg-cover bg-[center_14%] transition-transform duration-700"
            style={{ backgroundImage: `url('/images/team_welcome_hero.jpg')` }}
          />
          {/* Bottom-only gradient keeps all team faces visible in the upper area */}
          <div
            className={`absolute inset-0 bg-gradient-to-t from-[#100E0B]/95 via-[#100E0B]/55 via-40% to-transparent transition-opacity duration-300 ${
              isPhotoPeek ? 'opacity-0' : 'opacity-100'
            }`}
          />

          {/* Compact Top Corners: Role Chip (left) + Photo Peek Toggle (right) */}
          <div className="relative z-20 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setIsAuthModalOpen(true)}
              className={`px-2.5 py-1 rounded-full bg-[#100E0B]/70 backdrop-blur-md border border-[#E5AF45]/30 text-[10px] font-bold text-[#FFC85C] transition-opacity duration-300 cursor-pointer ${
                isPhotoPeek ? 'opacity-0 pointer-events-none' : 'opacity-100'
              }`}
            >
              {displayRole}
            </button>

            <button
              type="button"
              onClick={() => setIsPhotoPeek((prev) => !prev)}
              className="px-2.5 py-1 rounded-full bg-[#100E0B]/70 backdrop-blur-md border border-[#E5AF45]/35 text-[10px] font-bold text-[#FFF5E6] flex items-center gap-1 cursor-pointer active:scale-95"
            >
              {isPhotoPeek ? <EyeOff className="w-3 h-3 text-[#E5AF45]" /> : <Eye className="w-3 h-3 text-[#E5AF45]" />}
              <span>{isPhotoPeek ? 'Show Info' : 'Photo'}</span>
            </button>
          </div>

          {/* Compact Bottom Bar: Personalized Welcome + 1-Tap Controls */}
          <div
            className={`relative z-10 pt-14 space-y-2 transition-all duration-300 ${
              isPhotoPeek ? 'opacity-0 pointer-events-none translate-y-2' : 'opacity-100'
            }`}
          >
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#E5AF45] drop-shadow-xs">
                {greetingLabel} • Beholding Jesus Worship Team
              </p>
              <h2 className="text-xl font-extrabold text-[#FFF5E6] leading-tight drop-shadow-sm mt-0.5">
                Welcome, {displayName}!
              </h2>
              <button
                type="button"
                onClick={handleCycleVerse}
                className="mt-0.5 text-[11px] text-[#B8ADA0] italic font-serif flex items-center gap-1 text-left cursor-pointer"
              >
                <BookOpen className="w-3 h-3 text-[#E5AF45] shrink-0" />
                <span className="truncate max-w-[305px]">
                  "{currentVerse.text}" — <strong className="not-italic text-[#E5AF45]">{currentVerse.ref}</strong>
                </span>
              </button>
            </div>

            {/* Single Organized Interactive Pill Row on Phone */}
            <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
              <button
                type="button"
                onClick={handleCycleAvailability}
                className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold border backdrop-blur-md flex items-center gap-1.5 transition-all cursor-pointer active:scale-95 ${availStyle.badge}`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${availStyle.dot}`} />
                <span>{userAvailability}</span>
                <RefreshCw className="w-2.5 h-2.5 opacity-75" />
              </button>

              <button
                type="button"
                onClick={handleOpenNextService}
                className="px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-[#211C17]/85 text-[#FFF5E6] border border-[#E5AF45]/40 backdrop-blur-md flex items-center gap-1 transition-all cursor-pointer active:scale-95"
              >
                <Calendar className="w-3 h-3 text-[#E5AF45]" />
                <span>{nextShortLabel}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveModule('vocalists')}
                className="px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-[#211C17]/85 text-[#FFF5E6] border border-[#393027] backdrop-blur-md flex items-center gap-1 transition-all cursor-pointer active:scale-95"
              >
                <Users className="w-3 h-3 text-[#E5AF45]" />
                <span>Team ({members.length})</span>
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Next 2 Upcoming Service Cards */}
        {primaryLineup ? (
          <div className="space-y-4">
            {/* Primary Upcoming / Ongoing Service (Card 1 with Countdown) */}
            <FullLineupCard
              lineup={primaryLineup}
              songs={songs}
              members={members}
              cardPosition="primary"
              showCountdown={true}
              onViewLineup={(lineupId) => {
                setActiveLineupId(lineupId);
                setActiveModule('lineups');
              }}
              onShareLineup={(l) => setSharingLineup(l)}
              onPlayVideo={playVideo}
              onOpenChords={openChords}
            />

            {/* Second Upcoming Service (Card 2 without duplicate countdown) */}
            {secondaryLineup && (
              <FullLineupCard
                lineup={secondaryLineup}
                songs={songs}
                members={members}
                cardPosition="secondary"
                showCountdown={false}
                onViewLineup={(lineupId) => {
                  setActiveLineupId(lineupId);
                  setActiveModule('lineups');
                }}
                onShareLineup={(l) => setSharingLineup(l)}
                onPlayVideo={playVideo}
                onOpenChords={openChords}
              />
            )}
          </div>
        ) : (
          <div className="bg-[#211C17] rounded-3xl p-6 border border-[#393027] shadow-soft text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#181510] border border-[#393027] text-[#E5AF45] flex items-center justify-center mx-auto">
              <Calendar className="w-6 h-6 text-[#E5AF45]" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#FFF5E6]">No Upcoming Service Lineup</h3>
              <p className="text-xs text-[#B8ADA0] mt-0.5">
                All published upcoming services will automatically appear here based on scheduled date and time.
              </p>
            </div>
            <button
              onClick={handleCreateLineup}
              className="px-4 py-2.5 rounded-2xl bg-[#E5AF45] text-[#100E0B] hover:bg-[#FFC85C] text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs cursor-pointer transition-colors"
            >
              <Plus className="w-4 h-4 text-[#100E0B]" />
              <span>Create Service Lineup</span>
            </button>
          </div>
        )}

        {/* Mobile Remaining Upcoming Services List (3rd service onwards) */}
        {remainingUpcomingLineups.length > 0 && (
          <UpcomingServicesList
            lineups={remainingUpcomingLineups}
            songs={songs}
            onSelectLineup={(id) => {
              setActiveLineupId(id);
              setActiveModule('lineups');
            }}
            onCreateLineup={handleCreateLineup}
          />
        )}

        {/* Mobile Service History Section */}
        {historyLineups.length > 0 && (
          <ServiceHistorySection
            historyLineups={historyLineups}
            songs={songs}
            onDuplicateLineup={handleDuplicateLineup}
            onShareLineup={(l) => setSharingLineup(l)}
          />
        )}
      </div>

      {/* =========================================================================
          STAT CARDS ROW (Desktop Only)
         ========================================================================= */}
      <div className="hidden md:grid md:grid-cols-4 gap-4">
        {/* Stat 1: Total Songs */}
        <div 
          onClick={() => setActiveModule('songs')}
          className="bg-[#211C17] p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-[#393027] shadow-soft hover:shadow-card hover:border-[#E5AF45]/40 transition-all cursor-pointer flex items-center gap-4"
        >
          <div className="w-11 h-11 rounded-2xl bg-[#181510] border border-[#393027] text-[#E5AF45] flex items-center justify-center shrink-0 shadow-2xs">
            <Music2 className="w-5 h-5 text-[#E5AF45]" />
          </div>
          <div>
            <span className="text-[11px] font-medium text-[#B8ADA0] uppercase tracking-wider block">
              Total Songs
            </span>
            <span className="text-2xl font-bold text-[#FFF5E6]">
              {songs.length}
            </span>
          </div>
        </div>

        {/* Stat 2: Vocalists */}
        <div 
          onClick={() => setActiveModule('vocalists')}
          className="bg-[#211C17] p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-[#393027] shadow-soft hover:shadow-card hover:border-[#E5AF45]/40 transition-all cursor-pointer flex items-center gap-4"
        >
          <div className="w-11 h-11 rounded-2xl bg-[#181510] border border-[#393027] text-[#E5AF45] flex items-center justify-center shrink-0 shadow-2xs">
            <Users className="w-5 h-5 text-[#E5AF45]" />
          </div>
          <div>
            <span className="text-[11px] font-medium text-[#B8ADA0] uppercase tracking-wider block">
              Vocalists
            </span>
            <span className="text-2xl font-bold text-[#FFF5E6]">
              {vocalistsCount}
            </span>
          </div>
        </div>

        {/* Stat 3: Upcoming Rehearsal */}
        <div 
          onClick={() => setActiveModule('rehearsals')}
          className="bg-[#211C17] p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-[#393027] shadow-soft hover:shadow-card hover:border-[#E5AF45]/40 transition-all cursor-pointer flex items-center gap-4"
        >
          <div className="w-11 h-11 rounded-2xl bg-[#181510] border border-[#393027] text-[#E5AF45] flex items-center justify-center shrink-0 shadow-2xs">
            <Calendar className="w-5 h-5 text-[#E5AF45]" />
          </div>
          <div>
            <span className="text-[11px] font-medium text-[#B8ADA0] uppercase tracking-wider block">
              Upcoming Rehearsal
            </span>
            <span className="text-base font-bold text-[#FFF5E6] leading-tight">
              {nextRehearsal ? `${formatServiceDate(nextRehearsal.date).split(', ')[1]?.split(' • ')[0] || nextRehearsal.date}, ${formatDisplayTime(nextRehearsal.start_time) || nextRehearsal.start_time}` : 'None Scheduled'}
            </span>
          </div>
        </div>

        {/* Stat 4: Pending Tasks */}
        <div 
          onClick={() => setActiveModule('tasks')}
          className="bg-[#211C17] p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-[#393027] shadow-soft hover:shadow-card hover:border-[#E5AF45]/40 transition-all cursor-pointer flex items-center gap-4"
        >
          <div className="w-11 h-11 rounded-2xl bg-[#181510] border border-[#393027] text-[#E5AF45] flex items-center justify-center shrink-0 shadow-2xs">
            <CheckSquare className="w-5 h-5 text-[#E5AF45]" />
          </div>
          <div>
            <span className="text-[11px] font-medium text-[#B8ADA0] uppercase tracking-wider block">
              Pending Tasks
            </span>
            <span className="text-2xl font-bold text-[#FFF5E6]">
              {pendingTasksCount}
            </span>
          </div>
        </div>
      </div>

      {/* =========================================================================
          MOBILE QUICK ACCESS GRID
         ========================================================================= */}
      <div className="block md:hidden space-y-4">
        <div>
          <h3 className="text-xs font-bold text-[#B8ADA0] uppercase tracking-wider mb-2.5 px-1">
            Quick Access
          </h3>
          <div className="grid grid-cols-3 gap-2.5">
            <button
              onClick={() => setActiveModule('songs')}
              className="group flex flex-col items-center justify-center p-3 rounded-2xl bg-[#211C17] hover:bg-[#29231C] border border-[#393027] hover:border-[#E5AF45]/40 shadow-soft transition-all active:scale-95 cursor-pointer"
            >
              <div className="w-9 h-9 rounded-xl bg-[#181510] border border-[#393027] text-[#E5AF45] flex items-center justify-center transition-all mb-1.5 shadow-2xs">
                <Music2 className="w-4.5 h-4.5" />
              </div>
              <span className="text-[11px] font-bold text-[#FFF5E6]">Songs</span>
            </button>

            <button
              onClick={() => setActiveModule('lineups')}
              className="group flex flex-col items-center justify-center p-3 rounded-2xl bg-[#211C17] hover:bg-[#29231C] border border-[#393027] hover:border-[#E5AF45]/40 shadow-soft transition-all active:scale-95 cursor-pointer"
            >
              <div className="w-9 h-9 rounded-xl bg-[#181510] border border-[#393027] text-[#E5AF45] flex items-center justify-center transition-all mb-1.5 shadow-2xs">
                <ListMusic className="w-4.5 h-4.5" />
              </div>
              <span className="text-[11px] font-bold text-[#FFF5E6]">Lineups</span>
            </button>

            <button
              onClick={() => setActiveModule('announcements')}
              className="group flex flex-col items-center justify-center p-3 rounded-2xl bg-[#211C17] hover:bg-[#29231C] border border-[#393027] hover:border-[#E5AF45]/40 shadow-soft transition-all active:scale-95 cursor-pointer"
            >
              <div className="w-9 h-9 rounded-xl bg-[#181510] border border-[#393027] text-[#E5AF45] flex items-center justify-center transition-all mb-1.5 shadow-2xs">
                <Megaphone className="w-4.5 h-4.5" />
              </div>
              <span className="text-[11px] font-bold text-[#FFF5E6]">Announce</span>
            </button>
          </div>
        </div>
      </div>

      {/* =========================================================================
          TWO-COLUMN MAIN SECTION: Left (Lineup & History) + Right (Announcements & Events)
         ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
        {/* LEFT COLUMN: PRIMARY LINEUP, UPCOMING LIST & SERVICE HISTORY */}
        <div className="space-y-6 lg:col-span-7">
          {/* Primary & Secondary Lineup Cards (Desktop) */}
          <div className="hidden md:block space-y-5">
            {primaryLineup ? (
              <>
                {/* 1st Position: Primary Upcoming / Ongoing Service Card */}
                <FullLineupCard
                  lineup={primaryLineup}
                  songs={songs}
                  members={members}
                  cardPosition="primary"
                  showCountdown={true}
                  onViewLineup={(lineupId) => {
                    setActiveLineupId(lineupId);
                    setActiveModule('lineups');
                  }}
                  onShareLineup={(l) => setSharingLineup(l)}
                  onPlayVideo={playVideo}
                  onOpenChords={openChords}
                />

                {/* 2nd Position: Second-nearest Upcoming Service Card */}
                {secondaryLineup && (
                  <FullLineupCard
                    lineup={secondaryLineup}
                    songs={songs}
                    members={members}
                    cardPosition="secondary"
                    showCountdown={false}
                    onViewLineup={(lineupId) => {
                      setActiveLineupId(lineupId);
                      setActiveModule('lineups');
                    }}
                    onShareLineup={(l) => setSharingLineup(l)}
                    onPlayVideo={playVideo}
                    onOpenChords={openChords}
                  />
                )}
              </>
            ) : (
              <div className="bg-[#211C17] rounded-3xl p-8 border border-[#393027] shadow-soft flex flex-col justify-center items-center text-center py-14">
                <div className="w-14 h-14 rounded-2xl bg-[#181510] border border-[#393027] text-[#E5AF45] flex items-center justify-center mb-3 shadow-2xs">
                  <Calendar className="w-7 h-7 text-[#E5AF45]" />
                </div>
                <h3 className="text-base font-bold text-[#FFF5E6]">No Upcoming Service Lineup Scheduled</h3>
                <p className="text-xs text-[#B8ADA0] mt-1 max-w-sm">
                  Create and publish a worship service lineup. The system will automatically detect the nearest date and time, show its live countdown, and manage rotation.
                </p>
                <button
                  onClick={handleCreateLineup}
                  className="mt-5 py-3 px-5 rounded-2xl bg-[#E5AF45] hover:bg-[#FFC85C] text-[#100E0B] text-xs font-bold flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
                >
                  <PlusCircle className="w-4 h-4 text-[#100E0B]" />
                  <span>Create Service Lineup</span>
                </button>
              </div>
            )}
          </div>

          {/* Upcoming Services Section (3rd service onwards) */}
          {remainingUpcomingLineups.length > 0 && (
            <UpcomingServicesList
              lineups={remainingUpcomingLineups}
              songs={songs}
              onSelectLineup={(id) => {
                setActiveLineupId(id);
                setActiveModule('lineups');
              }}
              onCreateLineup={handleCreateLineup}
            />
          )}

          {/* Service History Section (Preserved Completed Lineups) */}
          <ServiceHistorySection
            historyLineups={historyLineups}
            songs={songs}
            onDuplicateLineup={handleDuplicateLineup}
            onShareLineup={(l) => setSharingLineup(l)}
          />
        </div>

        {/* RIGHT COLUMN: DYNAMIC ANNOUNCEMENTS, UPCOMING EVENTS & RECENT ACTIVITY */}
        <div className="col-span-1 lg:col-span-5 space-y-5 sm:space-y-6">
          {/* =========================================================================
              ANNOUNCEMENTS CARD (Requirement 11: Dynamic, No Hardcoded Content)
             ========================================================================= */}
          <div className="bg-[#211C17] rounded-3xl p-5 border border-[#393027] shadow-soft">
            <div className="flex items-center justify-between pb-3.5 border-b border-[#393027]">
              <div className="flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-[#E5AF45]" />
                <h3 className="text-sm font-bold text-[#FFF5E6]">Team Announcements</h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setIsAddingAnnouncement(true)}
                  className="flex items-center gap-1 text-xs font-bold text-[#E5AF45] hover:text-[#FFC85C] bg-[#29231C] hover:bg-[#2f2f2f] px-2.5 py-1 rounded-xl border border-[#393027] transition-colors cursor-pointer"
                  title="Add Announcement"
                >
                  <Plus className="w-3.5 h-3.5 text-[#E5AF45]" />
                  <span>Add</span>
                </button>
                <button
                  onClick={() => setActiveModule('announcements')}
                  className="text-xs font-semibold text-[#B8ADA0] hover:text-[#FFF5E6] flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <span>View All</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </div>

            <div className="mt-3.5 space-y-3">
              {publishedAnnouncements.length === 0 ? (
                <div className="py-6 text-center text-xs text-[#B8ADA0]">
                  <p className="font-semibold text-[#FFF5E6]">No announcements yet.</p>
                  <p className="text-[11px] text-[#B8ADA0] mt-0.5">
                    Click "Add" above to create an announcement for the worship team.
                  </p>
                </div>
              ) : (
                publishedAnnouncements.slice(0, 3).map((ann) => (
                  <div
                    key={ann.id}
                    onClick={() => setActiveModule('announcements')}
                    className="p-3 rounded-2xl bg-[#181510] hover:bg-[#29231C] border border-[#393027] transition-colors cursor-pointer space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-xs font-bold text-[#FFF5E6] truncate flex-1">
                        {ann.title}
                      </h4>
                      {ann.is_important && (
                        <span className="px-1.5 py-0.2 rounded text-[9px] font-extrabold uppercase bg-[#E57373]/20 text-[#E57373] border border-[#E57373]/40 shrink-0">
                          Important
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#B8ADA0] line-clamp-2 leading-relaxed">
                      {ann.content}
                    </p>
                    <div className="flex items-center justify-between text-[10px] text-[#B8ADA0]/80 pt-0.5">
                      <span>By {ann.author_name}</span>
                      <span>{new Date(ann.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Upcoming Events Card */}
          <div className="bg-[#211C17] rounded-3xl p-5 border border-[#393027] shadow-soft">
            <div className="flex items-center justify-between pb-3.5 border-b border-[#393027]">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#E5AF45]" />
                <h3 className="text-sm font-bold text-[#FFF5E6]">Upcoming Events</h3>
              </div>
              <button
                onClick={() => setActiveModule('rehearsals')}
                className="text-xs font-semibold text-[#B8ADA0] hover:text-[#FFF5E6] flex items-center gap-1 cursor-pointer transition-colors"
              >
                <span>View All</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            <div className="mt-3.5 space-y-3">
              {rehearsals.length === 0 ? (
                <div className="py-6 text-center text-xs text-[#B8ADA0]">
                  No upcoming events scheduled.
                </div>
              ) : (
                rehearsals.slice(0, 3).map((event) => {
                  const parts = event.date.split('-');
                  let monthStr = 'NOV';
                  let dayNum = event.date;
                  if (parts.length === 3) {
                    const d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
                    monthStr = d.toLocaleDateString('en-US', { month: 'short' }).toUpperCase();
                    dayNum = parts[2];
                  }

                  return (
                    <div
                      key={event.id}
                      onClick={() => setActiveModule('rehearsals')}
                      className="flex items-center gap-3.5 p-2 rounded-2xl hover:bg-[#29231C] transition-colors cursor-pointer"
                    >
                      <div className="w-12 h-12 rounded-2xl bg-[#181510] border border-[#393027] flex flex-col items-center justify-center shrink-0">
                        <span className="text-[9px] font-bold text-[#E5AF45] tracking-wider">
                          {monthStr}
                        </span>
                        <span className="text-base font-extrabold text-[#FFF5E6] leading-none">
                          {dayNum}
                        </span>
                      </div>

                      <div className="min-w-0">
                        <h4 className="text-xs font-bold text-[#FFF5E6] truncate">
                          {event.title}
                        </h4>
                        <p className="text-[11px] text-[#B8ADA0] mt-0.5 truncate">
                          {formatDisplayTime(event.start_time) || event.start_time} – {event.venue}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Recent Activity Card */}
          <div className="bg-[#211C17] rounded-3xl p-5 border border-[#393027] shadow-soft">
            <div className="flex items-center justify-between pb-3.5 border-b border-[#393027]">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#E5AF45]" />
                <h3 className="text-sm font-bold text-[#FFF5E6]">Recent Activity</h3>
              </div>
              <button
                onClick={() => setActiveModule('announcements')}
                className="text-xs font-semibold text-[#B8ADA0] hover:text-[#FFF5E6] flex items-center gap-1 cursor-pointer transition-colors"
              >
                <span>View All</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            <div className="mt-3.5 space-y-3">
              {activities.length === 0 ? (
                <div className="py-6 text-center text-xs text-[#B8ADA0]">
                  No recent activities yet.
                </div>
              ) : (
                activities.slice(0, 3).map((act) => (
                  <div key={act.id} className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-full bg-[#181510] border border-[#393027] text-[#E5AF45] flex items-center justify-center text-xs font-bold shrink-0">
                      {act.user_avatar && act.user_avatar.length <= 3
                        ? act.user_avatar
                        : act.user_name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs text-[#FFF5E6] leading-tight">
                        <span className="font-semibold text-[#FFF5E6]">{act.action}</span>
                      </p>
                      <span className="text-[10px] text-[#B8ADA0] mt-0.5 block">
                        {act.timestamp}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* =========================================================================
          DESKTOP BOTTOM QUICK ACCESS TOOLBAR
         ========================================================================= */}
      <div className="hidden md:grid grid-cols-6 gap-3.5 pt-2">
        <button
          onClick={() => setActiveModule('songs')}
          className="flex flex-col items-center justify-center p-4 rounded-2xl bg-[#211C17] border border-[#393027] hover:border-[#E5AF45]/40 hover:bg-[#29231C] shadow-soft hover:shadow-card hover:-translate-y-0.5 transition-all text-[#FFF5E6] group cursor-pointer"
        >
          <Music2 className="w-5 h-5 mb-2 text-[#E5AF45] group-hover:scale-110 transition-transform" />
          <span className="text-xs font-bold tracking-tight">Song Library</span>
        </button>

        <button
          onClick={handleCreateLineup}
          className="flex flex-col items-center justify-center p-4 rounded-2xl bg-[#211C17] border border-[#393027] hover:border-[#E5AF45]/40 hover:bg-[#29231C] shadow-soft hover:shadow-card hover:-translate-y-0.5 transition-all text-[#FFF5E6] group cursor-pointer"
        >
          <CalendarPlus className="w-5 h-5 mb-2 text-[#E5AF45] group-hover:scale-110 transition-transform" />
          <span className="text-xs font-bold tracking-tight">Create Lineup</span>
        </button>

        <button
          onClick={() => setActiveModule('rehearsals')}
          className="flex flex-col items-center justify-center p-4 rounded-2xl bg-[#211C17] border border-[#393027] hover:border-[#E5AF45]/40 hover:bg-[#29231C] shadow-soft hover:shadow-card hover:-translate-y-0.5 transition-all text-[#FFF5E6] group cursor-pointer"
        >
          <Calendar className="w-5 h-5 mb-2 text-[#E5AF45] group-hover:scale-110 transition-transform" />
          <span className="text-xs font-bold tracking-tight">Manage Rehearsal</span>
        </button>

        <button
          onClick={() => setActiveModule('vocalists')}
          className="flex flex-col items-center justify-center p-4 rounded-2xl bg-[#211C17] border border-[#393027] hover:border-[#E5AF45]/40 hover:bg-[#29231C] shadow-soft hover:shadow-card hover:-translate-y-0.5 transition-all text-[#FFF5E6] group cursor-pointer"
        >
          <Users className="w-5 h-5 mb-2 text-[#E5AF45] group-hover:scale-110 transition-transform" />
          <span className="text-xs font-bold tracking-tight">Team Directory</span>
        </button>

        <button
          onClick={() => setActiveModule('tasks')}
          className="flex flex-col items-center justify-center p-4 rounded-2xl bg-[#211C17] border border-[#393027] hover:border-[#E5AF45]/40 hover:bg-[#29231C] shadow-soft hover:shadow-card hover:-translate-y-0.5 transition-all text-[#FFF5E6] group cursor-pointer"
        >
          <CheckSquare className="w-5 h-5 mb-2 text-[#E5AF45] group-hover:scale-110 transition-transform" />
          <span className="text-xs font-bold tracking-tight">Tasks & Duties</span>
        </button>

        <button
          onClick={() => setActiveModule('announcements')}
          className="flex flex-col items-center justify-center p-4 rounded-2xl bg-[#211C17] border border-[#393027] hover:border-[#E5AF45]/40 hover:bg-[#29231C] shadow-soft hover:shadow-card hover:-translate-y-0.5 transition-all text-[#FFF5E6] group cursor-pointer"
        >
          <FileText className="w-5 h-5 mb-2 text-[#E5AF45] group-hover:scale-110 transition-transform" />
          <span className="text-xs font-bold tracking-tight">Announcements</span>
        </button>
      </div>

      {/* Share / Save as Photo Modal */}
      {sharingLineup && (
        <LineupShareModal
          lineup={sharingLineup}
          onClose={() => setSharingLineup(null)}
        />
      )}

      {/* Add Announcement Modal */}
      {isAddingAnnouncement && (
        <AnnouncementModal
          announcement={null}
          onClose={() => setIsAddingAnnouncement(false)}
          onSave={(saved) => {
            saveAnnouncement(saved);
            setIsAddingAnnouncement(false);
          }}
        />
      )}
    </div>
  );
};
