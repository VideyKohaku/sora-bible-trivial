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
  /** Sent by a timer, not a host click: never undoable, and a refusal is dropped silently. */
  automatic?: boolean;
}

interface UndoEntry {
  state: GameState;
  savedAt: number;
}

export type HostDispatch = (action: GameAction, opts?: DispatchOptions) => Promise<void>;

class HostActionRefused extends Error {}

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
  const history = useRef<UndoEntry[]>([]);
  const [undoCount, setUndoCount] = useState(0);
  const rejectedLater = useRef<string[]>([]);

  const dispatch = useCallback<HostDispatch>(
    (action, opts = {}) => {
      const seenVersion = roomRef.current.state?.stateVersion;
      const isHostClick = !opts.automatic && !opts.processedCommandIds?.length;
      const run = async () => {
        const currentRoom = roomRef.current;
        if (!currentRoom.state || !currentRoom.pack || !hostToken) return;
        const pack = currentRoom.pack;
        const commandIds = opts.processedCommandIds ?? [];
        const commit = async (base: GameState) => {
          let next: GameState;
          try {
            next = reduce(base, action, { pack, questionBank: DEFAULT_CHRISTMAS_QUESTIONS, now: now(), rng: Math.random });
          } catch (refusal) {
            // A refused phone command changes nothing, so it waits for the next real commit to be marked rejected
            // (until then a host reload may refuse it again).
            if (commandIds.length > 0) {
              rejectedLater.current.push(...commandIds);
              return;
            }
            // A timer racing a click, or a click on a screen the game has already moved past (double click).
            const isStaleClick = base.stateVersion !== seenVersion;
            if (opts.automatic || isStaleClick) return;
            throw new HostActionRefused(refusal instanceof Error ? refusal.message : String(refusal));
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
          if (isHostClick && !NOT_UNDOABLE.has(action.type)) {
            history.current = [...history.current, { state: base, savedAt: now() }].slice(-UNDO_DEPTH);
            setUndoCount(history.current.length);
          }
          committed.current = saved;
          currentRoom.accept(saved);
        };
        const last = committed.current;
        const base = last && last.roomId === currentRoom.state.roomId && last.stateVersion > currentRoom.state.stateVersion ? last : currentRoom.state;
        try {
          await commit(base);
        } catch (commitError) {
          if (!(commitError instanceof Error && commitError.message.includes('CONFLICT'))) throw commitError;
          const fresh = await currentRoom.reload();
          if (fresh) await commit(fresh);
        }
      };
      const settled = queue.current.then(run).then(
        () => setError(null),
        (failure: unknown) => {
          const message = failure instanceof Error ? failure.message : String(failure);
          setError(failure instanceof HostActionRefused ? `Không thực hiện được: ${message}` : `Lỗi ghi trạng thái: ${message}`);
        },
      );
      queue.current = settled;
      return settled;
    },
    [roomRef, hostToken, now],
  );

  const undo = useCallback(() => {
    const entry = history.current.pop();
    setUndoCount(history.current.length);
    if (!entry) return;
    // The timer resumes with the time that was left, instead of a deadline that has since passed.
    const { state, savedAt } = entry;
    const phaseDeadline = state.phaseDeadline == null ? null : state.phaseDeadline + (now() - savedAt);
    void dispatch({ type: 'RESTORE_SNAPSHOT', snapshot: { ...state, phaseDeadline } });
  }, [dispatch, now]);

  return { dispatch, error, undo, undoCount };
}
