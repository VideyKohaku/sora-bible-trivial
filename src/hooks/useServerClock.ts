import { useCallback } from 'react';

/** now() on the server's clock (system design 14.2). */
export function useServerClock(): () => number {
  // shortcut: offset is 0 until Phase 2 adds transport.serverNow() to measure it.
  return useCallback(() => Date.now(), []);
}
