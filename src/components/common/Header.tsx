import React, { useState } from 'react';
import { Bell, ChevronDown, House, X } from 'lucide-react';
import { useWorship } from '../../context/WorshipContext';
import { AvatarFrame } from './RoleIdentity';
import { Logo } from './Logo';
import { NotificationCenter } from './NotificationCenter';
import { NotificationSettingsModal } from '../settings/NotificationSettingsModal';
import './header.css';

export const Header: React.FC = () => {
  const { currentUser, setIsUserModalOpen, unreadNotifCount } = useWorship();
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isNotifSettingsOpen, setIsNotifSettingsOpen] = useState(false);
  const [failedAvatar, setFailedAvatar] = useState('');
  const [today, setToday] = useState(() => new Date());
  const avatar = currentUser.avatar;
  const initials = currentUser.name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
  React.useEffect(() => {
    const update = () => setToday(new Date());
    const timer = window.setInterval(update, 60000);
    window.addEventListener('focus', update);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', update);
    };
  }, []);
  const header = React.useRef<HTMLElement>(null);
  React.useLayoutEffect(() => {
    const element = header.current!;
    const container = element.parentElement!;
    const measure = () => container.style.setProperty('--home-header-height', element.offsetHeight + 'px');
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(element, { box: 'border-box' });
    window.addEventListener('resize', measure);
    return () => {
      window.removeEventListener('resize', measure);
      observer?.disconnect();
      container.style.removeProperty('--home-header-height');
    };
  }, []);

  return (
    <>
      <header ref={header} className="home-header no-print">
        <div className="home-header-inner">
          <div className="home-wordmark">
            <Logo variant="dark" size="sm" showText={false} />
            <div aria-hidden="true">Beholding Jesus<small>Worship Team</small></div>
          </div>
          <div className="home-page-name">
            <House size={18} aria-hidden="true" />
            Home
            <time>{today.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</time>
          </div>
          <div className="home-account">
            <button
              className="home-bell"
              type="button"
              onClick={() => setIsNotifOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={isNotifOpen}
              aria-label={`Notifications, ${unreadNotifCount} unread`}
              title="Notifications"
            >
              <Bell size={20} aria-hidden="true" />
              {unreadNotifCount > 0 && <span>{unreadNotifCount > 99 ? '99+' : unreadNotifCount}</span>}
            </button>
            {isNotifOpen && (
              <NotificationCenter
                onClose={() => setIsNotifOpen(false)}
                onOpenSettings={() => {
                  setIsNotifOpen(false);
                  setIsNotifSettingsOpen(true);
                }}
              />
            )}
            <button
              type="button"
              className="home-profile"
              onClick={() => setIsUserModalOpen(true)}
              title="My profile"
              aria-label={`Open my profile, ${currentUser.name}`}
              aria-haspopup="dialog"
            >
              <AvatarFrame id={currentUser.id}>
                <span className="home-avatar">
                  {avatar?.includes('/') && avatar !== failedAvatar ? (
                    <img src={avatar} alt="" onError={() => setFailedAvatar(avatar)} />
                  ) : initials}
                </span>
              </AvatarFrame>
              <span className="home-profile-name">{currentUser.name}</span>
              <ChevronDown size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>
      <NotificationSettingsModal isOpen={isNotifSettingsOpen} onClose={() => setIsNotifSettingsOpen(false)} />
      <QuickSearch />
    </>
  );
};

// Keep the existing desktop shortcut available without occupying any header space.
function QuickSearch() {
  const [searchQuery, setSearchQuery] = useState('');
  const { setNotificationTarget, setActiveModule, songs, members } = useWorship();
  const searchDialog = React.useRef<HTMLDialogElement>(null);
  const searchInput = React.useRef<HTMLInputElement>(null);
  React.useEffect(() => {
    const focusSearch = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k' || event.altKey ||
        event.shiftKey || window.innerWidth < 768 || document.querySelector('dialog[open]')) return;
      event.preventDefault();
      searchDialog.current?.showModal();
      searchInput.current?.select();
    };
    window.addEventListener('keydown', focusSearch);
    return () => window.removeEventListener('keydown', focusSearch);
  }, []);

  const trimmedSearch = searchQuery.trim().toLowerCase();
  const matchedSongs = trimmedSearch
    ? songs.filter(s => s.title.toLowerCase().includes(trimmedSearch) || s.artist?.toLowerCase().includes(trimmedSearch)).slice(0, 5)
    : [];
  const matchedMembers = trimmedSearch
    ? members.filter(m => m.name.toLowerCase().includes(trimmedSearch) || m.role_title?.toLowerCase().includes(trimmedSearch)).slice(0, 3)
    : [];

  return (
    <dialog
      className="home-quick-search"
      ref={searchDialog}
      aria-label="Quick search"
      onClose={() => setSearchQuery('')}
      onClick={e => { if (e.target === e.currentTarget) searchDialog.current?.close(); }}
    >
      <div className="p-4">
        <div className="flex items-center gap-2">
          <input
            ref={searchInput}
            type="search"
            aria-label="Search songs and members"
            aria-keyshortcuts="Control+k Meta+k"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search songs, artists or members…"
            className="flex-1 min-w-0 bg-theme-bg-secondary text-theme-ivory px-4 py-3 rounded-xl border border-theme-border focus:border-theme-gold"
          />
          <button type="button" aria-label="Close search" className="p-2 cursor-pointer" onClick={() => searchDialog.current?.close()}>
            <X size={18} />
          </button>
        </div>
        {trimmedSearch && (
          <div className="mt-3">
              {matchedSongs.length === 0 && matchedMembers.length === 0 ? (
                <div className="py-5 text-center text-xs text-theme-muted font-medium">
                  No matching songs or members found for "{searchQuery}"
                </div>
              ) : (
                <div className="space-y-3">
                  {matchedSongs.length > 0 && (
                    <div>
                      <div className="text-[11px] font-extrabold uppercase tracking-wider text-theme-gold px-2 mb-1.5">
                        Songs ({matchedSongs.length})
                      </div>
                      <div className="space-y-1">
                        {matchedSongs.map(s => (
                          <button
                            key={s.id}
                            onClick={() => {
                              setNotificationTarget(s.id);
                              setActiveModule('songs');
                              searchDialog.current?.close();
                            }}
                            className="w-full text-left flex items-center justify-between px-3 py-2 rounded-xl hover:bg-theme-surface text-xs text-theme-muted transition-colors group/item"
                          >
                            <span className="font-bold text-theme-ivory group-hover/item:text-theme-gold transition-colors">{s.title}</span>
                            <span className="text-theme-muted text-[11px] font-semibold">{s.category} • Key {s.original_key}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {matchedMembers.length > 0 && (
                    <div>
                      <div className="text-[11px] font-extrabold uppercase tracking-wider text-theme-gold px-2 mb-1.5">
                        Team Members ({matchedMembers.length})
                      </div>
                      <div className="space-y-1">
                        {matchedMembers.map(m => (
                          <button
                            key={m.id}
                            onClick={() => {
                              setNotificationTarget(m.id);
                              setActiveModule('vocalists');
                              searchDialog.current?.close();
                            }}
                            className="w-full text-left flex items-center justify-between px-3 py-2 rounded-xl hover:bg-theme-surface text-xs text-theme-muted transition-colors group/item"
                          >
                            <span className="font-bold text-theme-ivory group-hover/item:text-theme-gold transition-colors">{m.name}</span>
                            <span className="text-theme-muted text-[11px] font-semibold">{m.role_title}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

          </div>
        )}
      </div>
    </dialog>
  );
}
