import React, { Suspense, useEffect, useState } from 'react';

const DisplayView = React.lazy(() => import('./components/DisplayView').then((m) => ({ default: m.DisplayView })));
const HostApp = React.lazy(() => import('./components/HostApp').then((m) => ({ default: m.HostApp })));
const PlayerApp = React.lazy(() => import('./components/PlayerApp').then((m) => ({ default: m.PlayerApp })));

type Route =
  | { mode: 'home' }
  | { mode: 'host'; code: string }
  | { mode: 'display'; code: string }
  | { mode: 'player'; code: string };

function parseHash(): Route {
  const hash = window.location.hash.replace(/^#/, '');
  if (hash.startsWith('host=')) {
    return { mode: 'host', code: hash.slice(5).trim().toUpperCase() };
  }
  if (hash.startsWith('display=')) {
    return { mode: 'display', code: hash.slice(8).trim().toUpperCase() };
  }
  if (hash.startsWith('player=')) {
    return { mode: 'player', code: hash.slice(7).trim().toUpperCase() };
  }
  if (hash === 'player') {
    return { mode: 'player', code: '' };
  }
  return { mode: 'home' };
}

export const App: React.FC = () => {
  const [route, setRoute] = useState<Route>(() => parseHash());

  useEffect(() => {
    const onHashChange = () => setRoute(parseHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const fallback = (
    <div className="flex min-h-screen items-center justify-center bg-[#0F1B33] text-white font-pixel text-sm">
      Đang tải...
    </div>
  );

  return (
    <Suspense fallback={fallback}>
      {route.mode === 'display' ? (
        <DisplayView roomCode={route.code} />
      ) : route.mode === 'player' ? (
        <PlayerApp initialCode={route.code} />
      ) : route.mode === 'host' ? (
        <HostApp initialCode={route.code} />
      ) : (
        <HostApp />
      )}
    </Suspense>
  );
};

export default App;
