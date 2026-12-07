import { RefObject, useEffect, useRef } from 'react';
import { GameAction, GameState, PlayerState } from '../../../game/types';
import { useLatest } from '../../../hooks/useLatest';
import { RoomHandlers } from '../../../hooks/useRoomSnapshot';
import { transport } from '../../../transport';
import { RoomCommand } from '../../../transport/types';
import { HostDispatch } from './useHostController';

/** Phone command → engine action. The engine checks phase, turn number, role and deadline. */
export function commandToAction(command: RoomCommand): GameAction | null {
  const base = { playerId: command.player_id, turnNumber: command.turn_number };
  const payload = command.payload;
  switch (command.kind) {
    case 'choose_difficulty':
      return { type: 'CHOOSE_DIFFICULTY', ...base, difficulty: payload.difficulty as 'easy' | 'medium' | 'hard' };
    case 'submit_answer':
      // created_at is the arrival time the 500ms grace is measured against (system design 14.2).
      return { type: 'SUBMIT_ANSWER', ...base, choice: Number(payload.choice), receivedAt: Date.parse(command.created_at) };
    case 'request_roll':
      return { type: 'ROLL', ...base };
    case 'select_target':
      return { type: 'SELECT_TARGET', ...base, targetTeamId: String(payload.targetTeamId) };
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
    const current = stateRef.current;
    if (!current || !roster.current) return;
    const byId = new Map(current.players.map((player) => [player.id, player]));
    const next = roster.current.map((player) => ({
      ...player,
      // Role is assigned by the engine; the players table only knows the default.
      role: byId.get(player.id)?.role ?? player.role,
      isOnline: online.current ? online.current.has(player.id) : player.isOnline,
    }));
    if (JSON.stringify(next) !== JSON.stringify(current.players)) void dispatch({ type: 'SYNC_PLAYERS', players: next }, { automatic: true });
  };

  const take = (command: RoomCommand) => {
    if (command.status !== 'pending' || seen.current.has(command.id)) return;
    seen.current.add(command.id);
    // The commands table only accepts the four known kinds, so there is always an action.
    const action = commandToAction(command);
    if (action) void dispatch(action, { processedCommandIds: [command.id] });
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
