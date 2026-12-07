import { useEffect, useState } from 'react';
import { GameState } from '../game/types';
import { useServerClock } from './useServerClock';

/** Seconds left until state.phaseDeadline (frozen while paused), or null when the phase has no deadline. */
export function useCountdown(state: GameState | null): number | null {
  const now = useServerClock();
  const deadline = state?.phaseDeadline ?? null;
  const paused = state?.paused ?? false;
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (deadline == null || paused) return;
    const id = window.setInterval(() => setTick((tick) => tick + 1), 250);
    return () => window.clearInterval(id);
  }, [deadline, paused]);

  void tick;
  if (!state) return null;
  if (paused) return state.pausedRemainingMs != null ? state.pausedRemainingMs / 1000 : null;
  if (deadline == null) return null;
  return Math.max(0, (deadline - now()) / 1000);
}
