import { describe, expect, it } from 'vitest';
import { CHOOSE_SEC, READ_SEC } from '../rules';
import { GameState } from '../types';
import { reduce } from './reduce';
import { computeRankings } from './scoring';
import { BANK, ctxAt, lobbyWith, run, setPos, started, team, withCard } from './testkit';

const CAPTAIN = 'p1a';
const ROLLER = 'p1b';

/** Team 1 answers a question of `difficulty` with `choice` (answer 1 is correct) and the host reveals. */
function answered(s: GameState, difficulty: 'easy' | 'medium' | 'hard', choice: number): GameState {
  return run(s, [
    { type: 'BEGIN_TURN' },
    { type: 'CHOOSE_DIFFICULTY', playerId: CAPTAIN, difficulty },
    { type: 'BEGIN_ANSWER' },
    { type: 'SUBMIT_ANSWER', playerId: CAPTAIN, choice },
    { type: 'REVEAL' },
  ]);
}

describe('START_GAME', () => {
  it('starts turn 1 for the first team with captain and roller from online players', () => {
    const s = started();
    expect(s.phase).toBe('TURN_START');
    expect(s.turn).toMatchObject({ turnNumber: 1, teamId: 'team-1' });
    expect(team(s, 'team-1')).toMatchObject({ captainId: 'p1a', rollerId: 'p1b' });
    expect(s.players.find((p) => p.id === 'p1a')?.role).toBe('captain');
    expect(s.gameStartedAt).toBe(0);
  });

  it('draws the turn order at random', () => {
    const s = reduce(lobbyWith(3), { type: 'START_GAME' }, ctxAt(0, [0, 0]));
    expect(s.teams.map((t) => t.id)).toEqual(['team-2', 'team-3', 'team-1']);
    expect(s.teams.map((t) => t.turnOrder)).toEqual([0, 1, 2]);
  });

  it('refuses a question bank without finals and any phase but LOBBY', () => {
    expect(() => reduce(lobbyWith(), { type: 'START_GAME' }, ctxAt(0, [], BANK.filter((q) => !q.isFinal)))).toThrow(/no final/);
    expect(() => reduce(started(), { type: 'START_GAME' }, ctxAt())).toThrow(/Not allowed/);
  });
});

describe('CHOOSE_DIFFICULTY (GDD 4.2)', () => {
  it('opens the choice with a 20s deadline and takes the captain pick', () => {
    const s = run(started(), [{ type: 'BEGIN_TURN' }]);
    expect(s.phase).toBe('CHOOSE_DIFFICULTY');
    expect(s.phaseDeadline).toBe(CHOOSE_SEC * 1000);
    const r = reduce(s, { type: 'CHOOSE_DIFFICULTY', playerId: CAPTAIN, difficulty: 'hard' }, ctxAt());
    expect(r.phase).toBe('READ');
    expect(r.phaseDeadline).toBe(READ_SEC * 1000);
    expect(r.turn?.question).toMatchObject({ id: 'h1', difficulty: 'hard' });
  });

  it('rejects other players, stale turns and early timeouts; a timeout picks medium', () => {
    const s = run(started(), [{ type: 'BEGIN_TURN' }]);
    expect(() => reduce(s, { type: 'CHOOSE_DIFFICULTY', playerId: ROLLER, difficulty: 'easy' }, ctxAt())).toThrow(/captain/);
    expect(() => reduce(s, { type: 'CHOOSE_DIFFICULTY', playerId: CAPTAIN, turnNumber: 0, difficulty: 'easy' }, ctxAt())).toThrow(/another turn/);
    expect(() => reduce(s, { type: 'TIME_EXPIRED' }, ctxAt(1000))).toThrow(/not run out/);
    expect(reduce(s, { type: 'TIME_EXPIRED' }, ctxAt(CHOOSE_SEC * 1000)).turn?.difficulty).toBe('medium');
  });

  it('skips the choice when the difficulty is forced, and uses the modifier once', () => {
    let s = started();
    s = { ...s, teams: s.teams.map((t, i) => (i === 0 ? { ...t, nextTurnModifiers: { forcedDifficulty: 'hard' } } : t)) };
    const r = run(s, [{ type: 'BEGIN_TURN' }]);
    expect(r.phase).toBe('READ');
    expect(r.turn?.difficulty).toBe('hard');
    expect(team(r, 'team-1').nextTurnModifiers).toEqual({});
  });
});

describe('answer time (system design 7.3)', () => {
  const durationWith = (mods: object, bank = BANK) => {
    let s = started();
    s = { ...s, teams: s.teams.map((t, i) => (i === 0 ? { ...t, nextTurnModifiers: mods } : t)) };
    return run(s, [{ type: 'BEGIN_TURN' }, { type: 'CHOOSE_DIFFICULTY', difficulty: 'easy' }], ctxAt(0, [], bank)).turn!.answerDurationSec;
  };
  it('uses 30s for easy, halves with a minimum of 15s, and the host override wins', () => {
    expect(durationWith({})).toBe(30);
    expect(durationWith({ halveAnswerTime: true })).toBe(15);
    expect(durationWith({ halveAnswerTime: true, answerTimeOverrideSec: 50 })).toBe(50);
    expect(durationWith({}, BANK.map((q) => (q.id === 'e1' ? { ...q, timeLimitSec: 44 } : q)))).toBe(44);
  });
  it('clears the time modifiers once used', () => {
    let s = started();
    s = { ...s, teams: s.teams.map((t, i) => (i === 0 ? { ...t, nextTurnModifiers: { halveAnswerTime: true } } : t)) };
    const r = run(s, [{ type: 'BEGIN_TURN' }, { type: 'CHOOSE_DIFFICULTY', difficulty: 'hard' }]);
    expect(r.turn?.answerDurationSec).toBe(60);
    expect(team(r, 'team-1').nextTurnModifiers).toEqual({});
  });
});

describe('answer and reveal', () => {
  it('never puts the answer in state before REVEAL', () => {
    const s = run(started(), [{ type: 'BEGIN_TURN' }, { type: 'CHOOSE_DIFFICULTY', difficulty: 'easy' }, { type: 'BEGIN_ANSWER' }, { type: 'SUBMIT_ANSWER', choice: 1 }]);
    expect(s.phase).toBe('REVEAL');
    expect(s.turn?.correctAnswerIndex).toBeNull();
    expect(JSON.stringify(s.turn?.question)).not.toMatch(/answer/);
  });

  it('accepts only the captain once, within the 500ms grace', () => {
    const s = run(started(), [{ type: 'BEGIN_TURN' }, { type: 'CHOOSE_DIFFICULTY', difficulty: 'easy' }, { type: 'BEGIN_ANSWER' }]);
    expect(() => reduce(s, { type: 'SUBMIT_ANSWER', playerId: ROLLER, choice: 1 }, ctxAt())).toThrow(/captain/);
    expect(() => reduce(s, { type: 'SUBMIT_ANSWER', playerId: CAPTAIN, choice: 1, receivedAt: 30_501 }, ctxAt(31_000))).toThrow(/deadline/);
    const ok = reduce(s, { type: 'SUBMIT_ANSWER', playerId: CAPTAIN, choice: 1, receivedAt: 30_400 }, ctxAt(31_000));
    expect(ok.turn?.selectedAnswer).toBe(1);
    expect(() => reduce({ ...ok, phase: 'ANSWER' }, { type: 'SUBMIT_ANSWER', playerId: CAPTAIN, choice: 2 }, ctxAt())).toThrow(/already locked/);
  });

  it('a correct medium answer gives 2 stars, +1 step and opens the roll', () => {
    const s = answered(started(), 'medium', 1);
    expect(s.phase).toBe('ROLL');
    expect(s.turn).toMatchObject({ isCorrect: true, correctAnswerIndex: 1, difficultyBonus: 1, catchUpBonus: 0 });
    expect(team(s, 'team-1')).toMatchObject({ stars: 2, correctCount: 1 });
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

    const s = run(started(), [{ type: 'BEGIN_TURN' }, { type: 'CHOOSE_DIFFICULTY', difficulty: 'easy' }, { type: 'BEGIN_ANSWER' }]);
    const timedOut = run(s, [{ type: 'TIME_EXPIRED' }, { type: 'REVEAL' }], ctxAt(30_000));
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
    const s = run(answered(started(), 'hard', 1), [{ type: 'ROLL', playerId: ROLLER }], ctxAt(0, [0.5]));
    expect(s.turn).toMatchObject({ diceResult: 4, fromPosition: 0, toPosition: 6 });
    expect(s.phase).toBe('MOVE');
    const landed = reduce(s, { type: 'FINISH_MOVE' }, ctxAt());
    expect(landed.phase).toBe('RESOLVE_TILE');
    expect(team(landed, 'team-1').stars).toBe(3 + 2);
  });

  it('only the roller rolls; four stars give 1-4', () => {
    const s = answered(started(), 'easy', 1);
    expect(() => reduce(s, { type: 'ROLL', playerId: CAPTAIN }, ctxAt())).toThrow(/roller/);
    const d4 = { ...s, settings: { ...s.settings, diceType: 'd4' as const } };
    expect(reduce(d4, { type: 'ROLL' }, ctxAt(0, [0.99])).turn?.diceResult).toBe(4);
  });

  it('reaching or passing the gate stops there and starts the final at once', () => {
    for (const from of [41, 45]) {
      const s = run(answered(setPos(started(), { 'team-1': from }), 'hard', 1), [{ type: 'ROLL' }, { type: 'FINISH_MOVE' }], ctxAt(0, [0.99]));
      expect(team(s, 'team-1').position).toBe(46);
      expect(s.phase).toBe('READ');
      expect(s.turn).toMatchObject({ isFinal: true, question: { id: 'f1' } });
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
  const apply = (s: GameState, card: string, ctx = ctxAt()) => reduce(withCard(s, card), { type: 'APPLY_CHANCE' }, ctx);

  it('moves without triggering the tile, capped between start and the gate', () => {
    expect(team(apply(setPos(started(), { 'team-1': 10 }), 'star-light'), 'team-1').position).toBe(13);
    expect(team(apply(setPos(started(), { 'team-1': 1 }), 'desert-wind'), 'team-1').position).toBe(0);
    expect(team(apply(setPos(started(), { 'team-1': 45 }), 'star-light'), 'team-1').position).toBe(46);
    expect(apply(started(), 'star-light').phase).toBe('RESOLVE_TILE');
  });

  it('a shield blocks the next bad effect once', () => {
    let s = setPos(apply(started(), 'joseph-dream'), { 'team-1': 10 });
    expect(team(s, 'team-1').shield).toBe(true);
    s = apply(s, 'herod');
    expect(team(s, 'team-1')).toMatchObject({ position: 10, shield: false });
    expect(team(apply(s, 'herod'), 'team-1').position).toBe(8);
  });

  it('skipTurn makes the team miss its next turn', () => {
    let s = run(apply(started(2), 'inn-full'), [{ type: 'NEXT_TURN' }]);
    expect(s.turn?.teamId).toBe('team-2');
    s = run(s, [{ type: 'NEXT_TURN' }]);
    expect(s.turn?.teamId).toBe('team-2');
    expect(s.roundNumber).toBe(2);
    expect(team(s, 'team-1').skipNext).toBe(false);
  });

  it('extraTurn gives the same team another turn, once per round; the second becomes +1 star', () => {
    const s = run(apply(started(), 'angel-news'), [{ type: 'NEXT_TURN' }]);
    expect(s.turn).toMatchObject({ teamId: 'team-1', isExtraTurn: true });
    const again = apply(s, 'angel-news');
    expect(again.turn?.extraTurnGranted).toBe(false);
    expect(team(again, 'team-1').stars).toBe(1);
    expect(run(again, [{ type: 'NEXT_TURN' }]).turn?.teamId).toBe('team-2');
  });

  it('timePenalty halves and forceDifficulty forces the next turn', () => {
    const s = apply(apply(started(), 'dark-night'), 'scribe');
    expect(team(s, 'team-1').nextTurnModifiers).toEqual({ halveAnswerTime: true, forcedDifficulty: 'hard' });
  });

  describe('swapPosition', () => {
    it('swaps with the single nearest team ahead, ignoring the gate', () => {
      const s = apply(setPos(started(), { 'team-1': 5, 'team-2': 9, 'team-3': 46 }), 'crowd');
      expect([team(s, 'team-1').position, team(s, 'team-2').position]).toEqual([9, 5]);
    });
    it('gives +2 stars to the leader', () => {
      const s = apply(setPos(started(), { 'team-1': 20, 'team-3': 46 }), 'crowd');
      expect(team(s, 'team-1')).toMatchObject({ position: 20, stars: 2 });
    });
    it('a target shield blocks it and is used up', () => {
      let s = setPos(started(), { 'team-1': 5, 'team-2': 9 });
      s = { ...s, teams: s.teams.map((t) => (t.id === 'team-2' ? { ...t, shield: true } : t)) };
      const r = apply(s, 'crowd');
      expect(team(r, 'team-1').position).toBe(5);
      expect(team(r, 'team-2').shield).toBe(false);
    });
    it('asks the captain when several teams tie, and takes the first in turn order on timeout', () => {
      const s = apply(setPos(started(), { 'team-1': 5, 'team-2': 9, 'team-3': 9 }), 'crowd');
      expect(s.phase).toBe('CHANCE_CARD');
      expect(s.turn).toMatchObject({ awaitingSwapTarget: true, swapCandidates: ['team-2', 'team-3'] });
      expect(() => reduce(s, { type: 'SELECT_TARGET', playerId: CAPTAIN, targetTeamId: 'team-1' }, ctxAt())).toThrow(/valid/);
      const chosen = reduce(s, { type: 'SELECT_TARGET', playerId: CAPTAIN, targetTeamId: 'team-3' }, ctxAt());
      expect(team(chosen, 'team-3').position).toBe(5);
      const timedOut = reduce(s, { type: 'TIME_EXPIRED' }, ctxAt(15_000));
      expect(team(timedOut, 'team-2').position).toBe(5);
    });
  });

  it('a bonus question moves 2 on a correct answer, no stars', () => {
    const s = apply(setPos(started(), { 'team-1': 10 }), 'second-chance');
    expect(s.phase).toBe('READ');
    expect(s.turn?.isBonus).toBe(true);
    const r = run(s, [{ type: 'BEGIN_ANSWER' }, { type: 'SUBMIT_ANSWER', choice: 1 }, { type: 'REVEAL' }]);
    expect(team(r, 'team-1')).toMatchObject({ position: 12, stars: 0, correctCount: 1 });
    expect(r.phase).toBe('REVEAL');
  });
});

describe('challenges and room events', () => {
  const at = (s: GameState, patch: object, phase: GameState['phase']) => ({ ...s, phase, turn: { ...s.turn!, ...patch } });

  it('a passed challenge gives its reward, a variable one takes the host value up to its max', () => {
    const s = at(setPos(started(), { 'team-1': 10 }), { challengeId: 'mime' }, 'CHALLENGE');
    expect(team(reduce(s, { type: 'JUDGE_CHALLENGE', passed: true }, ctxAt()), 'team-1').position).toBe(12);
    expect(team(reduce(s, { type: 'JUDGE_CHALLENGE', passed: false }, ctxAt()), 'team-1').position).toBe(10);
    const v = at(started(), { challengeId: 'guess-character' }, 'CHALLENGE');
    expect(team(reduce(v, { type: 'JUDGE_CHALLENGE', passed: true, customValue: 1 }, ctxAt()), 'team-1').stars).toBe(1);
    expect(() => reduce(v, { type: 'JUDGE_CHALLENGE', passed: true, customValue: 4 }, ctxAt())).toThrow(/0-3/);
  });

  it('the challenge timer starts when the host starts it', () => {
    const s = reduce(at(started(), { challengeId: 'mime' }, 'CHALLENGE'), { type: 'BEGIN_ANSWER' }, ctxAt(1000));
    expect(s.phaseDeadline).toBe(61_000);
  });

  it('coop event: every team +1, the team that landed +2', () => {
    const s = reduce(at(started(), { roomEventId: 'countdown' }, 'ROOM_EVENT'), { type: 'RESOLVE_ROOM_EVENT' }, ctxAt());
    expect(s.teams.map((t) => t.stars)).toEqual([2, 1, 1]);
  });

  it('room quiz: every online captain answers once, all correct teams get 2 stars', () => {
    let s = reduce(at(started(), { roomEventId: 'room-quiz' }, 'ROOM_EVENT'), { type: 'RESOLVE_ROOM_EVENT' }, ctxAt());
    expect(s.turn?.isRoomQuiz).toBe(true);
    s = run(s, [{ type: 'BEGIN_ANSWER' }, { type: 'SUBMIT_ANSWER', playerId: 'p2a', choice: 1 }]);
    expect(() => reduce(s, { type: 'SUBMIT_ANSWER', playerId: 'p2a', choice: 0 }, ctxAt())).toThrow(/already answered/);
    expect(() => reduce(s, { type: 'SUBMIT_ANSWER', playerId: 'p2b', choice: 0 }, ctxAt())).toThrow(/captain/);
    s = run(s, [{ type: 'SUBMIT_ANSWER', playerId: 'p1a', choice: 0 }]);
    expect(s.phase).toBe('ANSWER');
    s = run(s, [{ type: 'SUBMIT_ANSWER', playerId: 'p3a', choice: 1 }, { type: 'REVEAL' }]);
    expect(s.teams.map((t) => t.stars)).toEqual([0, 2, 2]);
  });
});

describe('rounds, roles and the end', () => {
  it('rotates roles after each turn and skips offline players', () => {
    let s = started(2, 3);
    s = { ...s, players: s.players.map((p) => (p.id === 'p1b' ? { ...p, isOnline: false } : p)) };
    s = run(s, [{ type: 'NEXT_TURN' }]);
    expect(team(s, 'team-1')).toMatchObject({ captainId: 'p1c', rollerId: 'p1a' });
  });

  it('one online player is both captain and roller', () => {
    expect(team(started(2, 1), 'team-1')).toMatchObject({ captainId: 'p1a', rollerId: 'p1a' });
  });

  it('counts rounds; after the time limit the round finishes, then the game ends', () => {
    let s = run(started(2), [{ type: 'NEXT_TURN' }]);
    expect(s.roundNumber).toBe(1);
    s = run(s, [{ type: 'END_BY_TIME_LIMIT' }, { type: 'NEXT_TURN' }]);
    expect(s.phase).toBe('GAME_OVER');
    expect(s.winnerTeamId).toBeNull();
  });

  it('an extra turn won in the last round is still played', () => {
    const s = run(withCard(run(started(2), [{ type: 'NEXT_TURN' }]), 'angel-news'), [{ type: 'APPLY_CHANCE' }, { type: 'END_BY_TIME_LIMIT' }, { type: 'NEXT_TURN' }]);
    expect(s.turn).toMatchObject({ teamId: 'team-2', isExtraTurn: true });
    expect(run(s, [{ type: 'NEXT_TURN' }]).phase).toBe('GAME_OVER');
  });

  it('ranks by position, stars, correct answers; full ties share a rank', () => {
    const s = started(4);
    const teams = s.teams.map((t, i) => ({ ...t, ...[{ position: 30, stars: 2 }, { position: 30, stars: 5 }, { position: 10, stars: 9 }, { position: 30, stars: 2 }][i] }));
    expect(computeRankings(teams)).toEqual([
      { teamId: 'team-2', rank: 1 }, { teamId: 'team-1', rank: 2 }, { teamId: 'team-4', rank: 2 }, { teamId: 'team-3', rank: 4 },
    ]);
  });
});

describe('referee', () => {
  it('pause freezes the timer and flow; resume restores it and shifts the game clock', () => {
    const s = run(started(), [{ type: 'BEGIN_TURN' }]);
    const paused = reduce(s, { type: 'TOGGLE_PAUSE' }, ctxAt(5_000));
    expect(paused).toMatchObject({ paused: true, phaseDeadline: null, pausedRemainingMs: 15_000 });
    expect(() => reduce(paused, { type: 'CHOOSE_DIFFICULTY', difficulty: 'easy' }, ctxAt())).toThrow(/paused/);
    const resumed = reduce(paused, { type: 'TOGGLE_PAUSE' }, ctxAt(65_000));
    expect(resumed).toMatchObject({ paused: false, phaseDeadline: 80_000, gameStartedAt: 60_000 });
  });

  it('skipping a question keeps its kind and answer time', () => {
    let s = started();
    s = { ...s, teams: s.teams.map((t, i) => (i === 0 ? { ...t, nextTurnModifiers: { halveAnswerTime: true } } : t)) };
    s = run(s, [{ type: 'BEGIN_TURN' }, { type: 'CHOOSE_DIFFICULTY', difficulty: 'easy' }]);
    const r = reduce(s, { type: 'SKIP_QUESTION' }, ctxAt());
    expect(r.turn).toMatchObject({ question: { id: 'e2' }, answerDurationSec: 15 });
  });

  it('manual moves stop at the gate; stars never go below zero', () => {
    const s = run(started(), [{ type: 'MOVE_TEAM', teamId: 'team-1', position: 99 }, { type: 'ADJUST_POINTS', teamId: 'team-1', delta: -5 }]);
    expect(team(s, 'team-1')).toMatchObject({ position: 46, stars: 0 });
  });

  it('SET_CAPTAIN only takes a member of the team', () => {
    const s = reduce(started(), { type: 'SET_CAPTAIN', teamId: 'team-1', playerId: 'p1b' }, ctxAt());
    expect(team(s, 'team-1')).toMatchObject({ captainId: 'p1b', rollerId: 'p1a' });
    expect(() => reduce(s, { type: 'SET_CAPTAIN', teamId: 'team-1', playerId: 'p2a' }, ctxAt())).toThrow(/not in this team/);
  });

  it('refuses flow actions in the wrong phase', () => {
    const s = started();
    for (const type of ['REVEAL', 'ROLL', 'FINISH_MOVE', 'APPLY_CHANCE'] as const) expect(() => reduce(s, { type }, ctxAt())).toThrow(/Not allowed/);
  });
});
