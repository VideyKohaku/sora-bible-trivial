// Board helpers (system design 8.4): the board is read from pack data, never generated.
import { BoardLength, GamePack, Tile } from '../types';

export function buildBoard(pack: GamePack, length: BoardLength): Tile[] {
  const defs = pack.boards[length];
  if (!defs) throw new Error(`Pack has no ${length}-tile board`);
  return defs.map((tileDef, index) => ({ ...tileDef, index }));
}

/** Index of the gate tile (N-2): teams never pass it except by winning. */
export const gateIndex = (length: number) => length - 2;
export const finishIndex = (length: number) => length - 1;
