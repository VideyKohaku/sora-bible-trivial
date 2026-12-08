// Host-as-referee actions (GDD 4.7, system design 7.3): pause, manual fixes, skip question, change captain.
import { DIFFICULTY } from '../rules';
import { EngineContext, GameState, NextTurnModifiers } from '../types';
import { activeTeam, addStars, currentTurn, gateOf, patchTeam, reject } from './helpers';
import { clamp } from './movement';
import { loadQuestion } from './turn';

export function togglePause(state: GameState, ctx: EngineContext): GameState {
  if (!state.paused) {
    const remaining = state.phaseDeadline == null ? null : Math.max(0, state.phaseDeadline - ctx.now);
    return { ...state, paused: true, pausedAt: ctx.now, pausedRemainingMs: remaining, phaseDeadline: null };
  }
  const pausedFor = state.pausedAt == null ? 0 : ctx.now - state.pausedAt;
  return {
    ...state,
    paused: false,
    pausedAt: null,
    pausedRemainingMs: null,
    phaseDeadline: state.pausedRemainingMs == null ? null : ctx.now + state.pausedRemainingMs,
    // Paused time does not count toward the whole-game limit (system design 14.2).
    gameStartedAt: state.gameStartedAt == null ? null : state.gameStartedAt + pausedFor,
  };
}

export function adjustPoints(state: GameState, teamId: string, delta: number): GameState {
  if (!Number.isInteger(delta)) reject('Points must be a whole number');
  return addStars(state, teamId, delta);
}

/** Manual move: anywhere from start to the gate; the finish is only reached by a correct final answer. */
export function moveTeam(state: GameState, teamId: string, position: number): GameState {
  if (!Number.isInteger(position)) reject('Position must be a whole number');
  return patchTeam(state, teamId, (team) => ({ ...team, position: clamp(position, 0, gateOf(state)) }));
}

export function setTurnModifier(state: GameState, teamId: string, modifiers: NextTurnModifiers): GameState {
  if (modifiers.forcedDifficulty && !(modifiers.forcedDifficulty in DIFFICULTY)) reject('Unknown difficulty');
  const sec = modifiers.answerTimeOverrideSec;
  if (sec !== undefined && !(Number.isInteger(sec) && sec >= 5)) reject('Answer time must be at least 5 seconds');
  return patchTeam(state, teamId, (team) => ({ ...team, nextTurnModifiers: modifiers }));
}

export function adjustTimer(state: GameState, ctx: EngineContext, deltaSec: number): GameState {
  if (state.paused && state.pausedRemainingMs != null) return { ...state, pausedRemainingMs: Math.max(0, state.pausedRemainingMs + deltaSec * 1000) };
  if (state.phaseDeadline == null) reject('This phase has no timer');
  return { ...state, phaseDeadline: Math.max(ctx.now, state.phaseDeadline + deltaSec * 1000) };
}

/** Swaps the question on screen for another of the same kind; the answer time already set is kept. */
export function skipQuestion(state: GameState, ctx: EngineContext): GameState {
  const turn = currentTurn(state);
  if (!turn.question || turn.correctAnswerIndex != null) reject('No question to skip');
  const team = activeTeam(state);
  const next = loadQuestion(state, ctx, {
    difficulty: turn.difficulty ?? 'medium',
    isFinal: turn.isFinal,
    isBonus: turn.isBonus,
    isRoomQuiz: turn.isRoomQuiz,
  });
  // The first question already used the time modifiers; whatever the team holds now is for its next turn.
  const restored = patchTeam(next, team.id, (current) => ({ ...current, nextTurnModifiers: team.nextTurnModifiers }));
  const skipped = { ...restored, turn: { ...currentTurn(restored), answerDurationSec: turn.answerDurationSec } };
  if (!state.paused) return skipped;
  // The new reading time waits for the resume like any paused timer.
  const remaining = skipped.phaseDeadline == null ? null : skipped.phaseDeadline - ctx.now;
  return { ...skipped, phaseDeadline: null, pausedRemainingMs: remaining };
}
