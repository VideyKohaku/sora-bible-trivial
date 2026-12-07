import { useState } from 'react';
import { DIFFICULTY_LABEL, LETTERS, phaseTotalSec, teamName, turnContent } from '../../../components/game';
import { computeRankings } from '../../../game/engine/scoring';
import { Difficulty } from '../../../game/types';
import { useCountdown } from '../../../hooks/useCountdown';
import { AnswerButton, Button, Panel, TeamChip, Timer } from '../../../ui';
import { usePlayer } from '../PlayerContext';

const ROLE_LABEL = { captain: 'Đội trưởng', roller: 'Người dẫn lối', advisor: 'Cố vấn' };

/**
 * Phone in game (GDD 7.2), minimal (Phase 3): only the buttons this player may press now, never the question text.
 * shortcut: plain layout; the Phone* artboards come with the UI pass.
 */
export function Play() {
  const { state, pack, me, myTeam, sendCommand } = usePlayer();
  const countdown = useCountdown(state);
  const { turn, team } = turnContent(state, pack);
  // One tap per phase and turn: the key changes when the host commits the next step.
  const stepKey = `${turn?.turnNumber}-${state.phase}-${turn?.question?.id}`;
  const [pick, setPick] = useState<{ key: string; choice: number } | null>(null);
  const picked = pick?.key === stepKey ? pick.choice : null;
  const [sentKey, setSentKey] = useState<string | null>(null);
  const sent = sentKey === stepKey;
  const send = (kind: Parameters<typeof sendCommand>[0], payload: Record<string, unknown> = {}) => {
    setSentKey(stepKey);
    void sendCommand(kind, payload).catch(() => setSentKey(null));
  };

  const isMyTurn = Boolean(team && myTeam && team.id === myTeam.id);
  const isCaptain = Boolean(me && myTeam?.captainId === me.id);
  const isRoller = Boolean(me && myTeam?.rollerId === me.id);
  const other = team?.name ?? '';
  const lookUp = <p className="text-heading">Nhìn lên màn hình</p>;

  const body = (() => {
    if (!turn) return null;
    switch (state.phase) {
      case 'CHOOSE_DIFFICULTY':
        if (!(isMyTurn && isCaptain)) return <p className="text-heading">{other} đang chọn độ khó</p>;
        return (
          <div className="grid gap-2">
            {(['easy', 'medium', 'hard'] as Difficulty[]).map((difficulty) => (
              <Button key={difficulty} size="lg" block disabled={sent} onClick={() => send('choose_difficulty', { difficulty })}>
                {DIFFICULTY_LABEL[difficulty]}
              </Button>
            ))}
          </div>
        );
      case 'ANSWER': {
        const mine = turn.isRoomQuiz ? isCaptain && !turn.roomEventAnswers.some((answer) => answer.teamId === myTeam?.id) : isMyTurn && isCaptain;
        if (!mine) return <p className="text-heading">{turn.isRoomQuiz ? 'Đã gửi đáp án, chờ kết quả' : `${other} đang suy nghĩ`}</p>;
        if (sent) return <p className="text-heading">Đã gửi đáp án, chờ kết quả</p>;
        const options = state.settings.showOptionsOnPhone ? turn.question?.options : undefined;
        return (
          <div>
            <p className="mt-0 text-label">Bàn với đoàn rồi chọn một đáp án.</p>
            <div className="grid grid-cols-2 gap-2">
              {LETTERS.map((letter, i) => (
                <AnswerButton key={letter} letter={letter} state={picked === i ? 'selected' : 'idle'} onClick={() => setPick({ key: stepKey, choice: i })}>
                  {options?.[i]}
                </AnswerButton>
              ))}
            </div>
            <Button variant="primary" size="lg" block disabled={picked == null} onClick={() => send('submit_answer', { choice: picked })}>
              Chốt {picked != null ? LETTERS[picked] : ''}
            </Button>
          </div>
        );
      }
      case 'REVEAL': {
        if (turn.correctAnswerIndex == null) return <p className="text-heading">Chờ công bố đáp án</p>;
        if (turn.isRoomQuiz) {
          const mine = turn.roomEventAnswers.find((answer) => answer.teamId === myTeam?.id);
          return <p className="text-heading">{mine ? (mine.choice === turn.correctAnswerIndex ? 'Đoàn mình đúng!' : 'Đoàn mình sai') : 'Đoàn mình không trả lời'}</p>;
        }
        return <p className="text-heading">{`${other} trả lời ${turn.isCorrect ? 'đúng!' : 'sai'}`}</p>;
      }
      case 'ROLL':
        if (!(isMyTurn && isRoller)) return <p className="text-heading">{other} đang dẫn lối</p>;
        return (
          <div className="grid place-items-center">
            <Button variant="lead" size="hero" icon="star" disabled={sent} onClick={() => send('request_roll')}>
              Dẫn lối
            </Button>
          </div>
        );
      case 'MOVE':
        return <p className="text-heading">Ngôi sao dẫn lối: {turn.diceResult} bước</p>;
      case 'CHANCE_CARD':
        if (turn.awaitingSwapTarget && isMyTurn && isCaptain)
          return (
            <div className="grid gap-2">
              <p className="m-0 text-label">Chọn đoàn để đổi chỗ</p>
              {turn.swapCandidates.map((id) => (
                <Button key={id} size="lg" block disabled={sent} onClick={() => send('select_target', { targetTeamId: id })}>
                  {teamName(state, id)}
                </Button>
              ))}
            </div>
          );
        return lookUp;
      case 'GAME_OVER': {
        const rank = computeRankings(state.teams).find((ranking) => ranking.teamId === myTeam?.id)?.rank;
        return <p className="text-heading">{state.winnerTeamId === myTeam?.id ? 'Đoàn mình về đích!' : `Đoàn mình hạng ${rank ?? '?'}`}</p>;
      }
      default:
        return lookUp;
    }
  })();

  return (
    <main className="mx-auto max-w-md p-4">
      {myTeam ? <TeamChip team={myTeam.color} name={myTeam.name} avatar={myTeam.avatar} motto={me ? `${me.name} · ${ROLE_LABEL[me.role]}` : undefined} active={isMyTurn} /> : null}
      <Panel title={isMyTurn ? 'Lượt của đoàn mình' : `Lượt của ${other}`}>
        {countdown != null && state.phase !== 'GAME_OVER' ? <Timer total={phaseTotalSec(state, pack)} remaining={countdown} /> : null}
        {state.paused ? <p className="text-label text-berry-ink">Host đang tạm dừng</p> : null}
        {body}
        {turn?.eventMessage ? <p className="text-caption text-ink-muted">{turn.eventMessage}</p> : null}
      </Panel>
    </main>
  );
}
