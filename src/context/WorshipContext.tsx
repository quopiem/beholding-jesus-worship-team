import { notify as showNotice } from '../components/common/ToastRegion';
import React, { createContext, useContext, useState, useEffect } from 'react';
import confetti from 'canvas-confetti';
import {
  TeamMember,
  AccountRole,
  SongCategory,
  Song,
  ServiceLineup,
  Rehearsal,
  NotificationItem,
  TeamActivity,
} from '../types';
import { StorageService } from '../services/storage';
import { pullAllFromSupabase, syncRecordToSupabase, deleteRecordFromSupabase, sanitizeRecordForSupabase, getSupabase } from '../services/supabase';
import { AuthService, type CodeEntry, type AccountResult } from '../services/auth';
import { isAdminUser, isSuperAdminUser } from '../utils/teamRoles';
import { cleanLineupNotes, publicationNotice } from '../utils/lineupPublishing';
import { parseServiceDateTime } from '../utils/serviceSchedule';
import { dispatchPushBroadcast } from '../services/pushNotifications';
import { memberNotices } from '../utils/notifications';

export type AppModule = 
  | 'dashboard'
  | 'songs'
  | 'vocalists'
  | 'lineups'
  | 'rehearsals'
  | 'practice'
  | 'live'
  | 'presentation'
  | 'admin';

interface WorshipContextType {
  isOnline: boolean;
  // Navigation & View State
  activeModule: AppModule;
  setActiveModule: (module: AppModule) => void;
  practiceSongId: string;
  setPracticeSongId: (id:string) => void;

  // Active User / Auth Portal
  currentUser: TeamMember;
  setCurrentUser: (member: TeamMember) => void;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  recoveryVerified?: boolean;
  badgeRoles: ReadonlyMap<string, AccountRole>;
  isAuthModalOpen: boolean;
  setIsAuthModalOpen: (open: boolean) => void;
  isUserModalOpen: boolean; // Alias for backward compatibility
  setIsUserModalOpen: (open: boolean) => void;
  completeLogin: (user:TeamMember)=>void;
  loginUser: (username:string,password:string,entry?:CodeEntry)=>Promise<AccountResult>;
  updatePhoto: (avatar:string)=>Promise<AccountResult>;
  registerUser: (data: {
    username: string;
    fullName: string;
    password: string;
    email?: string;
    roleTitle?: string;
    vocalRange?: TeamMember['vocal_range'];
    instrument?: string;
  }) => Promise<{ success: boolean; error?: string }>;
  logoutUser: () => void;
  requestGmailResetCode: (identifier: string) => Promise<{
    success: boolean;
    challengeToken?: string;
    username?: string;
    maskedEmail?: string;
    error?: string;
  }>;
  verifyGmailOtpOnly: (params: {
    challengeToken: string;
    otp: string;
  }) => Promise<{ success: boolean; resetToken?: string; username?: string; error?: string }>;
  verifyGmailResetCode: (params: {
    resetToken: string;
    newPassword: string;
  }) => Promise<{ success: boolean; username?: string; error?: string }>;
  enrollment: { email: string; challengeToken?: string; error?: string } | null;
  clearEnrollment: () => void;
  changeOwnPassword: (currentPassword:string,newPassword:string,entry?:CodeEntry)=>Promise<AccountResult>;
  adminResetMemberPassword: (params: {
    targetId?: string;
    targetUsername?: string;
    targetEmail?: string;
    targetName?: string;
    targetRoleTitle?: string;
    newPassword: string;
  }) => Promise<{ success: boolean; username?: string; error?: string }>;
  appointMemberAdmin: (accountId: string, accountName: string, makeAdmin: boolean) => Promise<{ success: boolean; error?: string }>;
  refreshAdminState: () => Promise<void>;

  // Modals & Players
  activeVideo: { title: string; url: string } | null;
  playVideo: (title: string, url: string) => void;
  closeVideo: () => void;
  activeSongChords: Song | null;
  openChords: (song: Song) => void;
  closeChords: () => void;

  // Songs & Categories
  songs: Song[];
  categories: SongCategory[];
  saveSong: (song: Song) => void;
  deleteSong: (id: string) => void;
  saveCategory: (category: SongCategory) => void;
  deleteCategory: (id: string) => void;
  checkDuplicateSong: (title: string, artist: string, currentId?: string) => Song | undefined;

  // Vocalists & Vocal Keys
  members: TeamMember[];
  saveMember: (member: TeamMember) => Promise<boolean>;
  deleteMember: (id: string) => void;
  updateVocalKey: (songId: string, vocalistId: string, key: string) => void;

  // Service Lineups
  lineups: ServiceLineup[];
  activeLineupId: string | null;
  setActiveLineupId: (id: string | null) => void;
  shouldOpenLineupBuilder: boolean;
  openCreateLineup: () => void;
  openEditLineup: (id: string) => void;
  clearOpenLineupBuilder: () => void;
  saveLineup: (lineup: ServiceLineup, notify?: boolean) => Promise<boolean>;
  deleteLineup: (id: string) => void;
  duplicateLineup: (id: string) => ServiceLineup;
  cancelLineup: (id: string) => void;
  publishLineup: (id: string) => void;
  completeLineup: (id: string) => void;

  // Rehearsals & Schedule
  rehearsals: Rehearsal[];
  saveRehearsal: (rehearsal: Rehearsal) => void;
  deleteRehearsal: (id: string) => void;
  updateRsvp: (rehearsalId: string, memberId: string, status: 'going' | 'maybe' | 'cant_go') => void;

  // Notifications & Activity
  notifications: NotificationItem[];
  notificationTarget?: string;
  setNotificationTarget: (id?: string) => void;
  unreadNotifCount: number;
  markNotifRead: (id: string) => void;
  markAllNotifsRead: () => void;
  activities: TeamActivity[];
}

const WorshipContext = createContext<WorshipContextType | undefined>(undefined);

export const WorshipProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeModule, setActiveModule] = useState<AppModule>(() =>
    new URLSearchParams(location.search).has('room') ? 'live' :
      new URLSearchParams(location.search).get('lineup') ? 'lineups' : 'dashboard'
  );
  const [practiceSongId,setPracticeSongId]=useState('');

  // Authentication State
  const [currentUser, setCurrentUser] = useState<TeamMember>(() => {
    return AuthService.getSession() || StorageService.getCurrentUser();
  });
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return !!AuthService.getSession();
  });
  const [recoveryVerified, setRecoveryVerified] = useState<boolean>();
  const [verifiedId, setVerifiedId] = useState('');
  const [enrollment, setEnrollment] = useState<{ email: string; challengeToken?: string; error?: string } | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  const isSuperAdmin = verifiedId === currentUser.id && isSuperAdminUser(currentUser);
  const isAdmin = verifiedId === currentUser.id && isAdminUser(currentUser);

  // Modals
  const [activeVideo, setActiveVideo] = useState<{ title: string; url: string } | null>(null);
  const [activeSongChords, setActiveSongChords] = useState<Song | null>(null);

  // Entities
  const [members, setMembers] = useState<TeamMember[]>(StorageService.getMembers());
  const [categories, setCategories] = useState<SongCategory[]>(StorageService.getCategories());
  const [songs, setSongs] = useState<Song[]>(StorageService.getSongs());
  const [lineups, setLineups] = useState<ServiceLineup[]>(StorageService.getLineups());
  const [activeLineupId, setActiveLineupId] = useState<string | null>('lineup-1');
  const [shouldOpenLineupBuilder, setShouldOpenLineupBuilder] = useState(false);

  const openCreateLineup = () => openEditLineup(null);
  const openEditLineup = (id: string | null) => {
    setActiveLineupId(id);
    setShouldOpenLineupBuilder(true);
    setActiveModule('lineups');
  };

  const clearOpenLineupBuilder = () => {
    setShouldOpenLineupBuilder(false);
  };
  const [rehearsals, setRehearsals] = useState<Rehearsal[]>(StorageService.getRehearsals());
  const [notices, setNotifications] = useState<NotificationItem[]>(() => StorageService.getNotifications());
  const notifications = React.useMemo(() => memberNotices(notices, currentUser.id), [notices, currentUser.id]);
  const [notificationTarget, setNotificationTarget] = useState<string>();
  useEffect(() => {
    if (notificationTarget) setNotificationTarget(undefined);
  }, [notificationTarget]);
  useEffect(() => StorageService.watchNotifications(() => setNotifications(StorageService.getNotifications())), []);
  const [activities, setActivities] = useState<TeamActivity[]>(StorageService.getActivities());

  const unreadNotifCount = notifications.filter(n => !n.is_read).length;

  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const update = () => setIsOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    update();
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  // Other devices derive the same bell entry from the saved publication event.
  // Never mark previously read notices unread after a poll.
  const receivePublications = (records: ServiceLineup[]) => {
    const seen = new Set(StorageService.getNotifications().map((n) => n.id));
    let next: NotificationItem[] | undefined;
    for (const item of records) {
      const notice = publicationNotice(item);
      if (!notice || seen.has(notice.id)) continue;
      if (parseServiceDateTime(item.service_date, item.service_time).endDate.getTime() <= Date.now())
        continue;
      seen.add(notice.id);
      next = StorageService.addNotification(notice);
    }
    if (next) setNotifications(next);
  };

  // Multi-device real-time sync with Supabase
  useEffect(() => {
    if (!isOnline) return;
    let lastPullTime = 0;

    // 1. Initial & On-Demand Pull
    const syncAll = (force = false) => {
      // Prevent background egress: do not pull if the tab/app is minimized or hidden unless forced
      if (!force && typeof document !== 'undefined' && document.hidden) {
        return;
      }

      // Throttle pulls to at most once every 10 seconds unless forced by a realtime event
      const now = Date.now();
      if (!force && now - lastPullTime < 10000) {
        return;
      }
      lastPullTime = now;

      pullAllFromSupabase().then((res) => {
        if (res.success) {
          setMembers(StorageService.getMembers());
          setCategories(StorageService.getCategories());
          setSongs(StorageService.getSongs());
          const syncedLineups = StorageService.getLineups();
          setLineups(syncedLineups);
          if (isAuthenticated) receivePublications(syncedLineups);
          setRehearsals(StorageService.getRehearsals());
        }
      }).catch((err) => {
        console.warn('Supabase sync note:', err);
      });
    };

    // Initial sync
    syncAll(true);

    // 2. Subscribe to Supabase Realtime channel for instant broadcast across devices
    // Realtime uses lightweight WebSocket events with near-zero egress
    const client = getSupabase();
    let channel: any = null;
    if (client) {
      try {
        channel = client.channel('worship-team-realtime');
        for (const table of ['song_categories', 'songs', 'service_lineups', 'rehearsals']) {
          channel.on('postgres_changes', { event: '*', schema: 'public', table }, () => syncAll(true));
        }
        channel.subscribe();
      } catch (e) {
        console.warn('Realtime subscription error:', e);
      }
    }

    // 3. Smart visibility & focus sync (syncs when user returns to this tab)
    const handleVisibilityOrFocus = () => {
      if (typeof document !== 'undefined' && !document.hidden) {
        const now = Date.now();
        if (now - lastPullTime > 30000) {
          syncAll(true);
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);

    // 4. Relaxed 2-minute fallback poll (ONLY runs if tab is active/visible, NEVER in background)
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && !document.hidden) {
        syncAll(false);
      }
    }, 120000);

    // 5. Automatic Service Expiration & Upcoming Rotation Watcher
    const checkServiceExpiration = () => {
      const now = new Date();
      let hasChanges = false;
      const currentLineups = StorageService.getLineups();

      const updatedList = currentLineups.map(l => {
        if (l.status === 'published' || l.status === 'upcoming' || l.status === 'ongoing') {
          const { endDate } = parseServiceDateTime(l.service_date, l.service_time);
          if (now.getTime() >= endDate.getTime()) {
            hasChanges = true;
            const updated: ServiceLineup = {
              ...l,
              status: 'completed',
              updated_at: new Date().toISOString()
            };
            syncRecordToSupabase('service_lineups', updated);
            return updated;
          }
        }
        return l;
      });

      if (hasChanges) {
        StorageService.setLineups(updatedList);
        setLineups(updatedList);
      }
    };

    const rotationInterval = setInterval(checkServiceExpiration, 10000);

    return () => {
      clearInterval(interval);
      clearInterval(rotationInterval);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      if (client && channel) {
        client.removeChannel(channel);
      }
    };
  }, [isOnline, isAuthenticated, currentUser.id]);

  const playVideo = (title: string, url: string) => {
    setActiveVideo({ title, url });
  };

  const closeVideo = () => {
    setActiveVideo(null);
  };

  const openChords = (song: Song) => {
    setActiveSongChords(song);
  };

  const closeChords = () => {
    setActiveSongChords(null);
  };

  const handleSetCurrentUser = (member: TeamMember) => {
    setCurrentUser(member);
    StorageService.setCurrentUser(member);
    AuthService.saveSession(member);
  };

  const updatePhoto = async (avatar:string) => {
    const result = await AuthService.request('photo', {avatar});
    if(result.success){
      const latest = StorageService.getMembers().find(m=>m.id===currentUser.id) || currentUser;
      setMembers(StorageService.saveMember({...latest, avatar}));
      handleSetCurrentUser({...currentUser,avatar});
    }
    return result;
  };

  const completeLogin = (loggedUser: TeamMember) => {
    AuthService.saveSession(loggedUser);
    setCurrentUser(loggedUser);
    setIsAuthenticated(true);
    StorageService.setCurrentUser(loggedUser);
    logActivity('logged in as author', `@${loggedUser.username}`);
    confetti({ particleCount: 60, spread: 70, origin: { y: 0.6 } });
    pullAllFromSupabase().then(() => {
      setMembers(StorageService.getMembers());
      setSongs(StorageService.getSongs());
      setLineups(StorageService.getLineups());
      setRehearsals(StorageService.getRehearsals());
    }).catch(console.warn);
  };

  const loginUser = async (username: string, password: string, entry?:CodeEntry) => {
    const res = await AuthService.loginUser(username, password,entry);
    if (res.success && res.user) completeLogin(res.user);
    return res;
  };

  const registerUser = async (data: {
    username: string;
    fullName: string;
    password: string;
    email?: string;
    roleTitle?: string;
    vocalRange?: TeamMember['vocal_range'];
    instrument?: string;
  }) => {
    const res = await AuthService.registerUser(data);
    if (res.success && res.user) {
      const createdMember = res.user;
      const email = data.email?.trim().toLowerCase();
      if (email) {
        const link = await AuthService.recoveryLink(createdMember.id, { email, currentPassword: data.password });
        setEnrollment({ email, challengeToken: link.challengeToken, error: link.error });
        setIsAuthModalOpen(true);
      }
      setCurrentUser(createdMember);
      setIsAuthenticated(true);
      StorageService.setCurrentUser(createdMember);
      setMembers(StorageService.saveMember(createdMember));
      logActivity('registered new worship member', `@${createdMember.username}`);
      confetti({ particleCount: 80, spread: 80, origin: { y: 0.5 } });
      pullAllFromSupabase().then(() => {
        const pulledMembers = StorageService.getMembers();
        if (!pulledMembers.some(m => m.id === createdMember.id)) {
          StorageService.saveMember(createdMember);
        }
        setMembers(StorageService.getMembers());
        setSongs(StorageService.getSongs());
        setLineups(StorageService.getLineups());
        setRehearsals(StorageService.getRehearsals());
      }).catch(console.warn);
    }
    return res;
  };

  const logoutUser = (remote = true) => {
    setVerifiedId('');
    setRecoveryVerified(undefined);
    setEnrollment(null);
    AuthService.clearSession(remote);
    setIsAuthenticated(false);
    setIsAuthModalOpen(false);
    if (activeModule === 'admin') {
      setActiveModule('dashboard');
    }
  };

  const [badgeRoles, setBadgeRoles] = useState<ReadonlyMap<string, AccountRole>>(new Map());
  const roleRequest = React.useRef(0);
  const refreshAdminState = async () => {
    if (!isAuthenticated || !isOnline) return;
    const request = ++roleRequest.current;
    const synced = await AuthService.syncUserRoleFromCloud(currentUser);
    if (request !== roleRequest.current) return;
    if (!synced.isValidWorshipMember) {
      // Clear any leftover BJC Church App session so Worship App stays strictly separate
      logoutUser(false);
      return;
    }
    if (synced.badgeRoles) setBadgeRoles(synced.badgeRoles);
    setVerifiedId(currentUser.id);
    setRecoveryVerified(synced.recoveryVerified);
    if (
      synced.role !== currentUser.role ||
      (synced.username && synced.username !== currentUser.username)
    ) {
      const updatedUser: TeamMember = {
        ...currentUser,
        role: synced.role,
        username: synced.username || currentUser.username
      };
      setCurrentUser(updatedUser);
      StorageService.setCurrentUser(updatedUser);
      AuthService.saveSession(updatedUser);
    }
  };

  const syncVisibleSession = React.useEffectEvent(() => {
    if (!document.hidden) refreshAdminState();
  });

  useEffect(() => {
    if (!isAuthenticated) setBadgeRoles(new Map());
    if (!isAuthenticated || !isOnline) return;
    refreshAdminState();
    const resume = () => syncVisibleSession();
    document.addEventListener('visibilitychange', resume);
    return () => {
      roleRequest.current++;
      document.removeEventListener('visibilitychange', resume);
    };
  }, [isAuthenticated, isOnline, currentUser.id]);

  useEffect(() => {
    if (activeModule === 'admin' && !isAdmin) {
      setActiveModule('dashboard');
    }
  }, [activeModule, isAdmin]);

  const requestGmailResetCode = async (identifier: string) => {
    return AuthService.requestGmailResetCode(identifier);
  };

  const verifyGmailOtpOnly = async (params: {
    challengeToken: string;
    otp: string;
  }) => {
    return AuthService.verifyGmailOtpOnly(params);
  };

  const verifyGmailResetCode = async (params: {
    resetToken: string;
    newPassword: string;
  }) => {
    return AuthService.verifyGmailResetCode(params);
  };

  const changeOwnPassword = async (currentPassword: string, newPassword: string,entry?:CodeEntry) => {
    const uname = currentUser.username || (currentUser.email ? currentUser.email.split('@')[0] : '');
    const res = await AuthService.changeOwnPassword(uname, currentPassword, newPassword,entry);
    if (res.success) {
      logActivity('updated own account password');
    }
    return res;
  };

  const adminResetMemberPassword = async (params: {
    targetId?: string;
    targetUsername?: string;
    targetEmail?: string;
    targetName?: string;
    targetRoleTitle?: string;
    newPassword: string;
  }) => {
    if (!isAdmin) {
      return { success: false, error: 'Only an appointed Admin can reset member accounts.' };
    }
    const res = await AuthService.adminResetMemberPassword({
      ...params
    });
    if (res.success) {
      logActivity('reset account password for', params.targetName || `@${res.username}`);
    }
    return res;
  };

  const appointMemberAdmin = async (accountId: string, accountName: string, makeAdmin: boolean) => {
    if (!isSuperAdmin) {
      return { success: false, error: 'Only a Super Admin can appoint or remove Admins.' };
    }
    const res = await AuthService.setMemberAdminRole(accountId, makeAdmin);
    if (res.success) {
      logActivity(makeAdmin ? 'appointed as Admin' : 'removed Admin role from', accountName);
      await refreshAdminState();
    }
    return res;
  };

  const logActivity = (action: string, target?: string) => {
    const act: TeamActivity = {
      id: `act-${Date.now()}`,
      user_name: currentUser.name,
      user_id: currentUser.id,
      user_avatar: currentUser.avatar,
      action,
      timestamp: 'Just now',
      target
    };
    const updated = StorageService.addActivity(act);
    setActivities(updated);
  };

  // Songs & Categories
  const saveSong = (song: Song) => {
    const isNew = !songs.some(s => s.id === song.id);
    const updatedSong: Song = {
      ...song,
      created_by: song.created_by || currentUser.name,
      updated_by: currentUser.name,
      updated_at: new Date().toISOString()
    };
    if (isNew) {
      updatedSong.created_at = new Date().toISOString();
    }
    const updated = StorageService.saveSong(updatedSong);
    setSongs(updated);
    logActivity(isNew ? 'added song' : 'updated song', updatedSong.title);
    syncRecordToSupabase('songs', updatedSong);

    if (isNew) {
      const notif: NotificationItem = {
        actor_id: currentUser.id,
        id: `notif-${Date.now()}`,
        title: 'New Song Added',
        message: `${currentUser.name} added "${updatedSong.title}" by ${updatedSong.artist} (${updatedSong.category}).`,
        type: 'song',
        target_id: updatedSong.id,
        link_module: 'songs',
        is_read: false,
        created_at: new Date().toISOString()
      };
      setNotifications(StorageService.addNotification(notif));
    }
  };

  const deleteSong = (id: string) => {
    const song = songs.find(s => s.id === id);
    const updated = StorageService.deleteSong(id);
    setSongs(updated);
    if (song) {
      logActivity('deleted song', song.title);
    }
    deleteRecordFromSupabase('songs', id);
  };

  const saveCategory = (cat: SongCategory) => {
    const updated = StorageService.saveCategory(cat);
    setCategories(updated);
    syncRecordToSupabase('song_categories', cat);
  };

  const deleteCategory = (id: string) => {
    const updated = StorageService.deleteCategory(id);
    setCategories(updated);
    deleteRecordFromSupabase('song_categories', id);
  };

  const checkDuplicateSong = (title: string, artist: string, currentId?: string) => {
    const cleanTitle = title.trim().toLowerCase();
    const cleanArtist = artist.trim().toLowerCase();
    return songs.find(s => 
      s.id !== currentId &&
      s.title.trim().toLowerCase() === cleanTitle &&
      s.artist.trim().toLowerCase() === cleanArtist
    );
  };

  // Team Members
  const saveMember = async (member: TeamMember) => {
    const profile = sanitizeRecordForSupabase('team_members', member);
    const result = await AuthService.request('save', { target: member.id, profile });
    if (!result.success) {
      showNotice(result.error || 'Unable to save this profile.');
      return false;
    }
    setMembers(StorageService.saveMember(member));
    if (member.id === currentUser.id) handleSetCurrentUser({ ...currentUser, ...profile, username:currentUser.username, role: currentUser.role });
    logActivity('updated team member profile', member.name);
    return true;
  };

  const deleteMember = async (id: string) => {
    const member = members.find(m => m.id === id);
    const result = await AuthService.request('delete', { target: id });
    if (!result.success) {
      showNotice(result.error || 'Unable to remove this member.');
      return;
    }
    setMembers(StorageService.deleteMember(id));
    if (member) logActivity('permanently removed team member', member.name);
  };

  const updateVocalKey = (songId: string, vocalistId: string, key: string) => {
    const song = songs.find(s => s.id === songId);
    if (!song) return;
    const vocalKeys = { ...song.vocal_keys, [vocalistId]: key };
    const updatedSong = { ...song, vocal_keys: vocalKeys, updated_by: currentUser.name, updated_at: new Date().toISOString() };
    saveSong(updatedSong);
  };

  // Service Lineups
  const saveLineup = async (lineup: ServiceLineup, notify = false) => {
    const isNew = !lineups.some((l) => l.id === lineup.id);
    const updatedLineup: ServiceLineup = {
      ...lineup,
      created_by: lineup.created_by || currentUser.name,
      updated_by: currentUser.name,
      updated_at: new Date().toISOString(),
      notes: notify ? cleanLineupNotes(lineup.notes) : lineup.notes,
      history: [
        ...(lineup.history || []),
        ...(isNew
          ? [
              {
                id: 'created-' + Date.now(),
                action: 'Created worship set',
                user_name: currentUser.name,
                timestamp: new Date().toLocaleTimeString(),
              },
            ]
          : []),
        ...(notify
          ? [
              {
                id: 'pub-' + Date.now(),
                action: 'Published worship set',
                user_name: currentUser.name,
                timestamp: new Date().toLocaleString(),
              },
            ]
          : []),
      ],
    };
    if (isNew) {
      updatedLineup.created_at = new Date().toISOString();
    }
    if (!notify) setLineups(StorageService.saveLineup(updatedLineup));
    const result = await syncRecordToSupabase('service_lineups', updatedLineup);
    if (!result.success) return false;
    if (isNew || notify)
      logActivity(notify ? 'published service lineup' : 'created service lineup', updatedLineup.title);
    if (!notify) return true;
    setLineups(StorageService.saveLineup(updatedLineup));
    const ended =
      parseServiceDateTime(updatedLineup.service_date, updatedLineup.service_time).endDate.getTime() <=
      Date.now();
    showNotice(ended ? 'Lineup published to Completed.' : 'Lineup published to the Home dashboard.', 'success');
    const notice = publicationNotice(updatedLineup);
    if (notice) {
      if (!StorageService.getNotifications().some((n) => n.id === notice.id)) {
        setNotifications(StorageService.addNotification({ ...notice, actor_id: currentUser.id }));
      }
      // The lineup is already saved. Phone delivery must not block leaving the editor.
      void dispatchPushBroadcast({
        title: notice.title,
        body: notice.message,
        url: '/?module=lineups',
        category: 'lineup',
        notification_id: notice.id,
      }).then((delivery) => {
        if (!delivery.success) {
          showNotice('Phone alerts failed. ' + (delivery.error || 'Check push settings.'), 'warning');
        } else if (!delivery.sentCount) {
          showNotice('No devices accepted a phone alert. Check notification settings.', 'warning');
        } else if (delivery.failedCount) {
          showNotice('Phone alerts failed for ' + delivery.failedCount + ' device(s).', 'warning');
        }
      });
    }
    return true;
  };

  const deleteLineup = (id: string) => {
    const updated = StorageService.deleteLineup(id);
    setLineups(updated);
    deleteRecordFromSupabase('service_lineups', id);
    if (activeLineupId === id) {
      setActiveLineupId(updated[0]?.id || null);
    }
  };

  const duplicateLineup = (id: string): ServiceLineup => {
    const currentList = StorageService.getLineups();
    const original = currentList.find(l => l.id === id);
    if (!original) throw new Error('Lineup not found');
    const newLineup: ServiceLineup = {
      ...original,
      id: `lineup-${Date.now()}`,
      notes: cleanLineupNotes(original.notes),
      assigned_musicians: [],
      title: `${original.title} (Copy)`,
      status: 'draft',
      created_by: currentUser.name,
      updated_by: currentUser.name,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      history: [{
        id: `h-${Date.now()}`,
        action: `Duplicated from ${original.title}`,
        user_name: currentUser.name,
        timestamp: 'Just now'
      }]
    };
    const updated = StorageService.saveLineup(newLineup);
    setLineups(updated);
    setActiveLineupId(newLineup.id);
    syncRecordToSupabase('service_lineups', newLineup);
    return newLineup;
  };

  const cancelLineup = (id: string) => {
    const currentList = StorageService.getLineups();
    const target = currentList.find(l => l.id === id);
    if (!target) return;
    const cleanNotes = (target.notes || '').replace(/\[COMPLETED\]\s*/g, '').trim();
    const notesWithCancelled = cleanNotes.includes('[CANCELLED]')
      ? cleanNotes
      : (cleanNotes ? `[CANCELLED] ${cleanNotes}` : '[CANCELLED]');
    const updatedLineup: ServiceLineup = {
      ...target,
      status: 'cancelled',
      notes: notesWithCancelled,
      updated_by: currentUser.name,
      updated_at: new Date().toISOString()
    };
    const updated = StorageService.saveLineup(updatedLineup);
    setLineups(updated);
    logActivity('cancelled service', updatedLineup.title);
    syncRecordToSupabase('service_lineups', updatedLineup);
  };

  const publishing = React.useRef(new Set<string>());
  const publishLineup = (id: string) => {
    if (publishing.current.has(id)) return;
    const currentList = StorageService.getLineups();
    const target = currentList.find((l) => l.id === id);
    if (!target) return;
    publishing.current.add(id);
    void saveLineup({ ...target, status: 'published' }, true)
      .catch(() => false)
      .then((success) => {
        if (!success) showNotice('Could not publish. Check your connection and try again.');
      })
      .finally(() => publishing.current.delete(id));
  };

  const completeLineup = (id: string) => {
    const currentList = StorageService.getLineups();
    const target = currentList.find(l => l.id === id);
    if (!target) return;
    const cleanNotes = (target.notes || '').replace(/\[CANCELLED\]\s*/g, '').trim();
    const notesWithCompleted = cleanNotes.includes('[COMPLETED]')
      ? cleanNotes
      : (cleanNotes ? `[COMPLETED] ${cleanNotes}` : '[COMPLETED]');
    const updatedLineup: ServiceLineup = {
      ...target,
      status: 'completed',
      notes: notesWithCompleted,
      history: [
        ...(target.history || []),
        {
          id: 'completed-' + Date.now(),
          action: 'Completed service',
          user_name: currentUser.name,
          timestamp: new Date().toLocaleString(),
        },
      ],
      updated_by: currentUser.name,
      updated_at: new Date().toISOString(),
    };
    const updated = StorageService.saveLineup(updatedLineup);
    setLineups(updated);
    logActivity('marked service completed', updatedLineup.title);
    syncRecordToSupabase('service_lineups', updatedLineup);
  };

  // Rehearsals & RSVP
  const saveRehearsal = (rehearsal: Rehearsal) => {
    const isNew = !rehearsals.some(r => r.id === rehearsal.id);
    const updatedRehearsal: Rehearsal = {
      ...rehearsal,
      created_by: rehearsal.created_by || currentUser.name
    };
    const updated = StorageService.saveRehearsal(updatedRehearsal);
    setRehearsals(updated);
    logActivity('scheduled rehearsal', rehearsal.title);
    syncRecordToSupabase('rehearsals', updatedRehearsal);

    if (isNew) {
      const notif: NotificationItem = {
        actor_id: currentUser.id,
        id: `notif-${Date.now()}`,
        title: 'Rehearsal Scheduled',
        message: `${rehearsal.title} on ${rehearsal.date} at ${rehearsal.start_time} (${rehearsal.venue}) by ${currentUser.name}.`,
        type: 'rehearsal',
        target_id: rehearsal.id,
        link_module: 'rehearsals',
        is_read: false,
        created_at: new Date().toISOString()
      };
      setNotifications(StorageService.addNotification(notif));

      dispatchPushBroadcast({
        title: 'Rehearsal Scheduled',
        body: `${rehearsal.title} on ${rehearsal.date} at ${rehearsal.start_time} (${rehearsal.venue}) by ${currentUser.name}.`,
        url: '/?module=rehearsals',
        category: 'rehearsal'
      });
    }
  };

  const deleteRehearsal = (id: string) => {
    const updated = StorageService.deleteRehearsal(id);
    setRehearsals(updated);
    deleteRecordFromSupabase('rehearsals', id);
  };

  const updateRsvp = (rehearsalId: string, memberId: string, status: 'going' | 'maybe' | 'cant_go') => {
    const rehearsal = rehearsals.find(r => r.id === rehearsalId);
    if (!rehearsal) return;
    const participantIndex = rehearsal.participants.findIndex(p => p.member_id === memberId);
    let updatedParticipants = [...rehearsal.participants];
    if (participantIndex >= 0) {
      updatedParticipants[participantIndex] = {
        ...updatedParticipants[participantIndex],
        rsvp: status
      };
    } else {
      const member = members.find(m => m.id === memberId);
      if (member) {
        updatedParticipants.push({
          member_id: member.id,
          member_name: member.name,
          rsvp: status
        });
      }
    }
    const updatedRehearsal = {
      ...rehearsal,
      participants: updatedParticipants
    };
    saveRehearsal(updatedRehearsal);
  };

  // Notifications
  const markNotifRead = (id: string) => {
    const updated = StorageService.markNotificationsRead(currentUser.id, new Set([id]));
    setNotifications(updated);
  };

  const markAllNotifsRead = () => {
    const updated = StorageService.markNotificationsRead(currentUser.id, new Set(notifications.map(n => n.id)));
    setNotifications(updated);
  };

  if (typeof window !== 'undefined') {
    (window as any).__worshipContext = {
      lineups,
      saveLineup,
      cancelLineup,
      publishLineup,
      completeLineup,
    };
  }

  return (
    <WorshipContext.Provider
      value={{
        activeModule,
        setActiveModule,
        practiceSongId,
        setPracticeSongId,
        currentUser,
        setCurrentUser: handleSetCurrentUser,
        isAuthenticated,
        isAdmin,
        isSuperAdmin,
        badgeRoles,
        recoveryVerified: verifiedId === currentUser.id ? recoveryVerified : undefined,
        isOnline,
        isAuthModalOpen,
        setIsAuthModalOpen,
        isUserModalOpen: isAuthModalOpen,
        setIsUserModalOpen: setIsAuthModalOpen,
        loginUser,
        completeLogin,
        updatePhoto,
        registerUser,
        logoutUser,
        requestGmailResetCode,
        verifyGmailOtpOnly,
        verifyGmailResetCode,
        enrollment,
        clearEnrollment: () => setEnrollment(null),
        changeOwnPassword,
        adminResetMemberPassword,
        appointMemberAdmin,
        refreshAdminState,
        activeVideo,
        playVideo,
        closeVideo,
        activeSongChords,
        openChords,
        closeChords,
        songs,
        categories,
        saveSong,
        deleteSong,
        saveCategory,
        deleteCategory,
        checkDuplicateSong,
        members,
        saveMember,
        deleteMember,
        updateVocalKey,
        lineups,
        activeLineupId,
        setActiveLineupId,
        shouldOpenLineupBuilder,
        openCreateLineup,
        openEditLineup,
        clearOpenLineupBuilder,
        saveLineup,
        deleteLineup,
        duplicateLineup,
        cancelLineup,
        publishLineup,
        completeLineup,
        rehearsals,
        saveRehearsal,
        deleteRehearsal,
        updateRsvp,
        notifications,
        notificationTarget,
        setNotificationTarget,
        unreadNotifCount,
        markNotifRead,
        markAllNotifsRead,
        activities,
      }}
    >
      {children}
    </WorshipContext.Provider>
  );
};

export const useWorship = () => {
  const context = useContext(WorshipContext);
  if (!context) {
    throw new Error('useWorship must be used within a WorshipProvider');
  }
  return context;
};
