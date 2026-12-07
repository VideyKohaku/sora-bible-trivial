// Question picking and timing (GDD 4.2, 4.7; system design 7.3 timing / questions).
import { FINAL_SEC, MIN_ANSWER_SEC } from '../rules';
import { Difficulty, EngineContext, GameState, NextTurnModifiers, PublicQuestion, Question } from '../types';
import { reject } from './helpers';

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];

interface Pool {
  difficulty: Difficulty;
  isFinal: boolean;
}

const inPool = (question: Question, pool: Pool) => (pool.isFinal ? Boolean(question.isFinal) : !question.isFinal && question.difficulty === pool.difficulty);

/** START_GAME refuses a bank that would run dry mid-game. */
export function assertBankReady(bank: Question[]): void {
  for (const difficulty of DIFFICULTIES)
    if (!bank.some((question) => inPool(question, { difficulty, isFinal: false }))) reject(`Question bank has no ${difficulty} questions`);
  if (!bank.some((question) => question.isFinal)) reject('Question bank has no final questions');
}

/** Picks an unused question of the pool; when the pool runs out its used ids are reshuffled (GDD 4.7). */
export function pickQuestion(state: GameState, ctx: EngineContext, pool: Pool): { state: GameState; question: Question } {
  const key = pool.isFinal ? 'usedFinalIds' : 'usedQuestionIds';
  const all = ctx.questionBank.filter((candidate) => inPool(candidate, pool));
  if (all.length === 0) reject('No question left for this pool');
  let used = state[key];
  let fresh = all.filter((candidate) => !used.includes(candidate.id));
  if (fresh.length === 0) {
    const ids = new Set(all.map((candidate) => candidate.id));
    used = used.filter((id) => !ids.has(id));
    fresh = all;
  }
  const question = fresh[Math.floor(ctx.rng() * fresh.length)];
  return { state: { ...state, [key]: [...used, question.id] }, question };
}

export function findQuestion(ctx: EngineContext, id: string): Question {
  return ctx.questionBank.find((question) => question.id === id) ?? reject(`Question ${id} is not in the bank`);
}

/** The answer never leaves the host (SC-1). */
export function toPublicQuestion(question: Question): PublicQuestion {
  return { id: question.id, prompt: question.prompt, options: question.options, difficulty: question.difficulty, isFinal: Boolean(question.isFinal) };
}

/** Answer time: question override, else the room's per-difficulty time (final 120s); then the host override or the half-time penalty. */
export function answerDurationSec(state: GameState, question: Question, isFinal: boolean, mods: NextTurnModifiers = {}): number {
  if (mods.answerTimeOverrideSec) return mods.answerTimeOverrideSec;
  const base = question.timeLimitSec ?? (isFinal ? FINAL_SEC : state.settings.difficultyTimes[question.difficulty]);
  return mods.halveAnswerTime ? Math.max(MIN_ANSWER_SEC, Math.round(base / 2)) : base;
}
