import {AvailabilityBadge} from '../common/Availability';
import { AvatarFrame, Verified } from '../common/RoleIdentity';
import React, { useState, useMemo } from 'react';
import {
  Users,
  Mic,
  Plus,
  Key,
  Search,
  Edit2,
  Trash2,
  Music2,
  Crown,
  Guitar,
  Sliders
} from 'lucide-react';
import { TeamMember } from '../../types';
import { useWorship } from '../../context/WorshipContext';
import { VocalistModal } from './VocalistModal';
import { VocalKeyMatrixModal } from './VocalKeyMatrixModal';
import {
  TeamRoleGroup,
  TEAM_GROUP_META,
  VOCAL_RANGES,
  classifyMemberGroup,
  deriveInstrumentForRole
} from '../../utils/teamRoles';

type RoleFilter = 'ALL' | TeamRoleGroup;

const GROUP_ORDER: TeamRoleGroup[] = ['leader', 'vocalist', 'musician', 'tech'];

export const VocalistsView: React.FC = () => {
  const { members, saveMember, deleteMember, songs, currentUser, isAdmin, notificationTarget } = useWorship();
  const [focusedId, setFocusedId] = useState(notificationTarget);
  const [search, setSearch] = useState(() => members.find(m => m.id === notificationTarget)?.name ?? '');
  const [selectedRoleGroup, setSelectedRoleGroup] = useState<RoleFilter>('ALL');
  const [selectedRange, setSelectedRange] = useState('ALL');
  const [editingVocalist, setEditingVocalist] = useState<TeamMember | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [keyMatrixVocalist, setKeyMatrixVocalist] = useState<TeamMember | null>(null);

  const countsByGroup = useMemo(() => {
    const counts: Record<TeamRoleGroup, number> = {
      leader: 0,
      vocalist: 0,
      musician: 0,
      tech: 0,
    };
    for (const m of members) {
      counts[classifyMemberGroup(m)] += 1;
    }
    return counts;
  }, [members]);

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return members.filter((m) => {
      if (focusedId && m.id !== focusedId) return false;
      const group = classifyMemberGroup(m);
      if (selectedRoleGroup !== 'ALL' && group !== selectedRoleGroup) {
        return false;
      }

      if (selectedRange !== 'ALL') {
        if (m.vocal_range === 'Instrumentalist') return false;
        if (m.vocal_range.toLowerCase() !== selectedRange.toLowerCase()) return false;
      }

      if (!q) return true;
      const derivedInstrument = deriveInstrumentForRole(m.role_title, m.instrument).toLowerCase();
      return (
        m.name.toLowerCase().includes(q) ||
        m.role_title.toLowerCase().includes(q) ||
        m.vocal_range.toLowerCase().includes(q) ||
        derivedInstrument.includes(q) ||
        (m.username && m.username.toLowerCase().includes(q))
      );
    });
  }, [members, focusedId, search, selectedRoleGroup, selectedRange]);

  const groupedSections = useMemo(() => {
    const map: Record<TeamRoleGroup, TeamMember[]> = {
      leader: [],
      vocalist: [],
      musician: [],
      tech: [],
    };

    for (const m of filteredMembers) {
      map[classifyMemberGroup(m)].push(m);
    }

    return GROUP_ORDER.map((group) => ({
      group,
      meta: TEAM_GROUP_META[group],
      items: map[group],
    })).filter((section) => section.items.length > 0);
  }, [filteredMembers]);

  const getGroupIcon = (group: TeamRoleGroup, className = 'w-4 h-4') => {
    switch (group) {
      case 'leader':
        return <Crown className={className} />;
      case 'vocalist':
        return <Mic className={className} />;
      case 'musician':
        return <Guitar className={className} />;
      case 'tech':
        return <Sliders className={className} />;
    }
  };

  const showVocalRangeBar = selectedRoleGroup === 'ALL' || selectedRoleGroup === 'leader' || selectedRoleGroup === 'vocalist';

  return (
    <div className="space-y-5 pb-20 md:pb-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-gradient-to-br from-theme-surface to-theme-bg-secondary border border-theme-gold/30 text-theme-gold shadow-sm">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-theme-ivory leading-tight">
              Worship Team & Vocal Keys
            </h1>
            <p className="text-xs text-theme-muted mt-0.5">
              Find members by role, instrument or vocal range.
            </p>
          </div>
        </div>

        {isAdmin && (
          <button
            onClick={() => setIsAdding(true)}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-theme-gold to-[#D69F35] hover:from-theme-gold-light hover:to-theme-gold text-theme-bg text-xs font-black shadow-[0_4px_16px_rgba(229,175,69,0.25)] hover:shadow-[0_6px_22px_rgba(229,175,69,0.38)] transition-all shrink-0 self-start sm:self-auto active:scale-95 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Team Member</span>
          </button>
        )}
      </div>

      {/* Role Summary Pills Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { key: 'ALL' as RoleFilter, label: 'All Members', count: members.length, icon: <Users className="w-4 h-4" /> },
          { key: 'leader' as RoleFilter, label: 'Worship Leaders', count: countsByGroup.leader, icon: <Crown className="w-4 h-4" /> },
          { key: 'vocalist' as RoleFilter, label: 'Vocalists', count: countsByGroup.vocalist, icon: <Mic className="w-4 h-4" /> },
          {
            key: 'musician' as RoleFilter,
            label: 'Band & Musicians',
            count: countsByGroup.musician,
            icon: <Guitar className="w-4 h-4" />,
          },
        ].map((stat) => {
          const isActive = selectedRoleGroup === stat.key;
          return (
            <button
              key={stat.key}
              type="button"
              onClick={() => {
                setSelectedRoleGroup(stat.key);
                if (stat.key === 'musician' || stat.key === 'tech') {
                  setSelectedRange('ALL');
                }
              }}
              className={`p-3 sm:p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 sm:gap-3 ${
                isActive
                  ? 'bg-gradient-to-br from-theme-surface to-[#1D1813] border-theme-gold/70 shadow-[0_4px_18px_rgba(229,175,69,0.12)]'
                  : 'bg-theme-card border-theme-border hover:border-theme-gold/40 hover:bg-[#26201A]'
              }`}
            >
              <div className="min-w-0">
                <p className={`text-[10px] sm:text-[11px] font-bold uppercase tracking-wide leading-tight ${isActive ? 'text-theme-gold-light' : 'text-theme-muted'}`}>
                  {stat.label}
                </p>
                <p className="text-lg sm:text-xl font-black text-theme-ivory mt-0.5 leading-none">{stat.count}</p>
              </div>
              <div
                className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                  isActive
                    ? 'bg-theme-gold text-theme-bg border-theme-gold-light'
                    : 'bg-theme-bg-secondary text-theme-gold border-theme-border'
                }`}
              >
                {stat.icon}
              </div>
            </button>
          );
        })}
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-theme-card p-4 rounded-3xl border border-theme-border shadow-sm space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-theme-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Search team"
              value={search}
              onChange={(e) => { setFocusedId(undefined); setSearch(e.target.value); }}
              placeholder="Search team members"
              className="w-full text-xs pl-10 pr-4 py-2.5 rounded-2xl border border-theme-border bg-theme-bg-secondary text-theme-ivory placeholder:text-theme-muted/60 focus:outline-none focus:border-theme-gold"
            />
          </div>

          <div className="flex gap-2 min-w-0">
            <select
              aria-label="Ministry role"
              className="flex-1 min-w-0 bg-theme-bg-secondary rounded-xl px-2 py-3 text-xs font-semibold border border-theme-border"
              value={selectedRoleGroup}
              onChange={event => {
                const role = event.target.value as RoleFilter;
                setSelectedRoleGroup(role);
                if (role === 'musician' || role === 'tech') setSelectedRange('ALL');
              }}
            >
              <option value="ALL">All roles</option>
              <option value="leader">Worship leaders</option>
              <option value="vocalist">Vocalists</option>
              <option value="musician">Musicians</option>
              <option value="tech">Media &amp; tech</option>
            </select>
            {showVocalRangeBar && (
              <select
                aria-label="Vocal range"
                className="min-w-0 bg-theme-bg-secondary rounded-xl px-2 py-3 text-xs font-semibold border border-theme-border"
                value={selectedRange}
                onChange={event => setSelectedRange(event.target.value)}
              >
                <option value="ALL">All ranges</option>
                {VOCAL_RANGES.map(range => <option key={range}>{range}</option>)}
              </select>
            )}
          </div>
        </div>
      </div>

      {/* Organized Role Sections */}
      {groupedSections.length === 0 ? (
        <div className="bg-theme-card rounded-3xl p-10 sm:p-14 text-center border border-theme-border shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-theme-bg-secondary border border-theme-border text-theme-gold flex items-center justify-center mx-auto mb-3">
            <Users className="w-6 h-6 text-theme-gold" />
          </div>
          <h3 className="text-base font-bold text-theme-ivory">
            {members.length === 0 ? 'No Team Members in Directory Yet' : 'No Team Members Match Filter'}
          </h3>
          <p className="text-xs text-theme-muted mt-1 max-w-sm mx-auto">
            {members.length === 0
              ? 'Registered worship leaders, vocalists, musicians, and tech members will appear here automatically.'
              : 'Try clearing your search query or choosing "All Roles" / "All Ranges".'}
          </p>
          {(isAdmin || members.length > 0) && (
            <button
              onClick={() => {
                if (members.length === 0) {
                  setIsAdding(true);
                } else {
                  setFocusedId(undefined);
                  setSearch('');
                  setSelectedRoleGroup('ALL');
                  setSelectedRange('ALL');
                }
              }}
              className="mt-4 px-4 py-2.5 rounded-2xl bg-theme-gold hover:bg-theme-gold-light text-theme-bg text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
            >
              {members.length === 0 ? (
                <>
                  <Plus className="w-4 h-4" />
                  <span>Add Team Member</span>
                </>
              ) : (
                <span>Reset Filters</span>
              )}
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-7">
          {groupedSections.map(({ group, meta, items }) => (
            <section key={group} className="space-y-3.5">
              {/* Section Banner */}
              <div className="flex items-center justify-between gap-3 px-1">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-theme-card border border-theme-gold/40 text-theme-gold flex items-center justify-center shrink-0">
                    {getGroupIcon(group)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm sm:text-base font-bold text-theme-ivory truncate">
                        {meta.title}
                      </h2>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-theme-gold/15 text-theme-gold-light border border-theme-gold/30">
                        {items.length}
                      </span>
                    </div>
                    <p className="text-[11px] text-theme-muted truncate">{meta.subtitle}</p>
                  </div>
                </div>
              </div>

              {/* Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {items.map((member) => {
                  const isVocalMember = member.vocal_range !== 'Instrumentalist';
                  const mappedSongsCount = songs.filter(
                    (s) => s.vocal_keys && s.vocal_keys[member.id]
                  ).length;
                  const instrumentDisplay = deriveInstrumentForRole(member.role_title, member.instrument);
                  const isCurrentUser = currentUser?.id === member.id;
                  const isLeader = group === 'leader';

                  return (
                    <div
                      key={member.id}
                      className={`relative rounded-3xl p-5 border transition-all flex flex-col justify-between shadow-sm ${
                        isLeader
                          ? 'bg-gradient-to-b from-[#251F19] to-[#1D1813] border-theme-gold/35 hover:border-theme-gold/65'
                          : 'bg-theme-card border-theme-border hover:border-theme-gold/50'
                      }`}
                    >
                      <div>
                        {/* Card Top */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <AvatarFrame id={member.id}>
                              <div
                                className={`w-12 h-12 rounded-2xl bg-theme-bg text-theme-gold border flex items-center justify-center font-bold text-sm shrink-0 shadow-sm overflow-hidden ${
                                  isLeader ? 'border-theme-gold/70 ring-2 ring-theme-gold/15' : 'border-theme-gold/40'
                                }`}
                              >
                                {member.avatar && member.avatar.includes('/') ? (
                                  <img
                                    src={member.avatar}
                                    alt={member.name}
                                    className="w-full h-full object-cover"
                                    onError={(e) => {
                                      (e.target as HTMLElement).style.display = 'none';
                                    }}
                                  />
                                ) : (
                                  member.name
                                    .split(' ')
                                    .map((n) => n[0])
                                    .join('')
                                    .slice(0, 2)
                                    .toUpperCase()
                                )}
                              </div>
                            </AvatarFrame>

                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <h3 className="text-sm font-bold text-theme-ivory truncate">
                                  {member.name}<Verified id={member.id} />
                                </h3>
                                {isCurrentUser && (
                                  <span className="px-1.5 py-0.5 rounded-md bg-theme-gold text-theme-bg text-[9px] font-black uppercase tracking-wider shrink-0">
                                    You
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-theme-muted font-medium truncate">
                                {member.role_title}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {(isAdmin || isCurrentUser) && (
                              <button
                                onClick={() => setEditingVocalist(member)}
                                className="p-1.5 rounded-xl text-theme-muted hover:text-theme-ivory hover:bg-theme-surface cursor-pointer"
                                title="Edit Profile"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {(isAdmin && !isCurrentUser) && (
                              <button
                                onClick={() => {
                                  if (window.confirm(`Remove ${member.name} from the worship team directory?`)) {
                                    deleteMember(member.id);
                                  }
                                }}
                                className="p-1.5 rounded-xl text-theme-muted hover:text-[#E57373] hover:bg-red-950/30 cursor-pointer"
                                title="Remove"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Role Classification & Availability Badges */}
                        <div className="flex items-center gap-2 mt-3.5 flex-wrap">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-theme-surface text-theme-gold border border-theme-border text-[10px] font-bold uppercase tracking-wider">
                            {isVocalMember ? member.vocal_range : instrumentDisplay}
                          </span>
                          <AvailabilityBadge member={member}/>
                        </div>

                        {/* Notes */}
                        {member.notes && (
                          <p className="text-[11px] text-theme-muted mt-2.5 bg-theme-bg-secondary p-2.5 rounded-xl border border-theme-border leading-relaxed italic">
                            "{member.notes}"
                          </p>
                        )}
                      </div>

                      {/* Bottom Actions */}
                      <div className="pt-4 mt-4 border-t border-theme-border flex items-center justify-between gap-2">
                        {isVocalMember ? (
                          <>
                            <div className="text-[11px] text-theme-muted font-medium flex items-center gap-1.5">
                              <Music2 className="w-3.5 h-3.5 text-theme-gold" />
                              <span>
                                <strong className="text-theme-ivory">{mappedSongsCount}</strong> custom keys
                              </span>
                            </div>

                            <button
                              onClick={() => setKeyMatrixVocalist(member)}
                              className="px-3.5 py-2 rounded-xl bg-theme-surface hover:bg-theme-gold text-theme-ivory hover:text-theme-bg text-xs font-bold flex items-center gap-1.5 transition-all border border-theme-border cursor-pointer"
                            >
                              <Key className="w-3.5 h-3.5" />
                              <span>Manage Keys</span>
                            </button>
                          </>
                        ) : (
                          <>
                            <div className="text-[11px] text-theme-muted font-medium flex items-center gap-1.5 truncate">
                              {getGroupIcon(group, 'w-3.5 h-3.5 text-theme-gold shrink-0')}
                              <span className="truncate">{meta.badgeLabel}</span>
                            </div>

                            {(isAdmin || isCurrentUser) && (
                              <button
                                onClick={() => setEditingVocalist(member)}
                                className="px-3.5 py-2 rounded-xl bg-theme-surface hover:bg-theme-gold text-theme-ivory hover:text-theme-bg text-xs font-bold flex items-center gap-1.5 transition-all border border-theme-border cursor-pointer"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                                <span>Profile</span>
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Modals */}
      {(isAdding || editingVocalist) && (
        <VocalistModal
          vocalist={editingVocalist}
          onClose={() => {
            setIsAdding(false);
            setEditingVocalist(null);
          }}
          onSave={async (saved) => {
            if (!await saveMember(saved)) return;
            setIsAdding(false);
            setEditingVocalist(null);
          }}
        />
      )}

      {keyMatrixVocalist && (
        <VocalKeyMatrixModal
          vocalist={keyMatrixVocalist}
          onClose={() => setKeyMatrixVocalist(null)}
        />
      )}
    </div>
  );
};
