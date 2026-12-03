export type Difficulty = 'easy' | 'medium' | 'hard';
export type StyleVariant = 'pixel' | 'cozy' | 'classic';
export type TokenKey = 'shepherd' | 'magi' | 'angel' | 'travelers' | 'simeon' | 'anna';
export type DiceType = 'd6' | 'd4';
export type BoardLength = 24 | 36 | 48 | 60;

export type GamePhase =
  | 'LOBBY'
  | 'TURN_START'
  | 'READ'
  | 'ANSWER'
  | 'REVEAL'
  | 'ROLL'
  | 'MOVE'
  | 'RESOLVE_TILE'
  | 'CHANCE_CARD'
  | 'CHALLENGE'
  | 'ROOM_EVENT'
  | 'GAME_OVER';

export type PlayerRole = 'captain' | 'roller' | 'advisor';

export type TileType = 'start' | 'points' | 'chance' | 'challenge' | 'room_event' | 'rest' | 'finish';

export interface Tile {
  index: number;
  type: TileType;
  name: string;
  region: string;
  regionColor: string;
  value?: number;
}

export type Effect =
  | { type: 'move'; steps: number }
  | { type: 'addPoints'; points: number }
  | { type: 'skipTurn' }
  | { type: 'extraTurn' }
  | { type: 'extraRoll' }
  | { type: 'swapPosition' }
  | { type: 'moveTo'; tileIndex: number }
  | { type: 'timePenalty'; seconds: number }
  | { type: 'forceDifficulty'; difficulty: Difficulty }
  | { type: 'shield' }
  | { type: 'askBonusQuestion'; rewardSteps: number };

export interface ChanceCard {
  id: string;
  title: string;
  description: string;
  effects: Effect[];
}

export interface Challenge {
  id: string;
  title: string;
  kind: string;
  instruction: string;
  durationSec: number;
  rewardText: string;
  rewardType: 'points' | 'move';
  rewardValue: number;
  variableMax?: number;
}

export interface RoomEvent {
  id: string;
  title: string;
  description: string;
  mode: 'coop' | 'quiz_race';
  rewardAllPoints?: number;
  rewardTriggerPoints?: number;
  rewardFastestPoints?: number;
}

export interface Question {
  id: string;
  type: 'multiple_choice';
  prompt: string;
  options: [string, string, string, string];
  answer: number;
  difficulty: Difficulty;
  points?: number;
  timeLimitSec?: number;
  source: string;
  explanation?: string;
  tags?: string[];
  isFinal?: boolean;
}

export interface PublicQuestion {
  id: string;
  prompt: string;
  options: [string, string, string, string];
  difficulty: Difficulty;
  points: number;
  timeLimitSec: number;
  isFinal: boolean;
}

export interface ThemeConfig {
  styleVariant: StyleVariant;
  colors: {
    bgCanvas: string;
    bgSurface: string;
    bgCard: string;
    accent: string;
    accentSecondary: string;
    textPrimary: string;
    textMuted: string;
  };
  effectsEnabled: boolean;
  soundEnabled: boolean;
}

export interface TeamPreset {
  name: string;
  color: string;
  tokenKey: TokenKey;
  slogan: string;
}

export interface GamePack {
  schemaVersion: number;
  id: string;
  name: string;
  description: string;
  theme: ThemeConfig;
  labels: {
    team: string;
    chance: string;
    challenge: string;
    roomEvent: string;
    points: string;
  };
  board: Tile[];
  chanceCards: ChanceCard[];
  challenges: Challenge[];
  roomEvents: RoomEvent[];
  teamPresets: TeamPreset[];
}

export interface NextTurnModifiers {
  answerTimeOverrideSec?: number;
  forcedDifficulty?: Difficulty;
}

export interface TeamState {
  id: string;
  name: string;
  color: string;
  tokenKey: TokenKey;
  slogan: string;
  turnOrder: number;
  position: number;
  stars: number;
  skipNext: boolean;
  shield: boolean;
  nextTurnModifiers: NextTurnModifiers;
  captainId: string | null;
  rollerId: string | null;
}

export interface PlayerState {
  id: string;
  teamId: string | null;
  name: string;
  role: PlayerRole;
  isOnline: boolean;
}

export interface RoomEventAnswer {
  teamId: string;
  playerId: string;
  choice: number;
  receivedAt: number;
}

export interface TurnState {
  turnNumber: number;
  teamId: string;
  question: PublicQuestion | null;
  isFinal: boolean;
  isBonus: boolean;
  bonusRewardSteps: number;
  answerDurationSec: number;
  selectedAnswer: number | null;
  selectedByPlayerId: string | null;
  isCorrect: boolean | null;
  correctAnswerIndex: number | null;
  explanation: string | null;
  source: string | null;
  diceResult: number | null;
  fromPosition: number | null;
  toPosition: number | null;
  chanceCardId: string | null;
  awaitingSwapTarget: boolean;
  challengeId: string | null;
  roomEventId: string | null;
  roomEventAnswers: RoomEventAnswer[];
  extraTurnGranted: boolean;
  eventMessage: string | null;
}

export interface GameSettings {
  boardLength: BoardLength;
  diceType: DiceType;
  readDurationSec: number;
  difficultyTimes: Record<Difficulty, number>;
  finalDurationSec: number;
  showOptionsOnPhone: boolean;
}

export interface GameState {
  roomId: string;
  code: string;
  stateVersion: number;
  phase: GamePhase;
  paused: boolean;
  pausedRemainingMs: number | null;
  phaseDeadline: number | null;
  isLocked: boolean;
  settings: GameSettings;
  teams: TeamState[];
  players: PlayerState[];
  activeTeamIndex: number;
  turn: TurnState | null;
  usedQuestionIds: string[];
  usedFinalIds: string[];
  winnerTeamId: string | null;
  lastEventLog: string | null;
}

export interface DifficultyDefaults {
  times: Record<Difficulty, number>;
  finalTime: number;
  points: Record<Difficulty, number>;
}

export interface EngineContext {
  pack: GamePack;
  questionBank: Question[];
  now: number;
  rng: () => number;
  defaults?: DifficultyDefaults;
}

export type GameAction =
  | { type: 'START_GAME' }
  | { type: 'BEGIN_TURN' }
  | { type: 'BEGIN_ANSWER' }
  | { type: 'SUBMIT_ANSWER'; playerId: string; choice: number; receivedAt?: number }
  | { type: 'TIME_EXPIRED' }
  | { type: 'REVEAL' }
  | { type: 'ROLL'; playerId?: string }
  | { type: 'FINISH_MOVE' }
  | { type: 'APPLY_CHANCE' }
  | { type: 'SELECT_TARGET'; targetTeamId: string }
  | { type: 'JUDGE_CHALLENGE'; passed: boolean; customValue?: number }
  | { type: 'RESOLVE_ROOM_EVENT'; passed?: boolean }
  | { type: 'NEXT_TURN' }
  | { type: 'TOGGLE_PAUSE' }
  | { type: 'ADJUST_POINTS'; teamId: string; delta: number }
  | { type: 'MOVE_TEAM'; teamId: string; position: number }
  | { type: 'SET_TURN_MODIFIER'; teamId: string; modifiers: NextTurnModifiers }
  | { type: 'ADJUST_TIMER'; deltaSec: number }
  | { type: 'SKIP_QUESTION' }
  | { type: 'SET_CAPTAIN'; teamId: string; playerId: string }
  | { type: 'TOGGLE_LOCK'; locked?: boolean }
  | { type: 'SYNC_PLAYERS'; players: PlayerState[] }
  | { type: 'RESTORE_SNAPSHOT'; snapshot: GameState };
