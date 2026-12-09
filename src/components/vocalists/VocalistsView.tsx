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
  const { members, saveMember, deleteMember, songs, currentUser } = useWorship();
  const [search, setSearch] = useState('');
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
  }, [members, search, selectedRoleGroup, selectedRange]);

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

  const getAvailabilityBadge = (status: TeamMember['availability']) => {
    switch (status) {
      case 'Available':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-950/40 text-[#79BB8B] border border-[#79BB8B]/30">
            <span className="w-1.5 h-1.5 rounded-full bg-[#79BB8B]" />
            Available
          </span>
        );
      case 'Rehearsal Only':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-950/40 text-blue-400 border border-blue-800/40">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
            Rehearsal Only
          </span>
        );
      case 'Traveling':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-950/40 text-[#FFC85C] border border-amber-800/40">
            <span className="w-1.5 h-1.5 rounded-full bg-[#FFC85C]" />
            Traveling
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#29231C] text-[#B8ADA0] border border-[#393027]">
            {status}
          </span>
        );
    }
  };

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
          <div className="p-2.5 rounded-2xl bg-gradient-to-br from-[#29231C] to-[#181510] border border-[#E5AF45]/30 text-[#E5AF45] shadow-sm">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#FFF5E6] leading-tight">
              Worship Team & Vocal Keys
            </h1>
            <p className="text-xs text-[#B8ADA0] mt-0.5">
              Organized directory of Worship Leaders, Vocalists, Band & Tech automatically synced from registration
            </p>
          </div>
        </div>

        <button
          onClick={() => setIsAdding(true)}
          className="flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-[#E5AF45] to-[#D69F35] hover:from-[#FFC85C] hover:to-[#E5AF45] text-[#100E0B] text-xs font-black shadow-[0_4px_16px_rgba(229,175,69,0.25)] hover:shadow-[0_6px_22px_rgba(229,175,69,0.38)] transition-all shrink-0 self-start sm:self-auto active:scale-95 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Team Member</span>
        </button>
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
                  ? 'bg-gradient-to-br from-[#29231C] to-[#1D1813] border-[#E5AF45]/70 shadow-[0_4px_18px_rgba(229,175,69,0.12)]'
                  : 'bg-[#211C17] border-[#393027] hover:border-[#E5AF45]/40 hover:bg-[#26201A]'
              }`}
            >
              <div className="min-w-0">
                <p className={`text-[10px] sm:text-[11px] font-bold uppercase tracking-wide leading-tight ${isActive ? 'text-[#FFC85C]' : 'text-[#B8ADA0]'}`}>
                  {stat.label}
                </p>
                <p className="text-lg sm:text-xl font-black text-[#FFF5E6] mt-0.5 leading-none">{stat.count}</p>
              </div>
              <div
                className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                  isActive
                    ? 'bg-[#E5AF45] text-[#100E0B] border-[#FFC85C]'
                    : 'bg-[#181510] text-[#E5AF45] border-[#393027]'
                }`}
              >
                {stat.icon}
              </div>
            </button>
          );
        })}
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-[#211C17] p-4 rounded-3xl border border-[#393027] shadow-sm space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#B8ADA0] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search team by name, role, instrument, or vocal range..."
              className="w-full text-xs pl-10 pr-4 py-2.5 rounded-2xl border border-[#393027] bg-[#181510] text-[#FFF5E6] placeholder:text-[#B8ADA0]/60 focus:outline-none focus:border-[#E5AF45]"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
            {[
              { id: 'ALL' as RoleFilter, label: 'All Roles' },
              { id: 'leader' as RoleFilter, label: 'Worship Leaders' },
              { id: 'vocalist' as RoleFilter, label: 'Vocalists' },
              { id: 'musician' as RoleFilter, label: 'Band / Instruments' },
              { id: 'tech' as RoleFilter, label: 'Media & Tech' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setSelectedRoleGroup(tab.id);
                  if (tab.id === 'musician' || tab.id === 'tech') {
                    setSelectedRange('ALL');
                  }
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all cursor-pointer ${
                  selectedRoleGroup === tab.id
                    ? 'bg-[#E5AF45] text-[#100E0B] shadow-sm'
                    : 'bg-[#181510] text-[#B8ADA0] border border-[#393027] hover:bg-[#29231C] hover:text-[#FFF5E6]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Vocal Range Sub-Filter Pills */}
        {showVocalRangeBar && (
          <div className="flex items-center gap-2 overflow-x-auto pt-2 border-t border-[#393027]/60">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#B8ADA0] shrink-0 mr-1">
              Vocal Range:
            </span>
            {['ALL', ...VOCAL_RANGES].map((range) => (
              <button
                key={range}
                type="button"
                onClick={() => setSelectedRange(range)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 transition-all cursor-pointer ${
                  selectedRange === range
                    ? 'bg-[#29231C] text-[#FFC85C] border border-[#E5AF45]/60'
                    : 'bg-[#181510]/80 text-[#B8ADA0] border border-[#393027] hover:text-[#FFF5E6]'
                }`}
              >
                {range === 'ALL' ? 'All Ranges' : range}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Organized Role Sections */}
      {groupedSections.length === 0 ? (
        <div className="bg-[#211C17] rounded-3xl p-10 sm:p-14 text-center border border-[#393027] shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-[#181510] border border-[#393027] text-[#E5AF45] flex items-center justify-center mx-auto mb-3">
            <Users className="w-6 h-6 text-[#E5AF45]" />
          </div>
          <h3 className="text-base font-bold text-[#FFF5E6]">
            {members.length === 0 ? 'No Team Members in Directory Yet' : 'No Team Members Match Filter'}
          </h3>
          <p className="text-xs text-[#B8ADA0] mt-1 max-w-sm mx-auto">
            {members.length === 0
              ? 'Registered worship leaders, vocalists, musicians, and tech members will appear here automatically.'
              : 'Try clearing your search query or choosing "All Roles" / "All Ranges".'}
          </p>
          <button
            onClick={() => {
              if (members.length === 0) {
                setIsAdding(true);
              } else {
                setSearch('');
                setSelectedRoleGroup('ALL');
                setSelectedRange('ALL');
              }
            }}
            className="mt-4 px-4 py-2.5 rounded-2xl bg-[#E5AF45] hover:bg-[#FFC85C] text-[#100E0B] text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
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
        </div>
      ) : (
        <div className="space-y-7">
          {groupedSections.map(({ group, meta, items }) => (
            <section key={group} className="space-y-3.5">
              {/* Section Banner */}
              <div className="flex items-center justify-between gap-3 px-1">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-[#211C17] border border-[#E5AF45]/40 text-[#E5AF45] flex items-center justify-center shrink-0">
                    {getGroupIcon(group)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm sm:text-base font-bold text-[#FFF5E6] truncate">
                        {meta.title}
                      </h2>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-[#E5AF45]/15 text-[#FFC85C] border border-[#E5AF45]/30">
                        {items.length}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#B8ADA0] truncate">{meta.subtitle}</p>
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
                          ? 'bg-gradient-to-b from-[#251F19] to-[#1D1813] border-[#E5AF45]/35 hover:border-[#E5AF45]/65'
                          : 'bg-[#211C17] border-[#393027] hover:border-[#E5AF45]/50'
                      }`}
                    >
                      <div>
                        {/* Card Top */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className={`w-12 h-12 rounded-2xl bg-[#100E0B] text-[#E5AF45] border flex items-center justify-center font-bold text-sm shrink-0 shadow-sm overflow-hidden ${
                                isLeader ? 'border-[#E5AF45]/70 ring-2 ring-[#E5AF45]/15' : 'border-[#E5AF45]/40'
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

                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <h3 className="text-sm font-bold text-[#FFF5E6] truncate">
                                  {member.name}
                                </h3>
                                {isCurrentUser && (
                                  <span className="px-1.5 py-0.5 rounded-md bg-[#E5AF45] text-[#100E0B] text-[9px] font-black uppercase tracking-wider shrink-0">
                                    You
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-[#B8ADA0] font-medium truncate">
                                {member.role_title}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              onClick={() => setEditingVocalist(member)}
                              className="p-1.5 rounded-xl text-[#B8ADA0] hover:text-[#FFF5E6] hover:bg-[#29231C] cursor-pointer"
                              title="Edit Profile"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => {
                                if (window.confirm(`Remove ${member.name} from the worship team directory?`)) {
                                  deleteMember(member.id);
                                }
                              }}
                              className="p-1.5 rounded-xl text-[#B8ADA0] hover:text-[#E57373] hover:bg-red-950/30 cursor-pointer"
                              title="Remove"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Role Classification & Availability Badges */}
                        <div className="flex items-center gap-2 mt-3.5 flex-wrap">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#29231C] text-[#E5AF45] border border-[#393027] text-[10px] font-bold uppercase tracking-wider">
                            {isVocalMember ? member.vocal_range : instrumentDisplay}
                          </span>
                          {getAvailabilityBadge(member.availability)}
                        </div>

                        {/* Notes */}
                        {member.notes && (
                          <p className="text-[11px] text-[#B8ADA0] mt-2.5 bg-[#181510] p-2.5 rounded-xl border border-[#393027] leading-relaxed italic">
                            "{member.notes}"
                          </p>
                        )}
                      </div>

                      {/* Bottom Actions */}
                      <div className="pt-4 mt-4 border-t border-[#393027] flex items-center justify-between gap-2">
                        {isVocalMember ? (
                          <>
                            <div className="text-[11px] text-[#B8ADA0] font-medium flex items-center gap-1.5">
                              <Music2 className="w-3.5 h-3.5 text-[#E5AF45]" />
                              <span>
                                <strong className="text-[#FFF5E6]">{mappedSongsCount}</strong> custom keys
                              </span>
                            </div>

                            <button
                              onClick={() => setKeyMatrixVocalist(member)}
                              className="px-3.5 py-2 rounded-xl bg-[#29231C] hover:bg-[#E5AF45] text-[#FFF5E6] hover:text-[#100E0B] text-xs font-bold flex items-center gap-1.5 transition-all border border-[#393027] cursor-pointer"
                            >
                              <Key className="w-3.5 h-3.5" />
                              <span>Manage Keys</span>
                            </button>
                          </>
                        ) : (
                          <>
                            <div className="text-[11px] text-[#B8ADA0] font-medium flex items-center gap-1.5 truncate">
                              {getGroupIcon(group, 'w-3.5 h-3.5 text-[#E5AF45] shrink-0')}
                              <span className="truncate">{meta.badgeLabel}</span>
                            </div>

                            <button
                              onClick={() => setEditingVocalist(member)}
                              className="px-3.5 py-2 rounded-xl bg-[#29231C] hover:bg-[#E5AF45] text-[#FFF5E6] hover:text-[#100E0B] text-xs font-bold flex items-center gap-1.5 transition-all border border-[#393027] cursor-pointer"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                              <span>Profile</span>
                            </button>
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
          onSave={(saved) => {
            saveMember(saved);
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
