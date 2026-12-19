import { useMemo, useState } from 'react';
import { CHRISTMAS_PACK } from '../../../game/content/packs/christmas';
import { createInitialState } from '../../../game/state';
import { GameSettings } from '../../../game/types';
import { generateRoomCode, generateToken, transport } from '../../../transport';

const tokenKey = (code: string) => `tqbr_host_${code.toUpperCase()}`;
const displayKeyKey = (code: string) => `tqbr_display_${code.toUpperCase()}`;
const LAST_CODE_KEY = 'tqbr_host_last';

export interface CreateRoomArgs {
  settings: GameSettings;
  teamCount: number;
  teams: Array<{ name: string; avatarKey: string }>;
}

export interface HostSession {
  code: string | null;
  /** host_token for this room from localStorage; null means this browser is not the host. */
  hostToken: string | null;
  /** Key for the display link; the server returns it only when the room is created. */
  displayKey: string | null;
  /** Last room this browser hosted, offered on the create screen. */
  lastCode: string | null;
  busy: boolean;
  error: string | null;
  createRoom: (args: CreateRoomArgs) => Promise<void>;
}

export function useHostSession(routeCode: string | null): HostSession {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hostToken = useMemo(() => (routeCode ? localStorage.getItem(tokenKey(routeCode)) : null), [routeCode]);
  const displayKey = useMemo(() => (routeCode ? localStorage.getItem(displayKeyKey(routeCode)) : null), [routeCode]);
  const lastCode = useMemo(() => localStorage.getItem(LAST_CODE_KEY), [routeCode]);

  async function createRoom({ settings, teamCount, teams }: CreateRoomArgs) {
    setBusy(true);
    setError(null);
    try {
      const code = generateRoomCode();
      const token = generateToken();
      const initialState = createInitialState({ roomId: crypto.randomUUID(), code, pack: CHRISTMAS_PACK, settings, teamCount, teams });
      const room = await transport.createRoom({ code, hostToken: token, packSnapshot: CHRISTMAS_PACK, initialState });
      localStorage.setItem(tokenKey(room.code), token);
      if (room.displayKey) localStorage.setItem(displayKeyKey(room.code), room.displayKey);
      localStorage.setItem(LAST_CODE_KEY, room.code);
      window.location.hash = `host=${room.code}`;
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : String(failure));
    } finally {
      setBusy(false);
    }
  }

  return { code: routeCode, hostToken, displayKey, lastCode, busy, error, createRoom };
}
