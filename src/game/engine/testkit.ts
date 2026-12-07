// Test helpers for the engine: a tiny question bank, a lobby with players and a scripted rng.
import { CHRISTMAS_PACK } from '../content/packs/christmas';
import { createInitialState, defaultSettings } from '../state';
import { EngineContext, GameAction, GameState, PlayerState, Question } from '../types';
import { reduce } from './reduce';

const q = (id: string, difficulty: Question['difficulty'], extra: Partial<Question> = {}): Question => ({
  id, type: 'multiple_choice', prompt: id, options: ['A', 'B', 'C', 'D'], answer: 1, difficulty, source: 'src', ...extra,
});

export const BANK: Question[] = [
  q('e1', 'easy'), q('e2', 'easy'), q('m1', 'medium'), q('m2', 'medium'), q('h1', 'hard'),
  q('f1', 'hard', { isFinal: true }), q('f2', 'hard', { isFinal: true }),
];

/** rng returns the scripted values in order, then 0 (first item / lowest roll). */
export function ctxAt(now = 0, values: number[] = [], bank = BANK): EngineContext {
  const queue = [...values];
  return { pack: CHRISTMAS_PACK, questionBank: bank, now, rng: () => queue.shift() ?? 0 };
}

export function lobbyWith(teamCount = 3, playersPerTeam = 2): GameState {
  const s = createInitialState({ roomId: 'r1', code: 'ABCDE', pack: CHRISTMAS_PACK, settings: defaultSettings(), teamCount });
  const players: PlayerState[] = s.teams.flatMap((t, i) =>
    Array.from({ length: playersPerTeam }, (_, k) => ({ id: `p${i + 1}${'abc'[k]}`, teamId: t.id, name: `P${i + 1}${k}`, role: 'advisor' as const, isOnline: true })),
  );
  return { ...s, players };
}

/** Starts the game keeping team order team-1, team-2, ... (rng 0.999 leaves Fisher-Yates unchanged). */
export function started(teamCount = 3, playersPerTeam = 2): GameState {
  return reduce(lobbyWith(teamCount, playersPerTeam), { type: 'START_GAME' }, ctxAt(0, Array(10).fill(0.999)));
}

export function run(s: GameState, actions: GameAction[], ctx = ctxAt()): GameState {
  return actions.reduce((acc, a) => reduce(acc, a, ctx), s);
}

/** Puts the active team on `position` with a chance card waiting to be applied. */
export function withCard(s: GameState, cardId: string): GameState {
  return { ...s, phase: 'CHANCE_CARD', phaseDeadline: null, turn: { ...s.turn!, chanceCardId: cardId } };
}

export function setPos(s: GameState, positions: Record<string, number>): GameState {
  return { ...s, teams: s.teams.map((t) => (t.id in positions ? { ...t, position: positions[t.id] } : t)) };
}

export const team = (s: GameState, id: string) => s.teams.find((t) => t.id === id)!;
