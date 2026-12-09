import { describe, expect, it } from 'vitest';
import { CHRISTMAS_PACK } from '../content/packs/christmas';
import { CHOOSE_SEC, READ_SEC } from '../rules';
import { GameState } from '../types';
import { reduce } from './reduce';
import { computeRankings } from './scoring';
import { BANK, ctxAt, lobbyWith, run, setPos, started, team, withCard } from './testkit';

const CAPTAIN = 'p1a';
const ROLLER = 'p1b';

/** Team 1 answers a question of `difficulty` with `choice` (answer 1 is correct) and the host reveals. */
function answered(state: GameState, difficulty: 'easy' | 'medium' | 'hard', choice: number): GameState {
  return run(state, [
    { type: 'BEGIN_TURN' },
    { type: 'CHOOSE_DIFFICULTY', playerId: CAPTAIN, difficulty },
    { type: 'BEGIN_ANSWER' },
    { type: 'SUBMIT_ANSWER', playerId: CAPTAIN, choice },
    { type: 'REVEAL' },
  ]);
}

describe('START_GAME', () => {
  it('starts turn 1 for the first team with captain and roller from online players', () => {
    const state = started();
    expect(state.phase).toBe('TURN_START');
    expect(state.turn).toMatchObject({ turnNumber: 1, teamId: 'team-1' });
    expect(team(state, 'team-1')).toMatchObject({ captainId: 'p1a', rollerId: 'p1b' });
    expect(state.players.find((player) => player.id === 'p1a')?.role).toBe('captain');
    expect(state.gameStartedAt).toBe(0);
  });

  it('draws the turn order at random', () => {
    const state = reduce(lobbyWith(3), { type: 'START_GAME' }, ctxAt(0, [0, 0]));
    expect(state.teams.map((team) => team.id)).toEqual(['team-2', 'team-3', 'team-1']);
    expect(state.teams.map((team) => team.turnOrder)).toEqual([0, 1, 2]);
  });

  it('refuses a question bank without finals and any phase but LOBBY', () => {
    expect(() => reduce(lobbyWith(), { type: 'START_GAME' }, ctxAt(0, [], BANK.filter((question) => !question.isFinal)))).toThrow(/no final/);
    expect(() => reduce(started(), { type: 'START_GAME' }, ctxAt())).toThrow(/Not allowed/);
  });
});

describe('CHOOSE_DIFFICULTY (GDD 4.2)', () => {
  it('opens the choice with a 20s deadline and takes the captain pick', () => {
    const state = run(started(), [{ type: 'BEGIN_TURN' }]);
    expect(state.phase).toBe('CHOOSE_DIFFICULTY');
    expect(state.phaseDeadline).toBe(CHOOSE_SEC * 1000);
    const result = reduce(state, { type: 'CHOOSE_DIFFICULTY', playerId: CAPTAIN, difficulty: 'hard' }, ctxAt());
    expect(result.phase).toBe('READ');
    expect(result.phaseDeadline).toBe(READ_SEC * 1000);
    expect(result.turn?.question).toMatchObject({ id: 'h1', difficulty: 'hard' });
  });

  it('rejects other players, stale turns and early timeouts; a timeout picks medium', () => {
    const state = run(started(), [{ type: 'BEGIN_TURN' }]);
    expect(() => reduce(state, { type: 'CHOOSE_DIFFICULTY', playerId: ROLLER, difficulty: 'easy' }, ctxAt())).toThrow(/captain/);
    expect(() => reduce(state, { type: 'CHOOSE_DIFFICULTY', playerId: CAPTAIN, turnNumber: 0, difficulty: 'easy' }, ctxAt())).toThrow(/another turn/);
    expect(() => reduce(state, { type: 'TIME_EXPIRED' }, ctxAt(1000))).toThrow(/not run out/);
    expect(reduce(state, { type: 'TIME_EXPIRED' }, ctxAt(CHOOSE_SEC * 1000)).turn?.difficulty).toBe('medium');
  });

  it('skips the choice when the difficulty is forced, and uses the modifier once', () => {
    let state = started();
    state = { ...state, teams: state.teams.map((team, i) => (i === 0 ? { ...team, nextTurnModifiers: { forcedDifficulty: 'hard' } } : team)) };
    const result = run(state, [{ type: 'BEGIN_TURN' }]);
    expect(result.phase).toBe('READ');
    expect(result.turn?.difficulty).toBe('hard');
    expect(team(result, 'team-1').nextTurnModifiers).toEqual({});
  });
});

describe('answer time (system design 7.3)', () => {
  const durationWith = (mods: object, bank = BANK) => {
    let state = started();
    state = { ...state, teams: state.teams.map((team, i) => (i === 0 ? { ...team, nextTurnModifiers: mods } : team)) };
    return run(state, [{ type: 'BEGIN_TURN' }, { type: 'CHOOSE_DIFFICULTY', difficulty: 'easy' }], ctxAt(0, [], bank)).turn!.answerDurationSec;
  };
  it('uses 30s for easy, halves with a minimum of 15s, and the host override wins', () => {
    expect(durationWith({})).toBe(30);
    expect(durationWith({ halveAnswerTime: true })).toBe(15);
    expect(durationWith({ halveAnswerTime: true, answerTimeOverrideSec: 50 })).toBe(50);
    expect(durationWith({}, BANK.map((question) => (question.id === 'e1' ? { ...question, timeLimitSec: 44 } : question)))).toBe(44);
  });
  it('clears the time modifiers once used', () => {
    let state = started();
    state = { ...state, teams: state.teams.map((team, i) => (i === 0 ? { ...team, nextTurnModifiers: { halveAnswerTime: true } } : team)) };
    const result = run(state, [{ type: 'BEGIN_TURN' }, { type: 'CHOOSE_DIFFICULTY', difficulty: 'hard' }]);
    expect(result.turn?.answerDurationSec).toBe(60);
    expect(team(result, 'team-1').nextTurnModifiers).toEqual({});
  });
});

describe('answer and reveal', () => {
  it('never puts the answer in state before REVEAL', () => {
    const state = run(started(), [{ type: 'BEGIN_TURN' }, { type: 'CHOOSE_DIFFICULTY', difficulty: 'easy' }, { type: 'BEGIN_ANSWER' }, { type: 'SUBMIT_ANSWER', choice: 1 }]);
    expect(state.phase).toBe('REVEAL');
    expect(state.turn?.correctAnswerIndex).toBeNull();
    expect(JSON.stringify(state.turn?.question)).not.toMatch(/answer/);
  });

  it('accepts only the captain once, within the 500ms grace', () => {
    const state = run(started(), [{ type: 'BEGIN_TURN' }, { type: 'CHOOSE_DIFFICULTY', difficulty: 'easy' }, { type: 'BEGIN_ANSWER' }]);
    expect(() => reduce(state, { type: 'SUBMIT_ANSWER', playerId: ROLLER, choice: 1 }, ctxAt())).toThrow(/captain/);
    expect(() => reduce(state, { type: 'SUBMIT_ANSWER', playerId: CAPTAIN, choice: 1, receivedAt: 30_501 }, ctxAt(31_000))).toThrow(/deadline/);
    const ok = reduce(state, { type: 'SUBMIT_ANSWER', playerId: CAPTAIN, choice: 1, receivedAt: 30_400 }, ctxAt(31_000));
    expect(ok.turn?.selectedAnswer).toBe(1);
    expect(() => reduce({ ...ok, phase: 'ANSWER' }, { type: 'SUBMIT_ANSWER', playerId: CAPTAIN, choice: 2 }, ctxAt())).toThrow(/already locked/);
  });

  it('a correct medium answer gives 2 stars, +1 step and opens the roll', () => {
    const state = answered(started(), 'medium', 1);
    expect(state.phase).toBe('ROLL');
    expect(state.turn).toMatchObject({ isCorrect: true, correctAnswerIndex: 1, difficultyBonus: 1, catchUpBonus: 0 });
    expect(team(state, 'team-1')).toMatchObject({ stars: 2, correctCount: 1 });
  });

  it('a wrong answer or a timeout ends the turn without moving', () => {
    const wrong = answered(started(), 'hard', 0);
    expect(wrong.phase).toBe('REVEAL');
    expect(wrong.turn?.isCorrect).toBe(false);
    const next = reduce(wrong, { type: 'NEXT_TURN' }, ctxAt());
    expect(next.turn).toMatchObject({ teamId: 'team-2', turnNumber: 2 });
    expect(team(next, 'team-1').position).toBe(0);
    // A second click of the same button carries the old turn number and is refused.
    expect(() => reduce(next, { type: 'NEXT_TURN', turnNumber: 1 }, ctxAt())).toThrow(/another turn/);

    const state = run(started(), [{ type: 'BEGIN_TURN' }, { type: 'CHOOSE_DIFFICULTY', difficulty: 'easy' }, { type: 'BEGIN_ANSWER' }]);
    const timedOut = run(state, [{ type: 'TIME_EXPIRED' }, { type: 'REVEAL' }], ctxAt(30_000));
    expect(timedOut.turn?.isCorrect).toBe(false);
  });

  it('catch-up: +1 step when 6 or more behind the leader, the gate team counts as leader', () => {
    expect(answered(setPos(started(), { 'team-2': 6 }), 'easy', 1).turn?.catchUpBonus).toBe(1);
    expect(answered(setPos(started(), { 'team-2': 5 }), 'easy', 1).turn?.catchUpBonus).toBe(0);
    expect(answered(setPos(started(6), { 'team-6': 46 }), 'easy', 1).turn?.catchUpBonus).toBe(1);
  });
});

describe('roll, move and the gate (GDD 4.4)', () => {
  it('moves dice + difficulty bonus + catch-up and resolves the tile', () => {
    // rng 0.5 → 4 on six stars; hard adds 2; tile 6 of the 48 board is a +2 point tile.
    const state = run(answered(started(), 'hard', 1), [{ type: 'ROLL', playerId: ROLLER }], ctxAt(0, [0.5]));
    expect(state.turn).toMatchObject({ diceResult: 4, fromPosition: 0, toPosition: 6 });
    expect(state.phase).toBe('MOVE');
    const landed = reduce(state, { type: 'FINISH_MOVE' }, ctxAt());
    expect(landed.phase).toBe('RESOLVE_TILE');
    expect(team(landed, 'team-1').stars).toBe(3 + 2);
  });

  it('only the roller rolls; four stars give 1-4', () => {
    const state = answered(started(), 'easy', 1);
    expect(() => reduce(state, { type: 'ROLL', playerId: CAPTAIN }, ctxAt())).toThrow(/roller/);
    const d4 = { ...state, settings: { ...state.settings, diceType: 'd4' as const } };
    expect(reduce(d4, { type: 'ROLL' }, ctxAt(0, [0.99])).turn?.diceResult).toBe(4);
  });

  it('reaching or passing the gate stops there and starts the final at once', () => {
    for (const from of [41, 45]) {
      const state = run(answered(setPos(started(), { 'team-1': from }), 'hard', 1), [{ type: 'ROLL' }, { type: 'FINISH_MOVE' }], ctxAt(0, [0.99]));
      expect(team(state, 'team-1').position).toBe(46);
      expect(state.phase).toBe('READ');
      expect(state.turn).toMatchObject({ isFinal: true, question: { id: 'f1' } });
    }
  });

  it('a correct final wins; a wrong one waits at the gate and retries next turn without choosing', () => {
    const atGate = setPos(started(), { 'team-1': 46 });
    const start = run(atGate, [{ type: 'BEGIN_TURN' }]);
    expect(start.phase).toBe('READ');
    expect(start.turn?.answerDurationSec).toBe(120);
    const won = run(start, [{ type: 'BEGIN_ANSWER' }, { type: 'SUBMIT_ANSWER', choice: 1 }, { type: 'REVEAL' }]);
    expect(won.phase).toBe('GAME_OVER');
    expect(won.winnerTeamId).toBe('team-1');
    expect(team(won, 'team-1').position).toBe(47);

    const lost = run(start, [{ type: 'BEGIN_ANSWER' }, { type: 'SUBMIT_ANSWER', choice: 0 }, { type: 'REVEAL' }]);
    expect(lost.phase).toBe('REVEAL');
    expect(team(lost, 'team-1').position).toBe(46);
  });
});

describe('chance cards (GDD 6.3)', () => {
  const apply = (state: GameState, card: string, ctx = ctxAt()) => reduce(withCard(state, card), { type: 'APPLY_CHANCE' }, ctx);

  it('moves without triggering the tile, capped between start and the gate', () => {
    expect(team(apply(setPos(started(), { 'team-1': 10 }), 'star-light'), 'team-1').position).toBe(13);
    expect(team(apply(setPos(started(), { 'team-1': 1 }), 'desert-wind'), 'team-1').position).toBe(0);
    expect(team(apply(setPos(started(), { 'team-1': 45 }), 'star-light'), 'team-1').position).toBe(46);
    expect(apply(started(), 'star-light').phase).toBe('RESOLVE_TILE');
  });

  it('a shield blocks the next bad effect once', () => {
    let state = setPos(apply(started(), 'joseph-dream'), { 'team-1': 10 });
    expect(team(state, 'team-1').shield).toBe(true);
    state = apply(state, 'herod');
    expect(team(state, 'team-1')).toMatchObject({ position: 10, shield: false });
    expect(team(apply(state, 'herod'), 'team-1').position).toBe(8);
  });

  it('a shield blocks only the bad effect, not the good one after it on the same card', () => {
    const herod = CHRISTMAS_PACK.chanceCards.find((card) => card.id === 'herod')!;
    const mixedCard = { ...herod, id: 'mixed', effects: [{ type: 'move', steps: -2 }, { type: 'addPoints', points: 1 }] } as typeof herod;
    const ctx = { ...ctxAt(), pack: { ...CHRISTMAS_PACK, chanceCards: [...CHRISTMAS_PACK.chanceCards, mixedCard] } };
    const shielded = setPos(apply(started(), 'joseph-dream'), { 'team-1': 10 });
    const result = apply(shielded, 'mixed', ctx);
    expect(team(result, 'team-1')).toMatchObject({ position: 10, stars: team(shielded, 'team-1').stars + 1, shield: false });
  });

  it('skipTurn makes the team miss its next turn', () => {
    let state = run(apply(started(2), 'inn-full'), [{ type: 'NEXT_TURN' }]);
    expect(state.turn?.teamId).toBe('team-2');
    state = run(state, [{ type: 'NEXT_TURN' }]);
    expect(state.turn?.teamId).toBe('team-2');
    expect(state.roundNumber).toBe(2);
    expect(team(state, 'team-1').skipNext).toBe(false);
  });

  it('extraTurn gives the same team another turn, once per round; the second becomes +1 star', () => {
    const state = run(apply(started(), 'angel-news'), [{ type: 'NEXT_TURN' }]);
    expect(state.turn).toMatchObject({ teamId: 'team-1', isExtraTurn: true });
    const again = apply(state, 'angel-news');
    expect(again.turn?.extraTurnGranted).toBe(false);
    expect(team(again, 'team-1').stars).toBe(1);
    expect(run(again, [{ type: 'NEXT_TURN' }]).turn?.teamId).toBe('team-2');
  });

  it('timePenalty halves and forceDifficulty forces the next turn', () => {
    const state = apply(apply(started(), 'dark-night'), 'scribe');
    expect(team(state, 'team-1').nextTurnModifiers).toEqual({ halveAnswerTime: true, forcedDifficulty: 'hard' });
  });

  describe('swapPosition', () => {
    it('swaps with the single nearest team ahead, ignoring the gate', () => {
      const state = apply(setPos(started(), { 'team-1': 5, 'team-2': 9, 'team-3': 46 }), 'crowd');
      expect([team(state, 'team-1').position, team(state, 'team-2').position]).toEqual([9, 5]);
    });
    it('gives +2 stars to the leader', () => {
      const state = apply(setPos(started(), { 'team-1': 20, 'team-3': 46 }), 'crowd');
      expect(team(state, 'team-1')).toMatchObject({ position: 20, stars: 2 });
    });
    it('a target shield blocks it and is used up', () => {
      let state = setPos(started(), { 'team-1': 5, 'team-2': 9 });
      state = { ...state, teams: state.teams.map((team) => (team.id === 'team-2' ? { ...team, shield: true } : team)) };
      const result = apply(state, 'crowd');
      expect(team(result, 'team-1').position).toBe(5);
      expect(team(result, 'team-2').shield).toBe(false);
    });
    it('asks the captain when several teams tie, and takes the first in turn order on timeout', () => {
      const state = apply(setPos(started(), { 'team-1': 5, 'team-2': 9, 'team-3': 9 }), 'crowd');
      expect(state.phase).toBe('CHANCE_CARD');
      expect(state.turn).toMatchObject({ awaitingSwapTarget: true, swapCandidates: ['team-2', 'team-3'] });
      expect(() => reduce(state, { type: 'SELECT_TARGET', playerId: CAPTAIN, targetTeamId: 'team-1' }, ctxAt())).toThrow(/valid/);
      const chosen = reduce(state, { type: 'SELECT_TARGET', playerId: CAPTAIN, targetTeamId: 'team-3' }, ctxAt());
      expect(team(chosen, 'team-3').position).toBe(5);
      const timedOut = reduce(state, { type: 'TIME_EXPIRED' }, ctxAt(15_000));
      expect(team(timedOut, 'team-2').position).toBe(5);
    });
  });

  it('a bonus question moves 2 on a correct answer, no stars', () => {
    const state = apply(setPos(started(), { 'team-1': 10 }), 'second-chance');
    expect(state.phase).toBe('READ');
    expect(state.turn?.isBonus).toBe(true);
    const result = run(state, [{ type: 'BEGIN_ANSWER' }, { type: 'SUBMIT_ANSWER', choice: 1 }, { type: 'REVEAL' }]);
    expect(team(result, 'team-1')).toMatchObject({ position: 12, stars: 0, correctCount: 1 });
    expect(result.phase).toBe('REVEAL');
  });
});

describe('challenges and room events', () => {
  const at = (state: GameState, patch: object, phase: GameState['phase']) => ({ ...state, phase, turn: { ...state.turn!, ...patch } });

  it('a passed challenge gives its reward, a variable one takes the host value up to its max', () => {
    const fixedReward = at(setPos(started(), { 'team-1': 10 }), { challengeId: 'mime' }, 'CHALLENGE');
    expect(team(reduce(fixedReward, { type: 'JUDGE_CHALLENGE', passed: true }, ctxAt()), 'team-1').position).toBe(12);
    expect(team(reduce(fixedReward, { type: 'JUDGE_CHALLENGE', passed: false }, ctxAt()), 'team-1').position).toBe(10);
    const variableReward = at(started(), { challengeId: 'guess-character' }, 'CHALLENGE');
    expect(team(reduce(variableReward, { type: 'JUDGE_CHALLENGE', passed: true, customValue: 1 }, ctxAt()), 'team-1').stars).toBe(1);
    expect(() => reduce(variableReward, { type: 'JUDGE_CHALLENGE', passed: true, customValue: 4 }, ctxAt())).toThrow(/0-3/);
  });

  it('the challenge timer starts when the host starts it', () => {
    const state = reduce(at(started(), { challengeId: 'mime' }, 'CHALLENGE'), { type: 'BEGIN_ANSWER' }, ctxAt(1000));
    expect(state.phaseDeadline).toBe(61_000);
  });

  it('coop event: every team +1, the team that landed +2', () => {
    const state = reduce(at(started(), { roomEventId: 'countdown' }, 'ROOM_EVENT'), { type: 'RESOLVE_ROOM_EVENT' }, ctxAt());
    expect(state.teams.map((team) => team.stars)).toEqual([2, 1, 1]);
  });

  it('room quiz: every online captain answers once, all correct teams get 2 stars', () => {
    let state = reduce(at(started(), { roomEventId: 'room-quiz' }, 'ROOM_EVENT'), { type: 'RESOLVE_ROOM_EVENT' }, ctxAt());
    expect(state.turn?.isRoomQuiz).toBe(true);
    state = run(state, [{ type: 'BEGIN_ANSWER' }, { type: 'SUBMIT_ANSWER', playerId: 'p2a', choice: 1 }]);
    expect(() => reduce(state, { type: 'SUBMIT_ANSWER', playerId: 'p2a', choice: 0 }, ctxAt())).toThrow(/already answered/);
    expect(() => reduce(state, { type: 'SUBMIT_ANSWER', playerId: 'p2b', choice: 0 }, ctxAt())).toThrow(/captain/);
    state = run(state, [{ type: 'SUBMIT_ANSWER', playerId: 'p1a', choice: 0 }]);
    expect(state.phase).toBe('ANSWER');
    state = run(state, [{ type: 'SUBMIT_ANSWER', playerId: 'p3a', choice: 1 }, { type: 'REVEAL' }]);
    expect(state.teams.map((team) => team.stars)).toEqual([0, 2, 2]);
  });
});

describe('rounds, roles and the end', () => {
  it('rotates roles after each turn and skips offline players', () => {
    let state = started(2, 3);
    state = { ...state, players: state.players.map((player) => (player.id === 'p1b' ? { ...player, isOnline: false } : player)) };
    state = run(state, [{ type: 'NEXT_TURN' }]);
    expect(team(state, 'team-1')).toMatchObject({ captainId: 'p1c', rollerId: 'p1a' });
  });

  it('one online player is both captain and roller', () => {
    expect(team(started(2, 1), 'team-1')).toMatchObject({ captainId: 'p1a', rollerId: 'p1a' });
  });

  it('counts rounds; after the time limit the round finishes, then the game ends', () => {
    let state = run(started(2), [{ type: 'NEXT_TURN' }]);
    expect(state.roundNumber).toBe(1);
    state = run(state, [{ type: 'END_BY_TIME_LIMIT' }, { type: 'NEXT_TURN' }]);
    expect(state.phase).toBe('GAME_OVER');
    expect(state.winnerTeamId).toBeNull();
  });

  it('a last round called after the first team rolled lets every later team play before the game ends (GDD 5.5)', () => {
    const rolled = run(answered(setPos(started(3), { 'team-1': 0 }), 'easy', 1), [{ type: 'ROLL' }, { type: 'FINISH_MOVE' }], ctxAt(0, [0]));
    expect(rolled.phase).toBe('RESOLVE_TILE');
    let state = run(rolled, [{ type: 'END_BY_TIME_LIMIT' }]);
    expect(state.phase).toBe('RESOLVE_TILE');
    state = run(state, [{ type: 'NEXT_TURN' }]);
    expect(state.turn).toMatchObject({ teamId: 'team-2' });
    state = run(state, [{ type: 'NEXT_TURN' }]);
    expect(state.turn).toMatchObject({ teamId: 'team-3' });
    expect(run(state, [{ type: 'NEXT_TURN' }]).phase).toBe('GAME_OVER');
  });

  it('a last round called on the last team of the order ends the game at the next turn', () => {
    const lastTeamTurn = run(started(3), [{ type: 'NEXT_TURN' }, { type: 'NEXT_TURN' }]);
    expect(lastTeamTurn.turn).toMatchObject({ teamId: 'team-3' });
    expect(run(lastTeamTurn, [{ type: 'END_BY_TIME_LIMIT' }, { type: 'NEXT_TURN' }]).phase).toBe('GAME_OVER');
  });

  it('an extra turn won in the last round is still played', () => {
    const state = run(withCard(run(started(2), [{ type: 'NEXT_TURN' }]), 'angel-news'), [{ type: 'APPLY_CHANCE' }, { type: 'END_BY_TIME_LIMIT' }, { type: 'NEXT_TURN' }]);
    expect(state.turn).toMatchObject({ teamId: 'team-2', isExtraTurn: true });
    expect(run(state, [{ type: 'NEXT_TURN' }]).phase).toBe('GAME_OVER');
  });

  it('ranks by position, stars, correct answers; full ties share a rank', () => {
    const state = started(4);
    const teams = state.teams.map((team, i) => ({ ...team, ...[{ position: 30, stars: 2 }, { position: 30, stars: 5 }, { position: 10, stars: 9 }, { position: 30, stars: 2 }][i] }));
    expect(computeRankings(teams)).toEqual([
      { teamId: 'team-2', rank: 1 }, { teamId: 'team-1', rank: 2 }, { teamId: 'team-4', rank: 2 }, { teamId: 'team-3', rank: 4 },
    ]);
  });
});

describe('referee', () => {
  it('pause freezes the timer and flow; resume restores it and shifts the game clock', () => {
    const state = run(started(), [{ type: 'BEGIN_TURN' }]);
    const paused = reduce(state, { type: 'TOGGLE_PAUSE' }, ctxAt(5_000));
    expect(paused).toMatchObject({ paused: true, phaseDeadline: null, pausedRemainingMs: 15_000 });
    expect(() => reduce(paused, { type: 'CHOOSE_DIFFICULTY', difficulty: 'easy' }, ctxAt())).toThrow(/paused/);
    const resumed = reduce(paused, { type: 'TOGGLE_PAUSE' }, ctxAt(65_000));
    expect(resumed).toMatchObject({ paused: false, phaseDeadline: 80_000, gameStartedAt: 60_000 });
  });

  it('skipping a question keeps its kind and answer time', () => {
    let state = started();
    state = { ...state, teams: state.teams.map((team, i) => (i === 0 ? { ...team, nextTurnModifiers: { halveAnswerTime: true } } : team)) };
    state = run(state, [{ type: 'BEGIN_TURN' }, { type: 'CHOOSE_DIFFICULTY', difficulty: 'easy' }]);
    const result = reduce(state, { type: 'SKIP_QUESTION' }, ctxAt());
    expect(result.turn).toMatchObject({ question: { id: 'e2' }, answerDurationSec: 15 });
  });

  it('skipping a question while paused keeps the clock stopped until resume', () => {
    const reading = run(started(), [{ type: 'BEGIN_TURN' }, { type: 'CHOOSE_DIFFICULTY', difficulty: 'easy' }]);
    const paused = reduce(reading, { type: 'TOGGLE_PAUSE' }, ctxAt(1_000));
    const skipped = reduce(paused, { type: 'SKIP_QUESTION' }, ctxAt(2_000));
    expect(skipped).toMatchObject({ paused: true, phaseDeadline: null, pausedRemainingMs: READ_SEC * 1000 });
    const resumed = reduce(skipped, { type: 'TOGGLE_PAUSE' }, ctxAt(9_000));
    expect(resumed.phaseDeadline).toBe(9_000 + READ_SEC * 1000);
  });

  it('manual moves stop at the gate; stars never go below zero', () => {
    const state = run(started(), [{ type: 'MOVE_TEAM', teamId: 'team-1', position: 99 }, { type: 'ADJUST_POINTS', teamId: 'team-1', delta: -5 }]);
    expect(team(state, 'team-1')).toMatchObject({ position: 46, stars: 0 });
  });

  it('SET_CAPTAIN only takes a member of the team', () => {
    const state = reduce(started(), { type: 'SET_CAPTAIN', teamId: 'team-1', playerId: 'p1b' }, ctxAt());
    expect(team(state, 'team-1')).toMatchObject({ captainId: 'p1b', rollerId: 'p1a' });
    expect(() => reduce(state, { type: 'SET_CAPTAIN', teamId: 'team-1', playerId: 'p2a' }, ctxAt())).toThrow(/not in this team/);
  });

  it('refuses flow actions in the wrong phase', () => {
    const state = started();
    for (const type of ['REVEAL', 'ROLL', 'FINISH_MOVE', 'APPLY_CHANCE'] as const) expect(() => reduce(state, { type }, ctxAt())).toThrow(/Not allowed/);
  });
});
