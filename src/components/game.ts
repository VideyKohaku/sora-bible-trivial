// Shared player-facing words and lookups for the in-game screens (host, phone, display).
import { CHOOSE_SEC, READ_SEC, SELECT_TARGET_SEC } from '../game/rules';
import { Difficulty, GamePack, GamePhase, GameState } from '../game/types';

export const LETTERS = ['A', 'B', 'C', 'D'];

export const DIFFICULTY_LABEL: Record<Difficulty, string> = { easy: 'Dễ', medium: 'Vừa', hard: 'Khó' };

export const PHASE_LABEL: Record<GamePhase, string> = {
  LOBBY: 'Phòng chờ',
  TURN_START: 'Lượt mới',
  CHOOSE_DIFFICULTY: 'Chọn độ khó',
  READ: 'Đọc câu hỏi',
  ANSWER: 'Thảo luận & trả lời',
  REVEAL: 'Công bố',
  ROLL: 'Dẫn lối',
  MOVE: 'Di chuyển',
  RESOLVE_TILE: 'Kết quả ô',
  CHANCE_CARD: 'Cơ hội',
  CHALLENGE: 'Thử thách',
  ROOM_EVENT: 'Cả phòng',
  GAME_OVER: 'Kết quả',
};

/** The active team and whatever card, challenge or event the turn is on. */
export function turnContent(state: GameState, pack: GamePack) {
  const turn = state.turn;
  return {
    turn,
    team: turn ? (state.teams.find((team) => team.id === turn.teamId) ?? null) : null,
    card: pack.chanceCards.find((card) => card.id === turn?.chanceCardId) ?? null,
    challenge: pack.challenges.find((challenge) => challenge.id === turn?.challengeId) ?? null,
    event: pack.roomEvents.find((roomEvent) => roomEvent.id === turn?.roomEventId) ?? null,
  };
}

export const teamName = (state: GameState, id: string) => state.teams.find((team) => team.id === id)?.name ?? id;

/** Names of the turns still to play in this round after the current one, in order (a team that loses its turn is left out). */
export function turnsLeftInRound(state: GameState): string[] {
  const later = state.teams.slice(state.activeTeamIndex + 1).filter((team) => !team.skipNext);
  const extraTurnTeam = state.turn?.extraTurnGranted ? state.teams[state.activeTeamIndex] : null;
  return [...(extraTurnTeam ? [extraTurnTeam] : []), ...later].map((team) => team.name);
}

/** Last-round banner, so the host and the room know which turns remain before the results. */
export function lastRoundNotice(state: GameState): string {
  const remaining = turnsLeftInRound(state);
  return remaining.length ? `Vòng cuối! Còn lượt: ${remaining.join(', ')}` : 'Vòng cuối! Đây là lượt cuối cùng';
}

/** Host button label: says how many turns are left before the results if the last round is called now. */
export function lastRoundButtonLabel(state: GameState): string {
  const count = turnsLeftInRound(state).length;
  return count ? `Vòng cuối (thêm ${count} lượt nữa)` : 'Vòng cuối (kết thúc sau lượt này)';
}

/** Full length of the current phase timer, for the Timer bar. */
export function phaseTotalSec(state: GameState, pack: GamePack): number {
  const { turn, challenge } = turnContent(state, pack);
  switch (state.phase) {
    case 'CHOOSE_DIFFICULTY':
      return CHOOSE_SEC;
    case 'READ':
      return READ_SEC;
    case 'ANSWER':
      return turn?.answerDurationSec ?? 0;
    case 'CHANCE_CARD':
      return SELECT_TARGET_SEC;
    case 'CHALLENGE':
      return challenge?.durationSec ?? 0;
    default:
      return 0;
  }
}
