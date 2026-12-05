import { useCallback, useRef, useState } from 'react';
import { reduce } from '../../../game/engine/reduce';
import { DEFAULT_CHRISTMAS_QUESTIONS } from '../../../game/content/questions/christmas';
import { GameAction, GameState } from '../../../game/types';
import { useLatest } from '../../../hooks/useLatest';
import { RoomSnapshot } from '../../../hooks/useRoomSnapshot';
import { useServerClock } from '../../../hooks/useServerClock';
import { transport } from '../../../transport';

export interface DispatchOptions {
  processedCommandIds?: string[];
  rejectedCommandIds?: string[];
}

export type HostDispatch = (action: GameAction, opts?: DispatchOptions) => Promise<void>;

/** Runs actions one at a time: reduce on the newest snapshot, then commit with CAS (AC-8, system design 11.3). */
export function useHostController(room: RoomSnapshot, hostToken: string | null): { dispatch: HostDispatch; error: string | null } {
  const now = useServerClock();
  const roomRef = useLatest(room);
  const queue = useRef<Promise<void>>(Promise.resolve());
  // Last committed state, so a queued action never waits for a re-render to see the previous commit.
  const committed = useRef<GameState | null>(null);
  const [error, setError] = useState<string | null>(null);

  const dispatch = useCallback<HostDispatch>(
    (action, opts = {}) => {
      const run = async () => {
        const r = roomRef.current;
        if (!r.state || !r.pack || !hostToken) return;
        const pack = r.pack;
        const commit = async (base: GameState) => {
          const next = reduce(base, action, { pack, questionBank: DEFAULT_CHRISTMAS_QUESTIONS, now: now(), rng: Math.random });
          const saved = await transport.commitState({
            roomId: base.roomId,
            code: base.code,
            hostToken,
            expectedVersion: base.stateVersion,
            nextState: next,
            ...opts,
          });
          committed.current = saved;
          r.accept(saved);
        };
        const last = committed.current;
        const base = last && last.roomId === r.state.roomId && last.stateVersion > r.state.stateVersion ? last : r.state;
        try {
          await commit(base);
        } catch (e) {
          if (!(e instanceof Error && e.message.includes('CONFLICT'))) throw e;
          const fresh = await r.reload();
          if (fresh) await commit(fresh);
        }
      };
      const p = queue.current.then(run).then(
        () => setError(null),
        (e: unknown) => setError(e instanceof Error ? e.message : String(e)),
      );
      queue.current = p;
      return p;
    },
    [roomRef, hostToken, now],
  );

  return { dispatch, error };
}
