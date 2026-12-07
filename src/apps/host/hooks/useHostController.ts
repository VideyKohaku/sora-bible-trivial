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

const UNDO_DEPTH = 3;
// Bookkeeping actions are not steps the host would want to undo.
const NOT_UNDOABLE = new Set<GameAction['type']>(['SYNC_PLAYERS', 'RESTORE_SNAPSHOT', 'TOGGLE_LOCK']);

/** Runs actions one at a time: reduce on the newest snapshot, then commit with CAS (AC-8, system design 11.3). */
export function useHostController(
  room: RoomSnapshot,
  hostToken: string | null,
): { dispatch: HostDispatch; error: string | null; undo: () => void; undoCount: number } {
  const now = useServerClock();
  const roomRef = useLatest(room);
  const queue = useRef<Promise<void>>(Promise.resolve());
  // Last committed state, so a queued action never waits for a re-render to see the previous commit.
  const committed = useRef<GameState | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Host-side undo (system design 7.3): the last few states before each host step, in memory only.
  const history = useRef<GameState[]>([]);
  const [undoCount, setUndoCount] = useState(0);
  const rejectedLater = useRef<string[]>([]);

  const dispatch = useCallback<HostDispatch>(
    (action, opts = {}) => {
      const run = async () => {
        const r = roomRef.current;
        if (!r.state || !r.pack || !hostToken) return;
        const pack = r.pack;
        const commandIds = opts.processedCommandIds ?? [];
        const commit = async (base: GameState) => {
          let next: GameState;
          try {
            next = reduce(base, action, { pack, questionBank: DEFAULT_CHRISTMAS_QUESTIONS, now: now(), rng: Math.random });
          } catch (e) {
            // A refused phone command (late, wrong role, stale turn) is not a host error. Nothing changed, so no
            // commit: it is marked rejected with the next real commit (until then a host reload may refuse it again).
            if (commandIds.length === 0) throw e;
            rejectedLater.current.push(...commandIds);
            return;
          }
          const rejected = [...(opts.rejectedCommandIds ?? []), ...rejectedLater.current];
          const saved = await transport.commitState({
            roomId: base.roomId,
            code: base.code,
            hostToken,
            expectedVersion: base.stateVersion,
            nextState: next,
            processedCommandIds: opts.processedCommandIds,
            rejectedCommandIds: rejected.length ? rejected : undefined,
          });
          // Actions run one at a time, so nothing was added to the list during the commit.
          rejectedLater.current = [];
          if (!NOT_UNDOABLE.has(action.type)) {
            history.current = [...history.current, base].slice(-UNDO_DEPTH);
            setUndoCount(history.current.length);
          }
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

  const undo = useCallback(() => {
    const snapshot = history.current.pop();
    setUndoCount(history.current.length);
    if (snapshot) void dispatch({ type: 'RESTORE_SNAPSHOT', snapshot });
  }, [dispatch]);

  return { dispatch, error, undo, undoCount };
}
