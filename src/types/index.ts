export type AccountRole = 'super_admin' | 'admin' | 'ministry_member';

export interface TeamMember {
  id: string;
  username?: string;
  name: string;
  email: string;
  avatar: string;
  role?: AccountRole;
  role_title: string;
  vocal_range: 'Soprano' | 'Mezzo-Soprano' | 'Alto' | 'Tenor' | 'Baritone' | 'Bass' | 'Instrumentalist';
  instrument?: string;
  notes?: string;
  availability: 'Available' | 'Rehearsal Only' | 'Traveling' | 'Travel' | 'Limited Availability' | 'Unavailable' | 'On Break';
  availability_start?: string | null;
  availability_end?: string | null;
  availability_note?: string | null;
  phone?: string;
  joined_at?: string;
}

export interface SongCategory {
  id: string;
  name: string;
  is_default?: boolean;
}

export interface Song {
  id: string;
  title: string;
  artist: string;
  composer?: string;
  genre?: string;
  category: string; // Joyful, Fast Praise, Slow Worship, Solemn, Hymns, Intimate Worship, Uplifting, Thanksgiving, Tagalog Worship, English Worship, etc.
  original_key: string;
  tempo_bpm?: number;
  time_signature?: string;
  youtube_url?: string;
  spotify_url?: string;
  lyrics: string;
  chords?: string;
  song_notes?: string;
  vocal_keys: Record<string, string>; // vocalist_id -> key (e.g. { "m-1": "D", "m-2": "C" })
  created_by: string;
  updated_by: string;
  created_at: string;
  updated_at: string;
}

export interface LineupSongItem {
  id: string;
  song_id: string;
  title: string;
  artist: string;
  category: string;
  original_key: string;
  selected_key: string;
  assigned_vocalist_id?: string;
  assigned_vocalist_name?: string;
  youtube_url?: string;
  notes?: string;
  order: number;
}

export interface LineupHistoryItem {
  id: string;
  action: string;
  user_name: string;
  timestamp: string;
}

export interface ServiceLineup {
  id: string;
  title: string; // e.g. "Sunday Worship Service"
  service_date: string; // YYYY-MM-DD
  service_time: string; // "9:00 AM"
  worship_leader_id: string;
  worship_leader_name: string;
  worship_leaders?: Array<{
    id: string;
    name: string;
    role?: string;
    avatar?: string;
  }>;
  assigned_vocalists: Array<{
    id: string;
    name: string;
    role?: string;
    vocal_range?: string;
    avatar?: string;
  }>;
  assigned_musicians: Array<{
    id: string;
    name: string;
    instrument: string;
    avatar?: string;
  }>;
  status: 'draft' | 'published' | 'upcoming' | 'ongoing' | 'completed' | 'cancelled';
  songs: LineupSongItem[];
  theme?: string;
  notes?: string;
  created_by: string;
  updated_by: string;
  created_at: string;
  updated_at: string;
  history: LineupHistoryItem[];
}

export interface RehearsalParticipant {
  member_id: string;
  member_name: string;
  rsvp: 'going' | 'maybe' | 'cant_go' | 'pending';
}

export interface Rehearsal {
  id: string;
  title: string;
  type: 'Worship Rehearsal' | 'Sunday Service' | 'Soundcheck' | 'Team Meeting' | 'Special Event';
  date: string; // YYYY-MM-DD
  start_time: string; // "4:00 PM"
  end_time: string; // "6:00 PM"
  venue: string; // "Main Sanctuary"
  prep_notes: string;
  lineup_id?: string;
  participants: RehearsalParticipant[];
  created_by: string;
  created_at: string;
}

export interface ChatAttachment {
  url: string;
  name: string;
  type: 'image' | 'file';
  size?: string;
}

export interface ChatMessage {
  id: string;
  conversation_id: string;
  sender_id: string;
  sender_name: string;
  sender_avatar: string;
  content: string;
  attachments?: ChatAttachment[];
  reply_to?: {
    id: string;
    sender_name: string;
    content: string;
  };
  reactions: Record<string, string[]>; // emoji -> array of user_names e.g. { "🙏": ["John", "Sarah"] }
  created_at: string;
}

export interface Conversation {
  id: string;
  name: string;
  is_direct: boolean;
  channel_type?: 'general' | 'lineups' | 'vocalists' | 'band' | 'prayer';
  description?: string;
  participant_ids: string[];
  last_message?: string;
  last_message_at?: string;
  unread_count?: number;
}

export interface NotificationItem {
  target_id?: string;
  read_by?: string[];
  actor_id?: string;
  id: string;
  title: string;
  message: string;
  type: 'lineup' | 'song' | 'rehearsal';
  link_module?: string;
  is_read: boolean;
  created_at: string;
}

export interface TeamActivity {
  user_id?: string;
  id: string;
  user_name: string;
  user_avatar: string;
  action: string;
  timestamp: string;
  target?: string;
}
