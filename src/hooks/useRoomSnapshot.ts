import { RefObject, useCallback, useEffect, useState } from 'react';
import { GamePack, GameState, PlayerState } from '../game/types';
import { transport } from '../transport';
import { RoomCommand } from '../transport/types';
import { useLatest } from './useLatest';

export interface RoomHandlers {
  onCommand?: (command: RoomCommand) => void;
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
  opts: { playerId?: string; displayKey?: string; handlers?: RefObject<RoomHandlers> } = {},
): RoomSnapshot {
  const [status, setStatus] = useState<RoomStatus>(code ? 'loading' : 'idle');
  const [error, setError] = useState<string | null>(null);
  const [roomId, setRoomId] = useState<string | null>(null);
  const [pack, setPack] = useState<GamePack | null>(null);
  const [state, setState] = useState<GameState | null>(null);
  const handlers = opts.handlers;
  const handlersRef = useLatest(handlers);

  const accept = useCallback((next: GameState) => {
    setState((current) => (current && current.roomId === next.roomId && next.stateVersion <= current.stateVersion ? current : next));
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

    const displayKey = opts.displayKey;
    (displayKey ? transport.joinAsDisplay(code, displayKey) : Promise.resolve())
      .then(() => transport.getRoom(code))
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
            onCommand: (command: RoomCommand) => handlersRef.current?.current?.onCommand?.(command),
            onPlayersChange: (players: PlayerState[]) => handlersRef.current?.current?.onPlayersChange?.(players),
            onPresenceChange: (ids: Set<string>) => handlersRef.current?.current?.onPresenceChange?.(ids),
          }),
        });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setError(error instanceof Error ? error.message : String(error));
        setStatus('error');
      });

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [code, opts.playerId, opts.displayKey, accept, handlersRef]);

  return { status, error, roomId, pack, state, accept, reload };
}
