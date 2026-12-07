import { EngineContext, GamePhase, GameState, TeamState, TurnState } from '../types';
import { gateIndex } from './board';

/** Engine refusals: the host marks the command rejected and keeps the state as it was. */
export function reject(message: string): never {
  throw new Error(message);
}

export function activeTeam(state: GameState): TeamState {
  return state.teams[state.activeTeamIndex] ?? reject('No active team');
}

export function currentTurn(state: GameState): TurnState {
  return state.turn ?? reject('No turn in progress');
}

export function teamById(state: GameState, id: string): TeamState {
  return state.teams.find((team) => team.id === id) ?? reject(`Unknown team: ${id}`);
}

export function patchTeam(state: GameState, id: string, fn: (team: TeamState) => TeamState): GameState {
  teamById(state, id);
  return { ...state, teams: state.teams.map((team) => (team.id === id ? fn(team) : team)) };
}

export function patchTurn(state: GameState, patch: Partial<TurnState>): GameState {
  return { ...state, turn: { ...currentTurn(state), ...patch } };
}

/** Moves to a phase; sec sets a deadline from ctx.now, null clears it. */
export function enterPhase(state: GameState, phase: GamePhase, ctx: EngineContext, sec: number | null = null): GameState {
  return { ...state, phase, phaseDeadline: sec == null ? null : ctx.now + sec * 1000 };
}

export const gateOf = (state: GameState) => gateIndex(state.settings.boardLength);

export function addStars(state: GameState, teamId: string, delta: number): GameState {
  return patchTeam(state, teamId, (team) => ({ ...team, stars: Math.max(0, team.stars + delta) }));
}

/** Appends a short line for the screens (turn.eventMessage) and the host log. */
export function note(state: GameState, message: string): GameState {
  const prev = state.turn?.eventMessage;
  const next = state.turn ? { ...state.turn, eventMessage: prev ? `${prev} · ${message}` : message } : null;
  return { ...state, turn: next, lastEventLog: message };
}
