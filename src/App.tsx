import { lazy, Suspense, useEffect, useState } from 'react';

const HostApp = lazy(() => import('./apps/host/HostApp').then((module) => ({ default: module.HostApp })));
const PlayerApp = lazy(() => import('./apps/player/PlayerApp').then((module) => ({ default: module.PlayerApp })));
const DisplayView = lazy(() => import('./apps/display/DisplayView').then((module) => ({ default: module.DisplayView })));

type Route =
  | { mode: 'host'; code: string | null }
  | { mode: 'display'; code: string; key: string | null }
  | { mode: 'player'; code: string };

/** Hash routes (system design 6): '' | #host=CODE | #display=CODE&k=KEY | #player[=CODE]. */
export function parseHash(hash: string): Route {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const normalizeCode = (value: string | null) => (value ?? '').trim().toUpperCase();
  if (params.has('display')) return { mode: 'display', code: normalizeCode(params.get('display')), key: params.get('k') };
  if (params.has('player')) return { mode: 'player', code: normalizeCode(params.get('player')) };
  if (params.has('host')) return { mode: 'host', code: normalizeCode(params.get('host')) || null };
  return { mode: 'host', code: null };
}

function useHashRoute(): Route {
  const [route, setRoute] = useState(() => parseHash(window.location.hash));
  useEffect(() => {
    const onChange = () => setRoute(parseHash(window.location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

export function App() {
  const route = useHashRoute();
  return (
    <Suspense fallback={<div className="grid min-h-dvh place-items-center">Đang tải...</div>}>
      {route.mode === 'display' ? (
        <DisplayView code={route.code} displayKey={route.key} />
      ) : route.mode === 'player' ? (
        <PlayerApp code={route.code} />
      ) : (
        <HostApp code={route.code} />
      )}
    </Suspense>
  );
}
