import type { LineupSongItem, ServiceLineup, Song, TeamMember } from '../types';

export interface BgjcAiLineupRequest {
  prompt: string;
  songs: Song[];
  members: TeamMember[];
  lineups: ServiceLineup[];
  currentLeaderIds?: string[];
  currentUser?: TeamMember;
}

export interface BgjcAiSuggestedSong {
  song: Song;
  category: string;
  selected_key: string;
  assigned_leader: TeamMember | null;
  reason: string;
  arrangement_note?: string;
}

export interface BgjcAiLineupSuggestion {
  engine: 'gemini' | 'smart-local';
  suggestedTitle: string;
  suggestedTheme: string;
  suggestedNotes: string;
  suggestedLeaders: TeamMember[];
  songs: BgjcAiSuggestedSong[];
  summary: string;
}

interface SongRotationInfo {
  lastSungDate: string | null;
  daysSinceLastSung: number | null;
  timesSungRecent: number;
}

const THEME_SYNONYMS: Record<string, string[]> = {
  thanksgiving: ['thank', 'thanks', 'grateful', 'gratitude', 'pasasalamat', 'salamat', 'goodness', 'blessing', 'praise'],
  grace: ['grace', 'mercy', 'awa', 'biyaya', 'cross', 'blood', 'salvation', 'forgiven', 'calvary'],
  faith: ['faith', 'believe', 'trust', 'tiwala', 'faithful', 'way maker', 'promise', 'unwavering'],
  healing: ['heal', 'healing', 'restore', 'galing', 'miracle', 'peace', 'hope', 'strength'],
  anniversary: ['anniversary', 'celebrate', 'faithfulness', 'glory', 'great is thy', 'joy', 'goodness', 'victory'],
  praise: ['joyful', 'fast praise', 'uplifting', 'celebrate', 'joy', 'dance', 'shout', 'glad'],
  worship: ['slow worship', 'solemn', 'intimate', 'holy', 'presence', 'adore', 'bow', 'surrender'],
  surrender: ['surrender', 'all to jesus', 'heart', 'suko', 'offer', 'humble', 'holy'],
  victory: ['victory', 'overcome', 'lion', 'king', 'reign', 'champion', 'triumph', 'power'],
  love: ['love', 'mahal', 'pag-ibig', 'pagmamahal', 'father', 'forever', 'heart'],
  tagalog: ['tagalog', 'filipino', 'opm', 'pilipino', 'panginoon', 'hesu', 'diyos', 'ikaw', 'papuri'],
};

const STOP_WORDS = new Set([
  'create', 'make', 'build', 'generate', 'lineup', 'line', 'up', 'service', 'sunday', 'worship',
  'for', 'with', 'the', 'and', 'this', 'that', 'songs', 'song', 'about', 'theme', 'lead', 'by',
  'mga', 'kanta', 'para', 'sa', 'ng', 'na', 'yung', 'ang', 'ung', 'gawa', 'ka', 'po', 'please',
  'avoid', 'exclude', 'without', 'recent', 'recently', 'sung', 'last', 'week', 'weeks', 'fresh',
  'only', 'puro', 'pure', 'mostly', 'use', 'include', 'add', 'up', 'to', 'leaders', 'leader',
]);

export function computeSongRotationMap(lineups: ServiceLineup[], referenceDate = new Date()): Map<string, SongRotationInfo> {
  const map = new Map<string, SongRotationInfo>();
  const refMs = referenceDate.getTime();
  const msPerDay = 1000 * 60 * 60 * 24;

  const activeOrPast = lineups.filter((l) => l.status !== 'cancelled' && l.status !== 'draft');

  for (const lineup of activeOrPast) {
    const dt = new Date(`${lineup.service_date}T00:00:00`);
    const validDate = !Number.isNaN(dt.getTime());
    const daysDiff = validDate ? Math.round((refMs - dt.getTime()) / msPerDay) : null;
    // Consider historical/already-sung or currently scheduled services
    const countAsSung = daysDiff === null || daysDiff >= -1;
    if (!countAsSung) continue;

    for (const item of lineup.songs || []) {
      const key = item.song_id || item.title.trim().toLowerCase();
      const prev = map.get(key);
      const nonNegDays = daysDiff !== null ? Math.max(0, daysDiff) : null;
      if (!prev) {
        map.set(key, {
          lastSungDate: lineup.service_date,
          daysSinceLastSung: nonNegDays,
          timesSungRecent: nonNegDays !== null && nonNegDays <= 60 ? 1 : 0,
        });
      } else {
        const bestDays =
          prev.daysSinceLastSung === null
            ? nonNegDays
            : nonNegDays === null
            ? prev.daysSinceLastSung
            : Math.min(prev.daysSinceLastSung, nonNegDays);
        const latestDate =
          !prev.lastSungDate || lineup.service_date > prev.lastSungDate ? lineup.service_date : prev.lastSungDate;
        map.set(key, {
          lastSungDate: latestDate,
          daysSinceLastSung: bestDays,
          timesSungRecent: prev.timesSungRecent + (nonNegDays !== null && nonNegDays <= 60 ? 1 : 0),
        });
      }
    }
  }

  return map;
}

function normalizeText(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').replace(/\s+/g, ' ').trim();
}

function extractRequestedCount(prompt: string): number {
  const m = prompt.match(/\b([1-8])\s*(?:songs?|kanta|tracks?)\b/i);
  if (m) return Math.min(8, Math.max(1, Number(m[1])));
  return 4;
}

function extractRequestedLeaders(prompt: string, members: TeamMember[], fallbackIds: string[], currentUser?: TeamMember): TeamMember[] {
  const normalizedPrompt = normalizeText(prompt);
  const tokens = new Set(normalizedPrompt.split(' ').filter(Boolean));
  const matched: TeamMember[] = [];

  for (const m of members) {
    const fullName = normalizeText(m.name);
    const firstName = fullName.split(' ')[0];
    if (
      (fullName.length >= 2 && normalizedPrompt.includes(fullName)) ||
      (firstName.length >= 3 && tokens.has(firstName))
    ) {
      if (!matched.some((x) => x.id === m.id)) {
        matched.push(m);
      }
    }
  }

  if (matched.length > 0) return matched.slice(0, 3);

  const fallback = fallbackIds
    .map((id) => members.find((m) => m.id === id))
    .filter((m): m is TeamMember => Boolean(m));
  if (fallback.length > 0) return fallback.slice(0, 3);

  if (currentUser) {
    const matchCurrent = members.find((m) => m.id === currentUser.id);
    if (matchCurrent) return [matchCurrent];
  }

  return members.slice(0, 1);
}

function classifyTempoBucket(song: Song): 'joyful' | 'solemn' | 'mid' {
  const cat = song.category.toLowerCase();
  if (
    cat.includes('joyful') ||
    cat.includes('fast') ||
    cat.includes('praise') ||
    cat.includes('uplifting') ||
    cat.includes('thanksgiving')
  ) {
    return 'joyful';
  }
  if (
    cat.includes('solemn') ||
    cat.includes('slow') ||
    cat.includes('intimate') ||
    cat.includes('hymn') ||
    cat.includes('worship')
  ) {
    return 'solemn';
  }
  if (song.tempo_bpm && song.tempo_bpm >= 110) return 'joyful';
  if (song.tempo_bpm && song.tempo_bpm <= 82) return 'solemn';
  return 'mid';
}

function extractThemeText(prompt: string): { title: string; theme: string; keywords: string[] } {
  const quoted = prompt.match(/["']([^"']{3,60})["']/);
  const aboutMatch = prompt.match(/(?:theme|about|topic|tungkol sa)\s*:?\s*([^,.\n;]+)/i);
  const rawTheme = quoted?.[1]?.trim() || aboutMatch?.[1]?.trim() || '';

  const normalized = normalizeText(prompt);
  const expandedKeywords = new Set<string>();

  for (const [concept, syns] of Object.entries(THEME_SYNONYMS)) {
    if (normalized.includes(concept) || syns.some((s) => normalized.includes(s))) {
      expandedKeywords.add(concept);
      for (const s of syns) expandedKeywords.add(s);
    }
  }

  for (const word of normalized.split(' ')) {
    if (word.length >= 3 && !STOP_WORDS.has(word)) {
      expandedKeywords.add(word);
    }
  }

  let suggestedTitle = 'Sunday Worship Service';
  if (normalized.includes('anniversary')) suggestedTitle = 'Anniversary Worship Service';
  else if (normalized.includes('youth')) suggestedTitle = 'Youth Worship Service';
  else if (normalized.includes('midweek') || normalized.includes('prayer meeting')) suggestedTitle = 'Midweek Prayer & Worship';
  else if (normalized.includes('thanksgiving') || normalized.includes('pasasalamat')) suggestedTitle = 'Thanksgiving Sunday Worship';

  const cleanedTheme =
    rawTheme ||
    (normalized.includes('thanksgiving') || normalized.includes('pasasalamat')
      ? 'Gratitude & Thanksgiving to God'
      : normalized.includes('grace')
      ? 'Amazing Grace & Mercy'
      : normalized.includes('faith')
      ? 'Unwavering Faith in God'
      : normalized.includes('anniversary')
      ? "Celebrating God's Faithfulness"
      : normalized.includes('surrender') || normalized.includes('prayer')
      ? 'Hearts of Surrender & Worship'
      : 'Christ-Centered Praise & Worship');

  return {
    title: suggestedTitle,
    theme: cleanedTheme,
    keywords: Array.from(expandedKeywords),
  };
}

export function buildLocalAiLineupSuggestion(req: BgjcAiLineupRequest): BgjcAiLineupSuggestion {
  const { prompt, songs, members, lineups, currentLeaderIds = [], currentUser } = req;

  if (!songs || songs.length === 0) {
    return {
      engine: 'smart-local',
      suggestedTitle: 'Sunday Worship Service',
      suggestedTheme: '',
      suggestedNotes: '',
      suggestedLeaders: extractRequestedLeaders(prompt, members, currentLeaderIds, currentUser),
      songs: [],
      summary: 'Your Song Library is empty right now. Add a few songs first so BGJC AI can build a lineup for you.',
    };
  }

  const normalizedPrompt = normalizeText(prompt);
  const avoidRecent =
    /\b(avoid|skip|not sung|fresh|iwasan|huwag|wag|hindi naulit|new|different|rotate)\b/i.test(prompt);
  const preferSolemnOnly = /\b(all solemn|pure worship|all slow|puro solemn|solemn only)\b/i.test(prompt);
  const preferJoyfulOnly = /\b(all joyful|all fast|puro joyful|pure praise|upbeat only)\b/i.test(prompt);

  const requestedCount = Math.min(songs.length, extractRequestedCount(prompt));
  const suggestedLeaders = extractRequestedLeaders(prompt, members, currentLeaderIds, currentUser);
  const { title: suggestedTitle, theme: suggestedTheme, keywords } = extractThemeText(prompt);
  const rotationMap = computeSongRotationMap(lineups);

  // Detect explicitly avoided song titles (e.g. "avoid Way Maker", "no Goodness of God", "iwasan The Joy")
  const hasAvoidPhrase = /\b(avoid|skip|without|exclude|iwasan|no|except)\b/i.test(normalizedPrompt);
  const explicitlyAvoidedIds = new Set<string>();
  if (hasAvoidPhrase) {
    for (const song of songs) {
      const cleanTitle = normalizeText(song.title);
      if (cleanTitle.length >= 3) {
        const escapeTitle = cleanTitle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const re = new RegExp(`\\b(?:avoid|skip|without|exclude|iwasan|no|except)\\b[^,.\\n;]*\\b${escapeTitle}\\b`, 'i');
        if (re.test(normalizedPrompt)) {
          explicitlyAvoidedIds.add(song.id);
        }
      }
    }
  }

  // Score every song based on theme keywords, rotation freshness, and metadata richness
  const scored = songs.map((song) => {
    const searchable = normalizeText(
      [song.title, song.artist, song.category, song.genre || '', song.lyrics || '', song.song_notes || ''].join(' ')
    );
    const matchedKeywords: string[] = [];
    let score = 10;

    if (explicitlyAvoidedIds.has(song.id)) {
      score -= 200;
    } else {
      for (const kw of keywords) {
        if (searchable.includes(kw)) {
          matchedKeywords.push(kw);
          score += song.title.toLowerCase().includes(kw) || song.category.toLowerCase().includes(kw) ? 14 : 6;
        }
      }
    }

    const rot = rotationMap.get(song.id) || rotationMap.get(song.title.trim().toLowerCase());
    let freshnessNote = 'Ready for rotation';
    if (!rot || rot.daysSinceLastSung === null) {
      score += avoidRecent ? 26 : 12;
      freshnessNote = 'Fresh pick (not sung recently)';
    } else if (rot.daysSinceLastSung <= 7) {
      score += avoidRecent ? -40 : -12;
      freshnessNote = rot.daysSinceLastSung === 0 ? 'Sung very recently' : `Sung ${rot.daysSinceLastSung}d ago`;
    } else if (rot.daysSinceLastSung <= 21) {
      score += avoidRecent ? -10 : 4;
      freshnessNote = `Last sung ${rot.daysSinceLastSung}d ago`;
    } else {
      score += avoidRecent ? 20 : 10;
      freshnessNote = `Last sung ${rot.daysSinceLastSung}d ago`;
    }

    if (song.youtube_url) score += 2;

    const bucket = classifyTempoBucket(song);
    if (preferSolemnOnly && bucket === 'solemn') score += 22;
    if (preferJoyfulOnly && bucket === 'joyful') score += 22;

    return {
      song,
      bucket,
      score,
      matchedKeywords,
      freshnessNote,
    };
  });

  scored.sort((a, b) => b.score - a.score);

  // Build balanced worship arc: Joyful Praise -> Mid -> Solemn Worship
  const chosen: typeof scored = [];
  const usedIds = new Set<string>();

  const pickNext = (preferredBuckets: Array<'joyful' | 'solemn' | 'mid'>) => {
    const match = scored.find((item) => !usedIds.has(item.song.id) && preferredBuckets.includes(item.bucket));
    if (match) {
      chosen.push(match);
      usedIds.add(match.song.id);
      return true;
    }
    const fallback = scored.find((item) => !usedIds.has(item.song.id));
    if (fallback) {
      chosen.push(fallback);
      usedIds.add(fallback.song.id);
      return true;
    }
    return false;
  };

  if (preferSolemnOnly) {
    for (let i = 0; i < requestedCount; i++) pickNext(['solemn', 'mid', 'joyful']);
  } else if (preferJoyfulOnly) {
    for (let i = 0; i < requestedCount; i++) pickNext(['joyful', 'mid', 'solemn']);
  } else {
    const joyfulTarget = Math.max(1, Math.floor(requestedCount / 2));
    const solemnTarget = requestedCount - joyfulTarget;
    for (let i = 0; i < joyfulTarget; i++) pickNext(['joyful', 'mid', 'solemn']);
    for (let i = 0; i < solemnTarget; i++) pickNext(['solemn', 'mid', 'joyful']);
  }

  // Re-order chosen cleanly: joyful first, mid second, solemn at the climax/altar call
  const bucketRank = { joyful: 0, mid: 1, solemn: 2 };
  chosen.sort((a, b) => bucketRank[a.bucket] - bucketRank[b.bucket]);

  const suggestedSongs: BgjcAiSuggestedSong[] = chosen.map((entry, idx) => {
    const assignedLeader =
      suggestedLeaders.length > 0 ? suggestedLeaders[idx % suggestedLeaders.length] : null;
    const preferredKey =
      (assignedLeader && entry.song.vocal_keys?.[assignedLeader.id]) || entry.song.original_key || 'G';

    const matchLabel =
      entry.matchedKeywords.length > 0
        ? `Matches "${entry.matchedKeywords.slice(0, 2).join(', ')}"`
        : entry.bucket === 'joyful'
        ? 'Strong opening praise'
        : 'Deep worship climax';

    const nextEntry = chosen[idx + 1];
    const nextKey = nextEntry
      ? (suggestedLeaders[(idx + 1) % Math.max(1, suggestedLeaders.length)] &&
          nextEntry.song.vocal_keys?.[suggestedLeaders[(idx + 1) % suggestedLeaders.length].id]) ||
        nextEntry.song.original_key
      : null;

    const arrangementNote = nextEntry
      ? nextKey === preferredKey
        ? `Same key (${preferredKey}) — smooth direct flow into "${nextEntry.song.title}".`
        : `End with gentle pad swell to modulate from Key ${preferredKey} to Key ${nextKey} for "${nextEntry.song.title}".`
      : 'Hold final chorus softly for prayer & altar response.';

    return {
      song: entry.song,
      category: (entry.song.category || (entry.bucket === 'joyful' ? 'JOYFUL' : 'SOLEMN')).toUpperCase(),
      selected_key: preferredKey,
      assigned_leader: assignedLeader,
      reason: `${matchLabel} • ${entry.freshnessNote}`,
      arrangement_note: arrangementNote,
    };
  });

  const leaderNames =
    suggestedLeaders.length > 0 ? suggestedLeaders.map((l) => l.name).join(' & ') : 'Team';

  return {
    engine: 'smart-local',
    suggestedTitle,
    suggestedTheme,
    suggestedNotes: `Theme: ${suggestedTheme}. Worship Lead: ${leaderNames}. Please review keys and smooth transitions before rehearsal.`,
    suggestedLeaders,
    songs: suggestedSongs,
    summary: `Built a ${suggestedSongs.length}-song ${
      preferSolemnOnly ? 'solemn worship' : preferJoyfulOnly ? 'joyful praise' : 'Praise -> Worship'
    } flow for "${suggestedTheme}"${avoidRecent ? ' prioritizing fresh songs' : ''}.`,
  };
}

export function suggestionToLineupItems(
  suggestedSongs: BgjcAiSuggestedSong[],
  startOrder = 1,
  fallbackLeader?: TeamMember
): LineupSongItem[] {
  return suggestedSongs.map((item, idx) => ({
    id: `ls-ai-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    song_id: item.song.id,
    title: item.song.title,
    artist: item.song.artist,
    category: item.category,
    original_key: item.song.original_key,
    selected_key: item.selected_key,
    assigned_vocalist_id: item.assigned_leader?.id || fallbackLeader?.id || '',
    assigned_vocalist_name: item.assigned_leader?.name || fallbackLeader?.name || '',
    youtube_url: item.song.youtube_url,
    notes: item.arrangement_note || item.song.song_notes || '',
    order: startOrder + idx,
  }));
}

export async function generateAiLineupSuggestion(
  req: BgjcAiLineupRequest
): Promise<BgjcAiLineupSuggestion> {
  // Always compute smart local baseline first so fallback is instant and guaranteed bug-free
  const localPlan = buildLocalAiLineupSuggestion(req);
  if (req.songs.length === 0) return localPlan;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9000);

    const rotationMap = computeSongRotationMap(req.lineups);
    const compactSongs = req.songs.map((s) => {
      const rot = rotationMap.get(s.id) || rotationMap.get(s.title.trim().toLowerCase());
      return {
        id: s.id,
        title: s.title,
        artist: s.artist,
        category: s.category,
        original_key: s.original_key,
        tempo_bpm: s.tempo_bpm,
        days_since_last_sung: rot?.daysSinceLastSung ?? null,
        vocal_keys: s.vocal_keys || {},
      };
    });

    const compactMembers = req.members.map((m) => ({
      id: m.id,
      name: m.name,
      role_title: m.role_title,
      vocal_range: m.vocal_range,
    }));

    const resp = await fetch('/api/bgjc-ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        prompt: req.prompt,
        songs: compactSongs,
        members: compactMembers,
        currentLeaderIds: req.currentLeaderIds || [],
      }),
    });
    clearTimeout(timeout);

    if (!resp.ok) {
      return localPlan;
    }

    const data = await resp.json();
    if (!data?.songs || !Array.isArray(data.songs) || data.songs.length === 0) {
      return localPlan;
    }

    const rawLeaderIds: string[] = Array.isArray(data.leaderIds)
      ? data.leaderIds.filter((id: unknown): id is string => typeof id === 'string')
      : [];
    const validLeaders: TeamMember[] = rawLeaderIds
      .map((id) => req.members.find((m) => m.id === id))
      .filter((m): m is TeamMember => Boolean(m))
      .slice(0, 3);

    const leadersToUse = validLeaders.length > 0 ? validLeaders : localPlan.suggestedLeaders;
    const seenSongIds = new Set<string>();
    const verifiedSongs: BgjcAiSuggestedSong[] = [];

    for (let i = 0; i < data.songs.length; i++) {
      const item = data.songs[i];
      const realSong = req.songs.find((s) => s.id === item.songId);
      if (!realSong || seenSongIds.has(realSong.id)) continue;
      seenSongIds.add(realSong.id);

      const matchedLeader =
        (item.leaderId && req.members.find((m) => m.id === item.leaderId)) ||
        leadersToUse[i % Math.max(1, leadersToUse.length)] ||
        null;

      const selectedKey =
        (typeof item.selectedKey === 'string' && item.selectedKey.trim()) ||
        (matchedLeader && realSong.vocal_keys?.[matchedLeader.id]) ||
        realSong.original_key;

      verifiedSongs.push({
        song: realSong,
        category: (item.category || realSong.category || 'JOYFUL').toUpperCase(),
        selected_key: selectedKey,
        assigned_leader: matchedLeader,
        reason: typeof item.reason === 'string' && item.reason.trim() ? item.reason.trim() : 'Recommended by BGJC AI',
        arrangement_note:
          typeof item.arrangementNote === 'string' ? item.arrangementNote.trim() : undefined,
      });
    }

    if (verifiedSongs.length === 0) return localPlan;

    return {
      engine: 'gemini',
      suggestedTitle:
        typeof data.suggestedTitle === 'string' && data.suggestedTitle.trim()
          ? data.suggestedTitle.trim()
          : localPlan.suggestedTitle,
      suggestedTheme:
        typeof data.suggestedTheme === 'string' && data.suggestedTheme.trim()
          ? data.suggestedTheme.trim()
          : localPlan.suggestedTheme,
      suggestedNotes:
        typeof data.suggestedNotes === 'string' && data.suggestedNotes.trim()
          ? data.suggestedNotes.trim()
          : localPlan.suggestedNotes,
      suggestedLeaders: leadersToUse,
      songs: verifiedSongs,
      summary:
        typeof data.summary === 'string' && data.summary.trim()
          ? data.summary.trim()
          : localPlan.summary,
    };
  } catch {
    return localPlan;
  }
}
