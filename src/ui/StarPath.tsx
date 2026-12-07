import { useEffect, useRef, useState } from 'react';
import { cx, Glyph, IconName } from './Icon';

export interface StarPathProps {
  count?: 6 | 4;
  /** turn.diceResult: the glow always stops here. */
  result?: number | null;
  /** true = play the glow run; false = show the result at once (rejoin, reduced motion). */
  leading?: boolean;
  runId?: string | number;
  duration?: number;
  caption?: boolean;
  idleText?: string;
  icon?: IconName;
  iconSrc?: string;
  onDone?: (result: number) => void;
}

/** Steps the glow from star to star, slowing down, and stops on `result` (system design 9.4). */
function useStarGlow({ count, result, leading, runId, duration, onDone }: Required<Pick<StarPathProps, 'count' | 'duration'>> & Pick<StarPathProps, 'result' | 'leading' | 'runId' | 'onDone'>) {
  const [glow, setGlow] = useState(result != null && !leading ? result : 0);
  const [running, setRunning] = useState(false);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    if (!leading || result == null) {
      setRunning(false);
      setGlow(result ?? 0);
      return;
    }
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setGlow(result);
      setRunning(false);
      done.current?.(result);
      return;
    }
    const stepCount = count * 2 + result;
    const base = 40;
    let sumOfSquares = 0;
    for (let i = 0; i < stepCount; i++) sumOfSquares += i * i;
    const easing = (duration - base * stepCount) / sumOfSquares;
    const timers: number[] = [];
    let elapsed = 0;
    setRunning(true);
    for (let i = 0; i < stepCount; i++) {
      elapsed += base + easing * i * i;
      timers.push(
        window.setTimeout(() => {
          setGlow((i % count) + 1);
          if (i === stepCount - 1) {
            setRunning(false);
            done.current?.(result);
          }
        }, elapsed),
      );
    }
    return () => timers.forEach(clearTimeout);
  }, [leading, result, count, runId, duration]);

  return { glow, running };
}

export function StarPath({ count = 6, result, leading, runId, duration = 2500, caption = true, idleText, icon = 'star', iconSrc, onDone }: StarPathProps) {
  const { glow, running } = useStarGlow({ count, result, leading, runId, duration, onDone });
  const chosen = !running && result != null && glow === result;

  return (
    <div className="inline-flex flex-col items-center gap-3">
      <div className="flex gap-3" role="img" aria-label={chosen ? `Dẫn lối: tiến ${result} ô` : 'Dẫn lối'}>
        {Array.from({ length: count }, (_, i) => i + 1).map((stop) => {
          const lit = glow === stop;
          const isChosen = lit && chosen;
          return (
            <span
              key={stop}
              className={cx(
                'm-[2px_2px_6px] inline-flex h-22 w-18 flex-col items-center justify-center gap-1',
                isChosen ? 'frame-thick -translate-y-1 bg-sun [--drop:8px]' : cx('frame', lit ? 'bg-sun-soft' : 'bg-paper-200'),
              )}
            >
              <Glyph src={iconSrc} name={icon} size={36} className={isChosen ? 'text-pixel-ink' : lit ? 'text-sun-ink' : 'text-ink-muted opacity-40'} />
              <span className={cx('text-[26px] leading-none font-bold tabular-nums', isChosen ? 'text-pixel-ink' : 'text-ink')}>{stop}</span>
            </span>
          );
        })}
      </div>
      {caption ? (
        <div aria-live="polite" className={cx('min-h-5', chosen ? 'text-heading text-ink' : 'text-label text-ink-muted')}>
          {chosen ? `Tiến ${result} ô` : running ? 'Đang dẫn lối…' : idleText ?? 'Người dẫn lối bấm Dẫn lối'}
        </div>
      ) : null}
    </div>
  );
}
