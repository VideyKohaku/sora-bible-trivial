import { useEffect } from 'react';
import { SUBMIT_GRACE_MS } from '../../../game/rules';
import { GameState } from '../../../game/types';
import { useServerClock } from '../../../hooks/useServerClock';
import { HostDispatch } from './useHostController';

// Short pauses so the screens can show the turn banner and the token walk (GDD 4.2: MOVE ~3s).
const TURN_INTRO_MS = 2500;
const MOVE_MS = 3000;
// setTimeout can fire a few ms early; the engine would refuse TIME_EXPIRED and nothing would reschedule.
const DEADLINE_SLACK_MS = 100;
const AUTOMATIC = { automatic: true };

/**
 * Advances phases that have a deadline or a fixed animation (system design 9.3).
 * REVEAL, CHALLENGE judging and room events always wait for the host.
 * Keyed on what the timers depend on, not stateVersion: a roster sync or a score fix mid-phase must not restart them.
 */
export function useAutoAdvance(state: GameState | null, dispatch: HostDispatch): void {
  const now = useServerClock();
  const scheduleKey = state && [state.roomId, state.phase, state.turn?.turnNumber, state.phaseDeadline, state.gameStartedAt, state.finalRound].join('|');

  useEffect(() => {
    if (!state || state.paused) return;
    const timers: number[] = [];
    const at = (delayMs: number, fn: () => void) => timers.push(window.setTimeout(fn, Math.max(0, delayMs)));

    if (state.phase === 'TURN_START') at(TURN_INTRO_MS, () => void dispatch({ type: 'BEGIN_TURN' }, AUTOMATIC));
    else if (state.phase === 'MOVE') at(MOVE_MS, () => void dispatch({ type: 'FINISH_MOVE' }, AUTOMATIC));
    else if (state.phaseDeadline != null) {
      // Answers sent right at the buzzer still count: wait out the grace before closing (system design 14.2).
      const grace = state.phase === 'ANSWER' ? SUBMIT_GRACE_MS : 0;
      at(state.phaseDeadline - now() + grace + DEADLINE_SLACK_MS, () => void dispatch({ type: 'TIME_EXPIRED' }, AUTOMATIC));
    }

    const limit = state.settings.timeLimitMin;
    if (limit && state.gameStartedAt != null && !state.finalRound && state.phase !== 'GAME_OVER')
      at(state.gameStartedAt + limit * 60_000 - now(), () => void dispatch({ type: 'END_BY_TIME_LIMIT' }, AUTOMATIC));

    return () => timers.forEach((timer) => window.clearTimeout(timer));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scheduleKey, state?.paused]);
}
