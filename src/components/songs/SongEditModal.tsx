import React, { useState } from 'react';
import {
  X,
  AlertTriangle,
  Mic,
  Music,
  Video,
  FileText,
  FileMusic,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Sliders
} from 'lucide-react';
import { Song } from '../../types';
import { useWorship } from '../../context/WorshipContext';

const KEYS = [
  'C', 'C#', 'Db', 'D', 'D#', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'G#', 'Ab', 'A', 'A#', 'Bb', 'B'
];

const QUICK_KEYS = ['C', 'D', 'E', 'F', 'G', 'A', 'Bb'];

interface SongEditModalProps {
  song: Song | null;
  onClose: () => void;
  onSave: (song: Song) => void;
}

export const SongEditModal: React.FC<SongEditModalProps> = ({
  song,
  onClose,
  onSave
}) => {
  const { categories, members, checkDuplicateSong, currentUser } = useWorship();

  const [title, setTitle] = useState(song ? song.title : '');
  const [artist, setArtist] = useState(song ? song.artist : '');
  const [composer, setComposer] = useState(song?.composer || '');
  const [category, setCategory] = useState(song ? song.category : (categories[0]?.name || 'Joyful'));
  const [originalKey, setOriginalKey] = useState(song ? song.original_key : 'G');
  const [tempoBpm, setTempoBpm] = useState<number | undefined>(song?.tempo_bpm);
  const [timeSignature, setTimeSignature] = useState(song?.time_signature || '4/4');
  const [youtubeUrl, setYoutubeUrl] = useState(song?.youtube_url || '');
  const [lyrics, setLyrics] = useState(song?.lyrics || '');
  const [chords, setChords] = useState(song?.chords || '');
  const [songNotes, setSongNotes] = useState(song?.song_notes || '');
  const [vocalKeys, setVocalKeys] = useState<Record<string, string>>(song?.vocal_keys || {});

  const [textTab, setTextTab] = useState<'lyrics' | 'chords' | 'both'>('lyrics');
  const customKeysCount = Object.keys(vocalKeys).length;
  const [isVocalKeysOpen, setIsVocalKeysOpen] = useState(customKeysCount > 0);

  // Duplicate warning
  const duplicate = title ? checkDuplicateSong(title, artist, song?.id) : undefined;
  const vocalMembers = members.filter((m) => m.vocal_range !== 'Instrumentalist');

  const handleVocalKeyChange = (vocalistId: string, key: string) => {
    if (!key) {
      const next = { ...vocalKeys };
      delete next[vocalistId];
      setVocalKeys(next);
    } else {
      setVocalKeys({
        ...vocalKeys,
        [vocalistId]: key
      });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !artist.trim()) return;

    const newSong: Song = {
      id: song ? song.id : `song-${Date.now()}`,
      title: title.trim(),
      artist: artist.trim(),
      composer: composer.trim() || undefined,
      genre: song?.genre || undefined,
      category,
      original_key: originalKey,
      tempo_bpm: tempoBpm ? Number(tempoBpm) : undefined,
      time_signature: timeSignature,
      youtube_url: youtubeUrl.trim() || undefined,
      spotify_url: song?.spotify_url || undefined,
      lyrics: lyrics.trim(),
      chords: chords.trim() || undefined,
      song_notes: songNotes.trim() || undefined,
      vocal_keys: vocalKeys,
      created_by: song ? song.created_by : currentUser.name,
      updated_by: currentUser.name,
      created_at: song ? song.created_at : new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    onSave(newSong);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-5 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="bg-[#14110D] rounded-3xl max-w-2xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-[#393027] animate-slide-up overflow-hidden text-[#FFF5E6]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-[#393027] bg-[#181510] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#29231C] to-[#181510] border border-[#E5AF45]/40 text-[#E5AF45] flex items-center justify-center shrink-0">
              <Music className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-[#FFF5E6] leading-tight truncate">
                {song ? 'Edit Worship Song' : 'Add New Worship Song'}
              </h2>
              <p className="text-[11px] text-[#B8ADA0] truncate mt-0.5">
                Step-by-step form — only Title, Artist, Category & Key are required
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-[#B8ADA0] hover:text-[#FFF5E6] hover:bg-[#29231C] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Organized Scrollable Step Cards Body */}
        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
          <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
            {/* Duplicate Song Warning Banner */}
            {duplicate && (
              <div className="p-3.5 rounded-2xl bg-amber-950/40 border border-amber-800/60 flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-[#FFC85C] shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-bold text-[#FFC85C]">Possible Duplicate Song Detected</h4>
                  <p className="text-[11px] text-[#FFF5E6]/90 mt-0.5">
                    <strong>"{duplicate.title}"</strong> by <strong>{duplicate.artist}</strong> is already in your library ({duplicate.category}, Key {duplicate.original_key}).
                  </p>
                </div>
              </div>
            )}

            {/* STEP 1: Song Identity */}
            <section className="bg-[#181510] rounded-3xl p-4 sm:p-5 border border-[#393027] space-y-3.5">
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#393027]/70">
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#E5AF45]/15 border border-[#E5AF45]/40 text-[#E5AF45] text-xs font-black flex items-center justify-center shrink-0">
                    1
                  </span>
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-[#FFF5E6] leading-tight">
                      Song Identity
                    </h3>
                    <p className="text-[10.5px] text-[#B8ADA0]">
                      Enter the main song title and original artist or ministry
                    </p>
                  </div>
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#E5AF45] px-2 py-0.5 rounded-full bg-[#211C17] border border-[#393027]">
                  Required
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-[#B8ADA0] uppercase tracking-wider block mb-1.5">
                    Song Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Ang Lahat Ay Magsasaya"
                    className="w-full text-xs font-semibold p-3 rounded-2xl border border-[#393027] bg-[#211C17] text-[#FFF5E6] placeholder:text-[#B8ADA0]/50 focus:outline-none focus:border-[#E5AF45]"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-[#B8ADA0] uppercase tracking-wider block mb-1.5">
                    Artist / Original Performer *
                  </label>
                  <input
                    type="text"
                    required
                    value={artist}
                    onChange={(e) => setArtist(e.target.value)}
                    placeholder="e.g. Malayang Pilipino / Sinach"
                    className="w-full text-xs font-semibold p-3 rounded-2xl border border-[#393027] bg-[#211C17] text-[#FFF5E6] placeholder:text-[#B8ADA0]/50 focus:outline-none focus:border-[#E5AF45]"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-[#B8ADA0] uppercase tracking-wider block mb-1.5">
                  Composer / Sub-genre <span className="text-[#B8ADA0]/60 font-medium normal-case">(Optional)</span>
                </label>
                <input
                  type="text"
                  value={composer}
                  onChange={(e) => setComposer(e.target.value)}
                  placeholder="e.g. Tagalog Praise / Contemporary Worship"
                  className="w-full text-xs p-3 rounded-2xl border border-[#393027] bg-[#211C17] text-[#FFF5E6] placeholder:text-[#B8ADA0]/50 focus:outline-none focus:border-[#E5AF45]"
                />
              </div>
            </section>

            {/* STEP 2: Musical Setup & Reference */}
            <section className="bg-[#181510] rounded-3xl p-4 sm:p-5 border border-[#393027] space-y-3.5">
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#393027]/70">
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#E5AF45]/15 border border-[#E5AF45]/40 text-[#E5AF45] text-xs font-black flex items-center justify-center shrink-0">
                    2
                  </span>
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-[#FFF5E6] leading-tight">
                      Musical Setup & Reference
                    </h3>
                    <p className="text-[10.5px] text-[#B8ADA0]">
                      Choose worship category, key signature, tempo, and reference video
                    </p>
                  </div>
                </div>
                <Sliders className="w-4 h-4 text-[#E5AF45]/70 shrink-0" />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-[#B8ADA0] uppercase tracking-wider block mb-1.5">
                    Category *
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full text-xs font-semibold p-3 rounded-2xl border border-[#393027] bg-[#211C17] text-[#FFF5E6] focus:outline-none focus:border-[#E5AF45] cursor-pointer"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.name} className="bg-[#211C17] text-[#FFF5E6]">
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-[#B8ADA0] uppercase tracking-wider block mb-1.5">
                    Original Key *
                  </label>
                  <select
                    value={originalKey}
                    onChange={(e) => setOriginalKey(e.target.value)}
                    className="w-full text-xs p-3 rounded-2xl border border-[#E5AF45]/50 bg-[#211C17] text-[#E5AF45] focus:outline-none focus:border-[#E5AF45] font-black cursor-pointer"
                  >
                    {KEYS.map((k) => (
                      <option key={k} value={k} className="bg-[#211C17] text-[#E5AF45]">
                        Key of {k}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-[#B8ADA0] uppercase tracking-wider block mb-1.5">
                    Tempo (BPM)
                  </label>
                  <input
                    type="number"
                    value={tempoBpm || ''}
                    onChange={(e) => setTempoBpm(e.target.value ? Number(e.target.value) : undefined)}
                    placeholder="e.g. 120"
                    className="w-full text-xs p-3 rounded-2xl border border-[#393027] bg-[#211C17] text-[#FFF5E6] placeholder:text-[#B8ADA0]/50 focus:outline-none focus:border-[#E5AF45]"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-[#B8ADA0] uppercase tracking-wider block mb-1.5">
                    Time Sig.
                  </label>
                  <select
                    value={timeSignature}
                    onChange={(e) => setTimeSignature(e.target.value)}
                    className="w-full text-xs p-3 rounded-2xl border border-[#393027] bg-[#211C17] text-[#FFF5E6] focus:outline-none focus:border-[#E5AF45] cursor-pointer"
                  >
                    <option value="4/4" className="bg-[#211C17] text-[#FFF5E6]">4/4</option>
                    <option value="3/4" className="bg-[#211C17] text-[#FFF5E6]">3/4</option>
                    <option value="6/8" className="bg-[#211C17] text-[#FFF5E6]">6/8</option>
                    <option value="2/4" className="bg-[#211C17] text-[#FFF5E6]">2/4</option>
                  </select>
                </div>
              </div>

              {/* Quick Key Chips */}
              <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                <span className="text-[10px] font-bold text-[#B8ADA0] uppercase tracking-wider mr-1">
                  Quick Key:
                </span>
                {QUICK_KEYS.map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setOriginalKey(k)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                      originalKey === k
                        ? 'bg-[#E5AF45] text-[#100E0B] border-[#E5AF45] shadow-xs'
                        : 'bg-[#211C17] text-[#B8ADA0] border-[#393027] hover:text-[#FFF5E6] hover:border-[#E5AF45]/40'
                    }`}
                  >
                    {k}
                  </button>
                ))}
              </div>

              {/* YouTube Reference */}
              <div>
                <label className="text-[11px] font-bold text-[#B8ADA0] uppercase tracking-wider block mb-1.5">
                  YouTube Reference Link <span className="text-[#B8ADA0]/60 font-medium normal-case">(Optional)</span>
                </label>
                <div className="relative flex items-center">
                  <Video className="w-4 h-4 text-red-500 absolute left-3.5 pointer-events-none" />
                  <input
                    type="url"
                    value={youtubeUrl}
                    onChange={(e) => setYoutubeUrl(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=..."
                    className="w-full text-xs pl-10 pr-3 py-3 rounded-2xl border border-[#393027] bg-[#211C17] text-[#FFF5E6] placeholder:text-[#B8ADA0]/50 focus:outline-none focus:border-[#E5AF45]"
                  />
                </div>
              </div>
            </section>

            {/* STEP 3: Lyrics, Chords & Notes */}
            <section className="bg-[#181510] rounded-3xl p-4 sm:p-5 border border-[#393027] space-y-3.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2.5 border-b border-[#393027]/70">
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#E5AF45]/15 border border-[#E5AF45]/40 text-[#E5AF45] text-xs font-black flex items-center justify-center shrink-0">
                    3
                  </span>
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-[#FFF5E6] leading-tight">
                      Lyrics, Chords & Arrangement Notes
                    </h3>
                    <p className="text-[10.5px] text-[#B8ADA0]">
                      Paste lyrics or chord charts cleanly (all optional)
                    </p>
                  </div>
                </div>

                {/* Clean View Toggle */}
                <div className="flex items-center gap-1 bg-[#211C17] p-1 rounded-xl border border-[#393027] self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={() => setTextTab('lyrics')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer ${
                      textTab === 'lyrics'
                        ? 'bg-[#E5AF45] text-[#100E0B]'
                        : 'text-[#B8ADA0] hover:text-[#FFF5E6]'
                    }`}
                  >
                    <FileText className="w-3 h-3" />
                    <span>Lyrics</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTextTab('chords')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer ${
                      textTab === 'chords'
                        ? 'bg-[#E5AF45] text-[#100E0B]'
                        : 'text-[#B8ADA0] hover:text-[#FFF5E6]'
                    }`}
                  >
                    <FileMusic className="w-3 h-3" />
                    <span>Chords</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTextTab('both')}
                    className={`hidden sm:flex px-2.5 py-1 rounded-lg text-[11px] font-bold items-center gap-1 transition-all cursor-pointer ${
                      textTab === 'both'
                        ? 'bg-[#E5AF45] text-[#100E0B]'
                        : 'text-[#B8ADA0] hover:text-[#FFF5E6]'
                    }`}
                  >
                    <span>Both</span>
                  </button>
                </div>
              </div>

              <div className={textTab === 'both' ? 'grid grid-cols-1 sm:grid-cols-2 gap-3.5' : 'space-y-3'}>
                {(textTab === 'lyrics' || textTab === 'both') && (
                  <div>
                    <label className="text-[11px] font-bold text-[#B8ADA0] uppercase tracking-wider block mb-1.5">
                      Lyrics (Formatted by Verse / Chorus)
                    </label>
                    <textarea
                      rows={6}
                      value={lyrics}
                      onChange={(e) => setLyrics(e.target.value)}
                      placeholder="[Verse 1]&#10;Ang lahat ay magsasaya&#10;Papurihan ang Diyos Ama..."
                      className="w-full text-xs font-sans p-3 rounded-2xl border border-[#393027] bg-[#211C17] text-[#FFF5E6] placeholder:text-[#B8ADA0]/50 focus:outline-none focus:border-[#E5AF45] leading-relaxed"
                    />
                  </div>
                )}

                {(textTab === 'chords' || textTab === 'both') && (
                  <div>
                    <label className="text-[11px] font-bold text-[#B8ADA0] uppercase tracking-wider block mb-1.5">
                      Chords & Lead Sheet
                    </label>
                    <textarea
                      rows={6}
                      value={chords}
                      onChange={(e) => setChords(e.target.value)}
                      placeholder="[Verse 1]&#10;G             C&#10;Ang lahat ay magsasaya..."
                      className="w-full text-xs font-mono p-3 rounded-2xl border border-[#393027] bg-[#211C17] text-[#FFF5E6] placeholder:text-[#B8ADA0]/50 focus:outline-none focus:border-[#E5AF45] leading-relaxed"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="text-[11px] font-bold text-[#B8ADA0] uppercase tracking-wider block mb-1.5">
                  Song & Arrangement Notes <span className="text-[#B8ADA0]/60 font-medium normal-case">(Optional)</span>
                </label>
                <input
                  type="text"
                  value={songNotes}
                  onChange={(e) => setSongNotes(e.target.value)}
                  placeholder="e.g. Build up drums on bridge, transition smoothly into next song"
                  className="w-full text-xs p-3 rounded-2xl border border-[#393027] bg-[#211C17] text-[#FFF5E6] placeholder:text-[#B8ADA0]/50 focus:outline-none focus:border-[#E5AF45]"
                />
              </div>
            </section>

            {/* STEP 4: Collapsible Individual Singer Keys */}
            <section className="bg-[#181510] rounded-3xl border border-[#393027] overflow-hidden">
              <button
                type="button"
                onClick={() => setIsVocalKeysOpen((prev) => !prev)}
                className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#211C17]/60 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-6 h-6 rounded-full bg-[#E5AF45]/15 border border-[#E5AF45]/40 text-[#E5AF45] text-xs font-black flex items-center justify-center shrink-0">
                    4
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-xs sm:text-sm font-bold text-[#FFF5E6]">
                        Individual Singer Vocal Keys
                      </h3>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#211C17] text-[#E5AF45] border border-[#E5AF45]/30">
                        {customKeysCount > 0 ? `${customKeysCount} Customized` : 'Optional'}
                      </span>
                    </div>
                    <p className="text-[10.5px] text-[#B8ADA0] truncate mt-0.5">
                      Default is Key of {originalKey} unless set differently per singer
                    </p>
                  </div>
                </div>
                {isVocalKeysOpen ? (
                  <ChevronUp className="w-4 h-4 text-[#E5AF45] shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[#E5AF45] shrink-0" />
                )}
              </button>

              {isVocalKeysOpen && (
                <div className="px-4 sm:px-5 pb-4 pt-1 border-t border-[#393027]/70 space-y-2.5">
                  {vocalMembers.length === 0 ? (
                    <p className="text-xs text-[#B8ADA0] py-2">No vocalists in directory yet.</p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1.5">
                      {vocalMembers.map((member) => (
                        <div
                          key={member.id}
                          className="flex items-center justify-between p-2.5 rounded-2xl bg-[#211C17] border border-[#393027] text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0 pr-2">
                            <span className="w-6 h-6 rounded-full bg-[#100E0B] text-[#E5AF45] border border-[#E5AF45]/40 flex items-center justify-center text-[10px] font-bold shrink-0">
                              {member.name[0]}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-[#FFF5E6] leading-tight">
                                {member.name}
                              </p>
                              <p className="text-[10px] text-[#B8ADA0] leading-tight">
                                {member.vocal_range}
                              </p>
                            </div>
                          </div>

                          <select
                            value={vocalKeys[member.id] || ''}
                            onChange={(e) => handleVocalKeyChange(member.id, e.target.value)}
                            className="text-xs font-bold px-2 py-1.5 rounded-xl border border-[#E5AF45]/40 bg-[#100E0B] text-[#E5AF45] cursor-pointer"
                          >
                            <option value="" className="bg-[#211C17] text-[#B8ADA0]">
                              Default ({originalKey})
                            </option>
                            {KEYS.map((k) => (
                              <option key={k} value={k} className="bg-[#211C17] text-[#E5AF45]">
                                Key of {k}
                              </option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </section>
          </div>

          {/* Footer Summary & Submit */}
          <div className="px-5 py-3.5 border-t border-[#393027] bg-[#181510] flex items-center justify-between gap-3 shrink-0 flex-wrap">
            <div className="hidden sm:flex items-center gap-2 text-[11px] text-[#B8ADA0]">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#E5AF45]" />
              <span>
                <strong className="text-[#FFF5E6]">{category}</strong> • Key <strong className="text-[#E5AF45]">{originalKey}</strong>
                {tempoBpm ? ` • ${tempoBpm} BPM` : ''}
              </span>
            </div>

            <div className="flex items-center justify-end gap-2.5 ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-2xl text-xs font-semibold text-[#B8ADA0] hover:text-[#FFF5E6] hover:bg-[#29231C] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-2xl text-xs font-black bg-gradient-to-r from-[#FFC85C] to-[#E5AF45] hover:from-[#FFD57E] hover:to-[#E5AF45] text-[#100E0B] transition-all shadow-[0_4px_16px_rgba(229,175,69,0.28)] cursor-pointer active:scale-95"
              >
                {song ? 'Update Song' : 'Add to Song Library'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
