import { cx } from './Icon';

export interface TimerProps {
  total: number;
  remaining: number;
  segments?: number;
}

export function Timer({ total, remaining, segments = 12 }: TimerProps) {
  const rem = Math.max(0, Math.min(total, Math.ceil(remaining)));
  const on = total > 0 ? Math.ceil((segments * rem) / total) : 0;
  const low = total > 0 && rem / total <= 0.25;
  const mm = Math.floor(rem / 60);
  const ss = String(rem % 60).padStart(2, '0');
  return (
    <div role="timer" aria-label={`Còn ${rem} giây`} className="inline-flex items-center gap-3">
      <span className={cx('min-w-[3.2ch] text-[30px] leading-none font-bold tabular-nums', low ? 'text-berry-ink' : 'text-ink')}>
        {mm}:{ss}
      </span>
      <span className="frame m-[2px_2px_6px] inline-flex gap-0.5 bg-paper-050 p-1 [--drop:0px]">
        {Array.from({ length: segments }, (_, i) => (
          <i key={i} className={cx('h-5 w-3.5', i < on && (low ? 'bg-berry' : 'bg-grass'))} />
        ))}
      </span>
    </div>
  );
}
