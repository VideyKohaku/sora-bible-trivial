import { DIFFICULTY_LABEL, LETTERS, PHASE_LABEL, lastRoundButtonLabel, lastRoundNotice, phaseTotalSec, teamName, turnContent } from '../../../components/game';
import { QuestionView } from '../../../components/QuestionView';
import { computeRankings } from '../../../game/engine/scoring';
import { Difficulty, GameAction } from '../../../game/types';
import { useCountdown } from '../../../hooks/useCountdown';
import { Button, Panel, TeamChip, Timer } from '../../../ui';
import { useHost } from '../HostContext';

/**
 * HostControl, minimal (Phase 3): phase, timer, what is on screen, the buttons for this phase and referee tools.
 * shortcut: plain layout; the HostControl artboard comes with the UI pass.
 */
export function HostControl({ undo, undoCount }: { undo: () => void; undoCount: number }) {
  const { state, pack, dispatch } = useHost();
  const countdown = useCountdown(state);
  const { turn, team, card, challenge, event } = turnContent(state, pack);
  const act = (action: GameAction) => () => void dispatch(action);
  const revealed = turn?.correctAnswerIndex != null;

  const actions = (() => {
    if (!turn) return null;
    switch (state.phase) {
      case 'TURN_START':
        return <Button variant="primary" onClick={act({ type: 'BEGIN_TURN' })}>Bắt đầu lượt</Button>;
      case 'CHOOSE_DIFFICULTY':
        return (['easy', 'medium', 'hard'] as Difficulty[]).map((difficulty) => (
          <Button key={difficulty} onClick={act({ type: 'CHOOSE_DIFFICULTY', difficulty })}>Chọn thay: {DIFFICULTY_LABEL[difficulty]}</Button>
        ));
      case 'READ':
        return (
          <>
            <Button variant="primary" onClick={act({ type: 'BEGIN_ANSWER' })}>Mở trả lời</Button>
            <Button onClick={act({ type: 'SKIP_QUESTION' })}>Đổi câu</Button>
          </>
        );
      case 'ANSWER':
        return (
          <>
            {!turn.isRoomQuiz
              ? LETTERS.map((letter, i) => <Button key={letter} onClick={act({ type: 'SUBMIT_ANSWER', choice: i })}>Nhập thay: {letter}</Button>)
              : null}
            <Button onClick={act({ type: 'SKIP_QUESTION' })}>Đổi câu</Button>
          </>
        );
      case 'REVEAL':
        return revealed ? (
          <Button variant="primary" onClick={act({ type: 'NEXT_TURN', turnNumber: turn?.turnNumber })}>Lượt kế</Button>
        ) : (
          <Button variant="primary" onClick={act({ type: 'REVEAL' })}>Công bố</Button>
        );
      case 'ROLL':
        return <Button onClick={act({ type: 'ROLL' })}>Dẫn lối thay</Button>;
      case 'MOVE':
        return <Button onClick={act({ type: 'FINISH_MOVE' })}>Xong di chuyển</Button>;
      case 'RESOLVE_TILE':
        return <Button variant="primary" onClick={act({ type: 'NEXT_TURN', turnNumber: turn?.turnNumber })}>Lượt kế</Button>;
      case 'CHANCE_CARD':
        return turn.awaitingSwapTarget ? (
          turn.swapCandidates.map((id) => (
            <Button key={id} onClick={act({ type: 'SELECT_TARGET', targetTeamId: id })}>Đổi với {teamName(state, id)}</Button>
          ))
        ) : (
          <Button variant="primary" onClick={act({ type: 'APPLY_CHANCE' })}>Áp dụng thẻ</Button>
        );
      case 'CHALLENGE': {
        const max = challenge?.variableMax;
        return (
          <>
            <Button onClick={act({ type: 'BEGIN_ANSWER' })}>Bắt đầu tính giờ</Button>
            {max
              ? Array.from({ length: max }, (_, i) => i + 1).map((reward) => (
                  <Button key={reward} variant="primary" onClick={act({ type: 'JUDGE_CHALLENGE', passed: true, customValue: reward })}>Đạt: {reward}</Button>
                ))
              : <Button variant="primary" onClick={act({ type: 'JUDGE_CHALLENGE', passed: true })}>Đạt</Button>}
            <Button variant="danger" onClick={act({ type: 'JUDGE_CHALLENGE', passed: false })}>Không đạt</Button>
          </>
        );
      }
      case 'ROOM_EVENT':
        return (
          <Button variant="primary" onClick={act({ type: 'RESOLVE_ROOM_EVENT' })}>
            {event?.mode === 'quiz' ? 'Mở câu hỏi toàn phòng' : 'Hoàn thành'}
          </Button>
        );
      default:
        return null;
    }
  })();

  const ranks = new Map(computeRankings(state.teams).map((ranking) => [ranking.teamId, ranking.rank]));
  const finish = state.settings.boardLength - 1;

  return (
    <main className="mx-auto grid max-w-6xl gap-4 p-6 md:grid-cols-[1fr_360px]">
      <div>
        <Panel title={`${PHASE_LABEL[state.phase]}${state.paused ? ' (tạm dừng)' : ''}`} icon="flag">
          <p className="mt-0 text-label text-ink-muted">
            Lượt {turn?.turnNumber ?? 0} · Vòng {state.roundNumber}
            {turn?.isExtraTurn ? ' · Lượt thêm' : ''}
            {team ? ` · ${team.name}` : ''}
            {turn?.difficulty && !turn.isFinal ? ` · ${DIFFICULTY_LABEL[turn.difficulty]}` : ''}
            {turn?.isFinal ? ' · Câu chung kết' : ''}
            {turn?.isBonus ? ' · Câu thưởng' : ''}
          </p>
          {state.finalRound && state.phase !== 'GAME_OVER' ? <p className="text-heading text-berry-ink">{lastRoundNotice(state)}</p> : null}
          {countdown != null ? <Timer total={phaseTotalSec(state, pack)} remaining={countdown} /> : null}

          {state.phase === 'GAME_OVER' ? (
            <p className="text-heading">{state.winnerTeamId ? `${teamName(state, state.winnerTeamId)} về đích!` : 'Hết giờ: xếp hạng theo vị trí, ngôi sao, số câu đúng.'}</p>
          ) : null}
          {turn?.question && ['READ', 'ANSWER', 'REVEAL'].includes(state.phase) ? <QuestionView turn={turn} /> : null}
          {turn?.isRoomQuiz && state.phase !== 'READ' ? (
            <p className="text-label">Đã trả lời: {turn.roomEventAnswers.map((answer) => teamName(state, answer.teamId)).join(', ') || 'chưa có'}</p>
          ) : null}
          {turn?.diceResult != null && ['ROLL', 'MOVE', 'RESOLVE_TILE'].includes(state.phase) ? (
            <p className="text-heading">
              Dẫn lối {turn.diceResult}
              {turn.difficultyBonus ? ` + ${turn.difficultyBonus} (độ khó)` : ''}
              {turn.catchUpBonus ? ' + 1 (bắt kịp)' : ''} → ô {turn.toPosition}
            </p>
          ) : null}
          {card && ['CHANCE_CARD', 'RESOLVE_TILE'].includes(state.phase) ? <p className="text-body"><b>{card.title}</b>: {card.description}</p> : null}
          {challenge && state.phase === 'CHALLENGE' ? (
            <p className="text-body"><b>{challenge.title}</b> ({challenge.durationSec}s): {challenge.instruction} Tiêu chí: {challenge.passCriterion} Thưởng: {challenge.rewardText}.</p>
          ) : null}
          {event && state.phase === 'ROOM_EVENT' ? <p className="text-body"><b>{event.title}</b>: {event.description}</p> : null}
          {turn?.eventMessage ? <p className="text-label text-ink-muted">{turn.eventMessage}</p> : null}

          <div className="flex flex-wrap gap-1">{actions}</div>
        </Panel>
      </div>

      <div>
        <Panel title="Bảng đoàn" icon="users">
          {state.teams.map((boardTeam) => (
            <div key={boardTeam.id} className="mb-2">
              <TeamChip
                team={boardTeam.color}
                name={`${ranks.get(boardTeam.id)}. ${boardTeam.name}`}
                avatar={boardTeam.avatar}
                active={boardTeam.id === team?.id}
                motto={`Ô ${boardTeam.position}/${finish} · ${boardTeam.stars}⭐ · ${boardTeam.correctCount} đúng${boardTeam.shield ? ' · khiên' : ''}${boardTeam.skipNext ? ' · mất lượt' : ''}`}
              />
              {state.phase !== 'GAME_OVER' ? (
                <div className="flex flex-wrap gap-1">
                  <Button onClick={act({ type: 'ADJUST_POINTS', teamId: boardTeam.id, delta: 1 })}>+1⭐</Button>
                  <Button onClick={act({ type: 'ADJUST_POINTS', teamId: boardTeam.id, delta: -1 })}>−1⭐</Button>
                  <Button onClick={act({ type: 'MOVE_TEAM', teamId: boardTeam.id, position: boardTeam.position + 1 })}>+1 ô</Button>
                  <Button onClick={act({ type: 'MOVE_TEAM', teamId: boardTeam.id, position: boardTeam.position - 1 })}>−1 ô</Button>
                </div>
              ) : null}
            </div>
          ))}
        </Panel>
        {state.phase !== 'GAME_OVER' ? (
          <Panel title="Trọng tài" icon="alert">
            <div className="flex flex-wrap gap-1">
              <Button onClick={act({ type: 'TOGGLE_PAUSE' })}>{state.paused ? 'Tiếp tục' : 'Tạm dừng'}</Button>
              <Button disabled={undoCount === 0} onClick={undo}>Hoàn tác ({undoCount})</Button>
              {state.phaseDeadline != null || state.paused ? <Button onClick={act({ type: 'ADJUST_TIMER', deltaSec: 10 })}>+10s</Button> : null}
              <Button variant="danger" onClick={act({ type: 'NEXT_TURN', turnNumber: turn?.turnNumber })}>Bỏ lượt này</Button>
              {!state.finalRound ? <Button onClick={act({ type: 'END_BY_TIME_LIMIT' })}>{lastRoundButtonLabel(state)}</Button> : null}
            </div>
          </Panel>
        ) : null}
      </div>
    </main>
  );
}
