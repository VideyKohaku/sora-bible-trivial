import { createContext, useContext } from 'react';
import { GamePack, GameState } from '../../game/types';

export interface DisplayContextValue {
  state: GameState;
  pack: GamePack;
  countdown: number | null;
  playerLink: string;
}

export const DisplayContext = createContext<DisplayContextValue | null>(null);

export function useDisplay(): DisplayContextValue {
  const ctx = useContext(DisplayContext);
  if (!ctx) throw new Error('useDisplay must be used inside DisplayContext');
  return ctx;
}
