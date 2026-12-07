import { TurnState } from '../game/types';
import { AnswerButton, AnswerState } from '../ui';
import { LETTERS } from './game';

/** Question with its four answers; the correct one only shows once the host has revealed (SC-1). */
export function QuestionView({ turn, size = 'md' }: { turn: TurnState; size?: 'md' | 'lg' }) {
  const question = turn.question;
  if (!question) return null;
  const stateOf = (i: number): AnswerState => {
    if (turn.correctAnswerIndex != null) return i === turn.correctAnswerIndex ? 'correct' : i === turn.selectedAnswer ? 'wrong' : 'disabled';
    return i === turn.selectedAnswer ? 'selected' : 'disabled';
  };
  return (
    <div>
      <p className={size === 'lg' ? 'mt-0 text-question' : 'mt-0 text-heading'}>{question.prompt}</p>
      <div className="grid grid-cols-2 gap-2">
        {question.options.map((text, i) => (
          <AnswerButton key={i} letter={LETTERS[i]} state={stateOf(i)}>
            {text}
          </AnswerButton>
        ))}
      </div>
      {turn.correctAnswerIndex != null && turn.source ? (
        <p className="text-caption text-ink-muted">
          {turn.explanation} <b>({turn.source})</b>
        </p>
      ) : null}
    </div>
  );
}
