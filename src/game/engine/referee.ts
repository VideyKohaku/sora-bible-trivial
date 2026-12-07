// Host-as-referee actions (GDD 4.7, system design 7.3): pause, manual fixes, skip question, change captain.
import { DIFFICULTY } from '../rules';
import { EngineContext, GameState, NextTurnModifiers } from '../types';
import { activeTeam, addStars, currentTurn, gateOf, patchTeam, reject } from './helpers';
import { clamp } from './movement';
import { loadQuestion } from './turn';

export function togglePause(s: GameState, ctx: EngineContext): GameState {
  if (!s.paused) {
    const remaining = s.phaseDeadline == null ? null : Math.max(0, s.phaseDeadline - ctx.now);
    return { ...s, paused: true, pausedAt: ctx.now, pausedRemainingMs: remaining, phaseDeadline: null };
  }
  const pausedFor = s.pausedAt == null ? 0 : ctx.now - s.pausedAt;
  return {
    ...s,
    paused: false,
    pausedAt: null,
    pausedRemainingMs: null,
    phaseDeadline: s.pausedRemainingMs == null ? null : ctx.now + s.pausedRemainingMs,
    // Paused time does not count toward the whole-game limit (system design 14.2).
    gameStartedAt: s.gameStartedAt == null ? null : s.gameStartedAt + pausedFor,
  };
}

export function adjustPoints(s: GameState, teamId: string, delta: number): GameState {
  if (!Number.isInteger(delta)) reject('Points must be a whole number');
  return addStars(s, teamId, delta);
}

/** Manual move: anywhere from start to the gate; the finish is only reached by a correct final answer. */
export function moveTeam(s: GameState, teamId: string, position: number): GameState {
  if (!Number.isInteger(position)) reject('Position must be a whole number');
  return patchTeam(s, teamId, (t) => ({ ...t, position: clamp(position, 0, gateOf(s)) }));
}

export function setTurnModifier(s: GameState, teamId: string, modifiers: NextTurnModifiers): GameState {
  if (modifiers.forcedDifficulty && !(modifiers.forcedDifficulty in DIFFICULTY)) reject('Unknown difficulty');
  const sec = modifiers.answerTimeOverrideSec;
  if (sec !== undefined && !(Number.isInteger(sec) && sec >= 5)) reject('Answer time must be at least 5 seconds');
  return patchTeam(s, teamId, (t) => ({ ...t, nextTurnModifiers: modifiers }));
}

export function adjustTimer(s: GameState, ctx: EngineContext, deltaSec: number): GameState {
  if (s.paused && s.pausedRemainingMs != null) return { ...s, pausedRemainingMs: Math.max(0, s.pausedRemainingMs + deltaSec * 1000) };
  if (s.phaseDeadline == null) reject('This phase has no timer');
  return { ...s, phaseDeadline: Math.max(ctx.now, s.phaseDeadline + deltaSec * 1000) };
}

/** Swaps the question on screen for another of the same kind; the answer time already set is kept. */
export function skipQuestion(s: GameState, ctx: EngineContext): GameState {
  const turn = currentTurn(s);
  if (!turn.question || turn.correctAnswerIndex != null) reject('No question to skip');
  const team = activeTeam(s);
  const next = loadQuestion(s, ctx, {
    difficulty: turn.difficulty ?? 'medium',
    isFinal: turn.isFinal,
    isBonus: turn.isBonus,
    isRoomQuiz: turn.isRoomQuiz,
  });
  // The first question already used the time modifiers; whatever the team holds now is for its next turn.
  const restored = patchTeam(next, team.id, (t) => ({ ...t, nextTurnModifiers: team.nextTurnModifiers }));
  return { ...restored, turn: { ...currentTurn(restored), answerDurationSec: turn.answerDurationSec } };
}
