import { ReactNode } from 'react';
import { cx, Icon } from './Icon';

export type AnswerState = 'idle' | 'selected' | 'correct' | 'wrong' | 'disabled';

export interface AnswerButtonProps {
  letter: string;
  state?: AnswerState;
  onClick?: () => void;
  /** Answer text. Without it the button is the phone's letter-only tile (artboard PhoneAnswer). */
  children?: ReactNode;
}

const DISABLED = 'frame translate-y-1 bg-paper-200 text-ink-muted cursor-not-allowed [--drop:0px] [--frame:var(--ink-muted)]';

const BUTTON_CLASS: Record<AnswerState, string> = {
  idle: 'frame bg-paper-200 text-ink cursor-pointer',
  selected: 'frame-thick bg-sky-soft text-ink cursor-pointer [--frame:var(--sky)]',
  correct: 'frame bg-grass-soft text-ink cursor-default',
  wrong: 'frame bg-berry-soft text-ink cursor-default',
  disabled: DISABLED,
};
const LETTER_CLASS: Record<AnswerState, string> = {
  idle: 'bg-paper-050',
  selected: 'bg-sky text-on-sky',
  correct: 'bg-grass text-on-grass',
  wrong: 'bg-berry text-on-berry',
  disabled: 'bg-paper-050',
};
const TILE: Record<AnswerState, string> = {
  idle: 'frame bg-paper-200 text-ink cursor-pointer',
  selected: 'frame-thick bg-sky text-on-sky cursor-pointer [--frame:var(--sky)]',
  correct: 'frame-thick bg-grass text-on-grass cursor-default [--frame:var(--grass)]',
  wrong: 'frame bg-berry text-on-berry cursor-default',
  disabled: DISABLED,
};

/** A/B/C/D answer, with ✓ / ✗ icons so state never relies on colour alone. */
export function AnswerButton({ letter, state = 'idle', onClick, children }: AnswerButtonProps) {
  const locked = state === 'disabled' || state === 'correct' || state === 'wrong';
  const tile = children == null;
  const mark =
    state === 'correct' ? <Icon name="check" size={24} title="Đúng" className={tile ? undefined : 'text-grass-ink'} /> :
    state === 'wrong' ? <Icon name="cross" size={24} title="Sai" className={tile ? undefined : 'text-berry-ink'} /> : null;
  return (
    <button
      type="button"
      disabled={locked || undefined}
      onClick={onClick}
      aria-pressed={state === 'selected'}
      className={cx(
        'press focus-ring m-[2px_2px_6px] w-[calc(100%-4px)] border-0',
        tile
          ? 'relative grid h-[150px] place-items-center text-[64px] leading-none font-bold'
          : 'flex min-h-16 items-center gap-3 py-2 pr-4 pl-2 text-left text-[18px] leading-[26px] font-medium',
        (tile ? TILE : BUTTON_CLASS)[state],
      )}
    >
      {tile ? (
        <>
          {letter}
          {mark ? <span className="absolute top-2 right-2">{mark}</span> : null}
        </>
      ) : (
        <>
          <span className={cx('inline-grid h-11 w-11 flex-none place-items-center text-[24px] leading-none font-bold', LETTER_CLASS[state])}>{letter}</span>
          <span className="flex-1">{children}</span>
          {mark}
        </>
      )}
    </button>
  );
}
