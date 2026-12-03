import {
  Difficulty,
  DifficultyDefaults,
  Effect,
  EngineContext,
  GameAction,
  GamePack,
  GameSettings,
  GameState,
  PlayerState,
  PublicQuestion,
  Question,
  TeamPreset,
  TeamState,
  TurnState,
} from './types';

export const DEFAULT_DIFFICULTY_DEFAULTS: DifficultyDefaults = {
  times: { easy: 20, medium: 30, hard: 45 },
  finalTime: 60,
  points: { easy: 1, medium: 2, hard: 3 },
};

export function createDefaultSettings(boardLength: GameSettings['boardLength'] = 48): GameSettings {
  return {
    boardLength,
    diceType: 'd6',
    readDurationSec: 8,
    difficultyTimes: { ...DEFAULT_DIFFICULTY_DEFAULTS.times },
    finalDurationSec: DEFAULT_DIFFICULTY_DEFAULTS.finalTime,
    showOptionsOnPhone: false,
  };
}

export function createInitialGameState(params: {
  roomId: string;
  code: string;
  pack: GamePack;
  teamPresets: TeamPreset[];
  settings: GameSettings;
}): GameState {
  const teams: TeamState[] = params.teamPresets.map((preset, idx) => ({
    id: `team-${idx + 1}`,
    name: preset.name,
    color: preset.color,
    tokenKey: preset.tokenKey,
    slogan: preset.slogan,
    turnOrder: idx,
    position: 0,
    stars: 0,
    skipNext: false,
    shield: false,
    nextTurnModifiers: {},
    captainId: null,
    rollerId: null,
  }));

  return {
    roomId: params.roomId,
    code: params.code.toUpperCase(),
    stateVersion: 1,
    phase: 'LOBBY',
    paused: false,
    pausedRemainingMs: null,
    phaseDeadline: null,
    isLocked: false,
    settings: params.settings,
    teams,
    players: [],
    activeTeamIndex: 0,
    turn: null,
    usedQuestionIds: [],
    usedFinalIds: [],
    winnerTeamId: null,
    lastEventLog: 'Phòng mới đã tạo. Chờ người chơi tham gia.',
  };
}

export function rollDice(rng: () => number, diceType: 'd6' | 'd4' = 'd6'): number {
  const sides = diceType === 'd4' ? 4 : 6;
  return Math.floor(rng() * sides) + 1;
}

export function pickQuestion(
  questionBank: Question[],
  usedIds: string[],
  rng: () => number,
  opts: { isFinal?: boolean; difficulty?: Difficulty } = {}
): { question: Question; nextUsedIds: string[] } {
  const wantFinal = Boolean(opts.isFinal);
  let pool = questionBank.filter((q) => Boolean(q.isFinal) === wantFinal);
  if (pool.length === 0) {
    pool = questionBank;
  }
  if (opts.difficulty && !wantFinal) {
    const filtered = pool.filter((q) => q.difficulty === opts.difficulty);
    if (filtered.length > 0) {
      pool = filtered;
    }
  }

  const usedSet = new Set(usedIds);
  let available = pool.filter((q) => !usedSet.has(q.id));
  let nextUsedIds = [...usedIds];

  if (available.length === 0) {
    const poolIds = new Set(pool.map((q) => q.id));
    nextUsedIds = nextUsedIds.filter((id) => !poolIds.has(id));
    available = pool;
  }

  const picked = available[Math.floor(rng() * available.length)] ?? available[0];
  nextUsedIds.push(picked.id);
  return { question: picked, nextUsedIds };
}

export function toPublicQuestion(
  q: Question,
  settings: GameSettings,
  defaults: DifficultyDefaults,
  opts: { isFinal: boolean; timeOverrideSec?: number }
): PublicQuestion {
  const baseTime = opts.isFinal
    ? settings.finalDurationSec ?? defaults.finalTime
    : q.timeLimitSec ?? settings.difficultyTimes[q.difficulty] ?? defaults.times[q.difficulty];

  const timeLimitSec =
    typeof opts.timeOverrideSec === 'number' && opts.timeOverrideSec > 0
      ? opts.timeOverrideSec
      : baseTime;

  const points = q.points ?? defaults.points[q.difficulty];

  return {
    id: q.id,
    prompt: q.prompt,
    options: q.options,
    difficulty: q.difficulty,
    points,
    timeLimitSec,
    isFinal: opts.isFinal,
  };
}

export function rotateRolesForTeam(
  team: TeamState,
  players: PlayerState[]
): { team: TeamState; players: PlayerState[] } {
  const teamPlayers = players.filter((p) => p.teamId === team.id);
  const onlinePlayers = teamPlayers.filter((p) => p.isOnline);
  const candidates = onlinePlayers.length > 0 ? onlinePlayers : teamPlayers;

  if (candidates.length === 0) {
    return { team: { ...team, captainId: null, rollerId: null }, players };
  }

  let captainId: string;
  let rollerId: string;

  if (candidates.length === 1) {
    captainId = candidates[0].id;
    rollerId = candidates[0].id;
  } else {
    const currentIdx = candidates.findIndex((p) => p.id === team.captainId);
    const nextCapIdx = currentIdx >= 0 ? (currentIdx + 1) % candidates.length : 0;
    const nextRollIdx = (nextCapIdx + 1) % candidates.length;
    captainId = candidates[nextCapIdx].id;
    rollerId = candidates[nextRollIdx].id;
  }

  const nextPlayers = players.map((p) => {
    if (p.teamId !== team.id) return p;
    if (p.id === captainId) return { ...p, role: 'captain' as const };
    if (p.id === rollerId) return { ...p, role: 'roller' as const };
    return { ...p, role: 'advisor' as const };
  });

  return {
    team: { ...team, captainId, rollerId },
    players: nextPlayers,
  };
}

function syncAllTeamRoles(teams: TeamState[], players: PlayerState[]): { teams: TeamState[]; players: PlayerState[] } {
  let nextPlayers = [...players];
  const nextTeams = teams.map((team) => {
    const teamPlayers = nextPlayers.filter((p) => p.teamId === team.id);
    const online = teamPlayers.filter((p) => p.isOnline);
    const pool = online.length > 0 ? online : teamPlayers;

    if (pool.length === 0) {
      return { ...team, captainId: null, rollerId: null };
    }

    const capValid = team.captainId && pool.some((p) => p.id === team.captainId);
    const rollValid = team.rollerId && pool.some((p) => p.id === team.rollerId);

    if (capValid && (rollValid || pool.length === 1)) {
      const capId = team.captainId!;
      const rollId = pool.length === 1 ? capId : team.rollerId!;
      nextPlayers = nextPlayers.map((p) => {
        if (p.teamId !== team.id) return p;
        if (p.id === capId) return { ...p, role: 'captain' };
        if (p.id === rollId) return { ...p, role: 'roller' };
        return { ...p, role: 'advisor' };
      });
      return { ...team, captainId: capId, rollerId: rollId };
    }

    const rotated = rotateRolesForTeam(team, nextPlayers);
    nextPlayers = rotated.players;
    return rotated.team;
  });

  return { teams: nextTeams, players: nextPlayers };
}

export function computeRankings(state: GameState): TeamState[] {
  return [...state.teams].sort((a, b) => {
    if (b.position !== a.position) return b.position - a.position;
    if (b.stars !== a.stars) return b.stars - a.stars;
    return a.turnOrder - b.turnOrder;
  });
}

function clampEventMove(pos: number, delta: number, boardLength: number): number {
  const clampedDelta = Math.max(-6, Math.min(6, delta));
  const maxPos = Math.max(0, boardLength - 2);
  return Math.max(0, Math.min(maxPos, pos + clampedDelta));
}

function isNegativeEffect(effect: Effect): boolean {
  return (
    (effect.type === 'move' && effect.steps < 0) ||
    (effect.type === 'addPoints' && effect.points < 0) ||
    effect.type === 'skipTurn' ||
    effect.type === 'timePenalty' ||
    effect.type === 'forceDifficulty'
  );
}

function buildTurnReadState(
  state: GameState,
  teamIndex: number,
  turnNumber: number,
  ctx: EngineContext,
  opts: { isFinal: boolean; isBonus?: boolean; bonusRewardSteps?: number }
): GameState {
  const defaults = ctx.defaults ?? DEFAULT_DIFFICULTY_DEFAULTS;
  const team = state.teams[teamIndex];
  const modifiers = team.nextTurnModifiers ?? {};
  const forcedDifficulty = opts.isFinal || opts.isBonus ? undefined : modifiers.forcedDifficulty;
  const timeOverride = opts.isFinal || opts.isBonus ? undefined : modifiers.answerTimeOverrideSec;

  const { question, nextUsedIds } = pickQuestion(
    ctx.questionBank,
    opts.isFinal ? state.usedFinalIds : state.usedQuestionIds,
    ctx.rng,
    { isFinal: opts.isFinal, difficulty: forcedDifficulty }
  );

  const pubQuestion = toPublicQuestion(question, state.settings, defaults, {
    isFinal: opts.isFinal,
    timeOverrideSec: timeOverride,
  });

  // Consume one-time modifiers when normal turn starts
  const nextTeams = state.teams.map((t, idx) =>
    idx === teamIndex && !opts.isFinal && !opts.isBonus ? { ...t, nextTurnModifiers: {} } : t
  );

  const turn: TurnState = {
    turnNumber,
    teamId: team.id,
    question: pubQuestion,
    isFinal: opts.isFinal,
    isBonus: Boolean(opts.isBonus),
    bonusRewardSteps: opts.bonusRewardSteps ?? 0,
    answerDurationSec: pubQuestion.timeLimitSec,
    selectedAnswer: null,
    selectedByPlayerId: null,
    isCorrect: null,
    correctAnswerIndex: null,
    explanation: null,
    source: null,
    diceResult: null,
    fromPosition: team.position,
    toPosition: null,
    chanceCardId: null,
    awaitingSwapTarget: false,
    challengeId: null,
    roomEventId: null,
    roomEventAnswers: [],
    extraTurnGranted: false,
    eventMessage: forcedDifficulty
      ? `${team.name} dính hiệu ứng: Câu hỏi Khó!`
      : timeOverride
      ? `${team.name} dính giới hạn thời gian: ${timeOverride}s!`
      : opts.isFinal
      ? `${team.name} bước vào CÂU CHUNG KẾT!`
      : null,
  };

  return {
    ...state,
    stateVersion: state.stateVersion + 1,
    phase: 'READ',
    paused: false,
    pausedRemainingMs: null,
    phaseDeadline: ctx.now + state.settings.readDurationSec * 1000,
    teams: nextTeams,
    activeTeamIndex: teamIndex,
    turn,
    usedQuestionIds: opts.isFinal ? state.usedQuestionIds : nextUsedIds,
    usedFinalIds: opts.isFinal ? nextUsedIds : state.usedFinalIds,
    lastEventLog: turn.eventMessage ?? `${team.name} chuẩn bị trả lời câu hỏi.`,
  };
}

function advanceToNextTurn(state: GameState, ctx: EngineContext): GameState {
  const totalTeams = state.teams.length;
  if (totalTeams === 0) return state;

  const extraTurn = Boolean(state.turn?.extraTurnGranted);
  let nextIndex = state.activeTeamIndex;
  const nextTeams = state.teams.map((t) => ({ ...t }));
  const skippedLogs: string[] = [];

  if (!extraTurn) {
    for (let step = 1; step <= totalTeams; step++) {
      const candidateIdx = (state.activeTeamIndex + step) % totalTeams;
      if (nextTeams[candidateIdx].skipNext) {
        nextTeams[candidateIdx].skipNext = false;
        skippedLogs.push(`${nextTeams[candidateIdx].name} mất lượt.`);
      } else {
        nextIndex = candidateIdx;
        break;
      }
    }
  }

  // Rotate roles for the active team taking this turn
  const rotated = rotateRolesForTeam(nextTeams[nextIndex], state.players);
  nextTeams[nextIndex] = rotated.team;

  const nextTurnNumber = (state.turn?.turnNumber ?? 0) + 1;
  const preFinishPos = Math.max(0, ctx.pack.board.length - 2);
  const isFinal = nextTeams[nextIndex].position >= preFinishPos;

  const intermediateState: GameState = {
    ...state,
    teams: nextTeams,
    players: rotated.players,
  };

  const nextState = buildTurnReadState(intermediateState, nextIndex, nextTurnNumber, ctx, { isFinal });
  if (skippedLogs.length > 0) {
    nextState.lastEventLog = `${skippedLogs.join(' ')} ${nextState.lastEventLog ?? ''}`.trim();
  }
  return nextState;
}

export function reduce(state: GameState, action: GameAction, ctx: EngineContext): GameState {
  const defaults = ctx.defaults ?? DEFAULT_DIFFICULTY_DEFAULTS;
  const boardLength = ctx.pack.board.length;
  const preFinishPos = Math.max(0, boardLength - 2);

  switch (action.type) {
    case 'RESTORE_SNAPSHOT': {
      return {
        ...action.snapshot,
        stateVersion: state.stateVersion + 1,
        lastEventLog: 'Host đã hoàn tác 1 bước.',
      };
    }

    case 'SYNC_PLAYERS': {
      const synced = syncAllTeamRoles(state.teams, action.players);
      return {
        ...state,
        stateVersion: state.stateVersion + 1,
        teams: synced.teams,
        players: synced.players,
      };
    }

    case 'TOGGLE_LOCK': {
      const isLocked = typeof action.locked === 'boolean' ? action.locked : !state.isLocked;
      return {
        ...state,
        stateVersion: state.stateVersion + 1,
        isLocked,
        lastEventLog: isLocked ? 'Host đã khóa phòng.' : 'Host đã mở lại phòng.',
      };
    }

    case 'TOGGLE_PAUSE': {
      if (state.phase === 'LOBBY' || state.phase === 'GAME_OVER') return state;
      if (!state.paused) {
        const remaining = state.phaseDeadline !== null ? Math.max(0, state.phaseDeadline - ctx.now) : null;
        return {
          ...state,
          stateVersion: state.stateVersion + 1,
          paused: true,
          pausedRemainingMs: remaining,
          phaseDeadline: null,
          lastEventLog: 'Trò chơi tạm dừng.',
        };
      } else {
        const nextDeadline = state.pausedRemainingMs !== null ? ctx.now + state.pausedRemainingMs : null;
        return {
          ...state,
          stateVersion: state.stateVersion + 1,
          paused: false,
          pausedRemainingMs: null,
          phaseDeadline: nextDeadline,
          lastEventLog: 'Tiếp tục trò chơi.',
        };
      }
    }

    case 'START_GAME': {
      if (state.phase !== 'LOBBY' || state.teams.length < 2) return state;
      // Shuffle team order using ctx.rng
      const shuffled = [...state.teams];
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(ctx.rng() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      const orderedTeams = shuffled.map((t, idx) => ({ ...t, turnOrder: idx }));
      const synced = syncAllTeamRoles(orderedTeams, state.players);
      const base: GameState = {
        ...state,
        teams: synced.teams,
        players: synced.players,
        activeTeamIndex: 0,
      };
      return buildTurnReadState(base, 0, 1, ctx, { isFinal: false });
    }

    case 'BEGIN_TURN': {
      if (state.phase !== 'TURN_START') return state;
      const team = state.teams[state.activeTeamIndex];
      const isFinal = team.position >= preFinishPos;
      return buildTurnReadState(state, state.activeTeamIndex, (state.turn?.turnNumber ?? 0) + 1, ctx, { isFinal });
    }

    case 'BEGIN_ANSWER': {
      if (state.phase !== 'READ' || !state.turn?.question) return state;
      return {
        ...state,
        stateVersion: state.stateVersion + 1,
        phase: 'ANSWER',
        phaseDeadline: ctx.now + state.turn.answerDurationSec * 1000,
        lastEventLog: 'Bắt đầu thảo luận & trả lời!',
      };
    }

    case 'SUBMIT_ANSWER': {
      if (state.paused) return state;
      if (action.choice < 0 || action.choice > 3) return state;

      // Room Event Quiz Race: all teams' captains can submit once
      if (state.phase === 'ROOM_EVENT' && state.turn?.roomEventId && state.turn.question) {
        const player = state.players.find((p) => p.id === action.playerId);
        if (!player || !player.teamId) return state;
        const team = state.teams.find((t) => t.id === player.teamId);
        if (!team || team.captainId !== player.id) return state;
        if (state.turn.roomEventAnswers.some((a) => a.teamId === team.id)) return state;

        const nextAnswers = [
          ...state.turn.roomEventAnswers,
          {
            teamId: team.id,
            playerId: player.id,
            choice: action.choice,
            receivedAt: action.receivedAt ?? ctx.now,
          },
        ];

        return {
          ...state,
          stateVersion: state.stateVersion + 1,
          turn: { ...state.turn, roomEventAnswers: nextAnswers },
        };
      }

      if (state.phase !== 'ANSWER' || !state.turn) return state;
      if (state.turn.selectedAnswer !== null) return state;

      const activeTeam = state.teams[state.activeTeamIndex];
      const player = state.players.find((p) => p.id === action.playerId);
      if (!player || player.teamId !== activeTeam.id || activeTeam.captainId !== player.id) {
        return state;
      }

      return {
        ...state,
        stateVersion: state.stateVersion + 1,
        turn: {
          ...state.turn,
          selectedAnswer: action.choice,
          selectedByPlayerId: player.id,
        },
        lastEventLog: `${activeTeam.name} đã khóa đáp án.`,
      };
    }

    case 'TIME_EXPIRED': {
      if (state.paused) return state;
      if (state.phase === 'READ') {
        return reduce(state, { type: 'BEGIN_ANSWER' }, ctx);
      }
      if (state.phase === 'ANSWER') {
        return reduce(state, { type: 'REVEAL' }, ctx);
      }
      return state;
    }

    case 'REVEAL': {
      if (state.phase !== 'ANSWER' && state.phase !== 'READ') return state;
      if (!state.turn?.question) return state;

      const fullQuestion = ctx.questionBank.find((q) => q.id === state.turn!.question!.id);
      if (!fullQuestion) return state;

      const isCorrect = state.turn.selectedAnswer !== null && state.turn.selectedAnswer === fullQuestion.answer;
      const activeTeam = state.teams[state.activeTeamIndex];

      let nextTeams = state.teams;
      let nextPhase: GameState['phase'] = 'REVEAL';
      let winnerTeamId = state.winnerTeamId;
      let log = `${activeTeam.name} trả lời ${isCorrect ? 'ĐÚNG' : 'SAI'}!`;

      if (isCorrect) {
        const gainedStars = state.turn.question.points;
        nextTeams = state.teams.map((t, idx) => {
          if (idx !== state.activeTeamIndex) return t;
          let nextPos = t.position;
          if (state.turn?.isBonus) {
            nextPos = clampEventMove(t.position, state.turn.bonusRewardSteps, boardLength);
          }
          return { ...t, stars: t.stars + gainedStars, position: nextPos };
        });

        if (state.turn.isFinal) {
          nextPhase = 'GAME_OVER';
          winnerTeamId = activeTeam.id;
          nextTeams = nextTeams.map((t, idx) =>
            idx === state.activeTeamIndex ? { ...t, position: boardLength - 1 } : t
          );
          log = `CHÚC MỪNG! ${activeTeam.name} đã trả lời đúng Câu chung kết và về đích!`;
        } else if (state.turn.isBonus) {
          log = `${activeTeam.name} đúng câu thưởng: tiến ${state.turn.bonusRewardSteps} ô và +${gainedStars} ⭐!`;
        }
      }

      return {
        ...state,
        stateVersion: state.stateVersion + 1,
        phase: nextPhase,
        phaseDeadline: null,
        teams: nextTeams,
        winnerTeamId,
        turn: {
          ...state.turn,
          isCorrect,
          correctAnswerIndex: fullQuestion.answer,
          explanation: fullQuestion.explanation ?? null,
          source: fullQuestion.source,
        },
        lastEventLog: log,
      };
    }

    case 'ROLL': {
      if (state.phase !== 'REVEAL' && state.phase !== 'ROLL') return state;
      if (!state.turn || !state.turn.isCorrect || state.turn.isFinal || state.turn.isBonus) return state;

      const activeTeam = state.teams[state.activeTeamIndex];
      if (action.playerId && activeTeam.rollerId && action.playerId !== activeTeam.rollerId) {
        return state;
      }

      const dice = rollDice(ctx.rng, state.settings.diceType);
      const hardBonus = state.turn.question?.difficulty === 'hard' ? 1 : 0;
      const rawTarget = activeTeam.position + dice + hardBonus;
      const reachedFinish = rawTarget >= boardLength - 1;
      const toPosition = reachedFinish ? preFinishPos : rawTarget;

      const nextTeams = state.teams.map((t, idx) =>
        idx === state.activeTeamIndex ? { ...t, position: toPosition } : t
      );

      return {
        ...state,
        stateVersion: state.stateVersion + 1,
        phase: 'MOVE',
        phaseDeadline: null,
        teams: nextTeams,
        turn: {
          ...state.turn,
          diceResult: dice,
          fromPosition: activeTeam.position,
          toPosition,
          eventMessage: reachedFinish
            ? `${activeTeam.name} tung được ${dice} và chạm ĐÍCH! Chuẩn bị Câu chung kết!`
            : hardBonus > 0
            ? `${activeTeam.name} tung ${dice} (+1 ô câu khó) → tiến đến ô ${toPosition + 1}`
            : `${activeTeam.name} tung được ${dice} → tiến đến ô ${toPosition + 1}`,
        },
        lastEventLog: `${activeTeam.name} tung được ${dice}.`,
      };
    }

    case 'FINISH_MOVE': {
      if (state.phase !== 'MOVE' || !state.turn) return state;
      const activeTeam = state.teams[state.activeTeamIndex];
      const landedPos = activeTeam.position;
      const tile = ctx.pack.board[landedPos];

      // Nếu chạm hoặc vượt đích trong lượt tung xúc xắc -> vào ngay Câu chung kết
      if (landedPos >= preFinishPos && (state.turn.fromPosition ?? 0) < preFinishPos) {
        return buildTurnReadState(state, state.activeTeamIndex, state.turn.turnNumber, ctx, { isFinal: true });
      }

      if (!tile) return advanceToNextTurn(state, ctx);

      if (tile.type === 'points' || tile.type === 'rest') {
        const stars = tile.value ?? (tile.type === 'rest' ? 1 : 0);
        const nextTeams = state.teams.map((t, idx) =>
          idx === state.activeTeamIndex ? { ...t, stars: t.stars + stars } : t
        );
        return {
          ...state,
          stateVersion: state.stateVersion + 1,
          phase: 'RESOLVE_TILE',
          teams: nextTeams,
          turn: {
            ...state.turn,
            eventMessage: `${tile.name}: +${stars} ⭐`,
          },
          lastEventLog: `${activeTeam.name} đáp xuống ${tile.name} (+${stars} ⭐).`,
        };
      }

      if (tile.type === 'chance') {
        const card = ctx.pack.chanceCards[Math.floor(ctx.rng() * ctx.pack.chanceCards.length)];
        return {
          ...state,
          stateVersion: state.stateVersion + 1,
          phase: 'CHANCE_CARD',
          turn: {
            ...state.turn,
            chanceCardId: card.id,
            eventMessage: `${card.title}: ${card.description}`,
          },
          lastEventLog: `${activeTeam.name} rút thẻ Cơ hội: ${card.title}.`,
        };
      }

      if (tile.type === 'challenge') {
        const chal = ctx.pack.challenges[Math.floor(ctx.rng() * ctx.pack.challenges.length)];
        return {
          ...state,
          stateVersion: state.stateVersion + 1,
          phase: 'CHALLENGE',
          phaseDeadline: ctx.now + chal.durationSec * 1000,
          turn: {
            ...state.turn,
            challengeId: chal.id,
            eventMessage: `${chal.title} (${chal.rewardText})`,
          },
          lastEventLog: `${activeTeam.name} gặp thử thách: ${chal.title}.`,
        };
      }

      if (tile.type === 'room_event') {
        const ev = ctx.pack.roomEvents[Math.floor(ctx.rng() * ctx.pack.roomEvents.length)];
        if (ev.mode === 'quiz_race') {
          const { question, nextUsedIds } = pickQuestion(ctx.questionBank, state.usedQuestionIds, ctx.rng);
          const pubQ = toPublicQuestion(question, state.settings, defaults, { isFinal: false });
          return {
            ...state,
            stateVersion: state.stateVersion + 1,
            phase: 'ROOM_EVENT',
            phaseDeadline: ctx.now + pubQ.timeLimitSec * 1000,
            usedQuestionIds: nextUsedIds,
            turn: {
              ...state.turn,
              roomEventId: ev.id,
              question: pubQ,
              roomEventAnswers: [],
              eventMessage: `${ev.title}: ${ev.description}`,
            },
            lastEventLog: `Sự kiện cả phòng: ${ev.title}!`,
          };
        }

        return {
          ...state,
          stateVersion: state.stateVersion + 1,
          phase: 'ROOM_EVENT',
          phaseDeadline: null,
          turn: {
            ...state.turn,
            roomEventId: ev.id,
            question: null,
            roomEventAnswers: [],
            eventMessage: `${ev.title}: ${ev.description}`,
          },
          lastEventLog: `Sự kiện cả phòng: ${ev.title}!`,
        };
      }

      return advanceToNextTurn(state, ctx);
    }

    case 'APPLY_CHANCE': {
      if (state.phase !== 'CHANCE_CARD' || !state.turn?.chanceCardId) return state;
      const card = ctx.pack.chanceCards.find((c) => c.id === state.turn!.chanceCardId);
      if (!card) return advanceToNextTurn(state, ctx);

      let nextTeam = {
        ...state.teams[state.activeTeamIndex],
        nextTurnModifiers: { ...state.teams[state.activeTeamIndex].nextTurnModifiers },
      };
      let extraTurnGranted = state.turn.extraTurnGranted;
      let awaitingSwapTarget = false;
      let askBonusSteps: number | null = null;
      const logs: string[] = [];

      for (const eff of card.effects) {
        if (isNegativeEffect(eff) && nextTeam.shield) {
          nextTeam.shield = false;
          logs.push('Khiên bảo vệ đã chặn 1 hiệu ứng xấu!');
          continue;
        }

        switch (eff.type) {
          case 'move': {
            nextTeam.position = clampEventMove(nextTeam.position, eff.steps, boardLength);
            logs.push(eff.steps >= 0 ? `Tiến ${Math.min(6, eff.steps)} ô` : `Lùi ${Math.min(6, Math.abs(eff.steps))} ô`);
            break;
          }
          case 'moveTo': {
            nextTeam.position = Math.max(0, Math.min(preFinishPos, eff.tileIndex));
            logs.push(`Chuyển đến ô ${nextTeam.position + 1}`);
            break;
          }
          case 'addPoints': {
            nextTeam.stars = Math.max(0, nextTeam.stars + eff.points);
            logs.push(eff.points >= 0 ? `+${eff.points} ⭐` : `${eff.points} ⭐`);
            break;
          }
          case 'skipTurn': {
            nextTeam.skipNext = true;
            logs.push('Mất lượt kế tiếp');
            break;
          }
          case 'extraTurn': {
            extraTurnGranted = true;
            logs.push('Được thêm 1 lượt');
            break;
          }
          case 'shield': {
            nextTeam.shield = true;
            logs.push('Nhận 1 khiên bảo vệ');
            break;
          }
          case 'timePenalty': {
            nextTeam.nextTurnModifiers.answerTimeOverrideSec = eff.seconds;
            logs.push(`Câu tiếp theo giới hạn ${eff.seconds}s`);
            break;
          }
          case 'forceDifficulty': {
            nextTeam.nextTurnModifiers.forcedDifficulty = eff.difficulty;
            logs.push(`Lượt sau bắt buộc câu ${eff.difficulty}`);
            break;
          }
          case 'swapPosition': {
            if (state.teams.length >= 2) {
              awaitingSwapTarget = true;
              logs.push('Chọn 1 đoàn để hoán đổi vị trí');
            }
            break;
          }
          case 'askBonusQuestion': {
            askBonusSteps = eff.rewardSteps;
            logs.push(`Mở câu hỏi thưởng (+${eff.rewardSteps} ô)`);
            break;
          }
          case 'extraRoll': {
            logs.push('Tung xúc xắc thêm lần nữa');
            break;
          }
        }
      }

      const nextTeams = state.teams.map((t, idx) => (idx === state.activeTeamIndex ? nextTeam : t));
      const updatedState: GameState = {
        ...state,
        stateVersion: state.stateVersion + 1,
        teams: nextTeams,
        turn: {
          ...state.turn,
          extraTurnGranted,
          awaitingSwapTarget,
          eventMessage: `${card.title}: ${logs.join(', ')}`,
        },
        lastEventLog: `${nextTeam.name} áp dụng "${card.title}": ${logs.join(', ')}.`,
      };

      if (card.effects.some((e) => e.type === 'extraRoll')) {
        return {
          ...updatedState,
          phase: 'ROLL',
          turn: { ...updatedState.turn!, isCorrect: true, isBonus: false, isFinal: false },
        };
      }

      if (askBonusSteps !== null) {
        return buildTurnReadState(updatedState, state.activeTeamIndex, state.turn.turnNumber, ctx, {
          isFinal: false,
          isBonus: true,
          bonusRewardSteps: askBonusSteps,
        });
      }

      if (awaitingSwapTarget) {
        return updatedState;
      }

      return { ...updatedState, phase: 'RESOLVE_TILE' };
    }

    case 'SELECT_TARGET': {
      if (state.phase !== 'CHANCE_CARD' || !state.turn?.awaitingSwapTarget) return state;
      const activeTeam = state.teams[state.activeTeamIndex];
      if (action.targetTeamId === activeTeam.id) return state;
      const targetTeam = state.teams.find((t) => t.id === action.targetTeamId);
      if (!targetTeam) return state;

      const nextTeams = state.teams.map((t) => {
        if (t.id === activeTeam.id) return { ...t, position: targetTeam.position };
        if (t.id === targetTeam.id) return { ...t, position: activeTeam.position };
        return t;
      });

      return {
        ...state,
        stateVersion: state.stateVersion + 1,
        phase: 'RESOLVE_TILE',
        teams: nextTeams,
        turn: {
          ...state.turn,
          awaitingSwapTarget: false,
          eventMessage: `${activeTeam.name} đã đổi vị trí với ${targetTeam.name}!`,
        },
        lastEventLog: `${activeTeam.name} đổi vị trí với ${targetTeam.name}.`,
      };
    }

    case 'JUDGE_CHALLENGE': {
      if (state.phase !== 'CHALLENGE' || !state.turn?.challengeId) return state;
      const chal = ctx.pack.challenges.find((c) => c.id === state.turn!.challengeId);
      if (!chal) return advanceToNextTurn(state, ctx);

      const activeTeam = state.teams[state.activeTeamIndex];
      const rewardAmount =
        typeof action.customValue === 'number' && action.customValue >= 0
          ? Math.min(chal.variableMax ?? chal.rewardValue, action.customValue)
          : chal.rewardValue;

      let nextTeams = state.teams;
      let msg = `${activeTeam.name} chưa đạt thử thách (không bị phạt).`;

      if (action.passed) {
        nextTeams = state.teams.map((t, idx) => {
          if (idx !== state.activeTeamIndex) return t;
          if (chal.rewardType === 'points') {
            return { ...t, stars: t.stars + rewardAmount };
          }
          return { ...t, position: clampEventMove(t.position, rewardAmount, boardLength) };
        });
        msg =
          chal.rewardType === 'points'
            ? `${activeTeam.name} ĐẠT thử thách: +${rewardAmount} ⭐!`
            : `${activeTeam.name} ĐẠT thử thách: tiến ${Math.min(6, rewardAmount)} ô!`;
      }

      return {
        ...state,
        stateVersion: state.stateVersion + 1,
        phase: 'RESOLVE_TILE',
        phaseDeadline: null,
        teams: nextTeams,
        turn: {
          ...state.turn,
          eventMessage: msg,
        },
        lastEventLog: msg,
      };
    }

    case 'RESOLVE_ROOM_EVENT': {
      if (state.phase !== 'ROOM_EVENT' || !state.turn?.roomEventId) return state;
      const ev = ctx.pack.roomEvents.find((r) => r.id === state.turn!.roomEventId);
      if (!ev) return advanceToNextTurn(state, ctx);

      let nextTeams = state.teams;
      let msg = `${ev.title} kết thúc!`;
      let extraTurnUpdate: Partial<TurnState> = {};

      if (ev.mode === 'quiz_race' && state.turn.question) {
        const fullQ = ctx.questionBank.find((q) => q.id === state.turn!.question!.id);
        const correctIdx = fullQ?.answer ?? -1;
        const sortedCorrect = [...state.turn.roomEventAnswers]
          .filter((a) => a.choice === correctIdx)
          .sort((a, b) => a.receivedAt - b.receivedAt);

        const fastestTeamId = sortedCorrect[0]?.teamId ?? null;
        const correctTeamIds = new Set(sortedCorrect.map((a) => a.teamId));

        nextTeams = state.teams.map((t) => {
          if (t.id === fastestTeamId) return { ...t, stars: t.stars + (ev.rewardFastestPoints ?? 3) };
          if (correctTeamIds.has(t.id)) return { ...t, stars: t.stars + (ev.rewardAllPoints ?? 1) };
          return t;
        });

        const fastestName = state.teams.find((t) => t.id === fastestTeamId)?.name;
        msg = fastestName
          ? `Đáp án đúng: ${String.fromCharCode(65 + correctIdx)}. Nhanh nhất: ${fastestName} (+${ev.rewardFastestPoints ?? 3} ⭐)!`
          : `Đáp án đúng: ${String.fromCharCode(65 + correctIdx)}. Chưa có đoàn nào trả lời đúng!`;
        extraTurnUpdate = {
          correctAnswerIndex: correctIdx,
          source: fullQ?.source ?? null,
          explanation: fullQ?.explanation ?? null,
        };
      } else if (action.passed !== false) {
        const triggerId = state.teams[state.activeTeamIndex].id;
        nextTeams = state.teams.map((t) => {
          const bonus = t.id === triggerId ? ev.rewardTriggerPoints ?? 1 : ev.rewardAllPoints ?? 1;
          return { ...t, stars: t.stars + bonus };
        });
        msg = `Cả phòng hoàn thành ${ev.title}! Mọi đoàn đều được cộng ⭐.`;
      }

      return {
        ...state,
        stateVersion: state.stateVersion + 1,
        phase: 'RESOLVE_TILE',
        phaseDeadline: null,
        teams: nextTeams,
        turn: {
          ...state.turn,
          ...extraTurnUpdate,
          eventMessage: msg,
        },
        lastEventLog: msg,
      };
    }

    case 'NEXT_TURN': {
      if (
        state.phase !== 'REVEAL' &&
        state.phase !== 'RESOLVE_TILE' &&
        state.phase !== 'CHANCE_CARD' &&
        state.phase !== 'CHALLENGE' &&
        state.phase !== 'ROOM_EVENT'
      ) {
        return state;
      }
      return advanceToNextTurn(state, ctx);
    }

    case 'ADJUST_POINTS': {
      const nextTeams = state.teams.map((t) =>
        t.id === action.teamId ? { ...t, stars: Math.max(0, t.stars + action.delta) } : t
      );
      return {
        ...state,
        stateVersion: state.stateVersion + 1,
        teams: nextTeams,
        lastEventLog: `Host chỉnh ${action.delta >= 0 ? `+${action.delta}` : action.delta} ⭐.`,
      };
    }

    case 'MOVE_TEAM': {
      const clampedPos = Math.max(0, Math.min(boardLength - 1, action.position));
      const nextTeams = state.teams.map((t) =>
        t.id === action.teamId ? { ...t, position: clampedPos } : t
      );
      return {
        ...state,
        stateVersion: state.stateVersion + 1,
        teams: nextTeams,
        lastEventLog: `Host di chuyển token đến ô ${clampedPos + 1}.`,
      };
    }

    case 'SET_TURN_MODIFIER': {
      const nextTeams = state.teams.map((t) =>
        t.id === action.teamId ? { ...t, nextTurnModifiers: { ...action.modifiers } } : t
      );
      return {
        ...state,
        stateVersion: state.stateVersion + 1,
        teams: nextTeams,
        lastEventLog: `Host đã cập nhật hiệu ứng lượt kế tiếp.`,
      };
    }

    case 'ADJUST_TIMER': {
      if (state.phaseDeadline === null) return state;
      const nextDeadline = Math.max(ctx.now + 3000, state.phaseDeadline + action.deltaSec * 1000);
      return {
        ...state,
        stateVersion: state.stateVersion + 1,
        phaseDeadline: nextDeadline,
        lastEventLog: `Host chỉnh thời gian ${action.deltaSec >= 0 ? `+${action.deltaSec}` : action.deltaSec}s.`,
      };
    }

    case 'SKIP_QUESTION': {
      if (!state.turn || (state.phase !== 'READ' && state.phase !== 'ANSWER')) return state;
      return buildTurnReadState(state, state.activeTeamIndex, state.turn.turnNumber, ctx, {
        isFinal: state.turn.isFinal,
        isBonus: state.turn.isBonus,
        bonusRewardSteps: state.turn.bonusRewardSteps,
      });
    }

    case 'SET_CAPTAIN': {
      const team = state.teams.find((t) => t.id === action.teamId);
      const player = state.players.find((p) => p.id === action.playerId && p.teamId === action.teamId);
      if (!team || !player) return state;

      const nextTeams = state.teams.map((t) =>
        t.id === action.teamId
          ? { ...t, captainId: player.id, rollerId: t.rollerId === player.id ? t.rollerId : t.rollerId }
          : t
      );
      const nextPlayers = state.players.map((p) => {
        if (p.teamId !== action.teamId) return p;
        if (p.id === player.id) return { ...p, role: 'captain' as const };
        if (p.role === 'captain') return { ...p, role: 'advisor' as const };
        return p;
      });

      return {
        ...state,
        stateVersion: state.stateVersion + 1,
        teams: nextTeams,
        players: nextPlayers,
        lastEventLog: `Host đổi Captain ${team.name} sang ${player.name}.`,
      };
    }

    default:
      return state;
  }
}
