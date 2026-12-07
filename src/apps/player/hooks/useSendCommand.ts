import { useCallback } from 'react';
import { GameState } from '../../../game/types';
import { transport } from '../../../transport';
import { CommandKind } from '../../../transport/types';
import { PlayerSession } from './usePlayerSession';

/** Sends a command for the current turn; the host validates phase, turn and role (system design 11.4). */
export function useSendCommand(session: PlayerSession | null, state: GameState | null) {
  const turnNumber = state?.turn?.turnNumber ?? 0;
  return useCallback(
    async (kind: CommandKind, payload: Record<string, unknown>) => {
      if (!session) return;
      await transport.sendCommand({ roomId: session.roomId, code: session.code, playerId: session.playerId, turnNumber, kind, payload });
    },
    [session, turnNumber],
  );
}
