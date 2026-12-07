// Local demo adapter (BroadcastChannel + localStorage): works without .env, only across tabs of one browser.
// Every key has one writer, so tabs never overwrite each other's data:
//   tqbr_room_CODE        room record, host only (state, version, command statuses)
//   tqbr_p_CODE_<id>      one player, written by that phone on join (host deletes it on kick)
//   tqbr_ping_CODE_<id>   presence timestamp, that phone only
//   tqbr_cmd_CODE_<id>    one command, written once by the phone that sent it
import { GamePack, GameState, PlayerState } from '../game/types';
import { generateToken } from './ids';
import { RoomCommand, RoomTransport } from './types';

interface LocalRoomRecord {
  id: string;
  code: string;
  hostToken: string;
  stateVersion: number;
  packSnapshot: GamePack;
  gameState: GameState;
  /** Commands without an entry here are still pending. */
  commandStatus: Record<string, 'processed' | 'rejected'>;
}

interface LocalPlayerEntry {
  joinedAt: number;
  player: PlayerState;
}

const LOCAL_PREFIX = 'tqbr_room_';
const roomKey = (code: string) => LOCAL_PREFIX + code.toUpperCase();
const playerPrefix = (code: string) => `tqbr_p_${code.toUpperCase()}_`;
const pingPrefix = (code: string) => `tqbr_ping_${code.toUpperCase()}_`;
const commandPrefix = (code: string) => `tqbr_cmd_${code.toUpperCase()}_`;

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function readAll<T>(prefix: string): T[] {
  const out: T[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key?.startsWith(prefix)) continue;
    const v = readJson<T>(key);
    if (v) out.push(v);
  }
  return out;
}

function readLocalRoom(code: string): LocalRoomRecord | null {
  const rec = readJson<LocalRoomRecord>(roomKey(code));
  // Rooms saved before the key split have no commandStatus.
  if (rec) rec.commandStatus ??= {};
  return rec;
}

function writeLocalRoom(rec: LocalRoomRecord): void {
  localStorage.setItem(roomKey(rec.code), JSON.stringify(rec));
}

function readPlayers(code: string): PlayerState[] {
  return readAll<LocalPlayerEntry>(playerPrefix(code))
    .sort((a, b) => a.joinedAt - b.joinedAt)
    .map((e) => e.player);
}

function ping(code: string, playerId: string): void {
  localStorage.setItem(pingPrefix(code) + playerId, String(Date.now()));
}

function broadcastLocal(code: string, event: { type: string; payload?: unknown }): void {
  try {
    const ch = new BroadcastChannel(`tqbr_${code.toUpperCase()}`);
    ch.postMessage(event);
    ch.close();
  } catch {
    // Fallback: storage event fires automatically in other tabs
  }
}

export const localTransport: RoomTransport = {
  modeLabel: 'Local Demo (BroadcastChannel)',

  async createRoom(params) {
    const rec: LocalRoomRecord = {
      id: params.initialState.roomId,
      code: params.code.toUpperCase(),
      hostToken: params.hostToken,
      stateVersion: 1,
      packSnapshot: params.packSnapshot,
      gameState: params.initialState,
      commandStatus: {},
    };
    writeLocalRoom(rec);
    return {
      id: rec.id,
      code: rec.code,
      stateVersion: rec.stateVersion,
      packSnapshot: rec.packSnapshot,
      gameState: rec.gameState,
    };
  },

  async getRoom(code) {
    const rec = readLocalRoom(code.trim());
    if (!rec) return null;
    return {
      id: rec.id,
      code: rec.code,
      stateVersion: rec.stateVersion,
      packSnapshot: rec.packSnapshot,
      gameState: rec.gameState,
    };
  },

  async commitState(params) {
    const rec = readLocalRoom(params.code);
    if (!rec) throw new Error('Không tìm thấy phòng cục bộ.');
    if (rec.hostToken !== params.hostToken) throw new Error('Sai host_token.');
    if (rec.stateVersion !== params.expectedVersion) {
      throw new Error('CONFLICT_STATE_VERSION: Có tab Host khác đã cập nhật phòng này.');
    }

    const nextVersion = rec.stateVersion + 1;
    const savedState: GameState = { ...params.nextState, stateVersion: nextVersion };
    rec.stateVersion = nextVersion;
    rec.gameState = savedState;
    for (const id of params.processedCommandIds ?? []) rec.commandStatus[id] = 'processed';
    for (const id of params.rejectedCommandIds ?? []) rec.commandStatus[id] = 'rejected';
    writeLocalRoom(rec);
    broadcastLocal(rec.code, { type: 'STATE', payload: savedState });
    return savedState;
  },

  async joinAsPlayer(params) {
    const rec = readLocalRoom(params.code);
    if (!rec) throw new Error('Không tìm thấy mã phòng.');
    if (rec.gameState.isLocked) throw new Error('Phòng đã bị Host khóa.');

    const player: PlayerState = {
      id: generateToken(),
      teamId: params.teamId,
      name: params.name.trim(),
      role: 'advisor',
      isOnline: true,
    };
    const entry: LocalPlayerEntry = { joinedAt: Date.now(), player };
    localStorage.setItem(playerPrefix(rec.code) + player.id, JSON.stringify(entry));
    ping(rec.code, player.id);
    broadcastLocal(rec.code, { type: 'PLAYERS', payload: readPlayers(rec.code) });
    return player;
  },

  async kickPlayer(params) {
    const rec = readLocalRoom(params.code);
    if (!rec || rec.hostToken !== params.hostToken) return;
    localStorage.removeItem(playerPrefix(rec.code) + params.playerId);
    localStorage.removeItem(pingPrefix(rec.code) + params.playerId);
    broadcastLocal(rec.code, { type: 'PLAYERS', payload: readPlayers(rec.code) });
  },

  async sendCommand(params) {
    if (!readLocalRoom(params.code)) return;
    const cmd: RoomCommand = {
      id: generateToken(),
      room_id: params.roomId,
      player_id: params.playerId,
      turn_number: params.turnNumber,
      kind: params.kind,
      payload: params.payload,
      status: 'pending',
      client_request_id: generateToken(),
      created_at: new Date().toISOString(),
    };
    localStorage.setItem(commandPrefix(params.code) + cmd.id, JSON.stringify(cmd));
    broadcastLocal(params.code, { type: 'COMMAND', payload: cmd });
  },

  async fetchPendingCommands(_roomId, code) {
    const rec = readLocalRoom(code);
    if (!rec) return [];
    return readAll<RoomCommand>(commandPrefix(code))
      .filter((c) => !rec.commandStatus[c.id])
      .sort((a, b) => a.created_at.localeCompare(b.created_at));
  },

  subscribe(params) {
    const upperCode = params.code.toUpperCase();
    const ch = new BroadcastChannel(`tqbr_${upperCode}`);
    ch.onmessage = (ev) => {
      const msg = ev.data as { type: string; payload: unknown };
      if (msg.type === 'STATE' && msg.payload) {
        params.onState(msg.payload as GameState);
      } else if (msg.type === 'COMMAND' && msg.payload && params.onCommand) {
        params.onCommand(msg.payload as RoomCommand);
      } else if (msg.type === 'PLAYERS' && msg.payload && params.onPlayersChange) {
        params.onPlayersChange(msg.payload as PlayerState[]);
      }
    };

    const onStorage = (e: StorageEvent) => {
      if (e.key === roomKey(upperCode) && e.newValue) {
        try {
          params.onState((JSON.parse(e.newValue) as LocalRoomRecord).gameState);
        } catch {
          // ignore parse error
        }
      } else if (e.key?.startsWith(playerPrefix(upperCode))) {
        params.onPlayersChange?.(readPlayers(upperCode));
      }
    };
    window.addEventListener('storage', onStorage);

    // Local presence heartbeat
    let hb: number | undefined;
    if (params.playerId) {
      const beat = () => ping(upperCode, params.playerId!);
      beat();
      hb = window.setInterval(beat, 8000);
    }

    let presenceCheck: number | undefined;
    if (params.onPresenceChange) {
      presenceCheck = window.setInterval(() => {
        const now = Date.now();
        const online = new Set<string>();
        const prefix = pingPrefix(upperCode);
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key?.startsWith(prefix) && now - Number(localStorage.getItem(key)) < 25000) online.add(key.slice(prefix.length));
        }
        params.onPresenceChange?.(online);
      }, 5000);
    }

    return () => {
      ch.close();
      window.removeEventListener('storage', onStorage);
      if (hb) clearInterval(hb);
      if (presenceCheck) clearInterval(presenceCheck);
    };
  },
};
