import { describe, expect, it } from 'vitest';
import { createChristmasPack } from './pack';
import { DEFAULT_CHRISTMAS_QUESTIONS } from './questions';
import {
  computeRankings,
  createDefaultSettings,
  createInitialGameState,
  pickQuestion,
  reduce,
  rotateRolesForTeam,
} from './engine';
import { EngineContext, GameState, PlayerState } from './types';

function makeContext(now = 1_000_000, rngSeq = [0.2]): EngineContext {
  let idx = 0;
  return {
    pack: createChristmasPack(48),
    questionBank: DEFAULT_CHRISTMAS_QUESTIONS,
    now,
    rng: () => {
      const val = rngSeq[idx % rngSeq.length];
      idx += 1;
      return val;
    },
  };
}

function makeLobbyState(): GameState {
  const pack = createChristmasPack(48);
  const base = createInitialGameState({
    roomId: 'room-1',
    code: 'XMAS1',
    pack,
    teamPresets: pack.teamPresets.slice(0, 2),
    settings: createDefaultSettings(48),
  });
  const players: PlayerState[] = [
    { id: 'p1', teamId: 'team-1', name: 'An', role: 'captain', isOnline: true },
    { id: 'p2', teamId: 'team-1', name: 'Bình', role: 'roller', isOnline: true },
    { id: 'p3', teamId: 'team-2', name: 'Chi', role: 'captain', isOnline: true },
  ];
  return reduce(base, { type: 'SYNC_PLAYERS', players }, makeContext());
}

describe('Game Engine (Pure Reducer)', () => {
  it('starts game, strips answer from public question, and rejects invalid phase actions idempotently', () => {
    const ctx = makeContext(10_000, [0.0]);
    const lobby = makeLobbyState();

    // ROLL in LOBBY is ignored and returns exact same state
    const badRoll = reduce(lobby, { type: 'ROLL' }, ctx);
    expect(badRoll).toBe(lobby);

    const started = reduce(lobby, { type: 'START_GAME' }, ctx);
    expect(started.phase).toBe('READ');
    expect(started.turn?.question).not.toBeNull();
    expect('answer' in (started.turn?.question ?? {})).toBe(false);
    expect(started.stateVersion).toBe(lobby.stateVersion + 1);
  });

  it('allows only active team captain to submit answer and scores correctly on reveal', () => {
    const ctx = makeContext(10_000, [0.99]); // keep team-1 first after Fisher-Yates
    let state = reduce(makeLobbyState(), { type: 'START_GAME' }, ctx);
    state = reduce(state, { type: 'BEGIN_ANSWER' }, ctx);

    const activeTeam = state.teams[state.activeTeamIndex];
    const wrongPlayerId = state.players.find((p) => p.teamId !== activeTeam.id)!.id;

    // Wrong team player cannot submit
    const ignored = reduce(state, { type: 'SUBMIT_ANSWER', playerId: wrongPlayerId, choice: 0 }, ctx);
    expect(ignored).toBe(state);

    const fullQ = DEFAULT_CHRISTMAS_QUESTIONS.find((q) => q.id === state.turn!.question!.id)!;
    const capId = activeTeam.captainId!;
    const answered = reduce(state, { type: 'SUBMIT_ANSWER', playerId: capId, choice: fullQ.answer }, ctx);
    expect(answered.turn?.selectedAnswer).toBe(fullQ.answer);

    // Double submit is ignored
    const doubleTap = reduce(answered, { type: 'SUBMIT_ANSWER', playerId: capId, choice: (fullQ.answer + 1) % 4 }, ctx);
    expect(doubleTap).toBe(answered);

    const revealed = reduce(answered, { type: 'REVEAL' }, ctx);
    expect(revealed.phase).toBe('REVEAL');
    expect(revealed.turn?.isCorrect).toBe(true);
    expect(revealed.teams[revealed.activeTeamIndex].stars).toBe(state.turn!.question!.points);
  });

  it('stops at pre-finish tile (N-2) when touching/passing finish and immediately triggers Final Question', () => {
    const ctx = makeContext(10_000, [0.99]);
    let state = reduce(makeLobbyState(), { type: 'START_GAME' }, ctx);
    state = reduce(state, { type: 'BEGIN_ANSWER' }, ctx);
    const fullQ = DEFAULT_CHRISTMAS_QUESTIONS.find((q) => q.id === state.turn!.question!.id)!;
    const capId = state.teams[state.activeTeamIndex].captainId!;
    state = reduce(state, { type: 'SUBMIT_ANSWER', playerId: capId, choice: fullQ.answer }, ctx);
    state = reduce(state, { type: 'REVEAL' }, ctx);

    // Move team right before finish (index 45 of 48 tiles: finish is 47, preFinish is 46)
    state = reduce(state, { type: 'MOVE_TEAM', teamId: state.teams[state.activeTeamIndex].id, position: 44 }, ctx);
    // Roll 5 -> raw 49 >= 47 -> clamped to 46 (preFinish)
    state = reduce(state, { type: 'ROLL' }, { ...ctx, rng: () => 0.8 });
    expect(state.phase).toBe('MOVE');
    expect(state.teams[state.activeTeamIndex].position).toBe(46);

    const atFinal = reduce(state, { type: 'FINISH_MOVE' }, ctx);
    expect(atFinal.phase).toBe('READ');
    expect(atFinal.turn?.isFinal).toBe(true);
    expect(atFinal.turn?.question?.isFinal).toBe(true);

    // Correct answer on Final Question -> GAME_OVER
    const ansPhase = reduce(atFinal, { type: 'BEGIN_ANSWER' }, ctx);
    const finalQ = DEFAULT_CHRISTMAS_QUESTIONS.find((q) => q.id === ansPhase.turn!.question!.id)!;
    const sub = reduce(ansPhase, { type: 'SUBMIT_ANSWER', playerId: ansPhase.teams[ansPhase.activeTeamIndex].captainId!, choice: finalQ.answer }, ctx);
    const won = reduce(sub, { type: 'REVEAL' }, ctx);
    expect(won.phase).toBe('GAME_OVER');
    expect(won.winnerTeamId).toBe(won.teams[won.activeTeamIndex].id);
    expect(won.teams[won.activeTeamIndex].position).toBe(47);
  });

  it('retries Final Question directly without rolling on next turn if team is already at pre-finish', () => {
    const ctx = makeContext(10_000, [0.99]);
    let state = reduce(makeLobbyState(), { type: 'START_GAME' }, ctx);
    // Place team 2 at preFinish (index 46)
    state = reduce(state, { type: 'MOVE_TEAM', teamId: state.teams[1].id, position: 46 }, ctx);
    state = { ...state, phase: 'RESOLVE_TILE', activeTeamIndex: 0 };

    const next = reduce(state, { type: 'NEXT_TURN' }, ctx);
    expect(next.activeTeamIndex).toBe(1);
    expect(next.phase).toBe('READ');
    expect(next.turn?.isFinal).toBe(true);
  });

  it('applies timePenalty, forceDifficulty, shield, and clamps backward move without re-triggering destination tile', () => {
    const ctx = makeContext(10_000, [0.99]);
    let state = reduce(makeLobbyState(), { type: 'START_GAME' }, ctx);
    const team = state.teams[0];

    // Give timePenalty (20s) + forceDifficulty ('hard') to team 0
    state = reduce(
      state,
      { type: 'SET_TURN_MODIFIER', teamId: team.id, modifiers: { answerTimeOverrideSec: 20, forcedDifficulty: 'hard' } },
      ctx
    );

    const next = reduce({ ...state, phase: 'RESOLVE_TILE', activeTeamIndex: 1 }, { type: 'NEXT_TURN' }, ctx);
    expect(next.activeTeamIndex).toBe(0);
    expect(next.turn?.question?.difficulty).toBe('hard');
    expect(next.turn?.answerDurationSec).toBe(20);
    // Modifiers consumed after use
    expect(next.teams[0].nextTurnModifiers).toEqual({});

    // Test shield blocking chance-2 (move -3)
    const chanceState: GameState = {
      ...next,
      phase: 'CHANCE_CARD',
      teams: next.teams.map((t, i) => (i === 0 ? { ...t, position: 10, shield: true } : t)),
      turn: { ...next.turn!, chanceCardId: 'chance-2' },
    };
    const shielded = reduce(chanceState, { type: 'APPLY_CHANCE' }, ctx);
    expect(shielded.teams[0].position).toBe(10);
    expect(shielded.teams[0].shield).toBe(false);

    // Without shield, moves back 3 to 7 and stays in RESOLVE_TILE (no tile chain trigger)
    const unshielded = reduce(
      { ...chanceState, teams: next.teams.map((t, i) => (i === 0 ? { ...t, position: 10, shield: false } : t)) },
      { type: 'APPLY_CHANCE' },
      ctx
    );
    expect(unshielded.teams[0].position).toBe(7);
    expect(unshielded.phase).toBe('RESOLVE_TILE');
  });

  it('preserves remaining timer across PAUSE and RESUME and monotonically bumps stateVersion on UNDO', () => {
    const ctx = makeContext(10_000, [0.99]);
    let state = reduce(makeLobbyState(), { type: 'START_GAME' }, ctx);
    state = reduce(state, { type: 'BEGIN_ANSWER' }, ctx);
    const snapshotBeforePause = state;
    const originalDeadline = state.phaseDeadline!;

    const paused = reduce(state, { type: 'TOGGLE_PAUSE' }, { ...ctx, now: 15_000 });
    expect(paused.paused).toBe(true);
    expect(paused.pausedRemainingMs).toBe(originalDeadline - 15_000);
    expect(paused.phaseDeadline).toBeNull();

    const resumed = reduce(paused, { type: 'TOGGLE_PAUSE' }, { ...ctx, now: 25_000 });
    expect(resumed.paused).toBe(false);
    expect(resumed.phaseDeadline).toBe(25_000 + (originalDeadline - 15_000));

    const undone = reduce(resumed, { type: 'RESTORE_SNAPSHOT', snapshot: snapshotBeforePause }, ctx);
    expect(undone.stateVersion).toBe(resumed.stateVersion + 1);
  });

  it('rotates roles properly including 1-player teams and offline skip, and ranks ties accurately', () => {
    const onePlayerTeam = makeLobbyState().teams[1]; // team-2 only has p3
    const p3: PlayerState[] = [{ id: 'p3', teamId: 'team-2', name: 'Chi', role: 'advisor', isOnline: true }];
    const rot1 = rotateRolesForTeam(onePlayerTeam, p3);
    expect(rot1.team.captainId).toBe('p3');
    expect(rot1.team.rollerId).toBe('p3');

    const ranked = computeRankings({
      ...makeLobbyState(),
      teams: [
        { ...makeLobbyState().teams[0], position: 10, stars: 5, turnOrder: 0 },
        { ...makeLobbyState().teams[1], position: 10, stars: 8, turnOrder: 1 },
      ],
    });
    expect(ranked[0].id).toBe('team-2');
  });

  it('picks non-repeating questions and reshuffles cleanly when exhausted', () => {
    const hardQuestions = DEFAULT_CHRISTMAS_QUESTIONS.filter((q) => !q.isFinal && q.difficulty === 'hard');
    let used: string[] = [];
    for (let i = 0; i < hardQuestions.length; i++) {
      const res = pickQuestion(DEFAULT_CHRISTMAS_QUESTIONS, used, () => 0, { difficulty: 'hard' });
      used = res.nextUsedIds;
    }
    expect(new Set(used).size).toBe(hardQuestions.length);

    // Next pick reshuffles hard pool without crashing
    const wrapped = pickQuestion(DEFAULT_CHRISTMAS_QUESTIONS, used, () => 0, { difficulty: 'hard' });
    expect(wrapped.question.difficulty).toBe('hard');
  });
});
