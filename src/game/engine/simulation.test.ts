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
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ANSWERS = new Map(DEFAULT_CHRISTMAS_QUESTIONS.map((q) => [q.id, q.answer]));

/** What a sensible table would do next in this phase: about 70% right answers (GDD 4.8). */
function botAction(s: GameState, r: () => number): GameAction[] {
  const turn = s.turn!;
  const guess = () => (r() < 0.7 ? ANSWERS.get(turn.question!.id)! : Math.floor(r() * 4));
  const active = s.teams.find((t) => t.id === turn.teamId)!;
  switch (s.phase) {
    case 'TURN_START':
      return [{ type: 'BEGIN_TURN' }];
    case 'CHOOSE_DIFFICULTY':
      return [{ type: 'CHOOSE_DIFFICULTY', playerId: active.captainId!, difficulty: (['easy', 'medium', 'hard'] as const)[Math.floor(r() * 3)] }];
    case 'READ':
      return [{ type: 'BEGIN_ANSWER' }];
    case 'ANSWER':
      if (turn.isRoomQuiz) return s.teams.map((t) => ({ type: 'SUBMIT_ANSWER', playerId: t.captainId!, choice: guess() }));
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
      return [{ type: 'JUDGE_CHALLENGE', passed: r() < 0.6 }];
    case 'ROOM_EVENT':
      return [{ type: 'RESOLVE_ROOM_EVENT' }];
    default:
      throw new Error(`Bot stuck in ${s.phase}`);
  }
}

function playGame(seed: number, teamCount: number, boardLength: BoardLength): { state: GameState; rounds: number } {
  const rng = mulberry32(seed);
  const ctx: EngineContext = { pack: CHRISTMAS_PACK, questionBank: DEFAULT_CHRISTMAS_QUESTIONS, now: 0, rng };
  let s = createInitialState({ roomId: 'r', code: 'SIMUL', pack: CHRISTMAS_PACK, settings: { ...defaultSettings(), boardLength }, teamCount });
  s = { ...s, players: s.teams.flatMap((t, i) => [0, 1, 2].map((k) => ({ id: `p${i}${k}`, teamId: t.id, name: 'x', role: 'advisor' as const, isOnline: true }))) };
  s = reduce(s, { type: 'START_GAME' }, ctx);
  for (let step = 0; step < 20_000 && s.phase !== 'GAME_OVER'; step++) {
    for (const action of botAction(s, rng)) {
      s = reduce(s, action, ctx);
      if (s.phase === 'REVEAL' && action.type === 'SUBMIT_ANSWER') break;
    }
    for (const t of s.teams) {
      expect(t.stars).toBeGreaterThanOrEqual(0);
      expect(t.position).toBeGreaterThanOrEqual(0);
      expect(t.position).toBeLessThanOrEqual(t.id === s.winnerTeamId ? boardLength - 1 : boardLength - 2);
    }
  }
  return { state: s, rounds: s.roundNumber };
}

describe('simulated games', () => {
  it('every game ends with a winner at the finish', { timeout: 60_000 }, () => {
    let seed = 1;
    const rounds: Record<number, number[]> = { 36: [], 48: [], 60: [] };
    for (const boardLength of [36, 48, 60] as const)
      for (let teams = 2; teams <= 6; teams++)
        for (let i = 0; i < 4; i++) {
          const { state: s, rounds: r } = playGame(seed++, teams, boardLength);
          rounds[boardLength].push(r);
          expect(s.phase).toBe('GAME_OVER');
          const winner = s.teams.find((t) => t.id === s.winnerTeamId);
          expect(winner?.position).toBe(boardLength - 1);
        }
    // Pace check against GDD 4.8 (rounds until the first winner), printed for tuning.
    for (const [len, list] of Object.entries(rounds)) console.log(`board ${len}: rounds avg ${(list.reduce((a, b) => a + b, 0) / list.length).toFixed(1)}, max ${Math.max(...list)}`);
  });
});
