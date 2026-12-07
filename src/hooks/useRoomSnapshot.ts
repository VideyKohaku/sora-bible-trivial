import { RefObject, useCallback, useEffect, useState } from 'react';
import { GamePack, GameState, PlayerState } from '../game/types';
import { transport } from '../transport';
import { RoomCommand } from '../transport/types';
import { useLatest } from './useLatest';

export interface RoomHandlers {
  onCommand?: (cmd: RoomCommand) => void;
  onPlayersChange?: (players: PlayerState[]) => void;
  onPresenceChange?: (onlinePlayerIds: Set<string>) => void;
}

export type RoomStatus = 'idle' | 'loading' | 'ready' | 'missing' | 'error';

export interface RoomSnapshot {
  status: RoomStatus;
  error: string | null;
  roomId: string | null;
  pack: GamePack | null;
  state: GameState | null;
  /** Take a newer snapshot (e.g. a commit result); same or older stateVersions are dropped. */
  accept: (next: GameState) => void;
  reload: () => Promise<GameState | null>;
}

/** Loads a room by code and follows its state. One subscription per room; extra realtime events go to handlers. */
export function useRoomSnapshot(
  code: string | null,
  opts: { playerId?: string; handlers?: RefObject<RoomHandlers> } = {},
): RoomSnapshot {
  const [status, setStatus] = useState<RoomStatus>(code ? 'loading' : 'idle');
  const [error, setError] = useState<string | null>(null);
  const [roomId, setRoomId] = useState<string | null>(null);
  const [pack, setPack] = useState<GamePack | null>(null);
  const [state, setState] = useState<GameState | null>(null);
  const handlers = opts.handlers;
  const handlersRef = useLatest(handlers);

  const accept = useCallback((next: GameState) => {
    setState((cur) => (cur && cur.roomId === next.roomId && next.stateVersion <= cur.stateVersion ? cur : next));
  }, []);

  const reload = useCallback(async () => {
    if (!code) return null;
    const bundle = await transport.getRoom(code);
    if (!bundle) return null;
    accept({ ...bundle.gameState, stateVersion: bundle.stateVersion });
    return { ...bundle.gameState, stateVersion: bundle.stateVersion };
  }, [code, accept]);

  useEffect(() => {
    if (!code) {
      setStatus('idle');
      return;
    }
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;
    setStatus('loading');
    setError(null);
    setState(null);

    transport
      .getRoom(code)
      .then((bundle) => {
        if (cancelled) return;
        if (!bundle) {
          setStatus('missing');
          return;
        }
        setRoomId(bundle.id);
        setPack(bundle.packSnapshot);
        accept({ ...bundle.gameState, stateVersion: bundle.stateVersion });
        setStatus('ready');
        unsubscribe = transport.subscribe({
          roomId: bundle.id,
          code: bundle.code,
          playerId: opts.playerId,
          onState: accept,
          // Only the host passes handlers; players/display must not ask for commands or the players table.
          ...(handlersRef.current && {
            onCommand: (cmd: RoomCommand) => handlersRef.current?.current?.onCommand?.(cmd),
            onPlayersChange: (p: PlayerState[]) => handlersRef.current?.current?.onPlayersChange?.(p),
            onPresenceChange: (ids: Set<string>) => handlersRef.current?.current?.onPresenceChange?.(ids),
          }),
        });
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : String(e));
        setStatus('error');
      });

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [code, opts.playerId, accept, handlersRef]);

  return { status, error, roomId, pack, state, accept, reload };
}
