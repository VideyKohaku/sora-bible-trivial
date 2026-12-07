import { useEffect, useRef, useState } from 'react';
import { GameState } from '../../../game/types';
import { isSupabaseConfigured } from '../../../lib/supabase';
import { transport } from '../../../transport';

const SESSION_KEY = 'tqbr_player';
// Local mode runs every player as a tab of one browser, so each tab keeps its own identity.
// Real phones (Supabase) use localStorage so a player survives closing the browser (system design 13.1).
const store: Storage = isSupabaseConfigured ? localStorage : sessionStorage;

export interface PlayerSession {
  code: string;
  roomId: string;
  playerId: string;
  teamId: string;
  name: string;
}

function readSaved(): PlayerSession | null {
  try {
    const raw = store.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as PlayerSession) : null;
  } catch {
    return null;
  }
}

/** Join / rejoin from localStorage / leave (system design 13.2). */
export function usePlayerSession(routeCode: string) {
  const [session, setSession] = useState<PlayerSession | null>(() => {
    const saved = readSaved();
    // A link to another room starts a fresh join.
    return saved && (!routeCode || saved.code === routeCode) ? saved : null;
  });

  async function join(args: { code: string; roomId: string; teamId: string; name: string }) {
    const player = await transport.joinAsPlayer(args);
    const next: PlayerSession = { code: args.code, roomId: args.roomId, playerId: player.id, teamId: args.teamId, name: player.name };
    store.setItem(SESSION_KEY, JSON.stringify(next));
    setSession(next);
  }

  function leave() {
    store.removeItem(SESSION_KEY);
    setSession(null);
  }

  return { session, join, leave };
}

/**
 * Back to Join when the host kicked this player: they were in state.players and are gone now.
 * shortcut: a player who reloads before the host's first SYNC_PLAYERS is treated as kicked; add a players lookup to the transport if that bites.
 */
export function useKickWatch(state: GameState | null, session: PlayerSession | null, leave: () => void): void {
  const seen = useRef(false);
  const present = Boolean(state && session && state.players.some((player) => player.id === session.playerId));
  const rejoined = useRef(session != null);

  useEffect(() => {
    if (!state || !session) return;
    if (present) {
      seen.current = true;
      rejoined.current = false;
    } else if (seen.current || rejoined.current) {
      seen.current = false;
      rejoined.current = false;
      leave();
    }
  }, [state, session, present, leave]);
}
