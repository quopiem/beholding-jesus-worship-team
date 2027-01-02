import { localDay } from '../../utils/availability';
import { monthDays } from '../../utils/monthDays';
import React, { useState } from 'react';
import {
  Calendar as CalendarIcon,
  Plus,
  Clock,
  MapPin,
  CheckCircle,
  HelpCircle,
  XCircle,
  Users,
  ChevronLeft,
  ChevronRight,
  List,
  CalendarDays,
  FileText,
  Edit2,
  Trash2
} from 'lucide-react';
import { useWorship } from '../../context/WorshipContext';
import { Rehearsal } from '../../types';
import { RehearsalModal } from './RehearsalModal';
import { formatDisplayTime } from '../../utils/timeFormat';

export const RehearsalsView: React.FC = () => {
  const {
    rehearsals,
    notificationTarget,
    saveRehearsal,
    deleteRehearsal,
    updateRsvp,
    currentUser,
    setActiveLineupId,
    setActiveModule
  } = useWorship();

  const noticeCard = React.useRef<HTMLDivElement>(null);
  React.useLayoutEffect(() => {
    noticeCard.current?.focus({ preventScroll: true });
    noticeCard.current?.scrollIntoView({ block: 'center' });
  }, []);
  const [viewMode, setViewMode] = useState<'agenda' | 'month'>('agenda');
  const [editingRehearsal, setEditingRehearsal] = useState<Rehearsal | null>(null);
  const [isAdding, setIsAdding] = useState(false);

  // Month navigation
  const [currentDate, setCurrentDate] = useState(() => new Date());

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const monthName = currentDate.toLocaleString('en-US', { month: 'long' });

  const prevMonth = () => setCurrentDate(new Date(year, month - 1, 1));
  const nextMonth = () => setCurrentDate(new Date(year, month + 1, 1));

  // Sorted rehearsals
  const sortedRehearsals = [...rehearsals].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );

  return (
    <div className="space-y-5 pb-20 md:pb-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2.5 rounded-2xl bg-theme-bg-secondary border border-theme-border text-theme-gold shadow-sm">
            <CalendarIcon className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-theme-ivory leading-tight">
              Rehearsals & Schedules
            </h1>
            <p className="text-xs text-theme-muted mt-0.5">
              Plan practices, sound checks and services.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* View Toggle */}
          <div className="flex flex-auto items-center bg-theme-bg-secondary p-1 rounded-2xl border border-theme-border shadow-sm">
            <button
              onClick={() => setViewMode('agenda')}
              className={`flex flex-auto justify-center items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                viewMode === 'agenda' ? 'bg-theme-gold text-theme-bg shadow-sm' : 'text-theme-muted hover:text-theme-ivory'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Agenda</span>
            </button>
            <button
              onClick={() => setViewMode('month')}
              className={`flex flex-auto justify-center items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                viewMode === 'month' ? 'bg-theme-gold text-theme-bg shadow-sm' : 'text-theme-muted hover:text-theme-ivory'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" />
              <span>Calendar</span>
            </button>
          </div>

          <button
            onClick={() => setIsAdding(true)}
            className="flex flex-auto justify-center items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-theme-gold to-[#D69F35] hover:from-theme-gold-light hover:to-theme-gold text-theme-bg text-xs font-black shadow-[0_4px_16px_rgba(229,175,69,0.25)] hover:shadow-[0_6px_22px_rgba(229,175,69,0.38)] transition-all shrink-0 cursor-pointer active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>Schedule Event</span>
          </button>
        </div>
      </div>

      {viewMode === 'agenda' ? (
        /* AGENDA LIST VIEW */
        sortedRehearsals.length === 0 ? (
          <div className="bg-theme-card rounded-3xl p-12 sm:p-16 text-center border border-theme-border shadow-sm flex flex-col items-center justify-center">
            <div className="w-16 h-16 rounded-3xl bg-theme-bg-secondary border border-theme-border text-theme-gold flex items-center justify-center mb-4 shadow-inner">
              <CalendarIcon className="w-8 h-8 text-theme-gold" />
            </div>
            <h3 className="text-base sm:text-lg font-bold text-theme-ivory">No Rehearsals or Services Scheduled</h3>
            <p className="text-xs text-theme-muted mt-1 max-w-md">
              Schedule your worship team practices, weekend sound checks, Sunday services, or fellowship meetings with attendance RSVP tracking.
            </p>
            <button
              onClick={() => setIsAdding(true)}
              className="mt-5 flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-theme-gold hover:bg-theme-gold-light text-theme-bg text-xs font-bold shadow-sm transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>Schedule First Event</span>
            </button>
          </div>
        ) : (
        <div className="space-y-4">
          {sortedRehearsals.map((reh) => {
            const dateObj = new Date(reh.date + 'T12:00:00');
            const monthStr = dateObj.toLocaleDateString('en-US', { month: 'short' }).toUpperCase();
            const dayNum = reh.date.split('-')[2] || dateObj.getDate();
            const myRsvp = reh.participants?.find(p => p.member_id === currentUser.id)?.rsvp || 'pending';

            const goingCount = reh.participants?.filter(p => p.rsvp === 'going').length || 0;
            const maybeCount = reh.participants?.filter(p => p.rsvp === 'maybe').length || 0;
            const cantGoCount = reh.participants?.filter(p => p.rsvp === 'cant_go').length || 0;

            return (
              <div
                key={reh.id}
                tabIndex={-1}
                ref={reh.id === notificationTarget ? noticeCard : undefined}
                className="bg-theme-card rounded-3xl p-5 sm:p-6 border border-theme-border hover:border-theme-gold/50 shadow-sm transition-all flex flex-col md:flex-row md:items-center justify-between gap-5"
              >
                {/* Left: Date badge + Event Details */}
                <div className="flex items-start gap-4 flex-1">
                  {/* Calendar Date Block */}
                  <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-theme-bg-secondary border border-theme-border flex flex-col items-center justify-center shrink-0">
                    <span className="text-[10px] sm:text-[11px] font-bold text-theme-gold tracking-wider">
                      {monthStr}
                    </span>
                    <span className="text-xl sm:text-2xl font-black text-theme-ivory leading-none">
                      {dayNum}
                    </span>
                  </div>

                  {/* Info */}
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2.5 py-0.5 rounded-lg bg-theme-surface text-theme-gold border border-theme-border text-[10px] font-bold uppercase tracking-wider">
                        {reh.type}
                      </span>
                      <span className="text-xs text-theme-muted font-medium">
                        {dateObj.toLocaleDateString('en-US', { weekday: 'long' })}
                      </span>
                    </div>

                    <h3 className="text-base sm:text-lg font-bold text-theme-ivory leading-snug">
                      {reh.title}
                    </h3>

                    <div className="flex items-center gap-4 text-xs text-theme-muted flex-wrap pt-0.5">
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-theme-gold" />
                        <span>{formatDisplayTime(reh.start_time) || reh.start_time} – {formatDisplayTime(reh.end_time) || reh.end_time}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-theme-gold" />
                        <span>{reh.venue}</span>
                      </div>
                    </div>

                    {reh.prep_notes && (
                      <p className="text-[11px] text-theme-muted mt-2 bg-theme-bg-secondary p-2.5 rounded-xl border border-theme-border italic leading-relaxed">
                        "{reh.prep_notes}"
                      </p>
                    )}

                    {/* Participants & Attendance Summary */}
                    <div className="pt-2 flex items-center gap-3 text-xs text-theme-muted flex-wrap">
                      <span className="font-semibold text-theme-ivory">Attendance:</span>
                      <span className="text-[#79BB8B] font-bold bg-emerald-950/40 px-2 py-0.5 rounded-md border border-[#79BB8B]/30">
                        {goingCount} Going
                      </span>
                      {maybeCount > 0 && (
                        <span className="text-theme-gold-light font-semibold bg-amber-950/40 px-2 py-0.5 rounded-md border border-amber-800/40">
                          {maybeCount} Maybe
                        </span>
                      )}
                      {cantGoCount > 0 && (
                        <span className="text-[#E57373] font-semibold bg-red-950/40 px-2 py-0.5 rounded-md border border-[#E57373]/30">
                          {cantGoCount} Can't Go
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right: Personal RSVP Controls & Management */}
                <div className="flex flex-col sm:flex-row md:flex-col items-end justify-between gap-3 shrink-0 pt-3 md:pt-0 border-t md:border-t-0 border-theme-border">
                  {/* My RSVP Pill Buttons */}
                  <div className="w-full sm:w-auto">
                    <span className="text-[10px] font-bold text-theme-muted uppercase tracking-wider block mb-1 text-left sm:text-right">
                      Your RSVP:
                    </span>
                    <div className="flex items-center gap-1.5 bg-theme-bg-secondary p-1 rounded-2xl border border-theme-border">
                      <button
                        onClick={() => updateRsvp(reh.id, currentUser.id, 'going')}
                        className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                          myRsvp === 'going'
                            ? 'bg-[#79BB8B] text-theme-bg shadow-sm'
                            : 'text-theme-muted hover:text-[#79BB8B]'
                        }`}
                      >
                        <CheckCircle className="w-3.5 h-3.5" />
                        <span>Going</span>
                      </button>

                      <button
                        onClick={() => updateRsvp(reh.id, currentUser.id, 'maybe')}
                        className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                          myRsvp === 'maybe'
                            ? 'bg-theme-gold-light text-theme-bg shadow-sm'
                            : 'text-theme-muted hover:text-theme-gold-light'
                        }`}
                      >
                        <HelpCircle className="w-3.5 h-3.5" />
                        <span>Maybe</span>
                      </button>

                      <button
                        onClick={() => updateRsvp(reh.id, currentUser.id, 'cant_go')}
                        className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                          myRsvp === 'cant_go'
                            ? 'bg-[#E57373] text-theme-bg shadow-sm'
                            : 'text-theme-muted hover:text-[#E57373]'
                        }`}
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Can't</span>
                      </button>
                    </div>
                  </div>

                  {/* Actions & Lineup Link */}
                  <div className="flex items-center gap-2">
                    {reh.lineup_id && (
                      <button
                        onClick={() => {
                          setActiveLineupId(reh.lineup_id!);
                          setActiveModule('lineups');
                        }}
                        className="px-3 py-1.5 rounded-xl bg-theme-surface hover:bg-theme-gold text-theme-ivory hover:text-theme-bg text-xs font-bold border border-theme-border transition-colors flex items-center gap-1"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>View Setlist</span>
                      </button>
                    )}

                    <button
                      onClick={() => setEditingRehearsal(reh)}
                      className="p-1.5 rounded-xl text-theme-muted hover:text-theme-ivory hover:bg-theme-surface"
                      title="Edit Event"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => {
                        if (window.confirm(`Delete event "${reh.title}"?`)) {
                          deleteRehearsal(reh.id);
                        }
                      }}
                      className="p-1.5 rounded-xl text-theme-muted hover:text-[#E57373] hover:bg-red-950/30"
                      title="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        )
      ) : (
        /* MONTH CALENDAR VIEW */
        <div className="bg-theme-card rounded-3xl p-3 sm:p-6 border border-theme-border shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-4 border-b border-theme-border">
            <h2 className="text-base font-bold text-theme-ivory">
              {monthName} {year}
            </h2>
            <div className="flex items-center gap-1">
              <button
                aria-label="Previous month" onClick={prevMonth}
                className="p-1.5 rounded-xl hover:bg-theme-surface text-theme-muted hover:text-theme-ivory"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                aria-label="Next month" onClick={nextMonth}
                className="p-1.5 rounded-xl hover:bg-theme-surface text-theme-muted hover:text-theme-ivory"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Calendar Grid */}
          <div className="grid grid-cols-7 gap-1 sm:gap-2 text-center text-[10px] sm:text-xs">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
              <div key={d} className="font-bold text-theme-muted uppercase tracking-wider py-1">
                {d}
              </div>
            ))}

            {monthDays(year, month).map((slot, i) => {
              if (!slot) return <div key={i} aria-hidden="true" />;
              const events = sortedRehearsals.filter(event => event.date === slot.date);
              return (
                <div
                  key={slot.date}
                  className="min-w-0 rounded-xl border border-theme-border bg-theme-bg-secondary p-0.5 sm:p-2"
                >
                  <time dateTime={slot.date} aria-current={slot.date === localDay() ? 'date' : undefined}
                    className="block rounded-lg font-bold py-1 aria-[current=date]:bg-theme-gold aria-[current=date]:text-theme-bg">
                    {slot.day}
                  </time>
                  {events.map(ev => (
                    <button key={ev.id} type="button" onClick={() => setEditingRehearsal(ev)}
                      className="block w-full truncate rounded-lg bg-theme-gold/15 text-theme-gold py-2 px-1 mt-1 cursor-pointer"
                      aria-label={ev.title + ', ' + slot.date + ', ' + formatDisplayTime(ev.start_time)}
                      title={ev.title + ' (' + formatDisplayTime(ev.start_time) + ')'}>
                      <CalendarDays size={14} className="mx-auto lg:hidden" />
                      <span className="hidden lg:inline">{ev.title}</span>
                    </button>
                  ))}
                </div>
              );
            })}
          </div>
          <div className="lg:hidden">
            {sortedRehearsals.filter(ev => ev.date.startsWith(localDay(currentDate).slice(0, 7))).map(ev => (
              <button key={ev.id} type="button" onClick={() => setEditingRehearsal(ev)}
                className="flex w-full gap-3 py-3 border-t border-theme-border text-left text-sm">
                <span className="text-theme-gold shrink-0">{Number(ev.date.slice(-2))}</span>
                <span className="min-w-0 break-words">{ev.title}
                  <small className="block text-theme-muted">{formatDisplayTime(ev.start_time)}</small>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Modal */}
      {(isAdding || editingRehearsal) && (
        <RehearsalModal
          rehearsal={editingRehearsal}
          onClose={() => {
            setIsAdding(false);
            setEditingRehearsal(null);
          }}
          onSave={(saved) => {
            saveRehearsal(saved);
            setIsAdding(false);
            setEditingRehearsal(null);
          }}
        />
      )}
    </div>
  );
};
