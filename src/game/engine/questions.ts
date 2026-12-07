// Question picking and timing (GDD 4.2, 4.7; system design 7.3 timing / questions).
import { FINAL_SEC, MIN_ANSWER_SEC } from '../rules';
import { Difficulty, EngineContext, GameState, NextTurnModifiers, PublicQuestion, Question } from '../types';
import { reject } from './helpers';

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];

interface Pool {
  difficulty: Difficulty;
  isFinal: boolean;
}

const inPool = (q: Question, pool: Pool) => (pool.isFinal ? Boolean(q.isFinal) : !q.isFinal && q.difficulty === pool.difficulty);

/** START_GAME refuses a bank that would run dry mid-game. */
export function assertBankReady(bank: Question[]): void {
  for (const difficulty of DIFFICULTIES)
    if (!bank.some((q) => inPool(q, { difficulty, isFinal: false }))) reject(`Question bank has no ${difficulty} questions`);
  if (!bank.some((q) => q.isFinal)) reject('Question bank has no final questions');
}

/** Picks an unused question of the pool; when the pool runs out its used ids are reshuffled (GDD 4.7). */
export function pickQuestion(s: GameState, ctx: EngineContext, pool: Pool): { state: GameState; question: Question } {
  const key = pool.isFinal ? 'usedFinalIds' : 'usedQuestionIds';
  const all = ctx.questionBank.filter((q) => inPool(q, pool));
  if (all.length === 0) reject('No question left for this pool');
  let used = s[key];
  let fresh = all.filter((q) => !used.includes(q.id));
  if (fresh.length === 0) {
    const ids = new Set(all.map((q) => q.id));
    used = used.filter((id) => !ids.has(id));
    fresh = all;
  }
  const question = fresh[Math.floor(ctx.rng() * fresh.length)];
  return { state: { ...s, [key]: [...used, question.id] }, question };
}

export function findQuestion(ctx: EngineContext, id: string): Question {
  return ctx.questionBank.find((q) => q.id === id) ?? reject(`Question ${id} is not in the bank`);
}

/** The answer never leaves the host (SC-1). */
export function toPublicQuestion(q: Question): PublicQuestion {
  return { id: q.id, prompt: q.prompt, options: q.options, difficulty: q.difficulty, isFinal: Boolean(q.isFinal) };
}

/** Answer time: question override, else the room's per-difficulty time (final 120s); then the host override or the half-time penalty. */
export function answerDurationSec(s: GameState, q: Question, isFinal: boolean, mods: NextTurnModifiers = {}): number {
  if (mods.answerTimeOverrideSec) return mods.answerTimeOverrideSec;
  const base = q.timeLimitSec ?? (isFinal ? FINAL_SEC : s.settings.difficultyTimes[q.difficulty]);
  return mods.halveAnswerTime ? Math.max(MIN_ANSWER_SEC, Math.round(base / 2)) : base;
}
