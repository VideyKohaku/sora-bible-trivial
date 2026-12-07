// Event moves (GDD 4.3, 6.3): capped at ±6, kept between start and the gate, never trigger the tile landed on.
import { EVENT_MOVE_CAP } from '../rules';
import { GameState } from '../types';
import { gateOf, patchTeam } from './helpers';

export const clamp = (value: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, value));

export function eventMove(state: GameState, teamId: string, steps: number): GameState {
  const capped = clamp(steps, -EVENT_MOVE_CAP, EVENT_MOVE_CAP);
  return patchTeam(state, teamId, (team) => ({ ...team, position: clamp(team.position + capped, 0, gateOf(state)) }));
}

export function moveTo(state: GameState, teamId: string, tileIndex: number): GameState {
  return patchTeam(state, teamId, (team) => ({ ...team, position: clamp(tileIndex, 0, gateOf(state)) }));
}
