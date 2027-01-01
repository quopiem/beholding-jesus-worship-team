import { ToastRegion } from "./components/common/ToastRegion";
import React from 'react';
import { Stage } from './studio/Stage';
import { Practice } from './studio/Practice';
import { WorshipProvider, useWorship } from './context/WorshipContext';
import { Sidebar } from './components/common/Sidebar';
import { Header } from './components/common/Header';
import { MobileBottomNav } from './components/common/MobileBottomNav';
import { YouTubePlayerModal } from './components/common/YouTubePlayerModal';
import { ChordsTransposerModal } from './components/common/ChordsTransposerModal';
import { AuthModal } from './components/auth/AuthModal';
import { AuthGatewayView } from './components/auth/AuthGatewayView';

import { DashboardView } from './components/dashboard/DashboardView';
import { SongLibraryView } from './components/songs/SongLibraryView';
import { VocalistsView } from './components/vocalists/VocalistsView';
import { LineupsListView } from './components/lineups/LineupsListView';
import { RehearsalsView } from './components/rehearsals/RehearsalsView';
import { AdminDashboardView } from './components/admin/AdminDashboardView';

const MainLayout: React.FC = () => {
  const { activeModule, isOnline, currentUser } = useWorship();
  const stageVisible = activeModule === 'live' || activeModule === 'presentation';

  const renderModuleView = () => {
    switch (activeModule) {
      case 'practice':
        return <Practice />;
      case 'live':
      case 'presentation':
        return null;
      case 'dashboard':
        return <DashboardView />;
      case 'songs':
        return <SongLibraryView />;
      case 'vocalists':
        return <VocalistsView />;
      case 'lineups':
        return <LineupsListView />;
      case 'rehearsals':
        return <RehearsalsView />;
      case 'admin':
        return <AdminDashboardView />;
      default:
        return <DashboardView />;
    }
  };

  const isHome = activeModule === 'dashboard';

  return (
    <div className="min-h-screen bg-theme-bg text-theme-ivory flex flex-col md:flex-row antialiased selection:bg-theme-gold/30 selection:text-theme-ivory">
      {/* Desktop Fixed Left Sidebar */}
      <div className="hidden md:block w-64 shrink-0">
        <Sidebar />
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        {/* Fixed Header: only shown on Home screen to save vertical space on other features */}
        {isHome && <Header />}

        <main className={`flex-1 px-3 sm:px-6 md:px-8 pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-6 overflow-x-hidden ${
          isHome ? 'pt-[calc(var(--home-header-height,72px)+10px)]' : 'pt-3 sm:pt-4 md:pt-5'
        }`}>
          {!isOnline && (
            <div role="status" className="mb-3 rounded-lg bg-[#342913] px-3 py-2 text-center text-sm text-[#FFDC92]">
              Offline · Showing saved data. Reconnect before making changes.
            </div>
          )}
          {!stageVisible && <div key={activeModule} className="module-view">{renderModuleView()}</div>}
          <Stage key={currentUser.id} visible={stageVisible} />
        </main>

        {/* Mobile Fixed Bottom Navigation */}
        <MobileBottomNav />
      </div>

      {/* Global Modals */}
      <YouTubePlayerModal />
      <ChordsTransposerModal />
      <AuthModal />
    </div>
  );
};

const AppContent: React.FC = () => {
  const { isAuthenticated } = useWorship();

  if (!isAuthenticated) {
    return <AuthGatewayView />;
  }

  return <MainLayout />;
};

export const App: React.FC = () => {
  return (
    <WorshipProvider>
      <AppContent />
      <ToastRegion />
    </WorshipProvider>
  );
};

export default App;
