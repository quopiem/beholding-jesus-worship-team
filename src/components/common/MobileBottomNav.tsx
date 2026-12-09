import React, { useState, useEffect, useRef } from 'react';
import {
  Home,
  Music2,
  Calendar,
  MoreHorizontal,
  Users,
  CheckSquare,
  Megaphone,
  FolderOpen,
  X,
  ListMusic,
  UserCheck,
  Plus,
  Sparkles,
  ArrowRight
} from 'lucide-react';
import { useWorship, AppModule } from '../../context/WorshipContext';

export const MobileBottomNav: React.FC = () => {
  const {
    activeModule,
    setActiveModule,
    openCreateLineup,
    currentUser,
    setIsAuthModalOpen
  } = useWorship();

  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [isVisible, setIsVisible] = useState(true);
  const lastScrollY = useRef(0);

  useEffect(() => {
    setIsVisible(true);
    setIsQuickAddOpen(false);
    lastScrollY.current = typeof window !== 'undefined' ? window.scrollY : 0;
  }, [activeModule]);

  useEffect(() => {
    const handleScroll = () => {
      if (isMoreMenuOpen || isQuickAddOpen) {
        setIsVisible(true);
        return;
      }

      const currentScrollY = Math.max(0, window.scrollY);
      const diff = currentScrollY - lastScrollY.current;

      if (currentScrollY <= 20) {
        setIsVisible(true);
      } else if (diff > 6) {
        setIsVisible(false);
      } else if (diff < -6) {
        setIsVisible(true);
      }

      lastScrollY.current = currentScrollY;
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [isMoreMenuOpen, isQuickAddOpen]);

  const leftTabs: Array<{ id: AppModule; label: string; icon: React.FC<{ className?: string }> }> = [
    { id: 'dashboard', label: 'Home', icon: Home },
    { id: 'lineups', label: 'Lineups', icon: ListMusic },
  ];

  const rightTabs: Array<{ id: AppModule; label: string; icon: React.FC<{ className?: string }> }> = [
    { id: 'songs', label: 'Songs', icon: Music2 },
    { id: 'vocalists', label: 'Members', icon: Users },
  ];

  // Calendar moved inside More drawer on phone
  const moreItems: Array<{ id: AppModule; label: string; icon: React.FC<{ className?: string }> }> = [
    { id: 'rehearsals', label: 'Calendar', icon: Calendar },
    { id: 'tasks', label: 'Tasks & Duties', icon: CheckSquare },
    { id: 'announcements', label: 'Announcements', icon: Megaphone },
    { id: 'resources', label: 'Files & Resources', icon: FolderOpen },
  ];

  const isMoreActive = ['rehearsals', 'tasks', 'announcements', 'resources'].includes(activeModule);

  const renderTabButton = (tab: { id: AppModule; label: string; icon: React.FC<{ className?: string }> }) => {
    const Icon = tab.icon;
    const isActive = activeModule === tab.id;
    return (
      <button
        key={tab.id}
        type="button"
        onClick={() => {
          setActiveModule(tab.id);
          setIsMoreMenuOpen(false);
          setIsQuickAddOpen(false);
        }}
        className={`flex flex-col items-center justify-center flex-1 min-w-0 py-1 transition-all active:scale-95 cursor-pointer ${
          isActive ? 'text-[#FFC85C] font-extrabold' : 'text-[#B8ADA0] hover:text-[#FFF5E6]'
        }`}
      >
        <Icon
          className={`w-[18px] h-[18px] transition-transform ${
            isActive
              ? 'stroke-[2.5] text-[#FFC85C] scale-110 drop-shadow-[0_0_8px_rgba(229,175,69,0.5)]'
              : 'stroke-[1.9] text-[#B8ADA0]'
          }`}
        />
        <span
          className={`text-[9.5px] leading-tight mt-0.5 whitespace-nowrap transition-colors ${
            isActive ? 'font-black text-[#FFC85C]' : 'font-medium'
          }`}
        >
          {tab.label}
        </span>
        {isActive && (
          <div className="w-4 h-0.5 bg-gradient-to-r from-[#E5AF45] to-[#FFC85C] rounded-full mt-0.5 shadow-[0_0_8px_rgba(229,175,69,0.5)]" />
        )}
      </button>
    );
  };

  return (
    <>
      {/* Quick Action Popup for Center + Button */}
      {isQuickAddOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-[2px] z-40 md:hidden animate-fade-in"
          onClick={() => setIsQuickAddOpen(false)}
        >
          <div
            style={{ bottom: 'calc(max(0.85rem, env(safe-area-inset-bottom)) + 4.4rem)' }}
            className="fixed inset-x-0 px-5 flex justify-center pointer-events-none z-50"
          >
            <div
              className="w-full max-w-xs bg-[#211C17] border border-[#E5AF45]/50 rounded-3xl p-2 shadow-[0_14px_40px_rgba(0,0,0,0.85)] animate-slide-up pointer-events-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => {
                  setIsQuickAddOpen(false);
                  setIsMoreMenuOpen(false);
                  openCreateLineup();
                }}
                className="w-full p-3.5 rounded-2xl bg-gradient-to-r from-[#E5AF45] to-[#D69F35] hover:from-[#FFC85C] hover:to-[#E5AF45] text-[#100E0B] flex items-center justify-between gap-3 transition-all active:scale-[0.98] cursor-pointer shadow-sm"
              >
                <div className="flex items-center gap-3 min-w-0 text-left">
                  <div className="w-9 h-9 rounded-xl bg-[#100E0B] text-[#E5AF45] flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-black leading-tight">Create a Lineup</p>
                    <p className="text-[10.5px] font-semibold text-[#100E0B]/80 truncate mt-0.5">
                      Build Sunday worship setlist & team
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 shrink-0 stroke-[2.5]" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* "More" Drawer for Mobile */}
      {isMoreMenuOpen && (
        <div
          className="fixed inset-0 bg-black/75 z-40 md:hidden flex flex-col justify-end animate-fade-in"
          onClick={() => setIsMoreMenuOpen(false)}
        >
          <div
            className="bg-[#211C17] rounded-t-3xl p-5 pb-24 shadow-modal border-t border-[#393027] text-[#FFF5E6] animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#393027]">
              <span className="text-xs font-bold text-[#FFF5E6] tracking-wider uppercase">More Worship Modules</span>
              <button
                onClick={() => setIsMoreMenuOpen(false)}
                className="p-1 rounded-full text-[#B8ADA0] hover:text-[#FFF5E6] hover:bg-[#29231C]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Active User Account Strip inside Mobile Drawer */}
            <div className="my-3 p-3 rounded-2xl bg-[#181510] border border-[#393027] flex items-center justify-between">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-full bg-[#211C17] border border-[#393027] text-[#FFF5E6] flex items-center justify-center font-bold text-xs shrink-0 overflow-hidden shadow-2xs ring-1 ring-[#E5AF45]/40">
                  <img
                    src={currentUser.avatar && currentUser.avatar.includes('/') ? currentUser.avatar : '/images/worship_team_profile.png'}
                    alt={currentUser.name}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = '/images/worship_team_profile.png';
                    }}
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#FFF5E6] truncate">
                    {currentUser.name}
                  </p>
                  <p className="text-[10px] text-[#E5AF45] font-semibold truncate">
                    {currentUser.username ? `@${currentUser.username}` : currentUser.role_title}
                  </p>
                </div>
              </div>

              <button
                onClick={() => {
                  setIsMoreMenuOpen(false);
                  setIsAuthModalOpen(true);
                }}
                className="px-2.5 py-1.5 rounded-xl text-[11px] font-black bg-gradient-to-r from-[#E5AF45] to-[#D69F35] hover:from-[#FFC85C] hover:to-[#E5AF45] text-[#100E0B] transition-all flex items-center gap-1 shrink-0 shadow-[0_0_10px_rgba(229,175,69,0.25)] cursor-pointer active:scale-95"
              >
                <UserCheck className="w-3.5 h-3.5 text-[#100E0B]" />
                <span>Account</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              {moreItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeModule === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setActiveModule(item.id);
                      setIsMoreMenuOpen(false);
                    }}
                    className={`flex items-center gap-2.5 p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                      isActive
                        ? 'bg-gradient-to-r from-[#E5AF45] to-[#D69F35] text-[#100E0B] border-[#FFC85C]/60 shadow-[0_0_12px_rgba(229,175,69,0.3)] font-black'
                        : 'bg-[#181510] border-[#393027] text-[#B8ADA0] hover:text-[#FFF5E6] hover:bg-[#29231C]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="text-xs font-bold truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Floating Fixed Bottom Bar with Center + Create Lineup Button */}
      <nav
        style={{ bottom: 'max(0.85rem, env(safe-area-inset-bottom))' }}
        className={`fixed left-2.5 right-2.5 max-w-md mx-auto z-50 bg-[#181510]/95 backdrop-blur-xl border border-[#E5AF45]/25 rounded-full md:hidden px-2 py-1.5 flex items-center gap-1 shadow-[0_12px_36px_rgba(0,0,0,0.85)] no-print transition-all duration-300 ease-out ${
          isVisible || isMoreMenuOpen || isQuickAddOpen
            ? 'translate-y-0 opacity-100 pointer-events-auto'
            : 'translate-y-24 opacity-0 pointer-events-none'
        }`}
      >
        <div className="flex-1 grid grid-cols-2 items-center">
          {leftTabs.map(renderTabButton)}
        </div>

        {/* Center + Quick Action Button */}
        <button
          type="button"
          onClick={() => {
            setIsMoreMenuOpen(false);
            setIsQuickAddOpen((prev) => !prev);
          }}
          aria-label="Create a Lineup"
          title="Create a Lineup"
          className={`w-11 h-11 rounded-full -mt-3.5 shrink-0 flex items-center justify-center bg-gradient-to-br from-[#FFC85C] via-[#E5AF45] to-[#D69F35] text-[#100E0B] border-2 border-[#100E0B] shadow-[0_6px_18px_rgba(229,175,69,0.45)] transition-transform duration-200 active:scale-90 cursor-pointer ${
            isQuickAddOpen ? 'rotate-45' : 'hover:scale-105'
          }`}
        >
          <Plus className="w-5 h-5 stroke-[2.8]" />
        </button>

        <div className="flex-1 grid grid-cols-3 items-center">
          {rightTabs.map(renderTabButton)}

          {/* More Button */}
          <button
            type="button"
            onClick={() => {
              setIsQuickAddOpen(false);
              setIsMoreMenuOpen(!isMoreMenuOpen);
            }}
            className={`flex flex-col items-center justify-center flex-1 min-w-0 py-1 transition-all active:scale-95 cursor-pointer ${
              isMoreActive || isMoreMenuOpen
                ? 'text-[#FFC85C] font-extrabold'
                : 'text-[#B8ADA0] hover:text-[#FFF5E6]'
            }`}
          >
            <MoreHorizontal
              className={`w-[18px] h-[18px] transition-transform ${
                isMoreActive || isMoreMenuOpen
                  ? 'stroke-[2.5] text-[#FFC85C] scale-110 drop-shadow-[0_0_8px_rgba(229,175,69,0.5)]'
                  : 'stroke-[1.9] text-[#B8ADA0]'
              }`}
            />
            <span
              className={`text-[9.5px] leading-tight mt-0.5 whitespace-nowrap transition-colors ${
                isMoreActive || isMoreMenuOpen ? 'font-black text-[#FFC85C]' : 'font-medium'
              }`}
            >
              More
            </span>
            {(isMoreActive || isMoreMenuOpen) && (
              <div className="w-4 h-0.5 bg-gradient-to-r from-[#E5AF45] to-[#FFC85C] rounded-full mt-0.5 shadow-[0_0_8px_rgba(229,175,69,0.5)]" />
            )}
          </button>
        </div>
      </nav>
    </>
  );
};
