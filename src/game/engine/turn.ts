// Turn flow (GDD 4.2-4.4, system design 9.2): start, choose, read, answer, reveal, roll, move, next turn.
import { CATCH_UP_GAP, CHOOSE_SEC, DIFFICULTY, MIN_TEAMS, READ_SEC, ROOM_QUIZ_STARS, SUBMIT_GRACE_MS } from '../rules';
import { Difficulty, EngineContext, GameState, TurnState } from '../types';
import { buildBoard, finishIndex } from './board';
import { landOn } from './effects';
import { activeTeam, addStars, currentTurn, enterPhase, gateOf, note, patchTeam, patchTurn, reject } from './helpers';
import { eventMove } from './movement';
import { answerDurationSec, assertBankReady, findQuestion, pickQuestion, toPublicQuestion } from './questions';
import { ensureOnlineCaptain, fillMissingRoles, rotateRoles } from './roles';

function newTurn(state: GameState, teamId: string, isExtraTurn: boolean): TurnState {
  return {
    turnNumber: (state.turn?.turnNumber ?? 0) + 1,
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

function startTurn(state: GameState, ctx: EngineContext, index: number, isExtraTurn: boolean): GameState {
  const team = state.teams[index];
  const next = ensureOnlineCaptain({ ...state, activeTeamIndex: index }, team.id);
  return enterPhase({ ...next, turn: newTurn(state, team.id, isExtraTurn) }, 'TURN_START', ctx);
}

export function startGame(state: GameState, ctx: EngineContext): GameState {
  if (state.teams.length < MIN_TEAMS) reject(`At least ${MIN_TEAMS} teams are needed`);
  buildBoard(ctx.pack, state.settings.boardLength);
  assertBankReady(ctx.questionBank);
  // Turn order is drawn at random (GDD 4.1); teams[] is kept sorted by turnOrder so activeTeamIndex = turnOrder.
  const order = [...state.teams];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(ctx.rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const teams = order.map((team, i) => ({ ...team, turnOrder: i, position: 0, stars: 0, correctCount: 0 }));
  const started = fillMissingRoles({ ...state, teams, roundNumber: 1, finalRound: false, gameStartedAt: ctx.now, turn: null });
  return startTurn(started, ctx, 0, false);
}

/** Puts a question on screen (READ). Normal and final questions use up the team's time modifiers. */
export function loadQuestion(
  state: GameState,
  ctx: EngineContext,
  opts: { difficulty: Difficulty; isFinal?: boolean; isBonus?: boolean; isRoomQuiz?: boolean },
): GameState {
  const isFinal = Boolean(opts.isFinal);
  const picked = pickQuestion(state, ctx, { difficulty: opts.difficulty, isFinal });
  let next = picked.state;
  let duration: number;
  if (opts.isBonus || opts.isRoomQuiz) {
    duration = answerDurationSec(next, picked.question, isFinal);
  } else {
    const team = activeTeam(next);
    duration = answerDurationSec(next, picked.question, isFinal, team.nextTurnModifiers);
    const { halveAnswerTime: _h, answerTimeOverrideSec: _o, ...rest } = team.nextTurnModifiers;
    next = patchTeam(next, team.id, (candidate) => ({ ...candidate, nextTurnModifiers: rest }));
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

export function beginTurn(state: GameState, ctx: EngineContext): GameState {
  const team = activeTeam(state);
  if (team.position === gateOf(state)) return loadQuestion(state, ctx, { difficulty: 'hard', isFinal: true });
  const forced = team.nextTurnModifiers.forcedDifficulty;
  if (forced) {
    const { forcedDifficulty: _f, ...rest } = team.nextTurnModifiers;
    return loadQuestion(patchTeam(state, team.id, (candidate) => ({ ...candidate, nextTurnModifiers: rest })), ctx, { difficulty: forced });
  }
  return enterPhase(state, 'CHOOSE_DIFFICULTY', ctx, CHOOSE_SEC);
}

export function chooseDifficulty(state: GameState, ctx: EngineContext, difficulty: Difficulty): GameState {
  if (!(difficulty in DIFFICULTY)) reject(`Unknown difficulty: ${difficulty}`);
  return loadQuestion(state, ctx, { difficulty });
}

export function beginAnswer(state: GameState, ctx: EngineContext): GameState {
  return enterPhase(state, 'ANSWER', ctx, currentTurn(state).answerDurationSec);
}

export function submitAnswer(
  state: GameState,
  ctx: EngineContext,
  answer: { playerId?: string; choice: number; receivedAt?: number },
): GameState {
  const turn = currentTurn(state);
  if (!Number.isInteger(answer.choice) || answer.choice < 0 || answer.choice > 3) reject('Choice must be 0-3');
  if (state.phaseDeadline != null && (answer.receivedAt ?? ctx.now) > state.phaseDeadline + SUBMIT_GRACE_MS) reject('Answer arrived after the deadline');

  if (turn.isRoomQuiz) {
    const player = state.players.find((candidate) => candidate.id === answer.playerId) ?? reject('Room quiz answers come from captains');
    const team = state.teams.find((candidate) => candidate.id === player.teamId && candidate.captainId === player.id) ?? reject('Only a captain can answer');
    if (turn.roomEventAnswers.some((existing) => existing.teamId === team.id)) reject('This team already answered');
    const answers = [...turn.roomEventAnswers, { teamId: team.id, playerId: player.id, choice: answer.choice, receivedAt: answer.receivedAt ?? ctx.now }];
    const next = patchTurn(state, { roomEventAnswers: answers });
    // Teams without an online captain sit out and never block the phase (system design 15).
    const waiting = state.teams.filter((candidate) => !answers.some((given) => given.teamId === candidate.id) && state.players.some((member) => member.id === candidate.captainId && member.isOnline));
    return waiting.length === 0 ? enterPhase(next, 'REVEAL', ctx) : next;
  }

  if (turn.selectedAnswer != null) reject('Answer already locked');
  return enterPhase(patchTurn(state, { selectedAnswer: answer.choice, selectedByPlayerId: answer.playerId ?? null }), 'REVEAL', ctx);
}

export function reveal(state: GameState, ctx: EngineContext): GameState {
  const turn = currentTurn(state);
  if (turn.correctAnswerIndex != null || !turn.question) reject('Already revealed');
  const question = findQuestion(ctx, turn.question.id);
  let next = patchTurn(state, { correctAnswerIndex: question.answer, explanation: question.explanation ?? null, source: question.source });

  if (turn.isRoomQuiz) {
    const event = ctx.pack.roomEvents.find((roomEvent) => roomEvent.id === turn.roomEventId);
    const reward = event?.rewardCorrectPoints ?? ROOM_QUIZ_STARS;
    for (const answer of turn.roomEventAnswers) if (answer.choice === question.answer) next = addStars(next, answer.teamId, reward);
    return next;
  }

  const team = activeTeam(next);
  const isCorrect = turn.selectedAnswer === question.answer;
  next = patchTurn(next, { isCorrect });
  if (!isCorrect) return next;

  next = patchTeam(next, team.id, (candidate) => ({ ...candidate, correctCount: candidate.correctCount + 1 }));
  if (turn.isBonus) return eventMove(next, team.id, turn.bonusRewardSteps);
  const difficulty = turn.difficulty ?? 'medium';
  next = addStars(next, team.id, question.points ?? DIFFICULTY[difficulty].stars);
  if (turn.isFinal) {
    next = patchTeam(next, team.id, (candidate) => ({ ...candidate, position: finishIndex(state.settings.boardLength) }));
    return enterPhase({ ...next, winnerTeamId: team.id }, 'GAME_OVER', ctx);
  }
  // Catch-up is measured right after answering, before the roll; a team at the gate still counts as leader (GDD 4.3).
  const leader = Math.max(...state.teams.map((candidate) => candidate.position));
  next = patchTurn(next, {
    difficultyBonus: DIFFICULTY[difficulty].bonusSteps,
    catchUpBonus: leader - team.position >= CATCH_UP_GAP ? 1 : 0,
  });
  return enterPhase(next, 'ROLL', ctx);
}

export function roll(state: GameState, ctx: EngineContext): GameState {
  const turn = currentTurn(state);
  const team = activeTeam(state);
  const sides = state.settings.diceType === 'd4' ? 4 : 6;
  const diceResult = 1 + Math.floor(ctx.rng() * sides);
  const to = Math.min(team.position + diceResult + turn.difficultyBonus + turn.catchUpBonus, gateOf(state));
  const next = patchTeam(state, team.id, (candidate) => ({ ...candidate, position: to }));
  return enterPhase(patchTurn(next, { diceResult, fromPosition: team.position, toPosition: to }), 'MOVE', ctx);
}

export function finishMove(state: GameState, ctx: EngineContext): GameState {
  const team = activeTeam(state);
  // Reaching or passing the gate by rolling: straight into the final question, no tile effect (GDD 4.4).
  if (team.position === gateOf(state)) return loadQuestion(state, ctx, { difficulty: 'hard', isFinal: true });
  return landOn(state, ctx);
}

export function timeExpired(state: GameState, ctx: EngineContext, selectFirstTarget: (current: GameState) => GameState): GameState {
  if (state.phaseDeadline == null) reject('This phase has no timer');
  if (ctx.now < state.phaseDeadline) reject('The timer has not run out');
  switch (state.phase) {
    case 'CHOOSE_DIFFICULTY':
      return chooseDifficulty(state, ctx, 'medium');
    case 'READ':
      return beginAnswer(state, ctx);
    case 'ANSWER':
      return enterPhase(state, 'REVEAL', ctx);
    case 'CHANCE_CARD':
      return selectFirstTarget(state);
    case 'CHALLENGE':
      // The host still judges the challenge.
      return { ...state, phaseDeadline: null };
    default:
      return reject(`No timer action in ${state.phase}`);
  }
}

export function nextTurn(state: GameState, ctx: EngineContext): GameState {
  const turn = currentTurn(state);
  let next = rotateRoles(state, turn.teamId);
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
    next = note(patchTeam(next, team.id, (candidate) => ({ ...candidate, skipNext: false })), `${team.name} mất lượt`);
  }
  return reject('No team can take a turn');
}

export function endByTimeLimit(state: GameState): GameState {
  return { ...state, finalRound: true };
}
