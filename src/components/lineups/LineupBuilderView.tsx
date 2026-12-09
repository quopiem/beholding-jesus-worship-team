import React, { useState, useEffect, useRef } from 'react';
import {
  Calendar,
  Clock,
  User,
  Users,
  Music,
  Music2,
  Plus,
  Play,
  FileMusic,
  FileText,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  Trash2,
  Save,
  CheckCircle2,
  Copy,
  Printer,
  History,
  Sparkles,
  Search,
  X,
  Mic,
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  Share2,
  Send,
  Check,
  Wand2,
  Loader2,
  RotateCcw
} from 'lucide-react';
import { ServiceLineup, LineupSongItem, Song, TeamMember } from '../../types';
import { useWorship } from '../../context/WorshipContext';
import { LineupHistoryModal } from './LineupHistoryModal';
import { formatDisplayTime } from '../../utils/timeFormat';
import { LineupPrintModal } from './LineupPrintModal';
import { LineupShareModal } from './LineupShareModal';
import { SongEditModal } from '../songs/SongEditModal';
import { TimePicker } from '../common/TimePicker';
import {
  BgjcAiLineupSuggestion,
  generateAiLineupSuggestion,
  suggestionToLineupItems
} from '../../services/bgjcAi';

const KEYS = [
  'C', 'C#', 'Db', 'D', 'D#', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'G#', 'Ab', 'A', 'A#', 'Bb', 'B'
];

const CATEGORIES = ['JOYFUL', 'SOLEMN', 'UPLIFTING', 'FAST PRAISE', 'SLOW WORSHIP', 'HYMNS', 'CALL TO WORSHIP', 'OFFERTORY', 'CLOSING'];

interface LineupBuilderViewProps {
  lineupId: string | null;
  onBack: () => void;
}

export const LineupBuilderView: React.FC<LineupBuilderViewProps> = ({ lineupId, onBack }) => {
  const {
    lineups,
    songs,
    members,
    saveLineup,
    deleteLineup,
    duplicateLineup,
    playVideo,
    openChords,
    saveSong,
    currentUser
  } = useWorship();

  // Stable ID for the lineup being edited or created
  const [currentLineupId, setCurrentLineupId] = useState<string>(() => lineupId || `lineup-${Date.now()}`);
  const loadedLineupIdRef = useRef<string | null>(null);

  // Find existing lineup
  const existingLineup = lineups.find(l => l.id === (lineupId || currentLineupId));

  const [title, setTitle] = useState(existingLineup?.title || 'Sunday Worship Service');
  const [serviceDate, setServiceDate] = useState(existingLineup?.service_date || new Date().toISOString().slice(0, 10));
  const [serviceTime, setServiceTime] = useState(existingLineup?.service_time || '9:00 AM');
  // Valid member ID set to prevent invisible/ghost IDs (e.g. auth user IDs not in team_members) from inflating counters
  const validMemberIds = new Set(members.map(m => m.id));

  // Resolve initial leader IDs strictly against existing team_members
  const resolveLeaderIds = (targetLineup?: ServiceLineup): string[] => {
    if (targetLineup) {
      if (targetLineup.worship_leaders && targetLineup.worship_leaders.length > 0) {
        const valid = targetLineup.worship_leaders
          .map(l => l.id)
          .filter(id => validMemberIds.has(id));
        if (valid.length > 0) return Array.from(new Set(valid)).slice(0, 3);
      }
      if (targetLineup.worship_leader_id && validMemberIds.has(targetLineup.worship_leader_id)) {
        return [targetLineup.worship_leader_id];
      }
      if (targetLineup.worship_leader_name) {
        const nameTokens = targetLineup.worship_leader_name
          .split(/[,&]/)
          .map(s => s.trim().toLowerCase())
          .filter(Boolean);
        const matched = nameTokens
          .map(tok => members.find(m => m.name.trim().toLowerCase() === tok)?.id)
          .filter((id): id is string => Boolean(id));
        if (matched.length > 0) return Array.from(new Set(matched)).slice(0, 3);
      }
      return [];
    }

    // New lineup: pre-select currentUser only if they exist in team_members (by ID or exact name)
    if (validMemberIds.has(currentUser.id)) return [currentUser.id];
    const byName = members.find(m => m.name.trim().toLowerCase() === currentUser.name.trim().toLowerCase());
    return byName ? [byName.id] : [];
  };

  // Helper to format multiple leaders into a readable string in selection order
  const formatLeaderNames = (ids: string[]): string => {
    const list = ids
      .map(id => members.find(m => m.id === id))
      .filter((m): m is NonNullable<typeof m> => Boolean(m));
    if (list.length === 0) return currentUser.name;
    if (list.length === 1) return list[0].name;
    if (list.length === 2) return `${list[0].name} & ${list[1].name}`;
    return `${list[0].name}, ${list[1].name} & ${list[2].name}`;
  };

  const [selectedLeaderIds, setSelectedLeaderIds] = useState<string[]>(() => resolveLeaderIds(existingLineup));
  // Always derive activeLeaderIds strictly from valid visible members so count always matches selected pills!
  const activeLeaderIds = Array.from(new Set(selectedLeaderIds.filter(id => validMemberIds.has(id)))).slice(0, 3);
  const worshipLeaderId = activeLeaderIds[0];
  const [theme, setTheme] = useState(existingLineup?.theme || '');
  const [notes, setNotes] = useState(existingLineup?.notes || '');
  const [status, setStatus] = useState<ServiceLineup['status']>(existingLineup?.status || 'draft');
  const [lineupSongs, setLineupSongs] = useState<LineupSongItem[]>(existingLineup?.songs || []);
  const [selectedVocalistIds, setSelectedVocalistIds] = useState<string[]>(() => {
    if (existingLineup?.assigned_vocalists) {
      return existingLineup.assigned_vocalists.map(v => v.id).filter(id => validMemberIds.has(id));
    }
    return validMemberIds.has(currentUser.id) ? [currentUser.id] : [];
  });
  const activeVocalistIds = selectedVocalistIds.filter(id => validMemberIds.has(id));

  // Expanded song rows
  const [expandedSongId, setExpandedSongId] = useState<string | null>(null);

  // Modals
  const [isSongPickerOpen, setIsSongPickerOpen] = useState(false);
  const [isInlineSongCreateOpen, setIsInlineSongCreateOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isPrintOpen, setIsPrintOpen] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [songPickerSearch, setSongPickerSearch] = useState('');

  // BGJC AI Lineup Assistant state
  const [isAiOpen, setIsAiOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiSuggestion, setAiSuggestion] = useState<BgjcAiLineupSuggestion | null>(null);
  const [aiAppliedBanner, setAiAppliedBanner] = useState<string | null>(null);

  const leader = members.find(m => m.id === worshipLeaderId) || currentUser;

  // Initialize state once when lineupId is loaded or changes, NEVER re-initialize on background polling updates!
  useEffect(() => {
    if (lineupId) {
      if (existingLineup && loadedLineupIdRef.current !== lineupId) {
        loadedLineupIdRef.current = lineupId;
        setCurrentLineupId(existingLineup.id);
        setTitle(existingLineup.title);
        setServiceDate(existingLineup.service_date);
        setServiceTime(existingLineup.service_time);
        setSelectedLeaderIds(resolveLeaderIds(existingLineup));
        setTheme(existingLineup.theme || '');
        setNotes(existingLineup.notes || '');
        setStatus(existingLineup.status);
        setLineupSongs(existingLineup.songs || []);
        setSelectedVocalistIds(
          (existingLineup.assigned_vocalists?.map(v => v.id) || []).filter(id => validMemberIds.has(id))
        );
      }
    } else {
      if (loadedLineupIdRef.current !== 'new') {
        loadedLineupIdRef.current = 'new';
      }
    }
  }, [lineupId, existingLineup]);

  // Construct current working lineup object
  const getWorkingLineup = (
    currentSongs: LineupSongItem[],
    overrides?: Partial<ServiceLineup>
  ): ServiceLineup => {
    const assignedVocalists = members
      .filter(m => activeVocalistIds.includes(m.id))
      .map(m => ({
        id: m.id,
        name: m.name,
        role: m.role_title,
        vocal_range: m.vocal_range,
        avatar: m.avatar
      }));

    const worshipLeadersData = activeLeaderIds
      .map(id => members.find(m => m.id === id))
      .filter((m): m is NonNullable<typeof m> => Boolean(m))
      .slice(0, 3)
      .map(m => ({
        id: m.id,
        name: m.name,
        role: m.role_title,
        avatar: m.avatar
      }));

    return {
      id: currentLineupId,
      title: title.trim() || 'Sunday Worship Service',
      service_date: serviceDate,
      service_time: formatDisplayTime(serviceTime) || serviceTime,
      worship_leader_id: activeLeaderIds[0] || '',
      worship_leader_name: formatLeaderNames(activeLeaderIds),
      worship_leaders: worshipLeadersData,
      assigned_vocalists: assignedVocalists,
      assigned_musicians: existingLineup?.assigned_musicians || [],
      status,
      theme: theme.trim() || undefined,
      notes: notes.trim() || undefined,
      songs: currentSongs,
      history: existingLineup?.history || [],
      created_by: existingLineup ? existingLineup.created_by : currentUser.name,
      updated_by: currentUser.name,
      created_at: existingLineup ? existingLineup.created_at : new Date().toISOString(),
      updated_at: new Date().toISOString(),
      ...overrides
    };
  };

  const currentWorkingLineup = getWorkingLineup(lineupSongs);

  // Add existing song from library
  const handleAddSongFromLibrary = (song: Song) => {
    const primaryLeaderId = activeLeaderIds[0] || currentUser.id;
    const defaultVocalKey = song.vocal_keys?.[primaryLeaderId] || song.original_key;
    const primaryLeader = members.find(m => m.id === primaryLeaderId) || currentUser;
    const newItem: LineupSongItem = {
      id: `ls-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      song_id: song.id,
      title: song.title,
      artist: song.artist,
      category: (song.category || 'JOYFUL').toUpperCase(),
      original_key: song.original_key,
      selected_key: defaultVocalKey,
      assigned_vocalist_id: primaryLeaderId,
      assigned_vocalist_name: primaryLeader.name,
      youtube_url: song.youtube_url,
      order: lineupSongs.length + 1
    };
    const updatedSongs = [...lineupSongs, newItem];
    setLineupSongs(updatedSongs);
    setIsSongPickerOpen(false);

    // Persist immediately so addition survives polling, refresh & navigation
    const saved = getWorkingLineup(updatedSongs);
    saveLineup(saved, false);
  };

  // Reorder songs up or down
  const moveSong = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= lineupSongs.length) return;
    const reordered = [...lineupSongs];
    const temp = reordered[index];
    reordered[index] = reordered[targetIndex];
    reordered[targetIndex] = temp;
    const updatedSongs = reordered.map((item, idx) => ({ ...item, order: idx + 1 }));
    setLineupSongs(updatedSongs);

    // Persist immediately
    const saved = getWorkingLineup(updatedSongs);
    saveLineup(saved, false);
  };

  // Remove song
  const removeSong = (id: string) => {
    const filtered = lineupSongs.filter(s => s.id !== id);
    const updatedSongs = filtered.map((item, idx) => ({ ...item, order: idx + 1 }));
    setLineupSongs(updatedSongs);

    // Persist immediately so deletion survives polling, refresh & navigation
    const saved = getWorkingLineup(updatedSongs);
    saveLineup(saved, false);
  };

  // Update song item fields (title, key, category, vocalist, transition notes, youtube)
  const updateSongItem = (id: string, updates: Partial<LineupSongItem>) => {
    const updatedSongs = lineupSongs.map(s => s.id === id ? { ...s, ...updates } : s);
    setLineupSongs(updatedSongs);

    // Persist immediately
    const saved = getWorkingLineup(updatedSongs);
    saveLineup(saved, false);
  };

  // Toggle vocalist selection
  const toggleVocalist = (id: string) => {
    let nextVocalistIds: string[];
    if (activeVocalistIds.includes(id)) {
      nextVocalistIds = activeVocalistIds.filter(vId => vId !== id);
    } else {
      nextVocalistIds = [...activeVocalistIds, id];
    }
    setSelectedVocalistIds(nextVocalistIds);

    const updatedVocalists = members
      .filter(m => nextVocalistIds.includes(m.id))
      .map(m => ({
        id: m.id,
        name: m.name,
        role: m.role_title,
        vocal_range: m.vocal_range,
        avatar: m.avatar
      }));

    const saved = getWorkingLineup(lineupSongs, { assigned_vocalists: updatedVocalists });
    saveLineup(saved, false);
  };

  // Toggle worship leader selection (maximum 3)
  const toggleLeader = (id: string) => {
    let nextLeaderIds: string[];
    if (activeLeaderIds.includes(id)) {
      nextLeaderIds = activeLeaderIds.filter(lId => lId !== id);
    } else {
      if (activeLeaderIds.length >= 3) {
        // Enforce maximum 3 worship leaders
        return;
      }
      nextLeaderIds = [...activeLeaderIds, id];
    }
    setSelectedLeaderIds(nextLeaderIds);

    const worshipLeadersData = nextLeaderIds
      .map(lId => members.find(m => m.id === lId))
      .filter((m): m is NonNullable<typeof m> => Boolean(m))
      .slice(0, 3)
      .map(m => ({
        id: m.id,
        name: m.name,
        role: m.role_title,
        avatar: m.avatar
      }));

    const formattedName = formatLeaderNames(nextLeaderIds);

    const saved = getWorkingLineup(lineupSongs, {
      worship_leader_id: nextLeaderIds[0] || '',
      worship_leader_name: formattedName,
      worship_leaders: worshipLeadersData
    });
    saveLineup(saved, false);
  };

  // Auto-save on blur
  const handleBlurSave = () => {
    const saved = getWorkingLineup(lineupSongs);
    saveLineup(saved, false);
  };

  // Handle Back
  const handleBack = () => {
    const saved = getWorkingLineup(lineupSongs);
    saveLineup(saved, false);
    onBack();
  };

  // Save Draft or Publish
  const handleSave = (newStatus: 'draft' | 'published') => {
    if (newStatus === 'published' && activeLeaderIds.length === 0) {
      alert('Please select at least 1 Worship Leader before publishing.');
      return;
    }
    const savedLineup = getWorkingLineup(lineupSongs, { status: newStatus });
    saveLineup(savedLineup, newStatus === 'published');
    setStatus(newStatus);
    alert(newStatus === 'published' ? 'Lineup published to the team successfully!' : 'Lineup draft saved successfully!');
  };

  // BGJC AI: Generate & Apply Lineup
  const handleGenerateAiLineup = async (promptOverride?: string) => {
    const query = (promptOverride ?? aiPrompt).trim();
    if (!query) {
      setAiError('Type what kind of service lineup you want BGJC AI to build (or tap a preset below).');
      return;
    }
    if (promptOverride) setAiPrompt(promptOverride);
    setAiError(null);
    setAiAppliedBanner(null);
    setAiLoading(true);
    try {
      const plan = await generateAiLineupSuggestion({
        prompt: query,
        songs,
        members,
        lineups,
        currentLeaderIds: activeLeaderIds,
        currentUser
      });
      if (plan.songs.length === 0) {
        setAiError(plan.summary);
        setAiSuggestion(null);
      } else {
        setAiSuggestion(plan);
      }
    } catch {
      setAiError('Something went wrong generating the lineup. Please try again.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleApplyAiSuggestion = (mode: 'replace' | 'append_songs') => {
    if (!aiSuggestion || aiSuggestion.songs.length === 0) return;

    const validAiLeaderIds = aiSuggestion.suggestedLeaders
      .map((l) => l.id)
      .filter((id) => validMemberIds.has(id))
      .slice(0, 3);

    const nextLeaderIds =
      mode === 'replace' && validAiLeaderIds.length > 0 ? validAiLeaderIds : activeLeaderIds;
    const primaryLeader = members.find((m) => m.id === nextLeaderIds[0]) || leader;

    if (mode === 'replace') {
      const nextTitle = aiSuggestion.suggestedTitle || title;
      const nextTheme = aiSuggestion.suggestedTheme || theme;
      const nextNotes = aiSuggestion.suggestedNotes || notes;

      const mergedVocalistIds = Array.from(
        new Set([
          ...activeVocalistIds,
          ...nextLeaderIds.filter((id) => {
            const m = members.find((mem) => mem.id === id);
            return m && m.vocal_range !== 'Instrumentalist';
          })
        ])
      );

      const newItems = suggestionToLineupItems(aiSuggestion.songs, 1, primaryLeader);
      setTitle(nextTitle);
      setTheme(nextTheme);
      setNotes(nextNotes);
      setSelectedLeaderIds(nextLeaderIds);
      setSelectedVocalistIds(mergedVocalistIds);
      setLineupSongs(newItems);

      const leadersData = nextLeaderIds
        .map((id) => members.find((m) => m.id === id))
        .filter((m): m is TeamMember => Boolean(m))
        .map((m) => ({ id: m.id, name: m.name, role: m.role_title, avatar: m.avatar }));

      const vocalistsData = members
        .filter((m) => mergedVocalistIds.includes(m.id))
        .map((m) => ({
          id: m.id,
          name: m.name,
          role: m.role_title,
          vocal_range: m.vocal_range,
          avatar: m.avatar
        }));

      saveLineup(
        getWorkingLineup(newItems, {
          title: nextTitle,
          theme: nextTheme || undefined,
          notes: nextNotes || undefined,
          worship_leader_id: nextLeaderIds[0] || '',
          worship_leader_name: formatLeaderNames(nextLeaderIds),
          worship_leaders: leadersData,
          assigned_vocalists: vocalistsData
        }),
        false
      );
      setAiAppliedBanner(`Applied ${newItems.length} songs & lineup details from BGJC AI.`);
    } else {
      const existingSongIds = new Set(lineupSongs.map((s) => s.song_id));
      const filteredSuggestions = aiSuggestion.songs.filter((s) => !existingSongIds.has(s.song.id));
      const toAdd = filteredSuggestions.length > 0 ? filteredSuggestions : aiSuggestion.songs;
      const addedItems = suggestionToLineupItems(toAdd, lineupSongs.length + 1, primaryLeader);
      const combined = [...lineupSongs, ...addedItems].map((s, idx) => ({ ...s, order: idx + 1 }));
      setLineupSongs(combined);
      saveLineup(getWorkingLineup(combined), false);
      setAiAppliedBanner(`Added ${addedItems.length} BGJC AI songs to your current setlist.`);
    }

    setAiSuggestion(null);
  };

  return (
    <div className="space-y-5 pb-20 md:pb-8 max-w-3xl mx-auto text-[#FFF5E6]">
      {/* Top Header Row with Circle Back Button & Utility Actions */}
      <div className="flex items-center justify-between">
        <button
          onClick={handleBack}
          className="w-10 h-10 rounded-full bg-[#211C17] border border-[#393027] shadow-soft flex items-center justify-center text-[#FFF5E6] hover:bg-[#29231C] active:scale-95 transition-all shrink-0 cursor-pointer"
          title="Back to Lineups"
        >
          <ArrowLeft className="w-4 h-4 stroke-[2.2]" />
        </button>

        {/* Existing Lineup Utility Icons */}
        <div className="flex items-center gap-1.5">
          {existingLineup && (
            <>
              <button
                type="button"
                onClick={() => setIsHistoryOpen(true)}
                className="p-2 rounded-full bg-[#211C17] hover:bg-[#29231C] text-[#B8ADA0] hover:text-[#FFF5E6] border border-[#393027] shadow-2xs active:scale-95 transition-all cursor-pointer"
                title="View Change History"
              >
                <History className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsPrintOpen(true)}
                className="p-2 rounded-full bg-[#211C17] hover:bg-[#29231C] text-[#B8ADA0] hover:text-[#FFF5E6] border border-[#393027] shadow-2xs active:scale-95 transition-all cursor-pointer"
                title="Print Setlist"
              >
                <Printer className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const dup = duplicateLineup(existingLineup.id);
                  alert(`Lineup duplicated as "${dup.title}"`);
                }}
                className="p-2 rounded-full bg-[#211C17] hover:bg-[#29231C] text-[#B8ADA0] hover:text-[#FFF5E6] border border-[#393027] shadow-2xs active:scale-95 transition-all cursor-pointer"
                title="Duplicate Lineup"
              >
                <Copy className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(`Delete lineup "${existingLineup.title}"?`)) {
                    deleteLineup(existingLineup.id);
                    onBack();
                  }
                }}
                className="p-2 rounded-full bg-[#211C17] hover:bg-[#E57373]/15 text-[#B8ADA0] hover:text-[#E57373] border border-[#393027] shadow-2xs active:scale-95 transition-all cursor-pointer"
                title="Delete Entire Lineup"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Center Sacred Cross, Lineups Title & Italic Subtitle */}
      <div className="text-center space-y-0.5 pt-1 pb-2">
        <div className="flex items-center justify-center gap-3">
          <span className="w-10 h-[1px] bg-gradient-to-r from-transparent to-[#E5AF45]/60" />
          <span className="text-[#E5AF45] text-xl font-serif leading-none select-none">†</span>
          <span className="w-10 h-[1px] bg-gradient-to-l from-transparent to-[#E5AF45]/60" />
        </div>
        <h1 className="text-3xl sm:text-4xl font-serif text-[#FFF5E6] tracking-tight">
          Lineups
        </h1>
        <p className="font-serif italic text-xs sm:text-sm text-[#B8ADA0] tracking-wide">
          Plan. Worship. Serve.
        </p>
      </div>

      {/* BGJC AI Lineup Suggester Assistant */}
      <div className="rounded-3xl border border-[#E5AF45]/40 bg-gradient-to-br from-[#211C17] via-[#181510] to-[#14110D] shadow-[0_4px_20px_rgba(229,175,69,0.08)] overflow-hidden transition-all">
        <button
          type="button"
          onClick={() => setIsAiOpen((prev) => !prev)}
          className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#29231C]/60 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-[#FFC85C] to-[#D69F35] text-[#100E0B] flex items-center justify-center shrink-0 shadow-sm">
              <Wand2 className="w-4 h-4 stroke-[2.4]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs sm:text-sm font-black text-[#FFF5E6] tracking-tight">
                  BGJC AI Lineup Builder
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#E5AF45]/15 text-[#E5AF45] border border-[#E5AF45]/30">
                  Prompt to Create
                </span>
              </div>
              <p className="text-[11px] text-[#B8ADA0] truncate mt-0.5">
                Describe your theme, leaders, or song count & let AI build the setlist
              </p>
            </div>
          </div>
          {isAiOpen ? (
            <ChevronUp className="w-4 h-4 text-[#E5AF45] shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#E5AF45] shrink-0" />
          )}
        </button>

        {isAiOpen && (
          <div className="px-4 pb-4 pt-1 border-t border-[#393027]/70 space-y-3">
            {/* Prompt Input */}
            <div>
              <label className="text-[11px] font-bold text-[#B8ADA0] uppercase tracking-wider block mb-1.5">
                Tell BGJC AI what lineup to create
              </label>
              <textarea
                rows={2}
                value={aiPrompt}
                onChange={(e) => {
                  setAiPrompt(e.target.value);
                  if (aiError) setAiError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                    e.preventDefault();
                    handleGenerateAiLineup();
                  }
                }}
                placeholder="e.g. Create a Sunday Thanksgiving lineup, 4 songs, lead by Vhem and Anjelo, avoid recently sung songs"
                className="w-full text-xs p-3 rounded-2xl border border-[#393027] bg-[#100E0B] text-[#FFF5E6] placeholder:text-[#B8ADA0]/50 focus:outline-none focus:border-[#E5AF45] resize-none"
              />
            </div>

            {/* Quick Prompt Presets */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {[
                'Sunday 4-song balanced set, fresh songs',
                'Thanksgiving & Praise Sunday, 4 songs',
                'Solemn Prayer & Surrender worship set'
              ].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleGenerateAiLineup(preset)}
                  disabled={aiLoading}
                  className="text-[10px] font-semibold px-2.5 py-1 rounded-full bg-[#29231C] hover:bg-[#393027] text-[#E5AF45] border border-[#E5AF45]/30 transition-colors cursor-pointer disabled:opacity-50"
                >
                  + {preset}
                </button>
              ))}
            </div>

            {/* Generate Trigger */}
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[10px] text-[#B8ADA0]">
                Uses your Song Library, Vocal Keys & Service History
              </span>
              <button
                type="button"
                onClick={() => handleGenerateAiLineup()}
                disabled={aiLoading}
                className="px-4 py-2 rounded-full bg-gradient-to-r from-[#FFC85C] to-[#E5AF45] hover:from-[#FFD57E] hover:to-[#E5AF45] text-[#100E0B] text-xs font-black flex items-center gap-1.5 shadow-sm active:scale-95 transition-all cursor-pointer disabled:opacity-60"
              >
                {aiLoading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Building Setlist...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Generate Lineup</span>
                  </>
                )}
              </button>
            </div>

            {/* Inline Status / Error Feedback */}
            {aiError && (
              <div className="text-xs text-[#E57373] bg-[#E57373]/10 border border-[#E57373]/30 rounded-2xl px-3 py-2">
                {aiError}
              </div>
            )}

            {aiAppliedBanner && (
              <div className="text-xs text-[#81C784] bg-[#81C784]/10 border border-[#81C784]/30 rounded-2xl px-3 py-2 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{aiAppliedBanner}</span>
              </div>
            )}

            {/* AI Preview Card */}
            {aiSuggestion && (
              <div className="rounded-2xl border border-[#E5AF45]/50 bg-[#100E0B] p-3.5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-black text-[#FFF5E6]">
                        {aiSuggestion.suggestedTitle}
                      </span>
                      <span className="text-[9px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#29231C] text-[#E5AF45] border border-[#E5AF45]/30">
                        {aiSuggestion.engine === 'gemini' ? 'BGJC AI • Gemini' : 'BGJC AI Smart Match'}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#B8ADA0] mt-0.5">
                      {aiSuggestion.summary}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleGenerateAiLineup()}
                    className="p-1.5 rounded-full text-[#B8ADA0] hover:text-[#E5AF45] hover:bg-[#211C17] transition-colors cursor-pointer"
                    title="Regenerate"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Suggested Song List */}
                <div className="space-y-1.5">
                  {aiSuggestion.songs.map((item, idx) => (
                    <div
                      key={`${item.song.id}-${idx}`}
                      className="rounded-xl bg-[#181510] border border-[#393027] px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[10px] font-black text-[#E5AF45]">#{idx + 1}</span>
                          <span className="text-xs font-bold text-[#FFF5E6] truncate">
                            {item.song.title}
                          </span>
                          <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#211C17] text-[#B8ADA0] border border-[#393027]">
                            {item.category}
                          </span>
                        </div>
                        <p className="text-[10px] text-[#B8ADA0] mt-0.5 truncate">
                          {item.assigned_leader ? `Lead: ${item.assigned_leader.name} • ` : ''}
                          {item.reason}
                        </p>
                      </div>
                      <span className="text-[11px] font-black text-[#E5AF45] px-2 py-1 rounded-lg bg-[#100E0B] border border-[#E5AF45]/40 shrink-0">
                        Key {item.selected_key}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Apply Actions */}
                <div className="flex items-center justify-end gap-2 pt-1 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setAiSuggestion(null)}
                    className="px-3 py-1.5 rounded-full text-[11px] font-bold text-[#B8ADA0] hover:text-[#FFF5E6] hover:bg-[#211C17] transition-colors cursor-pointer"
                  >
                    Dismiss
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyAiSuggestion('append_songs')}
                    className="px-3.5 py-1.5 rounded-full text-[11px] font-bold bg-[#211C17] hover:bg-[#29231C] text-[#FFF5E6] border border-[#393027] transition-colors cursor-pointer"
                  >
                    + Add Songs Only
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyAiSuggestion('replace')}
                    className="px-4 py-1.5 rounded-full text-[11px] font-black bg-[#E5AF45] hover:bg-[#FFC85C] text-[#100E0B] shadow-sm transition-colors cursor-pointer"
                  >
                    Apply Full Lineup
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Organized 3-Step Form Cards */}
      <div className="space-y-4">
        {/* STEP 1: Service Details & Schedule */}
        <section className="bg-[#181510] rounded-3xl p-4 sm:p-5 border border-[#393027] shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#393027]/70">
            <div className="flex items-center gap-2.5">
              <span className="w-6 h-6 rounded-full bg-[#E5AF45]/15 border border-[#E5AF45]/40 text-[#E5AF45] text-xs font-black flex items-center justify-center shrink-0">
                1
              </span>
              <div>
                <h2 className="text-xs sm:text-sm font-bold text-[#FFF5E6] leading-tight">
                  Service Details & Schedule
                </h2>
                <p className="text-[10.5px] text-[#B8ADA0]">
                  Set the service title, date, time, and worship theme
                </p>
              </div>
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#E5AF45]/80 px-2 py-0.5 rounded-full bg-[#211C17] border border-[#393027]">
              Required
            </span>
          </div>

          {/* Service Title */}
          <div>
            <label className="text-[11px] font-bold text-[#B8ADA0] uppercase tracking-wider flex items-center gap-1.5 mb-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#E5AF45]" />
              <span>Service Title *</span>
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={handleBlurSave}
              placeholder="e.g. Sunday Worship Service"
              className="w-full text-xs font-bold px-4 py-3 rounded-2xl border border-[#393027] bg-[#211C17] text-[#FFF5E6] shadow-2xs placeholder:text-[#B8ADA0]/50 focus:outline-none focus:ring-2 focus:ring-[#E5AF45]/20 focus:border-[#E5AF45]"
            />
          </div>

          {/* Service Date & Time */}
          <div>
            <label className="text-[11px] font-bold text-[#B8ADA0] uppercase tracking-wider flex items-center gap-1.5 mb-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#E5AF45]" />
              <span>Service Date & Time *</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="bg-[#211C17] rounded-2xl border border-[#393027] flex items-center gap-2 px-3.5 py-2.5 relative shadow-2xs focus-within:border-[#E5AF45]">
                <Calendar className="w-4 h-4 text-[#B8ADA0] shrink-0" />
                <input
                  type="date"
                  required
                  value={serviceDate}
                  onChange={(e) => {
                    setServiceDate(e.target.value);
                    const saved = getWorkingLineup(lineupSongs, { service_date: e.target.value });
                    saveLineup(saved, false);
                  }}
                  className="w-full text-xs font-semibold text-[#FFF5E6] bg-transparent focus:outline-none cursor-pointer"
                  style={{ WebkitAppearance: 'none' }}
                />
              </div>

              <TimePicker
                value={serviceTime}
                onChange={(newTime) => {
                  setServiceTime(newTime);
                  const saved = getWorkingLineup(lineupSongs, { service_time: newTime });
                  saveLineup(saved, false);
                }}
                required
                suggestions={['7:00 AM', '8:00 AM', '8:30 AM', '9:00 AM', '9:30 AM', '10:00 AM', '10:30 AM', '1:00 PM', '2:00 PM', '4:00 PM', '5:00 PM', '6:00 PM']}
                placeholder="Select service time"
              />
            </div>
          </div>

          {/* Sermon / Worship Theme */}
          <div>
            <label className="text-[11px] font-bold text-[#B8ADA0] uppercase tracking-wider flex items-center gap-1.5 mb-1.5">
              <Music className="w-3.5 h-3.5 text-[#E5AF45]" />
              <span>Sermon / Worship Theme <span className="text-[#B8ADA0]/60 font-medium normal-case">(Optional)</span></span>
            </label>
            <input
              type="text"
              value={theme}
              onChange={(e) => setTheme(e.target.value)}
              onBlur={handleBlurSave}
              placeholder="e.g. Unwavering Faithfulness of God"
              className="w-full text-xs font-medium px-4 py-3 rounded-2xl border border-[#393027] bg-[#211C17] text-[#FFF5E6] shadow-2xs placeholder:text-[#B8ADA0]/50 focus:outline-none focus:ring-2 focus:ring-[#E5AF45]/20 focus:border-[#E5AF45]"
            />
          </div>
        </section>

        {/* STEP 2: Worship Team & Instructions */}
        <section className="bg-[#181510] rounded-3xl p-4 sm:p-5 border border-[#393027] shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#393027]/70">
            <div className="flex items-center gap-2.5">
              <span className="w-6 h-6 rounded-full bg-[#E5AF45]/15 border border-[#E5AF45]/40 text-[#E5AF45] text-xs font-black flex items-center justify-center shrink-0">
                2
              </span>
              <div>
                <h2 className="text-xs sm:text-sm font-bold text-[#FFF5E6] leading-tight">
                  Worship Team & Notes
                </h2>
                <p className="text-[10.5px] text-[#B8ADA0]">
                  Pick up to 3 worship leaders, assigned vocalists, and call-time reminders
                </p>
              </div>
            </div>
            <span className="text-[10px] font-bold text-[#E5AF45] px-2.5 py-0.5 rounded-full bg-[#211C17] border border-[#E5AF45]/30 shrink-0">
              {activeLeaderIds.length}/3 Leaders
            </span>
          </div>

          {/* Worship Leaders (Max 3) */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-[11px] font-bold text-[#B8ADA0] uppercase tracking-wider flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#E5AF45]" />
                <span>Worship Leaders * <span className="text-[#E5AF45] normal-case">({activeLeaderIds.length}/3 selected)</span></span>
              </label>
              <span className="text-[10px] text-[#B8ADA0] font-medium">
                {activeLeaderIds.length >= 3 ? 'Max 3 reached' : 'Tap to select'}
              </span>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {members.map((m) => {
                const isSelected = activeLeaderIds.includes(m.id);
                const isMaxReached = activeLeaderIds.length >= 3 && !isSelected;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => toggleLeader(m.id)}
                    disabled={isMaxReached}
                    className={`py-2 px-3 rounded-2xl text-xs font-semibold transition-all flex items-center gap-2 border cursor-pointer ${
                      isSelected
                        ? 'bg-[#E5AF45] text-[#100E0B] border-[#E5AF45] shadow-sm ring-1 ring-[#E5AF45]/30 font-bold'
                        : isMaxReached
                        ? 'bg-[#211C17]/60 text-[#B8ADA0]/40 border-[#393027]/40 cursor-not-allowed opacity-50'
                        : 'bg-[#211C17] text-[#FFF5E6]/90 hover:text-[#FFF5E6] hover:bg-[#29231C] hover:border-[#E5AF45]/40 border-[#393027] shadow-2xs'
                    } active:scale-95`}
                    title={isMaxReached ? 'Maximum 3 worship leaders allowed' : undefined}
                  >
                    <span
                      className={`w-3.5 h-3.5 rounded-full flex items-center justify-center transition-all shrink-0 ${
                        isSelected
                          ? 'bg-[#100E0B] border border-[#100E0B] text-[#E5AF45]'
                          : 'border border-[#B8ADA0]/50 bg-transparent'
                      }`}
                    >
                      {isSelected && <Check className="w-2.5 h-2.5 stroke-[3] text-[#E5AF45]" />}
                    </span>
                    <span>{m.name}</span>
                    <span className={`text-[10px] ${isSelected ? 'text-[#100E0B]/75' : 'text-[#B8ADA0]'}`}>
                      • {m.role_title}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Assigned Vocalists */}
          <div className="pt-3 border-t border-[#393027]/60">
            <div className="flex items-center justify-between mb-2">
              <label className="text-[11px] font-bold text-[#B8ADA0] uppercase tracking-wider flex items-center gap-1.5">
                <Mic className="w-3.5 h-3.5 text-[#E5AF45]" />
                <span>Assigned Vocalists <span className="text-[#E5AF45] normal-case">({activeVocalistIds.length} selected)</span></span>
              </label>
              <span className="text-[10px] text-[#B8ADA0] font-medium">
                Tap to select / unselect
              </span>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {members.filter(m => m.vocal_range !== 'Instrumentalist').map((v) => {
                const isSelected = activeVocalistIds.includes(v.id);
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => toggleVocalist(v.id)}
                    className={`py-2 px-3 rounded-2xl text-xs font-semibold transition-all flex items-center gap-2 border cursor-pointer ${
                      isSelected
                        ? 'bg-[#E5AF45] text-[#100E0B] border-[#E5AF45] shadow-sm ring-1 ring-[#E5AF45]/30 font-bold'
                        : 'bg-[#211C17] text-[#FFF5E6]/90 hover:text-[#FFF5E6] hover:bg-[#29231C] hover:border-[#E5AF45]/40 border-[#393027]'
                    } active:scale-95`}
                  >
                    <span
                      className={`w-3.5 h-3.5 rounded-full flex items-center justify-center transition-all shrink-0 ${
                        isSelected
                          ? 'bg-[#100E0B] border border-[#100E0B] text-[#E5AF45]'
                          : 'border border-[#B8ADA0]/50 bg-transparent'
                      }`}
                    >
                      {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-[#E5AF45]" />}
                    </span>
                    <span>{v.name}</span>
                    <span className={`text-[10px] ${isSelected ? 'text-[#100E0B]/75' : 'text-[#B8ADA0]'}`}>
                      • {v.vocal_range}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* General Team Instructions & Preparation Notes */}
          <div className="pt-3 border-t border-[#393027]/60">
            <label className="text-[11px] font-bold text-[#B8ADA0] uppercase tracking-wider flex items-center gap-1.5 mb-1.5">
              <FileText className="w-3.5 h-3.5 text-[#E5AF45]" />
              <span>Team Instructions & Prep Notes <span className="text-[#B8ADA0]/60 font-medium normal-case">(Optional)</span></span>
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              onBlur={handleBlurSave}
              placeholder="e.g. Call time 8:00 AM sharp. Vocalists review bridge."
              className="w-full text-xs font-medium px-4 py-3 rounded-2xl border border-[#393027] bg-[#211C17] text-[#FFF5E6] shadow-2xs placeholder:text-[#B8ADA0]/50 focus:outline-none focus:ring-2 focus:ring-[#E5AF45]/20 focus:border-[#E5AF45]"
            />
          </div>
        </section>

        {/* STEP 3: Order of Songs Setlist */}
        <section className="bg-[#181510] rounded-3xl p-4 sm:p-5 border border-[#393027] shadow-sm space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#393027]/70">
            <div className="flex items-center gap-2.5">
              <span className="w-6 h-6 rounded-full bg-[#E5AF45]/15 border border-[#E5AF45]/40 text-[#E5AF45] text-xs font-black flex items-center justify-center shrink-0">
                3
              </span>
              <div>
                <h2 className="text-xs sm:text-sm font-bold text-[#FFF5E6] leading-tight">
                  Order of Songs ({lineupSongs.length})
                </h2>
                <p className="text-[10.5px] text-[#B8ADA0]">
                  Add songs from your library or create a new song inline
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setIsSongPickerOpen(true)}
                className="bg-gradient-to-r from-[#E5AF45] to-[#D69F35] hover:from-[#FFC85C] hover:to-[#E5AF45] text-[#100E0B] rounded-full px-4 py-2 text-xs font-black flex items-center gap-1.5 shadow-[0_2px_12px_rgba(229,175,69,0.25)] active:scale-95 transition-all cursor-pointer"
              >
                <Music2 className="w-3.5 h-3.5" />
                <span>Select from Library</span>
              </button>

              <button
                type="button"
                onClick={() => setIsInlineSongCreateOpen(true)}
                className="bg-[#211C17] hover:bg-[#29231C] text-[#E5AF45] border border-[#E5AF45]/40 rounded-full px-3.5 py-2 text-xs font-bold flex items-center gap-1 active:scale-95 transition-all cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Song Inline</span>
              </button>
            </div>
          </div>

          {/* Empty State or Songs List */}
          {lineupSongs.length === 0 ? (
            <div className="rounded-2xl border-2 border-dashed border-[#393027] bg-[#211C17]/50 p-7 sm:p-9 text-center space-y-1.5">
              <Music2 className="w-7 h-7 text-[#E5AF45]/70 mx-auto mb-1.5" />
              <p className="font-bold text-xs text-[#FFF5E6]">Your lineup currently has no songs</p>
              <p className="text-[11px] text-[#B8ADA0]">
                Use "Select from Library" or "Create Song Inline" above, or ask BGJC AI to generate a setlist.
              </p>
            </div>
          ) : (
          <div className="space-y-3">
            {lineupSongs.map((item, index) => {
              const originalSong = songs.find(s => s.id === item.song_id);
              const isExpanded = expandedSongId === item.id;

              return (
                <div
                  key={item.id}
                  className="rounded-2xl border border-[#393027] bg-[#181510] hover:border-[#E5AF45]/50 transition-colors p-3.5 sm:p-4 space-y-3 shadow-sm"
                >
                  {/* Song Row Main Bar - Responsive & Non-overlapping */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    {/* Song Details (Order, Move, Title, Category, Artist) */}
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      {/* Order and Move Controls */}
                      <div className="flex items-center gap-1 shrink-0">
                        <div className="flex flex-col gap-0.5">
                          <button
                            type="button"
                            onClick={() => moveSong(index, 'up')}
                            disabled={index === 0}
                            className="p-1 rounded hover:bg-[#29231C] text-[#B8ADA0] hover:text-[#FFF5E6] disabled:opacity-20 disabled:pointer-events-none"
                            title="Move Up"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveSong(index, 'down')}
                            disabled={index === lineupSongs.length - 1}
                            className="p-1 rounded hover:bg-[#29231C] text-[#B8ADA0] hover:text-[#FFF5E6] disabled:opacity-20 disabled:pointer-events-none"
                            title="Move Down"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                        </div>
                        <span className="w-6 h-6 rounded-full bg-[#100E0B] border border-[#E5AF45]/60 text-[#E5AF45] flex items-center justify-center font-bold text-xs shrink-0 shadow-sm">
                          {item.order}
                        </span>
                      </div>

                      {/* Title, Category Select & Key */}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="text-xs sm:text-sm font-bold text-[#FFF5E6] leading-snug">
                            {item.title}
                          </h4>
                          {/* Inline Category Select */}
                          <select
                            value={item.category}
                            onChange={(e) => updateSongItem(item.id, { category: e.target.value })}
                            className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-[#29231C] text-[#E5AF45] border border-[#393027] focus:border-[#E5AF45] focus:outline-none cursor-pointer shrink-0"
                          >
                            {CATEGORIES.map(c => (
                              <option key={c} value={c} className="bg-[#211C17] text-[#FFF5E6]">{c}</option>
                            ))}
                          </select>
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] flex-wrap mt-0.5">
                          <span className="text-[#E5AF45] font-bold">
                            Lead: <span className="text-[#FFF5E6] font-bold">{item.assigned_vocalist_name || formatLeaderNames(activeLeaderIds)}</span>
                          </span>
                          <span className="text-[#393027]">•</span>
                          <span className="text-[#B8ADA0] truncate">{item.artist}</span>
                          <span className="text-[#393027]">•</span>
                          <span className="text-[#B8ADA0] text-[10px]">Orig: <strong className="text-[#E5AF45]">{item.original_key}</strong></span>
                        </div>
                      </div>
                    </div>

                    {/* Key, Media & DELETE Actions Bar */}
                    <div className="flex items-center justify-between sm:justify-end gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#393027] shrink-0 flex-wrap">
                      {/* Selected Key Dropdown */}
                      <div className="flex items-center gap-1 bg-[#100E0B] px-2.5 py-1.5 rounded-xl border border-[#E5AF45]/50 shadow-sm">
                        <span className="text-[10px] font-bold text-[#B8ADA0]">Key:</span>
                        <select
                          value={item.selected_key}
                          onChange={(e) => updateSongItem(item.id, { selected_key: e.target.value })}
                          className="text-xs font-black text-[#E5AF45] bg-transparent focus:outline-none cursor-pointer"
                        >
                          {KEYS.map(k => (
                            <option key={k} value={k} className="bg-[#211C17] text-[#E5AF45]">{k}</option>
                          ))}
                        </select>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {/* Play Video Reference */}
                        {item.youtube_url && (
                          <button
                            type="button"
                            onClick={() => playVideo(item.title, item.youtube_url!)}
                            className="p-1.5 sm:px-2.5 sm:py-1 rounded-xl bg-red-950/40 border border-red-800/40 hover:bg-red-600 text-red-400 hover:text-white text-[11px] font-bold transition-colors flex items-center gap-1"
                            title="Play YouTube Video"
                          >
                            <Play className="w-3 h-3 fill-current" />
                            <span className="hidden sm:inline text-[10px]">Video</span>
                          </button>
                        )}

                        {/* View Chords */}
                        {originalSong && (
                          <button
                            type="button"
                            onClick={() => openChords(originalSong)}
                            className="p-1.5 sm:px-2.5 sm:py-1 rounded-xl bg-[#29231C] border border-[#393027] hover:bg-[#E5AF45] text-[#FFF5E6] hover:text-[#100E0B] text-[11px] font-bold transition-colors shadow-sm flex items-center gap-1"
                            title="Open Chords & Lyrics"
                          >
                            <FileMusic className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline text-[10px]">Chords</span>
                          </button>
                        )}

                        {/* Toggle Details button */}
                        <button
                          type="button"
                          onClick={() => setExpandedSongId(isExpanded ? null : item.id)}
                          className="p-1.5 rounded-xl hover:bg-[#29231C] text-[#B8ADA0] border border-[#393027] bg-[#211C17]"
                          title="Toggle Details & Notes"
                        >
                          {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        </button>

                        {/* PROMINENT DELETE BUTTON FOR EVERY SONG */}
                        <button
                          type="button"
                          onClick={() => removeSong(item.id)}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-red-950/30 hover:bg-[#E57373] text-[#E57373] hover:text-[#100E0B] border border-[#E57373]/30 text-xs font-bold transition-all shadow-sm active:scale-95 shrink-0"
                          title="Remove this song from lineup"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span className="text-[11px]">Delete</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Expanded Section: Vocalist Assignment, YouTube URL & Transition Notes */}
                  {isExpanded && (
                    <div className="pt-3 border-t border-[#393027] grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs animate-slide-up">
                      <div>
                        <label className="text-[10px] font-bold text-[#B8ADA0] uppercase tracking-wider block mb-1">
                          Song Title:
                        </label>
                        <input
                          type="text"
                          value={item.title}
                          onChange={(e) => updateSongItem(item.id, { title: e.target.value })}
                          placeholder="Song Title"
                          className="w-full text-xs p-2 rounded-xl border border-[#393027] bg-[#211C17] text-[#FFF5E6] focus:border-[#E5AF45] focus:outline-none font-bold"
                        />
                      </div>

                      <div>
                        <label className="text-[10px] font-bold text-[#B8ADA0] uppercase tracking-wider block mb-1">
                          Video Reference Link:
                        </label>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="url"
                            value={item.youtube_url || ''}
                            onChange={(e) => updateSongItem(item.id, { youtube_url: e.target.value })}
                            placeholder="https://www.youtube.com/watch?v=..."
                            className="w-full text-xs p-2 rounded-xl border border-[#393027] bg-[#211C17] text-[#FFF5E6] focus:border-[#E5AF45] focus:outline-none"
                          />
                          {item.youtube_url && (
                            <button
                              type="button"
                              onClick={() => playVideo(item.title, item.youtube_url!)}
                              className="p-2 rounded-xl bg-red-600 text-white shrink-0 hover:bg-red-700 transition-colors"
                              title="Test Play Video"
                            >
                              <Play className="w-3.5 h-3.5 fill-current" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div>
                        <label className="text-[10px] font-bold text-[#B8ADA0] uppercase tracking-wider block mb-1">
                          Assigned Lead Singer for this Song:
                        </label>
                        <select
                          value={item.assigned_vocalist_id || ''}
                          onChange={(e) => {
                            const vId = e.target.value;
                            const vMember = members.find(m => m.id === vId);
                            // If this vocalist has a preset key for this song, pre-select it!
                            const presetKey = originalSong?.vocal_keys?.[vId];
                            updateSongItem(item.id, {
                              assigned_vocalist_id: vId || undefined,
                              assigned_vocalist_name: vMember ? vMember.name : undefined,
                              selected_key: presetKey || item.selected_key
                            });
                          }}
                          className="w-full text-xs p-2 rounded-xl border border-[#393027] bg-[#211C17] text-[#FFF5E6] focus:border-[#E5AF45] focus:outline-none"
                        >
                          <option value="" className="bg-[#211C17] text-[#B8ADA0]">Unassigned</option>
                          {members.filter(m => m.vocal_range !== 'Instrumentalist').map(m => (
                            <option key={m.id} value={m.id} className="bg-[#211C17] text-[#FFF5E6]">
                              {m.name} ({m.vocal_range})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="text-[10px] font-bold text-[#B8ADA0] uppercase tracking-wider block mb-1">
                          Transition / Arrangement Note:
                        </label>
                        <input
                          type="text"
                          value={item.notes || ''}
                          onChange={(e) => updateSongItem(item.id, { notes: e.target.value })}
                          placeholder="e.g. Drums build up, Pastor prayers after chorus 2"
                          className="w-full text-xs p-2 rounded-xl border border-[#393027] bg-[#211C17] text-[#FFF5E6] focus:border-[#E5AF45] focus:outline-none"
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
        </section>
      </div>

      {/* Bottom Action Buttons */}
      <div className="space-y-3 pt-2">
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setIsShareOpen(true)}
            className="py-3 px-4 rounded-full bg-[#211C17] hover:bg-[#29231C] text-[#FFF5E6] border border-[#393027] text-xs font-bold shadow-sm active:scale-[0.98] transition-all flex items-center justify-center gap-2 group"
            title="Share Lineup / Save as Landscape Photo"
          >
            <Share2 className="w-4 h-4 text-[#E5AF45] group-hover:scale-110 transition-transform" />
            <span>Share & Photo</span>
          </button>

          <button
            type="button"
            onClick={() => handleSave('draft')}
            className="py-3 px-4 rounded-full bg-[#211C17] hover:bg-[#29231C] text-[#FFF5E6] text-xs font-bold border border-[#393027] shadow-sm active:scale-[0.98] transition-all flex items-center justify-center gap-2"
          >
            <Save className="w-4 h-4 text-[#B8ADA0]" />
            <span>Save Draft</span>
          </button>
        </div>

        {/* Full-width Champagne Gold Publish Button */}
        <button
          type="button"
          onClick={() => handleSave('published')}
          className="w-full py-3.5 px-6 rounded-full bg-gradient-to-r from-[#E5AF45] to-[#D69F35] hover:from-[#FFC85C] hover:to-[#E5AF45] text-[#100E0B] text-xs font-black flex items-center justify-center gap-2 shadow-[0_4px_18px_rgba(229,175,69,0.3)] hover:shadow-[0_6px_24px_rgba(229,175,69,0.45)] active:scale-[0.99] transition-all group cursor-pointer"
        >
          <Send className="w-4 h-4 stroke-[2.2] group-hover:translate-x-0.5 transition-transform" />
          <span>Publish Lineup</span>
        </button>
      </div>

      {/* Song Picker Modal from Library */}
      {isSongPickerOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 animate-fade-in"
          onClick={() => setIsSongPickerOpen(false)}
        >
          <div
            className="bg-[#211C17] rounded-3xl max-w-lg w-full max-h-[85vh] flex flex-col shadow-2xl border border-[#393027] animate-slide-up overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-[#393027] bg-[#181510] flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#FFF5E6]">Add Song from Library</h3>
              <button
                onClick={() => setIsSongPickerOpen(false)}
                className="p-1 rounded-full text-[#B8ADA0] hover:text-[#FFF5E6]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 border-b border-[#393027] bg-[#211C17]">
              <div className="relative">
                <Search className="w-4 h-4 text-[#B8ADA0] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={songPickerSearch}
                  onChange={(e) => setSongPickerSearch(e.target.value)}
                  placeholder="Search song to add..."
                  className="w-full text-xs pl-9 pr-3 py-2 rounded-xl border border-[#393027] bg-[#181510] text-[#FFF5E6] placeholder:text-[#B8ADA0]/60 focus:border-[#E5AF45] focus:outline-none"
                />
              </div>
            </div>

            <div className="p-3 overflow-y-auto space-y-2 flex-1">
              {songs.length === 0 ? (
                <div className="py-8 px-4 text-center text-xs text-[#B8ADA0] flex flex-col items-center justify-center">
                  <Music2 className="w-8 h-8 text-[#B8ADA0]/40 mb-2" />
                  <p className="font-bold text-[#FFF5E6]">No songs in library yet</p>
                  <p className="text-[11px] text-[#B8ADA0] mt-0.5 mb-3">Create a new song to add directly to this lineup.</p>
                  <button
                    onClick={() => {
                      setIsSongPickerOpen(false);
                      setIsInlineSongCreateOpen(true);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-[#E5AF45] hover:bg-[#FFC85C] text-[#100E0B] font-bold text-xs shadow-sm transition-all"
                  >
                    + Create New Song
                  </button>
                </div>
              ) : (
                songs
                  .filter(s => s.title.toLowerCase().includes(songPickerSearch.toLowerCase()) || s.artist.toLowerCase().includes(songPickerSearch.toLowerCase()))
                  .map(song => (
                    <div
                      key={song.id}
                      onClick={() => handleAddSongFromLibrary(song)}
                      className="p-3 rounded-2xl bg-[#181510] hover:bg-[#29231C] border border-transparent hover:border-[#E5AF45]/40 transition-colors cursor-pointer flex items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <h4 className="font-bold text-[#FFF5E6]">{song.title}</h4>
                        <p className="text-[11px] text-[#B8ADA0]">{song.artist} • {song.category}</p>
                      </div>
                      <span className="font-black text-[#E5AF45] px-2 py-0.5 bg-[#100E0B] rounded-lg border border-[#E5AF45]/50">
                        Key {song.original_key}
                      </span>
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Inline Song Creator Modal (Requirement: Create a new song without leaving the lineup builder!) */}
      {isInlineSongCreateOpen && (
        <SongEditModal
          song={null}
          onClose={() => setIsInlineSongCreateOpen(false)}
          onSave={(newSong) => {
            saveSong(newSong);
            handleAddSongFromLibrary(newSong);
            setIsInlineSongCreateOpen(false);
          }}
        />
      )}

      {/* History Modal */}
      {isHistoryOpen && existingLineup && (
        <LineupHistoryModal
          lineup={existingLineup}
          onClose={() => setIsHistoryOpen(false)}
        />
      )}

      {/* Print Setlist Modal */}
      {isPrintOpen && existingLineup && (
        <LineupPrintModal
          lineup={existingLineup}
          onClose={() => setIsPrintOpen(false)}
        />
      )}

      {/* Share / Save as Photo Modal */}
      {isShareOpen && (
        <LineupShareModal
          lineup={currentWorkingLineup}
          onClose={() => setIsShareOpen(false)}
        />
      )}
    </div>
  );
};
