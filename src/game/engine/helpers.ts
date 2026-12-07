// Small state helpers shared by the engine modules.
import { EngineContext, GamePhase, GameState, TeamState, TurnState } from '../types';
import { gateIndex } from './board';

/** Engine refusals: the host marks the command rejected and keeps the state as it was. */
export function reject(message: string): never {
  throw new Error(message);
}

export function activeTeam(s: GameState): TeamState {
  return s.teams[s.activeTeamIndex] ?? reject('No active team');
}

export function currentTurn(s: GameState): TurnState {
  return s.turn ?? reject('No turn in progress');
}

export function teamById(s: GameState, id: string): TeamState {
  return s.teams.find((t) => t.id === id) ?? reject(`Unknown team: ${id}`);
}

export function patchTeam(s: GameState, id: string, fn: (t: TeamState) => TeamState): GameState {
  teamById(s, id);
  return { ...s, teams: s.teams.map((t) => (t.id === id ? fn(t) : t)) };
}

export function patchTurn(s: GameState, patch: Partial<TurnState>): GameState {
  return { ...s, turn: { ...currentTurn(s), ...patch } };
}

/** Moves to a phase; sec sets a deadline from ctx.now, null clears it. */
export function enterPhase(s: GameState, phase: GamePhase, ctx: EngineContext, sec: number | null = null): GameState {
  return { ...s, phase, phaseDeadline: sec == null ? null : ctx.now + sec * 1000 };
}

export const gateOf = (s: GameState) => gateIndex(s.settings.boardLength);

export function addStars(s: GameState, teamId: string, delta: number): GameState {
  return patchTeam(s, teamId, (t) => ({ ...t, stars: Math.max(0, t.stars + delta) }));
}

/** Appends a short line for the screens (turn.eventMessage) and the host log. */
export function note(s: GameState, message: string): GameState {
  const prev = s.turn?.eventMessage;
  const next = s.turn ? { ...s.turn, eventMessage: prev ? `${prev} · ${message}` : message } : null;
  return { ...s, turn: next, lastEventLog: message };
}
