import React, { useState, useMemo } from 'react';
import {
  Music,
  Search,
  Plus,
  Play,
  Tag,
  List,
  LayoutGrid,
  ChevronDown,
  UserPlus,
  MoreVertical,
  FileMusic,
  Eye,
  Edit3,
  Trash2,
  Layers,
  ArrowUpDown
} from 'lucide-react';
import { Song } from '../../types';
import { useWorship } from '../../context/WorshipContext';
import { SongDetailModal } from './SongDetailModal';
import { SongEditModal } from './SongEditModal';
import { CategoryManagerModal } from './CategoryManagerModal';
import { AddToLineupModal } from './AddToLineupModal';

const KEYS = ['ALL', 'C', 'C#', 'Db', 'D', 'D#', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'G#', 'Ab', 'A', 'A#', 'Bb', 'B'];

export const SongLibraryView: React.FC = () => {
  const {
    songs,
    notificationTarget,
    categories,
    saveSong,
    deleteSong,
    playVideo,
    openChords
  } = useWorship();

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedKey, setSelectedKey] = useState('ALL');
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [groupByCategory, setGroupByCategory] = useState(true);
  const [openMenuSongId, setOpenMenuSongId] = useState<string | null>(null);

  // Modals state
  const [viewingSong, setViewingSong] = useState<Song | null>(() => songs.find(s => s.id === notificationTarget) ?? null);
  const [editingSong, setEditingSong] = useState<Song | null>(null);
  const [isAddingSong, setIsAddingSong] = useState(false);
  const [isManagingCats, setIsManagingCats] = useState(false);
  const [songToAddToLineup, setSongToAddToLineup] = useState<Song | null>(null);

  // Filter & sort songs alphabetically
  const filteredSongs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return songs
      .filter((s) => {
        const matchesSearch =
          !q ||
          s.title.toLowerCase().includes(q) ||
          (s.artist && s.artist.toLowerCase().includes(q)) ||
          (s.lyrics && s.lyrics.toLowerCase().includes(q)) ||
          (s.composer && s.composer.toLowerCase().includes(q));
        const matchesCat = selectedCategory === 'ALL' || s.category.toLowerCase() === selectedCategory.toLowerCase();
        const matchesKey = selectedKey === 'ALL' || s.original_key === selectedKey;
        return matchesSearch && matchesCat && matchesKey;
      })
      .sort((a, b) => a.title.localeCompare(b.title));
  }, [songs, search, selectedCategory, selectedKey]);

  // Organize filtered songs into ordered Category sections
  const groupedSections = useMemo(() => {
    const bucket = new Map<string, Song[]>();
    for (const c of categories) {
      bucket.set(c.name.toLowerCase(), []);
    }

    const displayNames = new Map<string, string>();
    for (const c of categories) {
      displayNames.set(c.name.toLowerCase(), c.name);
    }

    for (const song of filteredSongs) {
      const catKey = (song.category || 'Uncategorized').trim().toLowerCase();
      if (!bucket.has(catKey)) {
        bucket.set(catKey, []);
        displayNames.set(catKey, song.category || 'Uncategorized');
      }
      bucket.get(catKey)!.push(song);
    }

    return Array.from(bucket.entries())
      .filter(([, list]) => list.length > 0)
      .map(([key, list]) => ({
        categoryName: displayNames.get(key) || key,
        items: list,
      }));
  }, [filteredSongs, categories]);

  const handlePlaySong = (e: React.MouseEvent, song: Song) => {
    e.stopPropagation();
    if (song.youtube_url) {
      playVideo(song.title, song.youtube_url);
    } else {
      const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(
        `${song.title} ${song.artist || ''} worship song`
      )}`;
      playVideo(song.title, searchUrl);
    }
  };

  const renderSongMenu = (song: Song, isGrid: boolean) => (
    <div className="relative" onClick={(e) => e.stopPropagation()}>
      <button
        onClick={() => setOpenMenuSongId(openMenuSongId === song.id ? null : song.id)}
        className="p-1 rounded-full text-theme-muted hover:text-theme-ivory hover:bg-theme-surface transition-colors cursor-pointer"
        title="Song Options"
      >
        <MoreVertical className={isGrid ? 'w-4 h-4' : 'w-5 h-5'} />
      </button>

      {openMenuSongId === song.id && (
        <div
          className={`absolute right-0 ${isGrid ? 'top-7 w-44' : 'top-8 w-48'} bg-theme-card border border-theme-border rounded-2xl shadow-2xl py-1.5 z-40 animate-fade-in text-xs`}
        >
          <button
            onClick={(e) => {
              e.stopPropagation();
              setViewingSong(song);
              setOpenMenuSongId(null);
            }}
            className="w-full text-left px-3.5 py-2 text-theme-ivory hover:bg-theme-surface hover:text-theme-gold flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5 text-theme-gold" />
            <span>View Details & Lyrics</span>
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              openChords(song);
              setOpenMenuSongId(null);
            }}
            className="w-full text-left px-3.5 py-2 text-theme-ivory hover:bg-theme-surface hover:text-theme-gold flex items-center gap-2 transition-colors cursor-pointer"
          >
            <FileMusic className="w-3.5 h-3.5 text-theme-gold" />
            <span>Chords & Transposer</span>
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              setEditingSong(song);
              setOpenMenuSongId(null);
            }}
            className="w-full text-left px-3.5 py-2 text-theme-ivory hover:bg-theme-surface hover:text-theme-gold flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Edit3 className="w-3.5 h-3.5 text-theme-gold" />
            <span>Edit Song</span>
          </button>
          <div className="my-1 border-t border-theme-border" />
          <button
            onClick={(e) => {
              e.stopPropagation();
              setOpenMenuSongId(null);
              if (window.confirm(`Are you sure you want to delete "${song.title}" from the song library?`)) {
                deleteSong(song.id);
              }
            }}
            className="w-full text-left px-3.5 py-2 text-[#E57373] hover:bg-theme-surface flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5 text-[#E57373]" />
            <span>Delete Song</span>
          </button>
        </div>
      )}
    </div>
  );

  const renderSongCard = (song: Song, isGrid: boolean) => {
    const artistLabel = song.artist?.trim()
      ? song.artist
      : song.composer?.trim()
      ? song.composer
      : 'Worship Team Repertoire';
    const hasLyrics = Boolean(song.lyrics?.trim());
    const hasChords = Boolean(song.chords?.trim());

    if (isGrid) {
      return (
        <div
          key={song.id}
          onClick={() => setViewingSong(song)}
          className={`bg-theme-bg-secondary hover:bg-[#1E1914] rounded-[22px] p-3.5 sm:p-4 border border-theme-border hover:border-theme-gold/50 shadow-sm relative transition-all cursor-pointer group flex flex-col justify-between ${
            openMenuSongId === song.id ? 'z-30' : 'z-0'
          }`}
        >
          <div className="flex items-center justify-between gap-1.5 mb-2.5">
            <button
              onClick={(e) => {
                e.stopPropagation();
                openChords(song);
              }}
              className="px-2.5 py-0.5 rounded-full bg-[#14120F] text-theme-gold border border-theme-gold/50 shadow-[0_0_8px_rgba(229,175,69,0.12)] text-[10px] font-bold hover:scale-105 active:scale-95 transition-transform cursor-pointer shrink-0"
              title="Transpose & Chords"
            >
              Key: {song.original_key || 'C'}
            </button>
            {renderSongMenu(song, true)}
          </div>

          <div className="min-w-0 mb-3 flex-1">
            <h3 className="text-sm sm:text-base font-bold text-theme-ivory tracking-tight leading-snug group-hover:text-theme-gold-light transition-colors line-clamp-2">
              {song.title}
            </h3>
            <p className="text-[11px] sm:text-xs text-theme-muted font-medium mt-1 truncate">
              {artistLabel}
            </p>
            <div className="mt-2 flex items-center gap-1.5 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full bg-[#241F1A] text-theme-muted border border-theme-border text-[10px] font-semibold tracking-wide inline-block truncate max-w-full">
                {song.category}
              </span>
              {song.tempo_bpm && (
                <span className="px-2 py-0.5 rounded-full bg-theme-card text-theme-muted/80 border border-theme-border text-[9.5px] font-semibold">
                  {song.tempo_bpm} BPM
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 pt-2 border-t border-theme-border/60" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={(e) => handlePlaySong(e, song)}
              className="w-8 h-8 rounded-full bg-gradient-to-r from-theme-gold-light to-theme-gold hover:from-[#FFD57E] hover:to-theme-gold text-theme-bg flex items-center justify-center shrink-0 shadow-[0_0_10px_rgba(229,175,69,0.25)] hover:scale-105 active:scale-95 transition-all cursor-pointer"
              title="Play YouTube Video Reference"
            >
              <Play className="w-3.5 h-3.5 fill-theme-bg text-theme-bg ml-0.5" />
            </button>

            <button
              onClick={() => setSongToAddToLineup(song)}
              className="flex-1 py-1.5 px-2 rounded-xl bg-theme-card hover:bg-theme-surface border border-theme-gold/60 hover:border-theme-gold text-theme-ivory flex items-center justify-center gap-1 active:scale-95 transition-all cursor-pointer group/btn min-w-0"
              title="Add to Lineup"
            >
              <UserPlus className="w-3.5 h-3.5 text-theme-gold shrink-0" />
              <span className="text-[11px] font-bold text-theme-ivory group-hover/btn:text-theme-gold truncate">
                + Lineup
              </span>
            </button>
          </div>
        </div>
      );
    }

    return (
      <div
        key={song.id}
        onClick={() => setViewingSong(song)}
        className={`bg-theme-bg-secondary hover:bg-[#1E1914] rounded-[22px] p-4 sm:p-5 border border-theme-border hover:border-theme-gold/50 shadow-sm relative transition-all cursor-pointer group ${
          openMenuSongId === song.id ? 'z-30' : 'z-0'
        }`}
      >
        <div className="absolute top-3.5 right-3.5 z-30" onClick={(e) => e.stopPropagation()}>
          {renderSongMenu(song, false)}
        </div>

        <div className="pr-10 min-w-0">
          <h3 className="text-base sm:text-[17px] font-bold text-theme-ivory tracking-tight leading-snug group-hover:text-theme-gold-light transition-colors truncate">
            {song.title}
          </h3>
          <p className="text-xs sm:text-[13px] text-theme-muted font-medium mt-0.5 truncate">
            {artistLabel}
          </p>
        </div>

        <div className="flex items-center justify-between gap-2.5 mt-3 pt-0.5">
          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
            <span className="px-3 py-1 rounded-full bg-[#241F1A] text-theme-muted border border-theme-border text-[11px] font-semibold tracking-wide">
              {song.category}
            </span>
            <button
              onClick={(e) => {
                e.stopPropagation();
                openChords(song);
              }}
              className="px-3 py-1 rounded-full bg-[#14120F] text-theme-gold border border-theme-gold/50 shadow-[0_0_8px_rgba(229,175,69,0.12)] text-[11px] font-bold hover:scale-105 active:scale-95 transition-transform cursor-pointer"
              title="Transpose & Chords"
            >
              Key: {song.original_key || 'C'}
            </button>
            {song.tempo_bpm && (
              <span className="px-2.5 py-1 rounded-full bg-theme-card text-theme-muted border border-theme-border text-[10px] font-semibold">
                {song.tempo_bpm} BPM
              </span>
            )}
            {hasLyrics && (
              <span className="hidden sm:inline-block px-2 py-1 rounded-full bg-theme-card/70 text-[#79BB8B] border border-[#79BB8B]/25 text-[10px] font-bold">
                Lyrics
              </span>
            )}
            {hasChords && (
              <span className="hidden sm:inline-block px-2 py-1 rounded-full bg-theme-card/70 text-theme-gold/90 border border-theme-gold/25 text-[10px] font-bold">
                Chords
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5 shrink-0" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={(e) => handlePlaySong(e, song)}
              className="w-10 h-10 rounded-full bg-gradient-to-r from-theme-gold-light to-theme-gold hover:from-[#FFD57E] hover:to-theme-gold text-theme-bg flex items-center justify-center shrink-0 shadow-[0_0_12px_rgba(229,175,69,0.3)] hover:scale-105 active:scale-95 transition-all cursor-pointer"
              title="Play YouTube Video Reference"
            >
              <Play className="w-4 h-4 fill-theme-bg text-theme-bg ml-0.5" />
            </button>

            <button
              onClick={() => setSongToAddToLineup(song)}
              className="px-3 py-1.5 rounded-full bg-theme-bg-secondary hover:bg-theme-card border border-theme-gold/70 hover:border-theme-gold text-theme-ivory flex items-center gap-1.5 active:scale-95 transition-all shadow-xs cursor-pointer group/btn"
              title="Add to Lineup"
            >
              <UserPlus className="w-4 h-4 text-theme-ivory group-hover/btn:text-theme-gold shrink-0" />
              <div className="text-left leading-none">
                <span className="text-[10px] font-bold block text-theme-ivory group-hover/btn:text-theme-gold leading-tight">Add to</span>
                <span className="text-[10px] font-bold block text-theme-ivory group-hover/btn:text-theme-gold leading-tight">Lineup</span>
              </div>
            </button>
          </div>
        </div>
      </div>
    );
  };

  const renderSongListOrGrid = (items: Song[]) =>
    viewMode === 'grid' ? (
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {items.map((song) => renderSongCard(song, true))}
      </div>
    ) : (
      <div className="space-y-3">
        {items.map((song) => renderSongCard(song, false))}
      </div>
    );

  const showCategorySections = groupByCategory && selectedCategory === 'ALL' && groupedSections.length > 0;

  return (
    <div className="space-y-4 pb-20 md:pb-8 max-w-7xl mx-auto">
      {/* Click-outside backdrop to dismiss 3-dots menus */}
      {openMenuSongId && (
        <div
          className="fixed inset-0 z-20"
          onClick={() => setOpenMenuSongId(null)}
        />
      )}

      {/* Top Header */}
      <div className="flex items-center gap-3.5">
        <div className="w-14 h-14 rounded-[22px] bg-theme-bg-secondary border border-theme-gold/40 shadow-[0_0_18px_rgba(229,175,69,0.22)] flex items-center justify-center shrink-0">
          <Music className="w-7 h-7 text-theme-gold" />
        </div>
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-theme-ivory leading-tight tracking-tight">
            Song Library
          </h1>
          <p className="text-xs text-theme-muted mt-0.5 leading-snug">
            {songs.length} {songs.length === 1 ? 'song' : 'songs'} · Keys, lyrics and chords
          </p>
        </div>
      </div>

      {/* Action Buttons: Categories & + Add Song */}
      <div className="grid grid-cols-2 gap-3 pt-0.5">
        <button
          onClick={() => setIsManagingCats(true)}
          className="py-3 px-4 rounded-full bg-theme-bg-secondary hover:bg-theme-card text-theme-ivory text-xs sm:text-sm font-bold border border-theme-gold/60 hover:border-theme-gold shadow-xs active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer group"
        >
          <Tag className="w-4 h-4 text-theme-gold" />
          <span>Categories</span>
        </button>

        <button
          onClick={() => setIsAddingSong(true)}
          className="py-3 px-4 rounded-full bg-gradient-to-r from-theme-gold-light to-theme-gold hover:from-[#FFD57E] hover:to-theme-gold text-theme-bg text-xs sm:text-sm font-black shadow-[0_4px_16px_rgba(229,175,69,0.28)] active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4 text-theme-bg stroke-[2.5]" />
          <span>Add Song</span>
        </button>
      </div>

      {/* Search & Filter Controls Container */}
      <div className="bg-theme-bg-secondary p-3 sm:p-4 rounded-[24px] border border-theme-border space-y-3 shadow-sm">
        <div className="relative">
          <Search className="w-4 h-4 text-theme-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search by title, artist, composer or lyrics"
            placeholder="Search songs or artists"
            className="w-full text-xs sm:text-[13px] pl-10 pr-4 py-2.5 rounded-full border border-theme-border bg-theme-card text-theme-ivory focus:border-theme-gold focus:outline-none transition-all placeholder:text-theme-muted/60 font-medium"
          />
        </div>

        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            {/* Key Selector Pill */}
            <div className="relative">
              <select
                value={selectedKey}
                onChange={(e) => setSelectedKey(e.target.value)}
                className="appearance-none bg-theme-card border border-theme-border hover:border-theme-gold/40 text-xs font-bold text-theme-ivory pl-3.5 pr-8 py-2 rounded-xl focus:outline-none cursor-pointer shadow-2xs"
              >
                {KEYS.map((k) => (
                  <option key={k} value={k} className="bg-theme-card text-theme-ivory">
                    {k === 'ALL' ? 'Key: All Keys' : `Key: ${k}`}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-theme-muted absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {/* Group by Category / A-Z Toggle */}
            <button
              type="button"
              onClick={() => setGroupByCategory((prev) => !prev)}
              className={`px-3 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-all cursor-pointer ${
                groupByCategory
                  ? 'bg-theme-card text-theme-gold border-theme-gold/50'
                  : 'bg-theme-card text-theme-muted border-theme-border hover:text-theme-ivory'
              }`}
              title="Toggle Category Grouping vs A-Z"
            >
              {groupByCategory ? <Layers className="w-3.5 h-3.5" /> : <ArrowUpDown className="w-3.5 h-3.5" />}
              <span>{groupByCategory ? 'Grouped' : 'A–Z'}</span>
            </button>
          </div>

          {/* View Mode Toggle (List / Grid) */}
          <div className="flex items-center gap-1 bg-theme-card p-1 rounded-xl border border-theme-border">
            <button
              onClick={() => setViewMode('table')}
              className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-theme-bg-secondary text-theme-gold border border-theme-gold shadow-[0_0_8px_rgba(229,175,69,0.25)]'
                  : 'text-theme-muted hover:text-theme-ivory'
              }`}
              title="List View"
            >
              <List className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-theme-bg-secondary text-theme-gold border border-theme-gold shadow-[0_0_8px_rgba(229,175,69,0.25)]'
                  : 'text-theme-muted hover:text-theme-ivory'
              }`}
              title="Grid View"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Category Pills Slider */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        <button
          onClick={() => setSelectedCategory('ALL')}
          className={`px-4 py-2 rounded-full text-xs font-bold shrink-0 transition-all cursor-pointer ${
            selectedCategory === 'ALL'
              ? 'bg-theme-bg-secondary text-theme-gold border border-theme-gold shadow-[0_0_10px_rgba(229,175,69,0.25)]'
              : 'bg-theme-card text-theme-ivory border border-theme-border hover:bg-theme-surface'
          }`}
        >
          All Categories ({songs.length})
        </button>
        {categories.map((c) => {
          const count = songs.filter(s => s.category.toLowerCase() === c.name.toLowerCase()).length;
          const isSelected = selectedCategory.toLowerCase() === c.name.toLowerCase();
          return (
            <button
              key={c.id}
              onClick={() => setSelectedCategory(c.name)}
              className={`px-4 py-2 rounded-full text-xs font-bold shrink-0 transition-all cursor-pointer ${
                isSelected
                  ? 'bg-theme-bg-secondary text-theme-gold border border-theme-gold shadow-[0_0_10px_rgba(229,175,69,0.25)]'
                  : 'bg-theme-card text-theme-ivory border border-theme-border hover:bg-theme-surface'
              }`}
            >
              {c.name} {count > 0 && `(${count})`}
            </button>
          );
        })}
      </div>

      {/* Song List Content */}
      {songs.length === 0 ? (
        <div className="bg-theme-card rounded-3xl p-12 sm:p-16 text-center border border-theme-border shadow-sm flex flex-col items-center justify-center">
          <div className="w-16 h-16 rounded-3xl bg-theme-bg-secondary border border-theme-border text-theme-gold flex items-center justify-center mb-4 shadow-inner">
            <Music className="w-8 h-8 text-theme-gold" />
          </div>
          <h3 className="text-base sm:text-lg font-bold text-theme-ivory">Song Library is Empty</h3>
          <p className="text-xs text-theme-muted mt-1 max-w-md">
            Start building your worship team's central repertoire! Add your church's praise & worship songs with lyrics, chords, original keys, vocal keys, and YouTube references.
          </p>
          <button
            onClick={() => setIsAddingSong(true)}
            className="mt-5 flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-theme-gold-light to-theme-gold text-theme-bg text-xs font-black shadow-md transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4 text-theme-bg" />
            <span>Add First Song</span>
          </button>
        </div>
      ) : filteredSongs.length === 0 ? (
        <div className="bg-theme-card rounded-3xl p-12 text-center border border-theme-border shadow-sm">
          <Music className="w-10 h-10 text-theme-muted/40 mx-auto mb-3" />
          <h3 className="text-base font-bold text-theme-ivory">No songs found</h3>
          <p className="text-xs text-theme-muted mt-1 max-w-sm mx-auto">
            Try adjusting your search query, key filter, or category selector.
          </p>
          <button
            onClick={() => {
              setSearch('');
              setSelectedCategory('ALL');
              setSelectedKey('ALL');
            }}
            className="mt-4 px-4 py-2 rounded-2xl bg-theme-surface hover:bg-theme-border text-theme-ivory border border-theme-border text-xs font-bold transition-colors cursor-pointer"
          >
            Clear Filters
          </button>
        </div>
      ) : showCategorySections ? (
        <div className="space-y-6">
          {groupedSections.map((section) => (
            <section key={section.categoryName} className="space-y-3">
              <div className="flex items-center gap-2.5 px-1">
                <div className="w-2 h-2 rounded-full bg-theme-gold shadow-[0_0_8px_rgba(229,175,69,0.6)] shrink-0" />
                <h2 className="text-xs sm:text-sm font-black uppercase tracking-wider text-theme-ivory">
                  {section.categoryName}
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-theme-gold/15 text-theme-gold-light border border-theme-gold/30">
                  {section.items.length}
                </span>
                <div className="h-[1px] flex-1 bg-gradient-to-r from-theme-border to-transparent" />
              </div>

              {renderSongListOrGrid(section.items)}
            </section>
          ))}
        </div>
      ) : (
        renderSongListOrGrid(filteredSongs)
      )}

      {/* Modals */}
      {viewingSong && (
        <SongDetailModal
          song={viewingSong}
          onClose={() => setViewingSong(null)}
          onEdit={(s) => {
            setViewingSong(null);
            setEditingSong(s);
          }}
          onDelete={(id) => deleteSong(id)}
          onAddToLineup={(s) => {
            setViewingSong(null);
            setSongToAddToLineup(s);
          }}
        />
      )}

      {(isAddingSong || editingSong) && (
        <SongEditModal
          song={editingSong}
          onClose={() => {
            setIsAddingSong(false);
            setEditingSong(null);
          }}
          onSave={(s) => {
            saveSong(s);
            setIsAddingSong(false);
            setEditingSong(null);
          }}
        />
      )}

      {isManagingCats && (
        <CategoryManagerModal onClose={() => setIsManagingCats(false)} />
      )}

      {songToAddToLineup && (
        <AddToLineupModal
          song={songToAddToLineup}
          onClose={() => setSongToAddToLineup(null)}
        />
      )}
    </div>
  );
};
