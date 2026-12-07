// Rule constants (GDD 1.1, system design 7.3). The only place these numbers live.
import { BoardLength, Difficulty } from './types';

export const DIFFICULTY: Record<Difficulty, { sec: number; stars: number; bonusSteps: 0 | 1 | 2 }> = {
  easy: { sec: 30, stars: 1, bonusSteps: 0 },
  medium: { sec: 60, stars: 2, bonusSteps: 1 },
  hard: { sec: 120, stars: 3, bonusSteps: 2 },
};

export const FINAL_SEC = 120;
export const CHOOSE_SEC = 20;
export const READ_SEC = 20;
export const SELECT_TARGET_SEC = 15;
export const MIN_ANSWER_SEC = 15;
export const CATCH_UP_GAP = 6;
export const EVENT_MOVE_CAP = 6;
export const CHALLENGE_MAX_STEPS = 2;
export const SUBMIT_GRACE_MS = 500;
export const SWAP_FALLBACK_STARS = 2;
export const ROOM_QUIZ_STARS = 2;

export const TEAM_NAME_MAX = 24;
export const MIN_TEAMS = 2;
export const MAX_TEAMS = 6;
export const BOARD_LENGTHS: BoardLength[] = [36, 48, 60];

/** Suggested board per team count (GDD 4.8); 5–6 teams also get a 90-minute limit. */
export function suggestedSetup(teamCount: number): { boardLength: BoardLength; timeLimitMin: number | null } {
  if (teamCount <= 2) return { boardLength: 60, timeLimitMin: null };
  if (teamCount === 3) return { boardLength: 48, timeLimitMin: null };
  if (teamCount === 4) return { boardLength: 36, timeLimitMin: null };
  return { boardLength: 36, timeLimitMin: 90 };
}
