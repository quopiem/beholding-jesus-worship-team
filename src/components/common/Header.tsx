import { AvatarFrame, Verified } from '../common/RoleIdentity';
import React, { useState } from 'react';
import { Search, Bell, ChevronDown, UserCircle2, X } from 'lucide-react';
import { useWorship } from '../../context/WorshipContext';
import { Logo } from './Logo';
import { NotificationCenter } from './NotificationCenter';
import { NotificationSettingsModal } from '../settings/NotificationSettingsModal';

export const Header: React.FC = () => {
  const {
    searchQuery,
    setSearchQuery,
    currentUser,
    setIsUserModalOpen,
    unreadNotifCount,
    setActiveModule,
    songs,
    members
  } = useWorship();

  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isNotifSettingsOpen, setIsNotifSettingsOpen] = useState(false);
  const [showSearchResults, setShowSearchResults] = useState(false);

  const searchInput=React.useRef<HTMLInputElement>(null);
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
  const shortcut=/Mac|iPhone|iPad/.test(navigator.platform)?'⌘ K':'Ctrl K';
  React.useEffect(()=>{
    const focusSearch=(event:KeyboardEvent)=>{
      if(!(event.ctrlKey||event.metaKey)||event.key.toLowerCase()!=='k'||event.altKey||event.shiftKey||
        !searchInput.current?.offsetWidth||document.querySelector('dialog[open]'))return;
      event.preventDefault();
      searchInput.current.focus();
      searchInput.current.select();
    };
    window.addEventListener('keydown',focusSearch);
    return ()=>window.removeEventListener('keydown',focusSearch);
  },[]);
  // Search filter
  const trimmedSearch = searchQuery.trim().toLowerCase();
  const matchedSongs = trimmedSearch
    ? songs.filter(s => s.title.toLowerCase().includes(trimmedSearch) || s.artist.toLowerCase().includes(trimmedSearch)).slice(0, 5)
    : [];
  const matchedMembers = trimmedSearch
    ? members.filter(m => m.name.toLowerCase().includes(trimmedSearch) || m.role_title.toLowerCase().includes(trimmedSearch)).slice(0, 3)
    : [];

  const userInitials = currentUser.name
    .split(' ')
    .map(n => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <header ref={header} className="fixed top-0 left-0 right-0 md:left-64 z-30 bg-theme-bg/95 backdrop-blur-xl px-4 md:px-8 py-3 border-b border-theme-border shadow-[0_4px_20px_rgba(0,0,0,0.5)] no-print transition-all">
      <div className="flex items-center justify-between gap-4 max-w-7xl mx-auto">
        {/* Mobile Logo Brand */}
        <div className="flex md:hidden items-center">
          <Logo variant="dark" size="sm" showText={true} />
        </div>

        {/* Desktop Search Bar */}
        <div className="hidden md:flex flex-1 max-w-xl relative">
          <div className="w-full relative flex items-center group">
            <Search className="w-4 h-4 text-theme-muted group-focus-within:text-theme-gold absolute left-3.5 pointer-events-none transition-colors" />
            <input
              ref={searchInput}
              aria-label="Search songs and members"
              aria-keyshortcuts="Control+k Meta+k"
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setShowSearchResults(true);
              }}
              onFocus={() => setShowSearchResults(true)}
              placeholder="Search songs, artists or members…"
              className="w-full bg-theme-bg-secondary hover:bg-theme-card focus:bg-theme-card text-theme-ivory text-[13.5px] font-medium pl-10 pr-14 py-2.5 rounded-2xl border border-theme-border focus:border-theme-gold focus:outline-none focus:ring-4 focus:ring-theme-gold/15 shadow-2xs transition-all placeholder:text-theme-muted/60"
            />
            {searchQuery ? (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setShowSearchResults(false);
                }}
                className="absolute right-3 p-1 rounded-lg text-theme-muted hover:text-theme-ivory hover:bg-theme-surface transition-colors"
                title="Clear Search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button type="button" title={'Focus search ('+shortcut+')'} aria-label="Focus search" onClick={()=>searchInput.current?.focus()} className="hidden lg:inline-flex items-center absolute right-3 text-[10px] font-extrabold text-theme-muted bg-theme-surface px-1.5 py-0.5 rounded-md border border-theme-border cursor-pointer hover:text-white">
                {shortcut}
              </button>
            )}
          </div>

          {/* Quick Search Dropdown Preview */}
          {showSearchResults && trimmedSearch && (
            <div
              className="absolute left-0 right-0 top-12 bg-theme-card rounded-3xl shadow-modal border border-theme-border p-3.5 z-50 animate-slide-up"
              onMouseLeave={() => setShowSearchResults(false)}
            >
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
                              setActiveModule('songs');
                              setShowSearchResults(false);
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
                              setActiveModule('vocalists');
                              setShowSearchResults(false);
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

        {/* Right Section: Notifications & User Profile */}
        <div className="flex items-center gap-2.5 sm:gap-3 relative">
          {/* Notification Button */}
          <div className="relative">
            <button
              onClick={() => { setShowSearchResults(false); setIsNotifOpen(true); }}
              aria-haspopup="dialog"
              aria-expanded={isNotifOpen}
              aria-label={`Notifications, ${unreadNotifCount} unread`}
              className="w-10 h-10 rounded-2xl bg-theme-card hover:bg-theme-surface text-theme-ivory border border-theme-border hover:border-theme-gold/50 shadow-2xs transition-all duration-200 hover:scale-105 active:scale-95 flex items-center justify-center relative group cursor-pointer"
              title="Notifications"
            >
              <Bell className="w-[18px] h-[18px] text-theme-ivory group-hover:text-theme-gold-light transition-colors" />
              {unreadNotifCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-theme-gold text-theme-bg text-[10px] font-black min-w-[18px] px-1 h-[18px] rounded-full flex items-center justify-center shadow-xs ring-2 ring-theme-bg">
                  {unreadNotifCount > 99 ? '99+' : unreadNotifCount}
                </span>
              )}
            </button>

            {/* Notification Modal Drawer */}
            {isNotifOpen && (
              <NotificationCenter
                onClose={() => setIsNotifOpen(false)}
                onOpenSettings={() => {
                  setIsNotifOpen(false);
                  setIsNotifSettingsOpen(true);
                }}
              />
            )}
          </div>

          {/* Dedicated Notification Settings Modal */}
          <NotificationSettingsModal
            isOpen={isNotifSettingsOpen}
            onClose={() => setIsNotifSettingsOpen(false)}
          />

          {/* User Profile / Auth Button */}
          <button
            onClick={() => setIsUserModalOpen(true)}
            className="flex items-center gap-2.5 py-1.5 pl-1.5 pr-3 sm:pr-3.5 rounded-2xl bg-theme-card hover:bg-theme-surface border border-theme-border hover:border-theme-gold/60 shadow-2xs transition-all duration-200 active:scale-[0.98] group cursor-pointer"
            title="My profile"
            aria-label="Open my profile"
            aria-haspopup="dialog"
          >
            <AvatarFrame id={currentUser.id}>
              <div className="w-8 h-8 rounded-xl bg-theme-bg-secondary border border-theme-border flex items-center justify-center text-xs font-black tracking-wider shrink-0 overflow-hidden shadow-2xs ring-1 ring-theme-gold/40 group-hover:ring-theme-gold transition-all">
                <img
                  src={currentUser.avatar && currentUser.avatar.includes('/') ? currentUser.avatar : '/images/worship_team_profile.png'}
                  alt={currentUser.name}
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = '/images/worship_team_profile.png';
                  }}
                />
              </div>
            </AvatarFrame>

            <div className="hidden sm:block text-left min-w-0 pr-0.5">
              <p className="text-xs font-extrabold text-theme-ivory group-hover:text-theme-gold-light transition-colors leading-tight truncate">
                {currentUser.name}<Verified id={currentUser.id} />
              </p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#79BB8B] shadow-[0_0_6px_rgba(120,184,135,0.7)] animate-pulse inline-block" />
                <span className="text-[10px] text-theme-gold font-bold truncate">
                  {currentUser.username ? `@${currentUser.username}` : currentUser.role_title || 'Team member'}
                </span>
              </div>
            </div>

            <ChevronDown className="w-3.5 h-3.5 text-theme-muted group-hover:text-theme-gold group-hover:translate-y-0.5 transition-all shrink-0 ml-0.5" />
          </button>
        </div>
      </div>
    </header>
  );
};
