import { assertUniqueAvatars, avatarSrc, cleanTeamName } from './engine/teams';
import { DIFFICULTY } from './rules';
import { GamePack, GameSettings, GameState, TeamNumber, TeamState } from './types';

export function defaultSettings(): GameSettings {
  return {
    boardLength: 48,
    diceType: 'd6',
    timeLimitMin: null,
    showOptionsOnPhone: false,
    difficultyTimes: { easy: DIFFICULTY.easy.sec, medium: DIFFICULTY.medium.sec, hard: DIFFICULTY.hard.sec },
  };
}

/** Lobby state for a new room. Teams come from the pack presets in order; `teams` overrides name/avatar per slot. */
export function createInitialState(args: {
  roomId: string;
  code: string;
  pack: GamePack;
  settings: GameSettings;
  teamCount: number;
  teams?: Array<{ name: string; avatarKey: string }>;
}): GameState {
  const teams: TeamState[] = args.pack.teamPresets.slice(0, args.teamCount).map((preset, i) => {
    const custom = args.teams?.[i];
    const key = custom?.avatarKey ?? preset.tokenKey;
    return {
      id: `team-${i + 1}`,
      name: custom ? cleanTeamName(custom.name) : preset.name,
      color: (i + 1) as TeamNumber,
      tokenKey: key,
      avatar: avatarSrc(args.pack, key),
      slogan: preset.slogan ?? '',
      turnOrder: i,
      position: 0,
      stars: 0,
      correctCount: 0,
      skipNext: false,
      shield: false,
      extraTurnRound: null,
      nextTurnModifiers: {},
      captainId: null,
      rollerId: null,
    };
  });
  // Checked on the final set so the host can swap avatars between teams in one go.
  assertUniqueAvatars(teams);

  return {
    roomId: args.roomId,
    code: args.code,
    stateVersion: 1,
    phase: 'LOBBY',
    paused: false,
    pausedRemainingMs: null,
    pausedAt: null,
    phaseDeadline: null,
    isLocked: false,
    settings: args.settings,
    teams,
    players: [],
    activeTeamIndex: 0,
    roundNumber: 1,
    finalRound: false,
    turn: null,
    usedQuestionIds: [],
    usedFinalIds: [],
    winnerTeamId: null,
    lastEventLog: null,
    gameStartedAt: null,
  };
}
