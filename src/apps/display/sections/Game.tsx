import { DIFFICULTY_LABEL, PHASE_LABEL, lastRoundNotice, phaseTotalSec, teamName, turnContent } from '../../../components/game';
import { QuestionView } from '../../../components/QuestionView';
import { buildBoard } from '../../../game/engine/board';
import { computeRankings } from '../../../game/engine/scoring';
import { DIFFICULTY } from '../../../game/rules';
import { Difficulty } from '../../../game/types';
import { Panel, TeamChip, Timer } from '../../../ui';
import { useDisplay } from '../DisplayContext';

/**
 * Projector in game, minimal (Phase 3): phase, timer, question/card/challenge text and the team board.
 * shortcut: text only, no board map or star animation; the Display* artboards come with the UI pass.
 */
export function Game() {
  const { state, pack, countdown } = useDisplay();
  const { turn, team, card, challenge, event } = turnContent(state, pack);
  const board = buildBoard(pack, state.settings.boardLength);
  const ranks = new Map(computeRankings(state.teams).map((ranking) => [ranking.teamId, ranking.rank]));
  const showQuestion = turn?.question && ['READ', 'ANSWER', 'REVEAL'].includes(state.phase);

  const main = (() => {
    if (state.phase === 'GAME_OVER')
      return <p className="text-question">{state.winnerTeamId ? `${teamName(state, state.winnerTeamId)} về đến ${pack.finish.label}!` : 'Kết thúc: bảng xếp hạng'}</p>;
    if (!turn || !team) return null;
    if (state.phase === 'TURN_START') return <p className="text-question">Đến lượt {team.name}</p>;
    if (state.phase === 'CHOOSE_DIFFICULTY')
      return (
        <div className="grid grid-cols-3 gap-3">
          {(['easy', 'medium', 'hard'] as Difficulty[]).map((difficulty) => (
            <Panel key={difficulty} title={DIFFICULTY_LABEL[difficulty]}>
              <p className="m-0 text-body-lg">
                {state.settings.difficultyTimes[difficulty]}s · +{DIFFICULTY[difficulty].stars}⭐{DIFFICULTY[difficulty].bonusSteps ? ` · +${DIFFICULTY[difficulty].bonusSteps} ô` : ''}
              </p>
            </Panel>
          ))}
        </div>
      );
    if (showQuestion) return <QuestionView turn={turn} size="lg" />;
    if (state.phase === 'ROLL') return <p className="text-question">{team.name}: Dẫn lối!</p>;
    if (state.phase === 'MOVE' || state.phase === 'RESOLVE_TILE') {
      const tile = board[team.position];
      return (
        <div>
          {turn.diceResult != null ? <p className="text-question">Ngôi sao dẫn lối: {turn.diceResult}</p> : null}
          <p className="text-question">{team.name} đến ô {team.position}: {tile?.name}</p>
          {card ? <p className="text-body-lg">{card.title}: {card.description}</p> : null}
        </div>
      );
    }
    if (state.phase === 'CHANCE_CARD' && card)
      return (
        <Panel title={card.title} tone="sun">
          <p className="m-0 text-question">{card.description}</p>
          {turn.awaitingSwapTarget ? <p className="text-body-lg">Đội trưởng chọn đoàn để đổi chỗ: {turn.swapCandidates.map((id) => teamName(state, id)).join(' / ')}</p> : null}
        </Panel>
      );
    if (state.phase === 'CHALLENGE' && challenge)
      return (
        <Panel title={`${challenge.title} · ${challenge.kind}`} tone="berry">
          <p className="mt-0 text-question">{challenge.instruction}</p>
          <p className="text-body-lg">Tiêu chí: {challenge.passCriterion}</p>
          <p className="m-0 text-body-lg">Thưởng: {challenge.rewardText}</p>
        </Panel>
      );
    if (state.phase === 'ROOM_EVENT' && event)
      return (
        <Panel title={event.title} tone="grass">
          <p className="m-0 text-question">{event.description}</p>
        </Panel>
      );
    return null;
  })();

  return (
    <div className="grid h-full grid-cols-[1fr_300px] gap-4 p-6">
      <div className="flex min-h-0 flex-col gap-3">
        <div className="flex items-center justify-between">
          <span className="text-title">
            {PHASE_LABEL[state.phase]}
            {turn?.isFinal ? ' · Câu chung kết' : ''}
            {turn?.isRoomQuiz ? ' · Toàn phòng' : ''}
            {state.paused ? ' · Tạm dừng' : ''}
          </span>
          {countdown != null && state.phase !== 'GAME_OVER' ? <Timer total={phaseTotalSec(state, pack)} remaining={countdown} /> : null}
        </div>
        {state.finalRound && state.phase !== 'GAME_OVER' ? <p className="m-0 text-heading text-berry-ink">{lastRoundNotice(state)}</p> : null}
        {main}
        {turn?.eventMessage ? <p className="text-body-lg text-ink-muted">{turn.eventMessage}</p> : null}
      </div>
      <div className="overflow-hidden">
        {[...state.teams]
          .sort((left, right) => (ranks.get(left.id) ?? 0) - (ranks.get(right.id) ?? 0))
          .map((rankedTeam) => (
            <TeamChip
              key={rankedTeam.id}
              team={rankedTeam.color}
              name={rankedTeam.name}
              avatar={rankedTeam.avatar}
              active={rankedTeam.id === team?.id}
              motto={`Ô ${rankedTeam.position}/${state.settings.boardLength - 1} · ${rankedTeam.stars}⭐`}
            />
          ))}
      </div>
    </div>
  );
}
