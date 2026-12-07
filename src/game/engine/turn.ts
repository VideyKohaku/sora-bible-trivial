// Turn flow (GDD 4.2-4.4, system design 9.2): start, choose, read, answer, reveal, roll, move, next turn.
import { CATCH_UP_GAP, CHOOSE_SEC, DIFFICULTY, MIN_TEAMS, READ_SEC, SUBMIT_GRACE_MS } from '../rules';
import { Difficulty, EngineContext, GameState, TurnState } from '../types';
import { buildBoard, finishIndex } from './board';
import { landOn } from './effects';
import { activeTeam, addStars, currentTurn, enterPhase, gateOf, note, patchTeam, patchTurn, reject } from './helpers';
import { eventMove } from './movement';
import { answerDurationSec, assertBankReady, findQuestion, pickQuestion, toPublicQuestion } from './questions';
import { ensureOnlineCaptain, fillMissingRoles, rotateRoles } from './roles';

function newTurn(s: GameState, teamId: string, isExtraTurn: boolean): TurnState {
  return {
    turnNumber: (s.turn?.turnNumber ?? 0) + 1,
    teamId,
    isExtraTurn,
    difficulty: null,
    question: null,
    isFinal: false,
    isBonus: false,
    isRoomQuiz: false,
    bonusRewardSteps: 0,
    answerDurationSec: 0,
    selectedAnswer: null,
    selectedByPlayerId: null,
    isCorrect: null,
    correctAnswerIndex: null,
    explanation: null,
    source: null,
    diceResult: null,
    difficultyBonus: 0,
    catchUpBonus: 0,
    fromPosition: null,
    toPosition: null,
    chanceCardId: null,
    awaitingSwapTarget: false,
    swapCandidates: [],
    challengeId: null,
    roomEventId: null,
    roomEventAnswers: [],
    eventMessage: null,
    extraTurnGranted: false,
  };
}

function startTurn(s: GameState, ctx: EngineContext, index: number, isExtraTurn: boolean): GameState {
  const team = s.teams[index];
  const next = ensureOnlineCaptain({ ...s, activeTeamIndex: index }, team.id);
  return enterPhase({ ...next, turn: newTurn(s, team.id, isExtraTurn) }, 'TURN_START', ctx);
}

export function startGame(s: GameState, ctx: EngineContext): GameState {
  if (s.teams.length < MIN_TEAMS) reject(`At least ${MIN_TEAMS} teams are needed`);
  buildBoard(ctx.pack, s.settings.boardLength);
  assertBankReady(ctx.questionBank);
  // Turn order is drawn at random (GDD 4.1); teams[] is kept sorted by turnOrder so activeTeamIndex = turnOrder.
  const order = [...s.teams];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(ctx.rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const teams = order.map((t, i) => ({ ...t, turnOrder: i, position: 0, stars: 0, correctCount: 0 }));
  const started = fillMissingRoles({ ...s, teams, roundNumber: 1, finalRound: false, gameStartedAt: ctx.now, turn: null });
  return startTurn(started, ctx, 0, false);
}

/** Puts a question on screen (READ). Normal and final questions use up the team's time modifiers. */
export function loadQuestion(
  s: GameState,
  ctx: EngineContext,
  opts: { difficulty: Difficulty; isFinal?: boolean; isBonus?: boolean; isRoomQuiz?: boolean },
): GameState {
  const isFinal = Boolean(opts.isFinal);
  const picked = pickQuestion(s, ctx, { difficulty: opts.difficulty, isFinal });
  let next = picked.state;
  let duration: number;
  if (opts.isBonus || opts.isRoomQuiz) {
    duration = answerDurationSec(next, picked.question, isFinal);
  } else {
    const team = activeTeam(next);
    duration = answerDurationSec(next, picked.question, isFinal, team.nextTurnModifiers);
    const { halveAnswerTime: _h, answerTimeOverrideSec: _o, ...rest } = team.nextTurnModifiers;
    next = patchTeam(next, team.id, (t) => ({ ...t, nextTurnModifiers: rest }));
  }
  next = patchTurn(next, {
    difficulty: opts.difficulty,
    question: toPublicQuestion(picked.question),
    isFinal,
    isBonus: Boolean(opts.isBonus),
    isRoomQuiz: Boolean(opts.isRoomQuiz),
    answerDurationSec: duration,
    selectedAnswer: null,
    selectedByPlayerId: null,
    isCorrect: null,
    correctAnswerIndex: null,
    explanation: null,
    source: null,
    roomEventAnswers: [],
  });
  return enterPhase(next, 'READ', ctx, READ_SEC);
}

export function beginTurn(s: GameState, ctx: EngineContext): GameState {
  const team = activeTeam(s);
  if (team.position === gateOf(s)) return loadQuestion(s, ctx, { difficulty: 'hard', isFinal: true });
  const forced = team.nextTurnModifiers.forcedDifficulty;
  if (forced) {
    const { forcedDifficulty: _f, ...rest } = team.nextTurnModifiers;
    return loadQuestion(patchTeam(s, team.id, (t) => ({ ...t, nextTurnModifiers: rest })), ctx, { difficulty: forced });
  }
  return enterPhase(s, 'CHOOSE_DIFFICULTY', ctx, CHOOSE_SEC);
}

export function chooseDifficulty(s: GameState, ctx: EngineContext, difficulty: Difficulty): GameState {
  if (!(difficulty in DIFFICULTY)) reject(`Unknown difficulty: ${difficulty}`);
  return loadQuestion(s, ctx, { difficulty });
}

export function beginAnswer(s: GameState, ctx: EngineContext): GameState {
  return enterPhase(s, 'ANSWER', ctx, currentTurn(s).answerDurationSec);
}

export function submitAnswer(
  s: GameState,
  ctx: EngineContext,
  a: { playerId?: string; choice: number; receivedAt?: number },
): GameState {
  const turn = currentTurn(s);
  if (!Number.isInteger(a.choice) || a.choice < 0 || a.choice > 3) reject('Choice must be 0-3');
  if (s.phaseDeadline != null && (a.receivedAt ?? ctx.now) > s.phaseDeadline + SUBMIT_GRACE_MS) reject('Answer arrived after the deadline');

  if (turn.isRoomQuiz) {
    const player = s.players.find((p) => p.id === a.playerId) ?? reject('Room quiz answers come from captains');
    const team = s.teams.find((t) => t.id === player.teamId && t.captainId === player.id) ?? reject('Only a captain can answer');
    if (turn.roomEventAnswers.some((r) => r.teamId === team.id)) reject('This team already answered');
    const answers = [...turn.roomEventAnswers, { teamId: team.id, playerId: player.id, choice: a.choice, receivedAt: a.receivedAt ?? ctx.now }];
    const next = patchTurn(s, { roomEventAnswers: answers });
    // Teams without an online captain sit out and never block the phase (system design 15).
    const waiting = s.teams.filter((t) => !answers.some((r) => r.teamId === t.id) && s.players.some((p) => p.id === t.captainId && p.isOnline));
    return waiting.length === 0 ? enterPhase(next, 'REVEAL', ctx) : next;
  }

  if (turn.selectedAnswer != null) reject('Answer already locked');
  return enterPhase(patchTurn(s, { selectedAnswer: a.choice, selectedByPlayerId: a.playerId ?? null }), 'REVEAL', ctx);
}

export function reveal(s: GameState, ctx: EngineContext): GameState {
  const turn = currentTurn(s);
  if (turn.correctAnswerIndex != null || !turn.question) reject('Already revealed');
  const q = findQuestion(ctx, turn.question.id);
  let next = patchTurn(s, { correctAnswerIndex: q.answer, explanation: q.explanation ?? null, source: q.source });

  if (turn.isRoomQuiz) {
    const event = ctx.pack.roomEvents.find((e) => e.id === turn.roomEventId);
    const reward = event?.rewardCorrectPoints ?? 2;
    for (const r of turn.roomEventAnswers) if (r.choice === q.answer) next = addStars(next, r.teamId, reward);
    return next;
  }

  const team = activeTeam(next);
  const isCorrect = turn.selectedAnswer === q.answer;
  next = patchTurn(next, { isCorrect });
  if (!isCorrect) return next;

  next = patchTeam(next, team.id, (t) => ({ ...t, correctCount: t.correctCount + 1 }));
  if (turn.isBonus) return eventMove(next, team.id, turn.bonusRewardSteps);
  const difficulty = turn.difficulty ?? 'medium';
  next = addStars(next, team.id, q.points ?? DIFFICULTY[difficulty].stars);
  if (turn.isFinal) {
    next = patchTeam(next, team.id, (t) => ({ ...t, position: finishIndex(s.settings.boardLength) }));
    return enterPhase({ ...next, winnerTeamId: team.id }, 'GAME_OVER', ctx);
  }
  // Catch-up is measured right after answering, before the roll; a team at the gate still counts as leader (GDD 4.3).
  const leader = Math.max(...s.teams.map((t) => t.position));
  next = patchTurn(next, {
    difficultyBonus: DIFFICULTY[difficulty].bonusSteps,
    catchUpBonus: leader - team.position >= CATCH_UP_GAP ? 1 : 0,
  });
  return enterPhase(next, 'ROLL', ctx);
}

export function roll(s: GameState, ctx: EngineContext): GameState {
  const turn = currentTurn(s);
  const team = activeTeam(s);
  const sides = s.settings.diceType === 'd4' ? 4 : 6;
  const diceResult = 1 + Math.floor(ctx.rng() * sides);
  const to = Math.min(team.position + diceResult + turn.difficultyBonus + turn.catchUpBonus, gateOf(s));
  const next = patchTeam(s, team.id, (t) => ({ ...t, position: to }));
  return enterPhase(patchTurn(next, { diceResult, fromPosition: team.position, toPosition: to }), 'MOVE', ctx);
}

export function finishMove(s: GameState, ctx: EngineContext): GameState {
  const team = activeTeam(s);
  // Reaching or passing the gate by rolling: straight into the final question, no tile effect (GDD 4.4).
  if (team.position === gateOf(s)) return loadQuestion(s, ctx, { difficulty: 'hard', isFinal: true });
  return landOn(s, ctx);
}

export function timeExpired(s: GameState, ctx: EngineContext, selectFirstTarget: (s: GameState) => GameState): GameState {
  if (s.phaseDeadline == null) reject('This phase has no timer');
  if (ctx.now < s.phaseDeadline) reject('The timer has not run out');
  switch (s.phase) {
    case 'CHOOSE_DIFFICULTY':
      return chooseDifficulty(s, ctx, 'medium');
    case 'READ':
      return beginAnswer(s, ctx);
    case 'ANSWER':
      return enterPhase(s, 'REVEAL', ctx);
    case 'CHANCE_CARD':
      return selectFirstTarget(s);
    case 'CHALLENGE':
      // The host still judges the challenge.
      return { ...s, phaseDeadline: null };
    default:
      return reject(`No timer action in ${s.phase}`);
  }
}

export function nextTurn(s: GameState, ctx: EngineContext): GameState {
  const turn = currentTurn(s);
  let next = rotateRoles(s, turn.teamId);
  if (turn.extraTurnGranted) return startTurn(next, ctx, next.activeTeamIndex, true);

  let index = next.activeTeamIndex;
  // Each team with skipNext is passed once and its flag cleared, so this ends within two laps.
  for (let guard = 0; guard <= 2 * next.teams.length; guard++) {
    index = (index + 1) % next.teams.length;
    if (index === 0) {
      if (next.finalRound) return enterPhase(next, 'GAME_OVER', ctx);
      next = { ...next, roundNumber: next.roundNumber + 1 };
    }
    const team = next.teams[index];
    if (!team.skipNext) return startTurn(next, ctx, index, false);
    next = note(patchTeam(next, team.id, (t) => ({ ...t, skipNext: false })), `${team.name} mất lượt`);
  }
  return reject('No team can take a turn');
}

export function endByTimeLimit(s: GameState): GameState {
  return { ...s, finalRound: true };
}
