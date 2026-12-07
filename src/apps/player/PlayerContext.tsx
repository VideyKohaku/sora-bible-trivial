import { createContext, useContext } from 'react';
import { GamePack, GameState, PlayerState, TeamState } from '../../game/types';
import { CommandKind } from '../../transport/types';

export interface PlayerContextValue {
  state: GameState;
  pack: GamePack;
  me: PlayerState | null;
  myTeam: TeamState | null;
  sendCommand: (kind: CommandKind, payload: Record<string, unknown>) => Promise<void>;
  leave: () => void;
}

export const PlayerContext = createContext<PlayerContextValue | null>(null);

export function usePlayer(): PlayerContextValue {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer must be used inside PlayerContext');
  return ctx;
}
