// Game types for rules 1.1 (GDD 1.1, system design 7.3 / 8.4 / 10.3).
// Internal names diceType / diceResult / ROLL / rollerId stay as-is; the UI calls them "Dẫn lối" (system design 9.4).

export type Difficulty = 'easy' | 'medium' | 'hard';
export type DiceType = 'd6' | 'd4';
export type BoardLength = 36 | 48 | 60;
export type ThemeName = 'light' | 'dark' | 'christmas';
/** Team colour slot, fixed across themes (design system: team-1 … team-6). */
export type TeamNumber = 1 | 2 | 3 | 4 | 5 | 6;

export type GamePhase =
  | 'LOBBY'
  | 'TURN_START'
  | 'CHOOSE_DIFFICULTY'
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

// Tile kinds use the design system names so the UI needs no mapping.
export type TileType = 'start' | 'point' | 'chance' | 'challenge' | 'room' | 'rest' | 'gate' | 'finish';

/** Pack data: one tile as declared in the pack (system design 8.4). */
export interface TileDef {
  type: TileType;
  name: string;
  value?: number;
  zone: string;
}

export interface Tile extends TileDef {
  index: number;
}

export interface Zone {
  id: string;
  name: string;
  color: string;
}

export type Effect =
  | { type: 'move'; steps: number }
  | { type: 'addPoints'; points: number }
  | { type: 'skipTurn' }
  | { type: 'extraTurn' }
  | { type: 'swapPosition' }
  | { type: 'moveTo'; tileIndex: number }
  | { type: 'timePenalty' }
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
  /** One-line pass criterion, read out before the challenge (GDD 6.4). */
  passCriterion: string;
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
  mode: 'coop' | 'quiz';
  /** coop: stars for every team; the team that landed here gets rewardTriggerPoints instead when set. */
  rewardAllPoints?: number;
  rewardTriggerPoints?: number;
  /** quiz: stars for every team that answers correctly. */
  rewardCorrectPoints?: number;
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

/** What GameState carries: never the answer (SC-1). */
export interface PublicQuestion {
  id: string;
  prompt: string;
  options: [string, string, string, string];
  difficulty: Difficulty;
  isFinal: boolean;
}

/** One character in the pack's avatar library; teams pick from here (GDD 8.3). */
export interface AvatarDef {
  key: string;
  name: string;
  /** URL of the 16×16 pixel portrait (shown at 32/64px). */
  src: string;
}

/** Default team for a slot; tokenKey must be a key of pack.avatarLibrary. */
export interface TeamPreset {
  name: string;
  tokenKey: string;
  slogan?: string;
}

export interface GamePack {
  schemaVersion: number;
  id: string;
  name: string;
  description: string;
  defaultTheme: ThemeName;
  themeSwitch: { to: ThemeName; at: 'half' | 'winner' } | null;
  heroArt: Partial<Record<ThemeName, string>>;
  boardScene?: string;
  boardPattern: Partial<Record<ThemeName, string>>;
  start: { label: string; icon?: string };
  finish: { label: string; icon?: string };
  leadGlyph: string | null;
  labels: { team: string; points: string; chance: string; challenge: string; roomEvent: string };
  cards: { chanceTitle: string; challengeTitle: string };
  zones: Zone[];
  boards: Partial<Record<BoardLength, TileDef[]>>;
  chanceCards: ChanceCard[];
  challenges: Challenge[];
  roomEvents: RoomEvent[];
  teamPresets: TeamPreset[];
  avatarLibrary: AvatarDef[];
}

export interface NextTurnModifiers {
  halveAnswerTime?: boolean;
  forcedDifficulty?: Difficulty;
  answerTimeOverrideSec?: number;
}

export interface TeamState {
  id: string;
  name: string;
  color: TeamNumber;
  tokenKey: string;
  avatar: string;
  slogan: string;
  turnOrder: number;
  position: number;
  stars: number;
  correctCount: number;
  skipNext: boolean;
  shield: boolean;
  extraTurnRound: number | null;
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
  isExtraTurn: boolean;
  difficulty: Difficulty | null;
  question: PublicQuestion | null;
  isFinal: boolean;
  isBonus: boolean;
  /** Room-wide quiz: every captain answers once for their team (GDD 6.5). */
  isRoomQuiz: boolean;
  bonusRewardSteps: number;
  answerDurationSec: number;
  selectedAnswer: number | null;
  selectedByPlayerId: string | null;
  isCorrect: boolean | null;
  /** Written only at REVEAL (SC-1). */
  correctAnswerIndex: number | null;
  explanation: string | null;
  source: string | null;
  diceResult: number | null;
  difficultyBonus: 0 | 1 | 2;
  catchUpBonus: 0 | 1;
  fromPosition: number | null;
  toPosition: number | null;
  chanceCardId: string | null;
  awaitingSwapTarget: boolean;
  swapCandidates: string[];
  challengeId: string | null;
  roomEventId: string | null;
  roomEventAnswers: RoomEventAnswer[];
  eventMessage: string | null;
  /** An extraTurn card was applied this turn: the same team plays next. */
  extraTurnGranted: boolean;
}

export interface GameSettings {
  boardLength: BoardLength;
  diceType: DiceType;
  /** Whole-game limit in minutes; null = no limit. */
  timeLimitMin: number | null;
  showOptionsOnPhone: boolean;
  difficultyTimes: Record<Difficulty, number>;
}

export interface GameState {
  roomId: string;
  code: string;
  /** Assigned by the server only (AC-2). */
  stateVersion: number;
  phase: GamePhase;
  paused: boolean;
  pausedRemainingMs: number | null;
  /** When the current pause began; the whole-game time limit does not count paused time. */
  pausedAt: number | null;
  phaseDeadline: number | null;
  isLocked: boolean;
  settings: GameSettings;
  teams: TeamState[];
  players: PlayerState[];
  activeTeamIndex: number;
  roundNumber: number;
  finalRound: boolean;
  turn: TurnState | null;
  usedQuestionIds: string[];
  usedFinalIds: string[];
  winnerTeamId: string | null;
  lastEventLog: string | null;
  gameStartedAt: number | null;
}

export interface EngineContext {
  pack: GamePack;
  questionBank: Question[];
  now: number;
  rng: () => number;
}

export type GameAction =
  | { type: 'START_GAME' }
  | { type: 'BEGIN_TURN' }
  // Player actions: playerId absent means the host acts for the team; turnNumber rejects stale phone commands.
  | { type: 'CHOOSE_DIFFICULTY'; playerId?: string; turnNumber?: number; difficulty: Difficulty }
  /** Starts the timed part of the phase: the answer timer in READ, the challenge timer in CHALLENGE. */
  | { type: 'BEGIN_ANSWER' }
  | { type: 'SUBMIT_ANSWER'; playerId?: string; turnNumber?: number; choice: number; receivedAt?: number }
  | { type: 'TIME_EXPIRED' }
  | { type: 'REVEAL' }
  | { type: 'ROLL'; playerId?: string; turnNumber?: number }
  /** Ends the move animation and resolves the tile landed on. */
  | { type: 'FINISH_MOVE' }
  | { type: 'APPLY_CHANCE' }
  | { type: 'SELECT_TARGET'; playerId?: string; turnNumber?: number; targetTeamId: string }
  | { type: 'JUDGE_CHALLENGE'; passed: boolean; customValue?: number }
  | { type: 'RESOLVE_ROOM_EVENT'; passed?: boolean }
  /** turnNumber: the turn the host saw, so a double click cannot skip the next team too. */
  | { type: 'NEXT_TURN'; turnNumber?: number }
  | { type: 'TOGGLE_PAUSE' }
  | { type: 'ADJUST_POINTS'; teamId: string; delta: number }
  | { type: 'MOVE_TEAM'; teamId: string; position: number }
  | { type: 'SET_TURN_MODIFIER'; teamId: string; modifiers: NextTurnModifiers }
  | { type: 'ADJUST_TIMER'; deltaSec: number }
  | { type: 'SKIP_QUESTION' }
  | { type: 'SET_CAPTAIN'; teamId: string; playerId: string }
  | { type: 'TOGGLE_LOCK'; locked?: boolean }
  | { type: 'SET_TEAM_PROFILE'; teamId: string; name?: string; avatarKey?: string }
  | { type: 'SYNC_PLAYERS'; players: PlayerState[] }
  | { type: 'END_BY_TIME_LIMIT' }
  | { type: 'RESTORE_SNAPSHOT'; snapshot: GameState };
