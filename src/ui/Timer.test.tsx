import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Timer } from './Timer';

const shownTime = (total: number, remaining: number) => renderToStaticMarkup(<Timer total={total} remaining={remaining} />).match(/\d+:\d\d/)?.[0];

describe('Timer', () => {
  it('shows the remaining time', () => {
    expect(shownTime(60, 42.3)).toBe('0:43');
  });

  it('shows time added by the host beyond the phase length instead of capping it', () => {
    expect(shownTime(60, 80)).toBe('1:20');
  });
});
