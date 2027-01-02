import { notify } from '../common/ToastRegion';
import React, { useState, useEffect, useRef } from 'react';
import { Panel, TeamPicker } from './LineupSections';
import {
  Calendar,
  Users,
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
  ChevronDown,
  ChevronUp,
  Share2,
  Send,
  Wand2,
  Loader2,
  RotateCcw,
  ClipboardPaste,
  ExternalLink
} from 'lucide-react';
import { ServiceLineup, LineupSongItem, Song, TeamMember } from '../../types';
import { useWorship } from '../../context/WorshipContext';
import { LineupHistoryModal } from './LineupHistoryModal';
import { formatDisplayTime } from '../../utils/timeFormat';
import { LineupPrintModal } from './LineupPrintModal';
import { LineupShareModal } from './LineupShareModal';
import { SongEditModal } from '../songs/SongEditModal';
import { canSingInLineup } from '../../utils/teamRoles';
import { youtubeThumbnailUrl, youtubeVideoId } from '../../utils/lineupCard';
import { cleanLineupNotes } from '../../utils/lineupPublishing';
import { TimePicker } from '../common/TimePicker';
import {
  BgjcAiLineupSuggestion,
  generateAiLineupSuggestion,
  suggestionToLineupItems
} from '../../services/bgjcAi';
import {
  ParsedLineupResult,
  parseLineupTextWithAi,
  parsedLineupToItemsAndSongs
} from '../../services/lineupImporter';

const KEYS = [
  'C', 'C#', 'Db', 'D', 'D#', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'G#', 'Ab', 'A', 'A#', 'Bb', 'B'
];

const CATEGORIES = ['JOYFUL', 'SOLEMN', 'UPLIFTING', 'FAST PRAISE', 'SLOW WORSHIP', 'HYMNS', 'CALL TO WORSHIP', 'OFFERTORY', 'CLOSING'];

const YouTubePreviewThumb: React.FC<{
  title: string;
  url?: string;
  onPlay: (title: string, watchUrl: string) => void;
  className?: string;
}> = ({ title, url, onPlay, className = 'w-20' }) => {
  const videoId = youtubeVideoId(url);
  const thumbUrl = youtubeThumbnailUrl(url);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [videoId]);

  if (!videoId || !thumbUrl || failed) return null;

  return (
    <button
      type="button"
      onClick={() => onPlay(title, 'https://www.youtube.com/watch?v=' + videoId)}
      aria-label={'Play ' + title + ' on YouTube'}
      title={'Play ' + title + ' on YouTube'}
      className={`${className} aspect-video shrink-0 relative rounded-lg overflow-hidden border border-[#393027] hover:border-[#E5AF45] bg-[#100E0B] group cursor-pointer transition-colors`}
    >
      <img
        src={thumbUrl}
        alt=""
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
      />
      <span className="absolute inset-0 bg-black/25 group-hover:bg-black/15 transition-colors flex items-center justify-center">
        <span className="w-6 h-6 rounded-full bg-[#AE2927]/90 border border-[#FF9B92]/70 flex items-center justify-center shadow-sm">
          <Play className="w-3 h-3 text-white ml-0.5" fill="currentColor" aria-hidden="true" />
        </span>
      </span>
    </button>
  );
};

interface LineupBuilderViewProps {
  lineupId: string | null;
  onBack: () => void;
  onPublished: (lineup: ServiceLineup) => void;
}

export const LineupBuilderView: React.FC<LineupBuilderViewProps> = ({ lineupId, onBack, onPublished }) => {
  const {
    lineups,
    songs,
    members,
    saveLineup: persistLineup,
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
  const [serviceDate, setServiceDate] = useState(() => {
    const now = new Date();
    return existingLineup?.service_date || new Date(now.getTime() - now.getTimezoneOffset()*60000).toISOString().slice(0,10);
  });
  const [serviceTime, setServiceTime] = useState(existingLineup?.service_time || '9:00 AM');
  // Valid member ID set to prevent invisible/ghost IDs (e.g. auth user IDs not in team_members) from inflating counters
  const singers = members.filter(canSingInLineup);
  const validMemberIds = new Set(singers.map(m => m.id));

  // Resolve initial leader IDs strictly against existing team_members
  const resolveLeaderIds = (targetLineup?: ServiceLineup): string[] => {
    if (targetLineup) {
      if (targetLineup.worship_leaders && targetLineup.worship_leaders.length > 0) {
        const valid = targetLineup.worship_leaders
          .map(l => l.id)
          .filter(id => validMemberIds.has(id));
        if (valid.length > 0) return Array.from(new Set(valid)).slice(0, 3);
      }
      // Cloud records retain the primary ID and a formatted list of names.
      const primary = singers.find(m => m.id === targetLineup.worship_leader_id);
      if (targetLineup.worship_leader_name) {
        const nameTokens = targetLineup.worship_leader_name
          .split(/, | & /)
          .map(s => s.trim().toLowerCase())
          .filter(Boolean);
        if (primary && nameTokens[0] !== primary.name.trim().toLowerCase()) return [primary.id];
        const matched = primary ? [primary.id] : [];
        for (const token of nameTokens.slice(primary ? 1 : 0)) {
          const matches = singers.filter(m => m.name.trim().toLowerCase() === token);
          if (matches.length === 1) matched.push(matches[0].id);
        }
        return Array.from(new Set(matched)).slice(0, 3);
      }
      return primary ? [primary.id] : [];
    }

    // New lineup: pre-select currentUser only if they exist in team_members (by ID or exact name)
    if (validMemberIds.has(currentUser.id)) return [currentUser.id];
    const byName = singers.find(m => m.name.trim().toLowerCase() === currentUser.name.trim().toLowerCase());
    return byName ? [byName.id] : [];
  };

  // Helper to format multiple leaders into a readable string in selection order
  const formatLeaderNames = (ids: string[]): string => {
    const list = ids
      .map(id => members.find(m => m.id === id))
      .filter((m): m is NonNullable<typeof m> => Boolean(m));
    if (list.length === 0) return '';
    if (list.length === 1) return list[0].name;
    if (list.length === 2) return `${list[0].name} & ${list[1].name}`;
    return `${list[0].name}, ${list[1].name} & ${list[2].name}`;
  };

  const [selectedLeaderIds, setSelectedLeaderIds] = useState<string[]>(() => resolveLeaderIds(existingLineup));
  // Always derive activeLeaderIds strictly from valid visible members so count always matches selected pills!
  const activeLeaderIds = Array.from(new Set(selectedLeaderIds.filter(id => validMemberIds.has(id)))).slice(0, 3);
  const worshipLeaderId = activeLeaderIds[0];
  const [theme, setTheme] = useState(existingLineup?.theme || '');
  const [notes, setNotes] = useState(cleanLineupNotes(existingLineup?.notes));
  const [status, setStatus] = useState<ServiceLineup['status']>(existingLineup?.status || 'draft');
  const [lineupSongs, setLineupSongs] = useState<LineupSongItem[]>(existingLineup?.songs || []);
  const [selectedVocalistIds, setSelectedVocalistIds] = useState<string[]>(() => {
    if (existingLineup?.assigned_vocalists) {
      return existingLineup.assigned_vocalists.map(v => v.id).filter(id => validMemberIds.has(id));
    }
    return validMemberIds.has(currentUser.id) ? [currentUser.id] : [];
  });
  const activeVocalistIds = selectedVocalistIds.filter(id => validMemberIds.has(id));

  const teamSize = new Set([...activeLeaderIds, ...activeVocalistIds]).size;
  const teamSummary = teamSize + (teamSize === 1 ? ' person' : ' people') + ' · Led by ' + formatLeaderNames(activeLeaderIds);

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
  const [aiTab, setAiTab] = useState<'paste' | 'prompt'>('paste');
  const [pasteText, setPasteText] = useState('');
  const [saveNewSongsToLibrary, setSaveNewSongsToLibrary] = useState(true);
  const [parsedPreview, setParsedPreview] = useState<ParsedLineupResult | null>(null);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiSuggestion, setAiSuggestion] = useState<BgjcAiLineupSuggestion | null>(null);
  const [aiAppliedBanner, setAiAppliedBanner] = useState<string | null>(null);

  const leader = singers.find(m => m.id === worshipLeaderId);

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
        setNotes(cleanLineupNotes(existingLineup.notes));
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
      // Keep legacy assignments intact when editing an existing service.
      assigned_musicians: existingLineup?.assigned_musicians ?? [],
      status,
      theme: theme.trim() || undefined,
      notes: notes.trim(),
      songs: currentSongs,
      history: existingLineup?.history || [],
      created_by: existingLineup ? existingLineup.created_by : currentUser.name,
      updated_by: currentUser.name,
      created_at: existingLineup ? existingLineup.created_at : new Date().toISOString(),
      updated_at: new Date().toISOString(),
      // Unrelated edits should not erase older assignments when a member changes roles.
      ...(existingLineup && !overrides?.status
        ? {
            worship_leader_id: existingLineup.worship_leader_id,
            worship_leader_name: existingLineup.worship_leader_name,
            worship_leaders: existingLineup.worship_leaders ?? worshipLeadersData,
            assigned_vocalists: existingLineup.assigned_vocalists ?? assignedVocalists,
          }
        : {}),
      ...overrides,
    };
  };

  const currentWorkingLineup = getWorkingLineup(lineupSongs);

  // Ignore late results when another edit is already queued.
  const lastWrite = useRef<Promise<boolean> | null>(null);
  const [syncState, setSyncState] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle');
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    if (!dirty && syncState !== 'saving') return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty, syncState]);

  const saveLineup = async (record: ServiceLineup, publish: boolean) => {
    setSyncState('saving');
    setDirty(false);
    const request = persistLineup(record, publish).catch(() => false);
    lastWrite.current = request;
    const ok = await request;
    if (lastWrite.current === request) setSyncState(ok ? 'saved' : 'failed');
    return ok;
  };

  // Add existing song from library
  const handleAddSongFromLibrary = (song: Song) => {
    const primaryLeaderId = activeLeaderIds[0];
    const defaultVocalKey = song.vocal_keys?.[primaryLeaderId] || song.original_key;
    const primaryLeader = leader;
    const newItem: LineupSongItem = {
      id: `ls-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      song_id: song.id,
      title: song.title,
      artist: song.artist,
      category: (song.category || 'JOYFUL').toUpperCase(),
      original_key: song.original_key,
      selected_key: defaultVocalKey,
      assigned_vocalist_id: primaryLeaderId,
      assigned_vocalist_name: primaryLeader?.name,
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

  const changeVocalists = (nextVocalistIds: string[]) => {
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

  const changeLeaders = (nextLeaderIds: string[]) => {
    if (nextLeaderIds.length > 3) return;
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
    if (dirty) void saveLineup(getWorkingLineup(lineupSongs), false);
  };

  const handleBack = async () => {
    const request = lastWrite.current;
    if (request) {
      const ok = await request;
      if (request !== lastWrite.current) return;
      if (!ok && !window.confirm('Your last save failed. Leave the editor anyway?')) return;
    }
    onBack();
  };

  // Save Draft or Publish
  const [saving, setSaving] = useState(false);
  const handleSave = async (newStatus: 'draft' | 'published') => {
    if (saving) return;
    if (!serviceDate) {
      notify('Choose a service date first.');
      return;
    }
    if (newStatus === 'published' && activeLeaderIds.length === 0) {
      notify('Please select at least 1 Worship Leader before publishing.');
      return;
    }
    const savedLineup = getWorkingLineup(lineupSongs, { status: newStatus });
    setSaving(true);
    try {
      const ok = await saveLineup(savedLineup, newStatus === 'published');
      if (newStatus === 'draft') setStatus(newStatus);
      if (!ok)
        notify(
          newStatus === 'draft'
            ? 'Could not sync this draft. Check your connection and retry.'
            : 'Could not publish. Check your connection and try again.'
        );
      else if (newStatus === 'draft') notify('Lineup draft saved.', 'success');
      else onPublished(savedLineup);
    } finally {
      setSaving(false);
    }
  };

  // BGJC AI: Paste Any Format & Extract Lineup with Exact YouTube Links
  const handleParsePastedLineup = async () => {
    const raw = pasteText.trim();
    if (!raw) {
      setAiError('Paste your Messenger, Viber, or SMS lineup text first.');
      return;
    }
    setAiError(null);
    setAiAppliedBanner(null);
    setAiLoading(true);
    try {
      const parsed = await parseLineupTextWithAi({
        rawText: raw,
        songs,
        members: singers
      });
      if (parsed.songs.length === 0) {
        setAiError(parsed.summary);
        setParsedPreview(null);
      } else {
        setParsedPreview(parsed);
      }
    } catch {
      setAiError('Could not read the pasted lineup. Please check the text and try again.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleApplyParsedLineup = (mode: 'replace' | 'append_songs') => {
    if (!parsedPreview || parsedPreview.songs.length === 0) return;

    const validLeaderIds = parsedPreview.leaders
      .map((l) => l.id)
      .filter((id) => validMemberIds.has(id))
      .slice(0, 3);

    const nextLeaderIds =
      mode === 'replace' && validLeaderIds.length > 0 ? validLeaderIds : activeLeaderIds;
    const primaryLeader = members.find((m) => m.id === nextLeaderIds[0]) || leader;

    const startOrder = mode === 'replace' ? 1 : lineupSongs.length + 1;
    const { lineupItems, newLibrarySongs, updatedLibrarySongs } = parsedLineupToItemsAndSongs({
      parsedSongs: parsedPreview.songs,
      startOrder,
      leader: primaryLeader,
      actorName: currentUser.name
    });

    if (saveNewSongsToLibrary) {
      newLibrarySongs.forEach((s) => saveSong(s));
      updatedLibrarySongs.forEach((s) => saveSong(s));
    }

    if (mode === 'replace') {
      const nextTitle = parsedPreview.title || title;
      const nextDate = parsedPreview.serviceDate || serviceDate;
      const nextTime = parsedPreview.serviceTime || serviceTime;

      setTitle(nextTitle);
      setServiceDate(nextDate);
      setServiceTime(nextTime);
      if (validLeaderIds.length > 0) setSelectedLeaderIds(nextLeaderIds);
      setLineupSongs(lineupItems);

      const leadersData = nextLeaderIds
        .map((id) => members.find((m) => m.id === id))
        .filter((m): m is TeamMember => Boolean(m))
        .map((m) => ({ id: m.id, name: m.name, role: m.role_title, avatar: m.avatar }));

      saveLineup(
        getWorkingLineup(lineupItems, {
          title: nextTitle,
          service_date: nextDate,
          service_time: nextTime,
          worship_leader_id: nextLeaderIds[0] || '',
          worship_leader_name: formatLeaderNames(nextLeaderIds),
          worship_leaders: leadersData
        }),
        false
      );
      setAiAppliedBanner(
        `Imported ${lineupItems.length} song${lineupItems.length === 1 ? '' : 's'}${
          saveNewSongsToLibrary && newLibrarySongs.length > 0
            ? ` and saved ${newLibrarySongs.length} new song${newLibrarySongs.length === 1 ? '' : 's'} to Song Library`
            : ''
        }.`
      );
    } else {
      const combined = [...lineupSongs, ...lineupItems].map((s, idx) => ({ ...s, order: idx + 1 }));
      setLineupSongs(combined);
      saveLineup(getWorkingLineup(combined), false);
      setAiAppliedBanner(
        `Added ${lineupItems.length} imported song${lineupItems.length === 1 ? '' : 's'} to your setlist${
          saveNewSongsToLibrary && newLibrarySongs.length > 0
            ? ` (+${newLibrarySongs.length} saved to Song Library)`
            : ''
        }.`
      );
    }

    setParsedPreview(null);
    setPasteText('');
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
        members: singers,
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
          notes: nextNotes,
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
    <div inert={saving} aria-busy={saving} className="plan-page space-y-4 max-w-3xl mx-auto text-[#FFF5E6]">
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
                  notify(`Lineup duplicated as "${dup.title}"`, "success");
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

      <div className="plan-heading">
        <div>
          <small role="status">
            {dirty ? 'Unsaved changes' : syncState === 'saving' ? 'Saving…' :
              syncState === 'saved' ? 'Saved' : syncState === 'failed' ? 'Save failed' : 'Service planning'}
          </small>
          <h1>{lineupId ? 'Edit lineup' : 'New lineup'}</h1>
        </div>
        <span>{status}</span>
      </div>
      {syncState === 'failed' && (
        <p role="alert" className="text-sm text-amber-200">
          Changes may be missing on other devices. Check your connection and try saving again.
        </p>
      )}

      {/* BGJC AI Lineup Suggester Assistant */}
      <div className="rounded-3xl border border-[#E5AF45]/40 bg-gradient-to-br from-[#211C17] via-[#181510] to-[#14110D] shadow-[0_4px_20px_rgba(229,175,69,0.08)] overflow-hidden transition-all">
        <button
          type="button"
          aria-expanded={isAiOpen}
          onClick={() => setIsAiOpen((prev) => !prev)}
          className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#29231C]/60 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 text-sm font-semibold text-[#F6C66E]">
            <Wand2 className="w-4 h-4" /> BGJC AI Lineup Builder
          </div>
          {isAiOpen ? (
            <ChevronUp className="w-4 h-4 text-[#E5AF45] shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#E5AF45] shrink-0" />
          )}
        </button>

        {isAiOpen && (
          <div className="px-4 pb-4 pt-2 border-t border-[#393027]/70 space-y-3">
            {/* Mode Tabs: Paste Lineup Text vs AI Prompt */}
            <div className="grid grid-cols-2 gap-1.5 bg-[#100E0B] p-1 rounded-2xl border border-[#393027]">
              <button
                type="button"
                onClick={() => {
                  setAiTab('paste');
                  setAiError(null);
                }}
                className={`py-2 px-3 rounded-xl text-[11px] font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  aiTab === 'paste'
                    ? 'bg-gradient-to-r from-[#FFC85C] to-[#E5AF45] text-[#100E0B] shadow-xs'
                    : 'text-[#B8ADA0] hover:text-[#FFF5E6]'
                }`}
              >
                <ClipboardPaste className="w-3.5 h-3.5" />
                <span>Paste Lineup</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAiTab('prompt');
                  setAiError(null);
                }}
                className={`py-2 px-3 rounded-xl text-[11px] font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  aiTab === 'prompt'
                    ? 'bg-gradient-to-r from-[#FFC85C] to-[#E5AF45] text-[#100E0B] shadow-xs'
                    : 'text-[#B8ADA0] hover:text-[#FFF5E6]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>AI Prompt</span>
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

            {/* TAB 1: PASTE ANY FORMAT */}
            {aiTab === 'paste' && (
              <div className="space-y-3">
                <div>
                  <label className="text-[11px] font-bold text-[#B8ADA0] uppercase tracking-wider block mb-1.5">
                    Paste your lineup message (any format)
                  </label>
                  <textarea
                    rows={5}
                    value={pasteText}
                    onChange={(e) => {
                      setPasteText(e.target.value);
                      if (aiError) setAiError(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                        e.preventDefault();
                        handleParsePastedLineup();
                      }
                    }}
                    placeholder={`Paste from Messenger / Viber / SMS:\n\nJANUARY 3 SUNDAY SERVICE LINEUP:\n\nJoyful:\n•Pinagdiriwang - Musikatha\nhttps://youtu.be/...\n\nSolemn:\n•Itatanghal - Spring Worship\nhttps://youtu.be/...`}
                    className="w-full text-xs p-3 rounded-2xl border border-[#393027] bg-[#100E0B] text-[#FFF5E6] placeholder:text-[#B8ADA0]/45 focus:outline-none focus:border-[#E5AF45] resize-y leading-relaxed"
                  />
                </div>

                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[10px] text-[#B8ADA0]">
                    Auto-detects date, categories &amp; exact YouTube links
                  </span>
                  <button
                    type="button"
                    onClick={handleParsePastedLineup}
                    disabled={aiLoading || !pasteText.trim()}
                    className="px-4 py-2 rounded-full bg-gradient-to-r from-[#FFC85C] to-[#E5AF45] hover:from-[#FFD57E] hover:to-[#E5AF45] text-[#100E0B] text-xs font-black flex items-center gap-1.5 shadow-sm active:scale-95 transition-all cursor-pointer disabled:opacity-50"
                  >
                    {aiLoading ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Reading Lineup...</span>
                      </>
                    ) : (
                      <>
                        <ClipboardPaste className="w-3.5 h-3.5" />
                        <span>Build Lineup from Text</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Parsed Preview Card */}
                {parsedPreview && (
                  <div className="rounded-2xl border border-[#E5AF45]/50 bg-[#100E0B] p-3.5 space-y-3 animate-fade-in">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-black text-[#FFF5E6]">{parsedPreview.title}</span>
                          {parsedPreview.serviceDate && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#29231C] text-[#FFC85C] border border-[#E5AF45]/35">
                              {new Date(`${parsedPreview.serviceDate}T12:00:00`).toLocaleDateString('en-US', {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric'
                              })}
                            </span>
                          )}
                          <span className="text-[9px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#29231C] text-[#E5AF45] border border-[#E5AF45]/30">
                            {parsedPreview.engine === 'gemini' ? 'BGJC AI • Gemini' : 'Smart Parser'}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#B8ADA0] mt-0.5">{parsedPreview.summary}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setParsedPreview(null)}
                        className="p-1.5 rounded-full text-[#B8ADA0] hover:text-[#FFF5E6] hover:bg-[#211C17] cursor-pointer"
                        title="Clear preview"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Extracted Song Rows */}
                    <div className="space-y-1.5">
                      {parsedPreview.songs.map((item, idx) => (
                        <div
                          key={item.id}
                          className="rounded-xl bg-[#181510] border border-[#393027] px-2.5 py-2 flex items-center justify-between gap-2.5"
                        >
                          <YouTubePreviewThumb
                            title={item.title}
                            url={item.youtube_url}
                            onPlay={playVideo}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-[10px] font-black text-[#E5AF45]">#{idx + 1}</span>
                              <span className="text-xs font-bold text-[#FFF5E6] truncate">{item.title}</span>
                              <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#211C17] text-[#B8ADA0] border border-[#393027]">
                                {item.category}
                              </span>
                              <span
                                className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${
                                  item.isNew
                                    ? 'bg-amber-950/40 text-[#FFC85C] border-amber-700/40'
                                    : 'bg-emerald-950/40 text-[#81C784] border-emerald-700/40'
                                }`}
                              >
                                {item.isNew ? 'New Song' : 'In Library'}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 mt-0.5 text-[10px] text-[#B8ADA0] flex-wrap">
                              {item.artist && <span className="truncate">{item.artist}</span>}
                              {item.youtube_url ? (
                                <a
                                  href={item.youtube_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-[#E5AF45] hover:text-[#FFC85C] underline underline-offset-2"
                                >
                                  <Play className="w-2.5 h-2.5" />
                                  <span>{item.linkSource === 'pasted' ? 'Exact YouTube link' : 'Library YouTube link'}</span>
                                  <ExternalLink className="w-2.5 h-2.5" />
                                </a>
                              ) : (
                                <span className="text-[#E57373]">No YouTube link</span>
                              )}
                            </div>
                          </div>

                          {item.key && (
                            <span className="text-[10px] font-black text-[#E5AF45] px-2 py-1 rounded-lg bg-[#100E0B] border border-[#E5AF45]/40 shrink-0">
                              Key {item.key}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>

                    {/* Save new songs checkbox */}
                    {parsedPreview.songs.some((s) => s.isNew || !s.matchedSong?.youtube_url) && (
                      <label className="flex items-center gap-2 text-[11px] text-[#FFF5E6] bg-[#181510] border border-[#393027] rounded-xl px-3 py-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={saveNewSongsToLibrary}
                          onChange={(e) => setSaveNewSongsToLibrary(e.target.checked)}
                          className="accent-[#E5AF45] w-3.5 h-3.5"
                        />
                        <span>Also save new songs &amp; YouTube links to Song Library</span>
                      </label>
                    )}

                    {/* Apply Actions */}
                    <div className="flex items-center justify-end gap-2 pt-1 flex-wrap">
                      <button
                        type="button"
                        onClick={() => setParsedPreview(null)}
                        className="px-3 py-1.5 rounded-full text-[11px] font-bold text-[#B8ADA0] hover:text-[#FFF5E6] hover:bg-[#211C17] transition-colors cursor-pointer"
                      >
                        Dismiss
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApplyParsedLineup('append_songs')}
                        className="px-3.5 py-1.5 rounded-full text-[11px] font-bold bg-[#211C17] hover:bg-[#29231C] text-[#FFF5E6] border border-[#393027] transition-colors cursor-pointer"
                      >
                        + Add Songs Only
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApplyParsedLineup('replace')}
                        className="px-4 py-1.5 rounded-full text-[11px] font-black bg-[#E5AF45] hover:bg-[#FFC85C] text-[#100E0B] shadow-sm transition-colors cursor-pointer"
                      >
                        Apply Full Lineup
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: AI PROMPT GENERATOR */}
            {aiTab === 'prompt' && (
              <div className="space-y-3">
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
                    'Solemn Prayer & Surrender worship set',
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
                    Uses your Song Library, Vocal Keys &amp; Service History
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

                {/* AI Preview Card */}
                {aiSuggestion && (
                  <div className="rounded-2xl border border-[#E5AF45]/50 bg-[#100E0B] p-3.5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-black text-[#FFF5E6]">{aiSuggestion.suggestedTitle}</span>
                          <span className="text-[9px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#29231C] text-[#E5AF45] border border-[#E5AF45]/30">
                            {aiSuggestion.engine === 'gemini' ? 'BGJC AI • Gemini' : 'BGJC AI Smart Match'}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#B8ADA0] mt-0.5">{aiSuggestion.summary}</p>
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
                          className="rounded-xl bg-[#181510] border border-[#393027] px-2.5 py-2 flex items-center justify-between gap-2.5"
                        >
                          <YouTubePreviewThumb
                            title={item.song.title}
                            url={item.song.youtube_url}
                            onPlay={playVideo}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-[10px] font-black text-[#E5AF45]">#{idx + 1}</span>
                              <span className="text-xs font-bold text-[#FFF5E6] truncate">{item.song.title}</span>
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
        )}
      </div>

      <div className="plan-panels">
        <Panel
          icon={Calendar}
          title="Service details"
          initial
          summary={[
            serviceDate
              ? new Date(serviceDate + 'T12:00:00').toLocaleDateString('en', {
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })
              : 'Choose a date',
            formatDisplayTime(serviceTime),
          ]
            .filter(Boolean)
            .join(' · ')}
        >
          <div className="plan-inputs">
            <label>
              Service title
              <input
                value={title}
                placeholder="Sunday Worship Service"
                onChange={(e) => { setDirty(true); setTitle(e.target.value); }}
                onBlur={handleBlurSave}
              />
            </label>
            <div className="plan-pair plan-schedule">
              <label>
                Date
                <input
                  type="date"
                  required
                  value={serviceDate}
                  onChange={(e) => {
                    if (!e.target.value) return;
                    setServiceDate(e.target.value);
                    saveLineup(getWorkingLineup(lineupSongs, { service_date: e.target.value }), false);
                  }}
                />
              </label>
              <div>
                Service time
                <TimePicker
                  value={serviceTime}
                  onChange={(newTime) => {
                    setServiceTime(newTime);
                    saveLineup(getWorkingLineup(lineupSongs, { service_time: newTime }), false);
                  }}
                  required
                  suggestions={[
                    '7:00 AM',
                    '8:00 AM',
                    '8:30 AM',
                    '9:00 AM',
                    '9:30 AM',
                    '10:00 AM',
                    '10:30 AM',
                    '1:00 PM',
                    '2:00 PM',
                    '4:00 PM',
                    '5:00 PM',
                    '6:00 PM',
                  ]}
                  placeholder="Select service time"
                />
              </div>
            </div>
            <label>
              Worship theme <span>Optional</span>
              <input
                value={theme}
                onChange={(e) => { setDirty(true); setTheme(e.target.value); }}
                onBlur={handleBlurSave}
                placeholder="Theme or sermon topic"
              />
            </label>
          </div>
        </Panel>
        <Panel
          title="Worship team"
          icon={Users}
          initial
          fixed
          summary={activeLeaderIds.length ? teamSummary : 'Choose a worship leader before publishing'}
        >
          <TeamPicker
            singers={singers}
            leaders={activeLeaderIds}
            vocals={activeVocalistIds}
            onLeaders={changeLeaders}
            onVocals={changeVocalists}
          />
        </Panel>
        <Panel
          title="Song lineup"
          icon={Music2}
          initial
          summary={
            lineupSongs.length
              ? lineupSongs.length +
                ' ' +
                (lineupSongs.length === 1 ? 'song' : 'songs') +
                ' · Tap a title to edit'
              : 'Add songs in service order'
          }
        >
          <div className="plan-add">
            <button type="button" onClick={() => setIsSongPickerOpen(true)}>
              <Music2 />
              From library
            </button>
            <button type="button" onClick={() => setIsInlineSongCreateOpen(true)}>
              <Plus />
              Create song
            </button>
          </div>
          {lineupSongs.map((item, index) => {
            const originalSong = songs.find((s) => s.id === item.song_id);
            const videoLink = item.youtube_url ?? originalSong?.youtube_url ?? '';
            const videoId = youtubeVideoId(videoLink);
            const expanded = expandedSongId === item.id;
            return (
              <div className="plan-song" key={item.id}>
                <div className="plan-song-row">
                  <div className="plan-move">
                    <button
                      type="button"
                      aria-label={'Move ' + item.title + ' up'}
                      disabled={!index}
                      onClick={() => moveSong(index, 'up')}
                    >
                      <ArrowUp />
                    </button>
                    <button
                      type="button"
                      aria-label={'Move ' + item.title + ' down'}
                      disabled={index === lineupSongs.length - 1}
                      onClick={() => moveSong(index, 'down')}
                    >
                      <ArrowDown />
                    </button>
                  </div>
                  <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() => setExpandedSongId(expanded ? null : item.id)}
                  >
                    <b>{String(index + 1).padStart(2, '0')}</b>
                    <span>
                      {item.title || 'Untitled song'}
                      <small>
                        {item.assigned_vocalist_name || 'No lead singer'} · {item.category}
                      </small>
                    </span>
                    <ChevronDown />
                  </button>
                  <select
                    aria-label={'Key for ' + item.title}
                    value={item.selected_key}
                    onChange={(e) => updateSongItem(item.id, { selected_key: e.target.value })}
                  >
                    {[...new Set([...KEYS, item.selected_key])].map((k) => (
                      <option key={k}>{k}</option>
                    ))}
                  </select>
                </div>
                {expanded && (
                  <div className="plan-inputs plan-edit">
                    <label>
                      Song title
                      <input
                        value={item.title}
                        onChange={(e) => updateSongItem(item.id, { title: e.target.value })}
                      />
                    </label>
                    <div className="plan-pair">
                      <label>
                        Lead singer
                        <select
                          value={item.assigned_vocalist_id || ''}
                          onChange={(e) => {
                            const id = e.target.value;
                            updateSongItem(item.id, {
                              assigned_vocalist_id: id || undefined,
                              assigned_vocalist_name: members.find((m) => m.id === id)?.name,
                              selected_key: originalSong?.vocal_keys?.[id] || item.selected_key,
                            });
                          }}
                        >
                          <option value="">Unassigned</option>
                          {item.assigned_vocalist_id &&
                            !singers.some((m) => m.id === item.assigned_vocalist_id) && (
                              <option disabled value={item.assigned_vocalist_id}>Previous assignment</option>
                            )}
                          {singers.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Category
                        <select
                          value={item.category}
                          onChange={(e) => updateSongItem(item.id, { category: e.target.value })}
                        >
                          {[...new Set([...CATEGORIES, item.category])].map((c) => (
                            <option key={c}>{c}</option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <small>
                      {item.artist} · Original key {item.original_key}
                    </small>
                    <div>
                      <label htmlFor={'video-' + item.id}>YouTube link</label>
                      <div className="plan-tools mt-1">
                        <input
                          id={'video-' + item.id}
                          className="flex-1 min-w-0"
                          type="url"
                          placeholder="Paste video link"
                          value={videoLink}
                          onChange={(e) => updateSongItem(item.id, { youtube_url: e.target.value })}
                        />
                        {videoId && (
                          <button type="button" aria-label={'Play ' + item.title + ' on YouTube'}
                            onClick={() => playVideo(item.title, 'https://www.youtube.com/watch?v=' + videoId)}>
                            <Play /> Play
                          </button>
                        )}
                      </div>
                      {videoId && (
                        <div className="mt-2 flex items-center gap-2.5 rounded-xl border border-[#393027] bg-[#100E0B] p-2">
                          <YouTubePreviewThumb
                            title={item.title}
                            url={videoLink}
                            onPlay={playVideo}
                            className="w-28"
                          />
                          <div className="min-w-0">
                            <p className="text-[11px] font-bold text-[#FFF5E6] truncate">YouTube Preview Ready</p>
                            <p className="text-[10px] text-[#B8ADA0] mt-0.5">Tap thumbnail to play in-app</p>
                          </div>
                        </div>
                      )}
                      {videoLink.trim() && !videoId && <small>Use a YouTube video link to enable Play.</small>}
                    </div>
                    <label>
                      Transition notes
                      <input
                        value={item.notes || ''}
                        onChange={(e) => updateSongItem(item.id, { notes: e.target.value })}
                        placeholder="Cues for the band or singers"
                      />
                    </label>
                    <div className="plan-tools">
                      {originalSong && (
                        <button type="button" onClick={() => openChords(originalSong)}>
                          <FileMusic />
                          Chords
                        </button>
                      )}
                      <button type="button" className="plan-remove" onClick={() => removeSong(item.id)}>
                        <Trash2 />
                        Remove
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </Panel>
        <Panel
          icon={FileText}
          title="Team notes"
          summary={notes.trim() || 'Optional · Call time, reminders and instructions'}
        >
          <div className="plan-inputs">
            <label>
              Instructions for the team
              <textarea
                rows={4}
                value={notes}
                onChange={(e) => { setDirty(true); setNotes(e.target.value); }}
                onBlur={handleBlurSave}
                placeholder="Include call time, dress code or rehearsal reminders."
              />
            </label>
          </div>
        </Panel>
      </div>
      <div className="plan-bottom no-print">
        <div>
          <button type="button" onClick={() => setIsShareOpen(true)} title="Share lineup or save as photo">
            <Share2 />
            Share
          </button>
          <button type="button" onClick={() => handleSave('draft')}>
            <Save />
            Save draft
          </button>
          <button type="button" onClick={() => handleSave('published')}>
            <Send />
            {saving ? 'Saving…' : 'Publish'}
          </button>
        </div>
      </div>

      {/* Song Picker Modal from Library */}
      {isSongPickerOpen && (
        <div
          className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 animate-fade-in"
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
                  <p className="text-[11px] text-[#B8ADA0] mt-0.5 mb-3">
                    Create a new song to add directly to this lineup.
                  </p>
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
                  .filter(
                    (s) =>
                      s.title.toLowerCase().includes(songPickerSearch.toLowerCase()) ||
                      s.artist.toLowerCase().includes(songPickerSearch.toLowerCase())
                  )
                  .map((song) => (
                    <button
                      type="button"
                      key={song.id}
                      onClick={() => handleAddSongFromLibrary(song)}
                      className="w-full text-left p-3 rounded-2xl bg-[#181510] hover:bg-[#29231C] border border-transparent hover:border-[#E5AF45]/40 transition-colors cursor-pointer flex items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <h4 className="font-bold text-[#FFF5E6]">{song.title}</h4>
                        <p className="text-[11px] text-[#B8ADA0]">
                          {song.artist} • {song.category}
                        </p>
                      </div>
                      <span className="font-black text-[#E5AF45] px-2 py-0.5 bg-[#100E0B] rounded-lg border border-[#E5AF45]/50">
                        Key {song.original_key}
                      </span>
                    </button>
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
        <LineupHistoryModal lineup={existingLineup} onClose={() => setIsHistoryOpen(false)} />
      )}

      {/* Print Setlist Modal */}
      {isPrintOpen && existingLineup && (
        <LineupPrintModal lineup={existingLineup} onClose={() => setIsPrintOpen(false)} />
      )}

      {/* Share / Save as Photo Modal */}
      {isShareOpen && (
        <LineupShareModal lineup={currentWorkingLineup} onClose={() => setIsShareOpen(false)} />
      )}
    </div>
  );
};
