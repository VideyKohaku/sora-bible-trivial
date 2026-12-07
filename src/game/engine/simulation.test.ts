// Bots play whole games on the real pack and question bank: no stuck phase, no thrown action, invariants hold.
import { describe, expect, it } from 'vitest';
import { CHRISTMAS_PACK } from '../content/packs/christmas';
import { DEFAULT_CHRISTMAS_QUESTIONS } from '../content/questions/christmas';
import { createInitialState, defaultSettings } from '../state';
import { BoardLength, EngineContext, GameAction, GameState } from '../types';
import { reduce } from './reduce';

function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let mixed = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

const ANSWERS = new Map(DEFAULT_CHRISTMAS_QUESTIONS.map((question) => [question.id, question.answer]));

/** What a sensible table would do next in this phase: about 70% right answers (GDD 4.8). */
function botAction(state: GameState, random: () => number): GameAction[] {
  const turn = state.turn!;
  const guess = () => (random() < 0.7 ? ANSWERS.get(turn.question!.id)! : Math.floor(random() * 4));
  const active = state.teams.find((team) => team.id === turn.teamId)!;
  switch (state.phase) {
    case 'TURN_START':
      return [{ type: 'BEGIN_TURN' }];
    case 'CHOOSE_DIFFICULTY':
      return [{ type: 'CHOOSE_DIFFICULTY', playerId: active.captainId!, difficulty: (['easy', 'medium', 'hard'] as const)[Math.floor(random() * 3)] }];
    case 'READ':
      return [{ type: 'BEGIN_ANSWER' }];
    case 'ANSWER':
      if (turn.isRoomQuiz) return state.teams.map((team) => ({ type: 'SUBMIT_ANSWER', playerId: team.captainId!, choice: guess() }));
      return [{ type: 'SUBMIT_ANSWER', playerId: active.captainId!, choice: guess() }];
    case 'REVEAL':
      return [{ type: turn.correctAnswerIndex == null ? 'REVEAL' : 'NEXT_TURN' }];
    case 'ROLL':
      return [{ type: 'ROLL', playerId: active.rollerId! }];
    case 'MOVE':
      return [{ type: 'FINISH_MOVE' }];
    case 'RESOLVE_TILE':
      return [{ type: 'NEXT_TURN' }];
    case 'CHANCE_CARD':
      return [turn.awaitingSwapTarget ? { type: 'SELECT_TARGET', playerId: active.captainId!, targetTeamId: turn.swapCandidates[0] } : { type: 'APPLY_CHANCE' }];
    case 'CHALLENGE':
      return [{ type: 'JUDGE_CHALLENGE', passed: random() < 0.6 }];
    case 'ROOM_EVENT':
      return [{ type: 'RESOLVE_ROOM_EVENT' }];
    default:
      throw new Error(`Bot stuck in ${state.phase}`);
  }
}

function playGame(seed: number, teamCount: number, boardLength: BoardLength): { state: GameState; rounds: number } {
  const rng = mulberry32(seed);
  const ctx: EngineContext = { pack: CHRISTMAS_PACK, questionBank: DEFAULT_CHRISTMAS_QUESTIONS, now: 0, rng };
  let state = createInitialState({ roomId: 'r', code: 'SIMUL', pack: CHRISTMAS_PACK, settings: { ...defaultSettings(), boardLength }, teamCount });
  state = { ...state, players: state.teams.flatMap((candidate, i) => [0, 1, 2].map((seat) => ({ id: `p${i}${seat}`, teamId: candidate.id, name: 'x', role: 'advisor' as const, isOnline: true }))) };
  state = reduce(state, { type: 'START_GAME' }, ctx);
  for (let step = 0; step < 20_000 && state.phase !== 'GAME_OVER'; step++) {
    for (const action of botAction(state, rng)) {
      state = reduce(state, action, ctx);
      if (state.phase === 'REVEAL' && action.type === 'SUBMIT_ANSWER') break;
    }
    for (const team of state.teams) {
      expect(team.stars).toBeGreaterThanOrEqual(0);
      expect(team.position).toBeGreaterThanOrEqual(0);
      expect(team.position).toBeLessThanOrEqual(team.id === state.winnerTeamId ? boardLength - 1 : boardLength - 2);
    }
  }
  return { state, rounds: state.roundNumber };
}

describe('simulated games', () => {
  it('every game ends with a winner at the finish', { timeout: 60_000 }, () => {
    let seed = 1;
    const rounds: Record<number, number[]> = { 36: [], 48: [], 60: [] };
    for (const boardLength of [36, 48, 60] as const)
      for (let teams = 2; teams <= 6; teams++)
        for (let i = 0; i < 4; i++) {
          const { state, rounds: roundsPlayed } = playGame(seed++, teams, boardLength);
          rounds[boardLength].push(roundsPlayed);
          expect(state.phase).toBe('GAME_OVER');
          const winner = state.teams.find((team) => team.id === state.winnerTeamId);
          expect(winner?.position).toBe(boardLength - 1);
        }
    // Pace check against GDD 4.8 (rounds until the first winner), printed for tuning.
    for (const [boardLength, list] of Object.entries(rounds)) console.log(`board ${boardLength}: rounds avg ${(list.reduce((sum, value) => sum + value, 0) / list.length).toFixed(1)}, max ${Math.max(...list)}`);
  });
});
