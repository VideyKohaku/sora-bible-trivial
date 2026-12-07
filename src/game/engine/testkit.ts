// Test helpers for the engine: a tiny question bank, a lobby with players and a scripted rng.
import { CHRISTMAS_PACK } from '../content/packs/christmas';
import { createInitialState, defaultSettings } from '../state';
import { EngineContext, GameAction, GameState, PlayerState, Question } from '../types';
import { reduce } from './reduce';

const makeQuestion = (id: string, difficulty: Question['difficulty'], extra: Partial<Question> = {}): Question => ({
  id, type: 'multiple_choice', prompt: id, options: ['A', 'B', 'C', 'D'], answer: 1, difficulty, source: 'src', ...extra,
});

export const BANK: Question[] = [
  makeQuestion('e1', 'easy'), makeQuestion('e2', 'easy'), makeQuestion('m1', 'medium'), makeQuestion('m2', 'medium'), makeQuestion('h1', 'hard'),
  makeQuestion('f1', 'hard', { isFinal: true }), makeQuestion('f2', 'hard', { isFinal: true }),
];

/** rng returns the scripted values in order, then 0 (first item / lowest roll). */
export function ctxAt(now = 0, values: number[] = [], bank = BANK): EngineContext {
  const queue = [...values];
  return { pack: CHRISTMAS_PACK, questionBank: bank, now, rng: () => queue.shift() ?? 0 };
}

export function lobbyWith(teamCount = 3, playersPerTeam = 2): GameState {
  const state = createInitialState({ roomId: 'r1', code: 'ABCDE', pack: CHRISTMAS_PACK, settings: defaultSettings(), teamCount });
  const players: PlayerState[] = state.teams.flatMap((candidate, i) =>
    Array.from({ length: playersPerTeam }, (_, seat) => ({ id: `p${i + 1}${'abc'[seat]}`, teamId: candidate.id, name: `P${i + 1}${seat}`, role: 'advisor' as const, isOnline: true })),
  );
  return { ...state, players };
}

/** Starts the game keeping team order team-1, team-2, ... (rng 0.999 leaves Fisher-Yates unchanged). */
export function started(teamCount = 3, playersPerTeam = 2): GameState {
  return reduce(lobbyWith(teamCount, playersPerTeam), { type: 'START_GAME' }, ctxAt(0, Array(10).fill(0.999)));
}

export function run(state: GameState, actions: GameAction[], ctx = ctxAt()): GameState {
  return actions.reduce((current, action) => reduce(current, action, ctx), state);
}

/** Puts the active team on `position` with a chance card waiting to be applied. */
export function withCard(state: GameState, cardId: string): GameState {
  return { ...state, phase: 'CHANCE_CARD', phaseDeadline: null, turn: { ...state.turn!, chanceCardId: cardId } };
}

export function setPos(state: GameState, positions: Record<string, number>): GameState {
  return { ...state, teams: state.teams.map((candidate) => (candidate.id in positions ? { ...candidate, position: positions[candidate.id] } : candidate)) };
}

export const team = (state: GameState, id: string) => state.teams.find((candidate) => candidate.id === id)!;
