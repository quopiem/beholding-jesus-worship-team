import { ToastRegion } from "./components/common/ToastRegion";
import React from 'react';
import { WorshipProvider, useWorship } from './context/WorshipContext';
import { AuthGatewayView } from './components/auth/AuthGatewayView';

function LoadFailure() {
  return (
    <main className="min-h-screen grid place-items-center p-6 bg-theme-bg text-theme-ivory">
      <div role="alert" className="text-center">
        <h1 className="text-xl font-bold">Couldn’t load your worship team</h1>
        <p className="my-4 text-sm text-theme-muted">Check your connection, then reload the app.</p>
        <button className="bg-theme-gold text-theme-bg px-5 py-3 rounded-xl font-bold" onClick={() => window.location.reload()}>
          Reload app
        </button>
      </div>
    </main>
  );
}

const MainLayout = React.lazy(() => import('./MainLayout').catch(() => ({ default: LoadFailure })));

const AppContent: React.FC = () => {
  const { isAuthenticated } = useWorship();

  if (!isAuthenticated) {
    return <AuthGatewayView />;
  }

  return (
    <React.Suspense fallback={
      <div role="status" className="min-h-screen grid place-items-center bg-theme-bg text-theme-gold">
        Loading your worship team…
      </div>
    }>
      <MainLayout />
    </React.Suspense>
  );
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
