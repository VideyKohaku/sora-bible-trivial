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
