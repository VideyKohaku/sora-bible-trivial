import { useCallback, useEffect } from 'react';
import { transport } from '../transport';

let serverOffsetMs = 0;
let measurement: Promise<void> | null = null;

/** Halfway through the round trip is the best guess for when the server read its clock. */
async function measureServerOffset(): Promise<void> {
  const sentAt = Date.now();
  const serverTime = await transport.serverNow();
  const receivedAt = Date.now();
  serverOffsetMs = serverTime - (sentAt + receivedAt) / 2;
}

/** now() on the server's clock (system design 14.2), measured once per page load. */
export function useServerClock(): () => number {
  useEffect(() => {
    measurement ??= measureServerOffset().catch(() => {
      measurement = null; // the next mount tries again
    });
  }, []);
  return useCallback(() => Date.now() + serverOffsetMs, []);
}
