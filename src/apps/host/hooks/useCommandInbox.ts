import { RefObject, useEffect, useRef } from 'react';
import { GameAction, GameState, PlayerState } from '../../../game/types';
import { useLatest } from '../../../hooks/useLatest';
import { RoomHandlers } from '../../../hooks/useRoomSnapshot';
import { transport } from '../../../transport';
import { RoomCommand } from '../../../transport/types';
import { HostDispatch } from './useHostController';

/** Phone command → engine action. The engine checks phase, turn number, role and deadline. */
export function commandToAction(cmd: RoomCommand): GameAction | null {
  const base = { playerId: cmd.player_id, turnNumber: cmd.turn_number };
  const p = cmd.payload;
  switch (cmd.kind) {
    case 'choose_difficulty':
      return { type: 'CHOOSE_DIFFICULTY', ...base, difficulty: p.difficulty as 'easy' | 'medium' | 'hard' };
    case 'submit_answer':
      // created_at is the arrival time the 500ms grace is measured against (system design 14.2).
      return { type: 'SUBMIT_ANSWER', ...base, choice: Number(p.choice), receivedAt: Date.parse(cmd.created_at) };
    case 'request_roll':
      return { type: 'ROLL', ...base };
    case 'select_target':
      return { type: 'SELECT_TARGET', ...base, targetTeamId: String(p.targetTeamId) };
    default:
      return null;
  }
}

/** Players table + presence → SYNC_PLAYERS (system design 13.4); phone commands → engine actions (11.4). */
export function useCommandInbox(handlers: RefObject<RoomHandlers>, state: GameState | null, dispatch: HostDispatch): void {
  const stateRef = useLatest(state);
  const roster = useRef<PlayerState[] | null>(null);
  const online = useRef<Set<string> | null>(null);
  // The same command can come from realtime and from the pending fetch; take it once.
  const seen = useRef(new Set<string>());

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
    if (JSON.stringify(next) !== JSON.stringify(cur.players)) void dispatch({ type: 'SYNC_PLAYERS', players: next }, { automatic: true });
  };

  const take = (cmd: RoomCommand) => {
    if (cmd.status !== 'pending' || seen.current.has(cmd.id)) return;
    seen.current.add(cmd.id);
    // The commands table only accepts the four known kinds, so there is always an action.
    const action = commandToAction(cmd);
    if (action) void dispatch(action, { processedCommandIds: [cmd.id] });
  };

  handlers.current = {
    onCommand: take,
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

  // After a host reload, commands that arrived while it was away are still pending (system design 15).
  const roomId = state?.roomId;
  const code = state?.code;
  useEffect(() => {
    if (!roomId || !code) return;
    void transport.fetchPendingCommands(roomId, code).then((cmds) => cmds.forEach(take));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId, code]);
}
