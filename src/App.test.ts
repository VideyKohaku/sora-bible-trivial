import { describe, expect, it } from 'vitest';
import { parseHash } from './App';

describe('parseHash', () => {
  it('routes the four entry points', () => {
    expect(parseHash('')).toEqual({ mode: 'host', code: null });
    expect(parseHash('#host=abcde')).toEqual({ mode: 'host', code: 'ABCDE' });
    expect(parseHash('#display=ABCDE&k=key1')).toEqual({ mode: 'display', code: 'ABCDE', key: 'key1' });
    expect(parseHash('#player=abcde')).toEqual({ mode: 'player', code: 'ABCDE' });
    expect(parseHash('#player')).toEqual({ mode: 'player', code: '' });
  });
});
