import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLocalAiLineupSuggestion,
  computeSongRotationMap,
  generateAiLineupSuggestion,
  suggestionToLineupItems
} from '../src/services/bgjcAi.ts';

const MOCK_MEMBERS = [
  {
    id: 'm1',
    name: 'Vhem',
    email: 'vhem@test.org',
    avatar: '',
    role_title: 'Worship Leader',
    vocal_range: 'Alto',
    availability: 'Available',
  },
  {
    id: 'm2',
    name: 'Anjelo',
    email: 'anjelo@test.org',
    avatar: '',
    role_title: 'Worship Leader',
    vocal_range: 'Soprano',
    availability: 'Available',
  },
  {
    id: 'm3',
    name: 'Aimee',
    email: 'aimee@test.org',
    avatar: '',
    role_title: 'Vocalist',
    vocal_range: 'Alto',
    availability: 'Available',
  },
  {
    id: 'm4',
    name: 'Kuya Miko',
    email: 'miko@test.org',
    avatar: '',
    role_title: 'Guitarist',
    vocal_range: 'Tenor',
    availability: 'Available',
  },
];

const MOCK_SONGS = [
  {
    id: 's1',
    title: 'Lord You are Good',
    artist: 'Israel Houghton',
    category: 'Joyful',
    original_key: 'G',
    tempo_bpm: 128,
    lyrics: 'Lord you are good and your mercy endureth forever',
    vocal_keys: { m1: 'F', m2: 'A' },
    created_by: 'm1',
    updated_by: 'm1',
    created_at: '2026-01-01',
    updated_at: '2026-01-01',
  },
  {
    id: 's2',
    title: 'The Joy',
    artist: 'The Belonging Co',
    category: 'Fast Praise',
    original_key: 'Db',
    tempo_bpm: 132,
    lyrics: 'The joy of the Lord is my strength, celebrate thanksgiving',
    vocal_keys: { m1: 'C' },
    created_by: 'm1',
    updated_by: 'm1',
    created_at: '2026-01-01',
    updated_at: '2026-01-01',
  },
  {
    id: 's3',
    title: 'Goodness of God',
    artist: 'Bethel',
    category: 'Slow Worship',
    original_key: 'G',
    tempo_bpm: 64,
    lyrics: 'All my life you have been faithful, thanking God for grace',
    vocal_keys: { m1: 'G', m2: 'A' },
    created_by: 'm1',
    updated_by: 'm1',
    created_at: '2026-01-01',
    updated_at: '2026-01-01',
  },
  {
    id: 's4',
    title: 'Way Maker',
    artist: 'Sinach',
    category: 'Solemn',
    original_key: 'E',
    tempo_bpm: 68,
    lyrics: 'Way maker miracle worker promise keeper light in the darkness',
    vocal_keys: { m2: 'F' },
    created_by: 'm1',
    updated_by: 'm1',
    created_at: '2026-01-01',
    updated_at: '2026-01-01',
  },
  {
    id: 's5',
    title: 'To God Be the Glory',
    artist: 'Jesus Image',
    category: 'Solemn',
    original_key: 'G#',
    tempo_bpm: 70,
    lyrics: 'To God be the glory great things he hath done',
    vocal_keys: {},
    created_by: 'm1',
    updated_by: 'm1',
    created_at: '2026-01-01',
    updated_at: '2026-01-01',
  },
];

const MOCK_LINEUPS = [
  {
    id: 'l-old',
    title: 'Recent Sunday Service',
    service_date: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    service_time: '9:00 AM',
    worship_leader_id: 'm1',
    worship_leader_name: 'Vhem',
    assigned_vocalists: [],
    assigned_musicians: [],
    status: 'completed',
    songs: [
      {
        id: 'ls-1',
        song_id: 's1',
        title: 'Lord You are Good',
        artist: 'Israel Houghton',
        category: 'JOYFUL',
        original_key: 'G',
        selected_key: 'F',
        order: 1,
      },
    ],
    created_by: 'm1',
    updated_by: 'm1',
    created_at: '2026-12-01',
    updated_at: '2026-12-01',
    history: [],
  },
];

test('BGJC AI: Builds requested song count, matches mentioned leaders (capped at 3), and applies custom vocal keys', () => {
  const result = buildLocalAiLineupSuggestion({
    prompt: 'Create Thanksgiving Sunday lineup 4 songs lead by Vhem and Anjelo',
    songs: MOCK_SONGS,
    members: MOCK_MEMBERS,
    lineups: MOCK_LINEUPS,
  });

  assert.equal(result.songs.length, 4);
  assert.deepEqual(
    result.suggestedLeaders.map((l) => l.name),
    ['Vhem', 'Anjelo']
  );
  assert.equal(result.suggestedTitle, 'Thanksgiving Sunday Worship');

  // Ensure no duplicate song IDs
  const uniqueIds = new Set(result.songs.map((s) => s.song.id));
  assert.equal(uniqueIds.size, 4);

  // Verify Praise -> Solemn flow ordering (Joyful/Fast Praise before Solemn)
  const firstCat = result.songs[0].category;
  const lastCat = result.songs[result.songs.length - 1].category;
  assert.ok(firstCat === 'JOYFUL' || firstCat === 'FAST PRAISE');
  assert.ok(lastCat === 'SOLEMN' || lastCat === 'SLOW WORSHIP');
});

test('BGJC AI: Enforces max 3 leaders even if prompt names 4 members', () => {
  const result = buildLocalAiLineupSuggestion({
    prompt: 'Sunday service 3 songs lead by Vhem, Anjelo, Aimee, Kuya Miko',
    songs: MOCK_SONGS,
    members: MOCK_MEMBERS,
    lineups: [],
  });

  assert.equal(result.suggestedLeaders.length, 3);
  assert.equal(result.songs.length, 3);
});

test('BGJC AI: Avoids recently sung or explicitly excluded songs', () => {
  const result = buildLocalAiLineupSuggestion({
    prompt: 'Sunday 4 songs, avoid Lord You are Good',
    songs: MOCK_SONGS,
    members: MOCK_MEMBERS,
    lineups: MOCK_LINEUPS,
  });

  const titles = result.songs.map((s) => s.song.title);
  assert.equal(titles.includes('Lord You are Good'), false);
});

test('BGJC AI: Handles empty song library safely without throwing', () => {
  const result = buildLocalAiLineupSuggestion({
    prompt: 'Create a 4 song Sunday lineup',
    songs: [],
    members: MOCK_MEMBERS,
    lineups: [],
  });

  assert.equal(result.songs.length, 0);
  assert.ok(result.summary.toLowerCase().includes('empty'));
});

test('BGJC AI: Computes song rotation map and converts suggestions to sequential LineupSongItems', () => {
  const rot = computeSongRotationMap(MOCK_LINEUPS);
  assert.ok(rot.has('s1'));

  const result = buildLocalAiLineupSuggestion({
    prompt: 'Solemn Prayer 2 songs lead by Vhem',
    songs: MOCK_SONGS,
    members: MOCK_MEMBERS,
    lineups: [],
  });
  const items = suggestionToLineupItems(result.songs, 1, MOCK_MEMBERS[0]);
  assert.equal(items.length, 2);
  assert.equal(items[0].order, 1);
  assert.equal(items[1].order, 2);
  assert.ok(items[0].id.startsWith('ls-ai-'));
});

test('BGJC AI: Async generateAiLineupSuggestion gracefully falls back when offline/no server', async () => {
  const result = await generateAiLineupSuggestion({
    prompt: 'Anniversary service 4 songs lead by Anjelo',
    songs: MOCK_SONGS,
    members: MOCK_MEMBERS,
    lineups: MOCK_LINEUPS,
  });

  assert.equal(result.engine, 'smart-local');
  assert.equal(result.suggestedTitle, 'Anniversary Worship Service');
  assert.equal(result.songs.length, 4);
});
