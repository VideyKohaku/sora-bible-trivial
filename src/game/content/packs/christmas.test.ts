import { describe, expect, it } from 'vitest';
import { buildBoard } from '../../engine/board';
import { BoardLength, GamePack } from '../../types';
import { validatePack } from '../validators/pack';
import { CHRISTMAS_PACK } from './christmas';

const count = (length: BoardLength) => {
  const counts: Record<string, number> = {};
  for (const tile of buildBoard(CHRISTMAS_PACK, length)) counts[tile.type] = (counts[tile.type] ?? 0) + 1;
  return counts;
};

describe('Christmas pack', () => {
  it('passes the pack validator', () => {
    expect(validatePack(CHRISTMAS_PACK)).toEqual([]);
  });

  // documents/proposals/board-36-60.md; 48 is GDD 5.2.
  it.each([
    [36, { start: 1, point: 11, chance: 8, challenge: 6, room: 4, rest: 4, gate: 1, finish: 1 }],
    [48, { start: 1, point: 16, chance: 11, challenge: 8, room: 4, rest: 6, gate: 1, finish: 1 }],
    [60, { start: 1, point: 21, chance: 14, challenge: 10, room: 4, rest: 8, gate: 1, finish: 1 }],
  ] as const)('board %i has the agreed tile mix', (length, mix) => {
    expect(count(length)).toEqual(mix);
  });

  it('splits each board into 4 equal zones and never puts two challenges or room tiles side by side', () => {
    for (const length of [36, 48, 60] as const) {
      const tiles = buildBoard(CHRISTMAS_PACK, length);
      for (const zone of CHRISTMAS_PACK.zones) expect(tiles.filter((tile) => tile.zone === zone.id)).toHaveLength(length / 4);
      tiles.forEach((tile, i) => {
        if (i > 0 && (tile.type === 'challenge' || tile.type === 'room')) expect(tiles[i - 1].type).not.toBe(tile.type);
      });
      expect(tiles.map((tile) => tile.index)).toEqual(tiles.map((_, i) => i));
    }
  });

  it('has the GDD 8.5-8.7 content', () => {
    expect(CHRISTMAS_PACK.chanceCards).toHaveLength(14);
    expect(CHRISTMAS_PACK.challenges).toHaveLength(10);
    expect(CHRISTMAS_PACK.roomEvents).toHaveLength(3);
  });
});

describe('validatePack', () => {
  it('reports a misplaced gate, a long challenge move and a swap that is not last', () => {
    const tiles = [...CHRISTMAS_PACK.boards[36]!];
    [tiles[34], tiles[33]] = [tiles[33], tiles[34]];
    const bad: GamePack = {
      ...CHRISTMAS_PACK,
      boards: { 36: tiles },
      challenges: [{ ...CHRISTMAS_PACK.challenges[0], rewardValue: 3 }],
      chanceCards: [{ id: 'x', title: 'x', description: '', effects: [{ type: 'swapPosition' }, { type: 'shield' }] }],
    };
    const errors = validatePack(bad).join('\n');
    expect(errors).toMatch(/tile 34 must be gate/);
    expect(errors).toMatch(/move reward is at most 2/);
    expect(errors).toMatch(/swapPosition must be the last effect/);
  });

  it('buildBoard refuses a length the pack lacks', () => {
    expect(() => buildBoard({ ...CHRISTMAS_PACK, boards: {} }, 36)).toThrow(/no 36-tile board/);
  });
});
