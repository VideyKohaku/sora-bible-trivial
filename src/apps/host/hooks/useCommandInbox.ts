import { RefObject, useRef } from 'react';
import { GameState, PlayerState } from '../../../game/types';
import { useLatest } from '../../../hooks/useLatest';
import { RoomHandlers } from '../../../hooks/useRoomSnapshot';
import { HostDispatch } from './useHostController';

/** Players table + presence → SYNC_PLAYERS (system design 11.3 item 5, 13.4). Player commands arrive in Phase 3. */
export function useCommandInbox(handlers: RefObject<RoomHandlers>, state: GameState | null, dispatch: HostDispatch): void {
  const stateRef = useLatest(state);
  const roster = useRef<PlayerState[] | null>(null);
  const online = useRef<Set<string> | null>(null);

  const sync = () => {
    const cur = stateRef.current;
    if (!cur || !roster.current) return;
    const byId = new Map(cur.players.map((p) => [p.id, p]));
    const next = roster.current.map((p) => ({
      ...p,
      // Role is assigned by the engine; the players table only knows the default.
      role: byId.get(p.id)?.role ?? p.role,
      isOnline: online.current ? online.current.has(p.id) : p.isOnline,
    }));
    if (JSON.stringify(next) !== JSON.stringify(cur.players)) void dispatch({ type: 'SYNC_PLAYERS', players: next });
  };

  handlers.current = {
    onPlayersChange: (players) => {
      roster.current = players;
      sync();
    },
    onPresenceChange: (ids) => {
      online.current = ids;
      if (!roster.current) roster.current = stateRef.current?.players ?? null;
      sync();
    },
  };
}
