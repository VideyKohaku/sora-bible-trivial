import { createContext, useContext } from 'react';
import { GamePack, GameState } from '../../game/types';
import { HostDispatch } from './hooks/useHostController';

export interface HostContextValue {
  code: string;
  state: GameState;
  pack: GamePack;
  dispatch: HostDispatch;
  hostToken: string;
  links: { player: string; display: string };
}

export const HostContext = createContext<HostContextValue | null>(null);

export function useHost(): HostContextValue {
  const ctx = useContext(HostContext);
  if (!ctx) throw new Error('useHost must be used inside HostContext');
  return ctx;
}
