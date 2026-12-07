// reduce(state, action, ctx): pure, no React/DB/clock (system design 7.1). Does not touch stateVersion (AC-2).
// Every refusal throws; the host then marks the phone command rejected and the state stays as it was.
import { EngineContext, GameAction, GamePhase, GameState } from '../types';
import { applyChance, judgeChallenge, resolveRoomEvent, selectFirstTarget, selectTarget } from './effects';
import { activeTeam, currentTurn, enterPhase, reject } from './helpers';
import { adjustPoints, adjustTimer, moveTeam, setTurnModifier, skipQuestion, togglePause } from './referee';
import { fillMissingRoles, setCaptain } from './roles';
import { setTeamProfile } from './teams';
import {
  beginAnswer,
  beginTurn,
  chooseDifficulty,
  endByTimeLimit,
  finishMove,
  nextTurn,
  reveal,
  roll,
  startGame,
  submitAnswer,
  timeExpired,
} from './turn';

// Turn-flow actions wait while the game is paused; referee actions do not.
const FLOW = new Set<GameAction['type']>([
  'BEGIN_TURN', 'CHOOSE_DIFFICULTY', 'BEGIN_ANSWER', 'SUBMIT_ANSWER', 'TIME_EXPIRED', 'REVEAL', 'ROLL',
  'FINISH_MOVE', 'APPLY_CHANCE', 'SELECT_TARGET', 'JUDGE_CHALLENGE', 'RESOLVE_ROOM_EVENT', 'NEXT_TURN',
]);

function inPhase(state: GameState, ...phases: GamePhase[]): void {
  if (!phases.includes(state.phase)) reject(`Not allowed in ${state.phase}`);
}

const inGame = (state: GameState) => {
  if (state.phase === 'LOBBY' || state.phase === 'GAME_OVER') reject(`Not allowed in ${state.phase}`);
};

/** A phone command must come from the active team's captain or roller; no playerId means the host. */
function asRole(state: GameState, playerId: string | undefined, role: 'captainId' | 'rollerId'): void {
  if (playerId !== undefined && activeTeam(state)[role] !== playerId) reject(role === 'captainId' ? 'Only the captain can do this' : 'Only the roller can do this');
}

export function reduce(state: GameState, action: GameAction, ctx: EngineContext): GameState {
  if (state.paused && FLOW.has(action.type)) reject('The game is paused');
  if ('turnNumber' in action && action.turnNumber !== undefined && action.turnNumber !== state.turn?.turnNumber) reject('Command is for another turn');

  switch (action.type) {
    case 'START_GAME':
      inPhase(state, 'LOBBY');
      return startGame(state, ctx);
    case 'BEGIN_TURN':
      inPhase(state, 'TURN_START');
      return beginTurn(state, ctx);
    case 'CHOOSE_DIFFICULTY':
      inPhase(state, 'CHOOSE_DIFFICULTY');
      asRole(state, action.playerId, 'captainId');
      return chooseDifficulty(state, ctx, action.difficulty);
    case 'BEGIN_ANSWER': {
      inPhase(state, 'READ', 'CHALLENGE');
      if (state.phase === 'READ') return beginAnswer(state, ctx);
      const challenge = ctx.pack.challenges.find((candidate) => candidate.id === currentTurn(state).challengeId) ?? reject('No challenge in progress');
      return enterPhase(state, 'CHALLENGE', ctx, challenge.durationSec);
    }
    case 'SUBMIT_ANSWER':
      inPhase(state, 'ANSWER');
      if (!currentTurn(state).isRoomQuiz) asRole(state, action.playerId, 'captainId');
      return submitAnswer(state, ctx, action);
    case 'TIME_EXPIRED':
      return timeExpired(state, ctx, (current) => selectFirstTarget(current, ctx));
    case 'REVEAL':
      inPhase(state, 'REVEAL');
      return reveal(state, ctx);
    case 'ROLL':
      inPhase(state, 'ROLL');
      asRole(state, action.playerId, 'rollerId');
      return roll(state, ctx);
    case 'FINISH_MOVE':
      inPhase(state, 'MOVE');
      return finishMove(state, ctx);
    case 'APPLY_CHANCE':
      inPhase(state, 'CHANCE_CARD');
      return applyChance(state, ctx);
    case 'SELECT_TARGET':
      inPhase(state, 'CHANCE_CARD');
      asRole(state, action.playerId, 'captainId');
      return selectTarget(state, ctx, action.targetTeamId);
    case 'JUDGE_CHALLENGE':
      inPhase(state, 'CHALLENGE');
      return judgeChallenge(state, ctx, action.passed, action.customValue);
    case 'RESOLVE_ROOM_EVENT':
      inPhase(state, 'ROOM_EVENT');
      return resolveRoomEvent(state, ctx, action.passed);
    case 'NEXT_TURN':
      inGame(state);
      return nextTurn(state, ctx);
    case 'TOGGLE_PAUSE':
      inGame(state);
      return togglePause(state, ctx);
    case 'ADJUST_POINTS':
      inGame(state);
      return adjustPoints(state, action.teamId, action.delta);
    case 'MOVE_TEAM':
      inGame(state);
      return moveTeam(state, action.teamId, action.position);
    case 'SET_TURN_MODIFIER':
      inGame(state);
      return setTurnModifier(state, action.teamId, action.modifiers);
    case 'ADJUST_TIMER':
      inGame(state);
      return adjustTimer(state, ctx, action.deltaSec);
    case 'SKIP_QUESTION':
      inPhase(state, 'READ', 'ANSWER');
      return skipQuestion(state, ctx);
    case 'SET_CAPTAIN':
      inGame(state);
      return setCaptain(state, action.teamId, action.playerId);
    case 'END_BY_TIME_LIMIT':
      inGame(state);
      return endByTimeLimit(state);
    case 'SYNC_PLAYERS': {
      const synced = { ...state, players: action.players };
      return state.phase === 'LOBBY' ? synced : fillMissingRoles(synced);
    }
    case 'TOGGLE_LOCK':
      return { ...state, isLocked: action.locked ?? !state.isLocked };
    case 'SET_TEAM_PROFILE':
      inPhase(state, 'LOBBY');
      return { ...state, teams: setTeamProfile(state.teams, ctx.pack, action.teamId, action) };
    case 'RESTORE_SNAPSHOT':
      // Undo rewinds the game, not the roster: players joined or left since the snapshot stay as they are now.
      return fillMissingRoles({ ...action.snapshot, players: state.players, stateVersion: state.stateVersion });
  }
}
