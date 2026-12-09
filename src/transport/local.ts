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
    const value = readJson<T>(key);
    if (value) out.push(value);
  }
  return out;
}

function readLocalRoom(code: string): LocalRoomRecord | null {
  const room = readJson<LocalRoomRecord>(roomKey(code));
  // Rooms saved before the key split have no commandStatus.
  if (room) room.commandStatus ??= {};
  return room;
}

function writeLocalRoom(room: LocalRoomRecord): void {
  localStorage.setItem(roomKey(room.code), JSON.stringify(room));
}

function readPlayers(code: string): PlayerState[] {
  return readAll<LocalPlayerEntry>(playerPrefix(code))
    .sort((left, right) => left.joinedAt - right.joinedAt)
    .map((entry) => entry.player);
}

function ping(code: string, playerId: string): void {
  localStorage.setItem(pingPrefix(code) + playerId, String(Date.now()));
}

function broadcastLocal(code: string, event: { type: string; payload?: unknown }): void {
  try {
    const channel = new BroadcastChannel(`tqbr_${code.toUpperCase()}`);
    channel.postMessage(event);
    channel.close();
  } catch {
    // Fallback: storage event fires automatically in other tabs
  }
}

export const localTransport: RoomTransport = {
  modeLabel: 'Local Demo (BroadcastChannel)',

  async createRoom(params) {
    const room: LocalRoomRecord = {
      id: params.initialState.roomId,
      code: params.code.toUpperCase(),
      hostToken: params.hostToken,
      stateVersion: 1,
      packSnapshot: params.packSnapshot,
      gameState: params.initialState,
      commandStatus: {},
    };
    writeLocalRoom(room);
    return {
      id: room.id,
      code: room.code,
      stateVersion: room.stateVersion,
      packSnapshot: room.packSnapshot,
      gameState: room.gameState,
      displayKey: null,
    };
  },

  async serverNow() {
    return Date.now();
  },

  async joinAsDisplay() {
    // Every tab of one browser already reads the room.
  },

  async getRoom(code) {
    const room = readLocalRoom(code.trim());
    if (!room) return null;
    return {
      id: room.id,
      code: room.code,
      stateVersion: room.stateVersion,
      packSnapshot: room.packSnapshot,
      gameState: room.gameState,
    };
  },

  async commitState(params) {
    const room = readLocalRoom(params.code);
    if (!room) throw new Error('Không tìm thấy phòng cục bộ.');
    if (room.hostToken !== params.hostToken) throw new Error('Sai host_token.');
    if (room.stateVersion !== params.expectedVersion) {
      throw new Error('CONFLICT_STATE_VERSION: Có tab Host khác đã cập nhật phòng này.');
    }

    const nextVersion = room.stateVersion + 1;
    const savedState: GameState = { ...params.nextState, stateVersion: nextVersion };
    room.stateVersion = nextVersion;
    room.gameState = savedState;
    for (const id of params.processedCommandIds ?? []) room.commandStatus[id] = 'processed';
    for (const id of params.rejectedCommandIds ?? []) room.commandStatus[id] = 'rejected';
    writeLocalRoom(room);
    broadcastLocal(room.code, { type: 'STATE', payload: savedState });
    return savedState;
  },

  async joinAsPlayer(params) {
    const room = readLocalRoom(params.code);
    if (!room) throw new Error('Không tìm thấy mã phòng.');
    if (room.gameState.isLocked) throw new Error('Phòng đã bị Host khóa.');

    const player: PlayerState = {
      id: generateToken(),
      teamId: params.teamId,
      name: params.name.trim(),
      role: 'advisor',
      isOnline: true,
    };
    const entry: LocalPlayerEntry = { joinedAt: Date.now(), player };
    localStorage.setItem(playerPrefix(room.code) + player.id, JSON.stringify(entry));
    ping(room.code, player.id);
    broadcastLocal(room.code, { type: 'PLAYERS', payload: readPlayers(room.code) });
    return player;
  },

  async kickPlayer(params) {
    const room = readLocalRoom(params.code);
    if (!room || room.hostToken !== params.hostToken) return;
    localStorage.removeItem(playerPrefix(room.code) + params.playerId);
    localStorage.removeItem(pingPrefix(room.code) + params.playerId);
    broadcastLocal(room.code, { type: 'PLAYERS', payload: readPlayers(room.code) });
  },

  async sendCommand(params) {
    if (!readLocalRoom(params.code)) return;
    const command: RoomCommand = {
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
    localStorage.setItem(commandPrefix(params.code) + command.id, JSON.stringify(command));
    broadcastLocal(params.code, { type: 'COMMAND', payload: command });
  },

  async fetchPendingCommands(_roomId, code) {
    const room = readLocalRoom(code);
    if (!room) return [];
    return readAll<RoomCommand>(commandPrefix(code))
      .filter((command) => !room.commandStatus[command.id])
      .sort((left, right) => left.created_at.localeCompare(right.created_at));
  },

  subscribe(params) {
    const upperCode = params.code.toUpperCase();
    const channel = new BroadcastChannel(`tqbr_${upperCode}`);
    channel.onmessage = (event) => {
      const msg = event.data as { type: string; payload: unknown };
      if (msg.type === 'STATE' && msg.payload) {
        params.onState(msg.payload as GameState);
      } else if (msg.type === 'COMMAND' && msg.payload && params.onCommand) {
        params.onCommand(msg.payload as RoomCommand);
      } else if (msg.type === 'PLAYERS' && msg.payload && params.onPlayersChange) {
        params.onPlayersChange(msg.payload as PlayerState[]);
      }
    };

    const onStorage = (event: StorageEvent) => {
      if (event.key === roomKey(upperCode) && event.newValue) {
        try {
          params.onState((JSON.parse(event.newValue) as LocalRoomRecord).gameState);
        } catch {
          // A half-written value is skipped; the next write fires again.
        }
      } else if (event.key?.startsWith(playerPrefix(upperCode))) {
        params.onPlayersChange?.(readPlayers(upperCode));
      }
    };
    window.addEventListener('storage', onStorage);

    let heartbeat: number | undefined;
    if (params.playerId) {
      const beat = () => ping(upperCode, params.playerId!);
      beat();
      heartbeat = window.setInterval(beat, 8000);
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
      channel.close();
      window.removeEventListener('storage', onStorage);
      if (heartbeat) clearInterval(heartbeat);
      if (presenceCheck) clearInterval(presenceCheck);
    };
  },
};
