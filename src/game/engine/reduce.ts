// reduce(state, action, ctx): pure, no React/DB/clock (system design 7.1). Does not touch stateVersion (AC-2).
import { EngineContext, GameAction, GameState } from '../types';
import { setTeamProfile } from './teams';

export function reduce(state: GameState, action: GameAction, ctx: EngineContext): GameState {
  switch (action.type) {
    case 'SYNC_PLAYERS':
      return { ...state, players: action.players };
    case 'TOGGLE_LOCK':
      return { ...state, isLocked: action.locked ?? !state.isLocked };
    case 'SET_TEAM_PROFILE':
      if (state.phase !== 'LOBBY') throw new Error('Team profiles can only change in the lobby');
      return { ...state, teams: setTeamProfile(state.teams, ctx.pack, action.teamId, action) };
    case 'RESTORE_SNAPSHOT':
      return { ...action.snapshot, stateVersion: state.stateVersion };
    default:
      // shortcut: turn flow and referee actions land in Phase 3 (engine/* modules, system design 7.3).
      throw new Error(`Not implemented yet: ${action.type}`);
  }
}
