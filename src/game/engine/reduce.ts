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

function inPhase(s: GameState, ...phases: GamePhase[]): void {
  if (!phases.includes(s.phase)) reject(`Not allowed in ${s.phase}`);
}

const inGame = (s: GameState) => {
  if (s.phase === 'LOBBY' || s.phase === 'GAME_OVER') reject(`Not allowed in ${s.phase}`);
};

/** A phone command must come from the active team's captain or roller; no playerId means the host. */
function asRole(s: GameState, playerId: string | undefined, role: 'captainId' | 'rollerId'): void {
  if (playerId !== undefined && activeTeam(s)[role] !== playerId) reject(role === 'captainId' ? 'Only the captain can do this' : 'Only the roller can do this');
}

export function reduce(state: GameState, action: GameAction, ctx: EngineContext): GameState {
  if (state.paused && FLOW.has(action.type)) reject('The game is paused');
  if ('turnNumber' in action && action.turnNumber !== undefined && action.turnNumber !== state.turn?.turnNumber) reject('Command is for another turn');
  const s = state;

  switch (action.type) {
    case 'START_GAME':
      inPhase(s, 'LOBBY');
      return startGame(s, ctx);
    case 'BEGIN_TURN':
      inPhase(s, 'TURN_START');
      return beginTurn(s, ctx);
    case 'CHOOSE_DIFFICULTY':
      inPhase(s, 'CHOOSE_DIFFICULTY');
      asRole(s, action.playerId, 'captainId');
      return chooseDifficulty(s, ctx, action.difficulty);
    case 'BEGIN_ANSWER': {
      inPhase(s, 'READ', 'CHALLENGE');
      if (s.phase === 'READ') return beginAnswer(s, ctx);
      const challenge = ctx.pack.challenges.find((c) => c.id === currentTurn(s).challengeId) ?? reject('No challenge in progress');
      return enterPhase(s, 'CHALLENGE', ctx, challenge.durationSec);
    }
    case 'SUBMIT_ANSWER':
      inPhase(s, 'ANSWER');
      if (!currentTurn(s).isRoomQuiz) asRole(s, action.playerId, 'captainId');
      return submitAnswer(s, ctx, action);
    case 'TIME_EXPIRED':
      return timeExpired(s, ctx, (x) => selectFirstTarget(x, ctx));
    case 'REVEAL':
      inPhase(s, 'REVEAL');
      return reveal(s, ctx);
    case 'ROLL':
      inPhase(s, 'ROLL');
      asRole(s, action.playerId, 'rollerId');
      return roll(s, ctx);
    case 'FINISH_MOVE':
      inPhase(s, 'MOVE');
      return finishMove(s, ctx);
    case 'APPLY_CHANCE':
      inPhase(s, 'CHANCE_CARD');
      return applyChance(s, ctx);
    case 'SELECT_TARGET':
      inPhase(s, 'CHANCE_CARD');
      asRole(s, action.playerId, 'captainId');
      return selectTarget(s, ctx, action.targetTeamId);
    case 'JUDGE_CHALLENGE':
      inPhase(s, 'CHALLENGE');
      return judgeChallenge(s, ctx, action.passed, action.customValue);
    case 'RESOLVE_ROOM_EVENT':
      inPhase(s, 'ROOM_EVENT');
      return resolveRoomEvent(s, ctx, action.passed);
    case 'NEXT_TURN':
      inGame(s);
      return nextTurn(s, ctx);
    case 'TOGGLE_PAUSE':
      inGame(s);
      return togglePause(s, ctx);
    case 'ADJUST_POINTS':
      inGame(s);
      return adjustPoints(s, action.teamId, action.delta);
    case 'MOVE_TEAM':
      inGame(s);
      return moveTeam(s, action.teamId, action.position);
    case 'SET_TURN_MODIFIER':
      inGame(s);
      return setTurnModifier(s, action.teamId, action.modifiers);
    case 'ADJUST_TIMER':
      inGame(s);
      return adjustTimer(s, ctx, action.deltaSec);
    case 'SKIP_QUESTION':
      inPhase(s, 'READ', 'ANSWER');
      return skipQuestion(s, ctx);
    case 'SET_CAPTAIN':
      inGame(s);
      return setCaptain(s, action.teamId, action.playerId);
    case 'END_BY_TIME_LIMIT':
      inGame(s);
      return endByTimeLimit(s);
    case 'SYNC_PLAYERS': {
      const synced = { ...s, players: action.players };
      return s.phase === 'LOBBY' ? synced : fillMissingRoles(synced);
    }
    case 'TOGGLE_LOCK':
      return { ...s, isLocked: action.locked ?? !s.isLocked };
    case 'SET_TEAM_PROFILE':
      inPhase(s, 'LOBBY');
      return { ...s, teams: setTeamProfile(s.teams, ctx.pack, action.teamId, action) };
    case 'RESTORE_SNAPSHOT':
      // Undo rewinds the game, not the roster: players joined or left since the snapshot stay as they are now.
      return fillMissingRoles({ ...action.snapshot, players: s.players, stateVersion: s.stateVersion });
  }
}
