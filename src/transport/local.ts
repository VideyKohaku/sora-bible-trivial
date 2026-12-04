// Local demo adapter (BroadcastChannel + localStorage): works without .env, only across tabs of one browser.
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
  players: PlayerState[];
  commands: RoomCommand[];
  presence: Record<string, number>;
}

const LOCAL_PREFIX = 'tqbr_room_';

function readLocalRoom(code: string): LocalRoomRecord | null {
  try {
    const raw = localStorage.getItem(LOCAL_PREFIX + code.toUpperCase());
    return raw ? (JSON.parse(raw) as LocalRoomRecord) : null;
  } catch {
    return null;
  }
}

function writeLocalRoom(rec: LocalRoomRecord): void {
  localStorage.setItem(LOCAL_PREFIX + rec.code.toUpperCase(), JSON.stringify(rec));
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
      players: [],
      commands: [],
      presence: {},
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
    const rec = readLocalRoom(code.trim().toUpperCase());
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
    const processedSet = new Set(params.processedCommandIds ?? []);
    const rejectedSet = new Set(params.rejectedCommandIds ?? []);

    rec.stateVersion = nextVersion;
    rec.gameState = savedState;
    rec.commands = rec.commands.map((c) => {
      if (processedSet.has(c.id)) return { ...c, status: 'processed' };
      if (rejectedSet.has(c.id)) return { ...c, status: 'rejected' };
      return c;
    });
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
    rec.players.push(player);
    rec.presence[player.id] = Date.now();
    writeLocalRoom(rec);
    broadcastLocal(rec.code, { type: 'PLAYERS', payload: rec.players });
    return player;
  },

  async kickPlayer(params) {
    const rec = readLocalRoom(params.code);
    if (!rec || rec.hostToken !== params.hostToken) return;
    rec.players = rec.players.filter((p) => p.id !== params.playerId);
    writeLocalRoom(rec);
    broadcastLocal(rec.code, { type: 'PLAYERS', payload: rec.players });
  },

  async sendCommand(params) {
    const rec = readLocalRoom(params.code);
    if (!rec) return;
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
    rec.commands.push(cmd);
    writeLocalRoom(rec);
    broadcastLocal(rec.code, { type: 'COMMAND', payload: cmd });
  },

  async fetchPendingCommands(_roomId, code) {
    const rec = readLocalRoom(code);
    return rec ? rec.commands.filter((c) => c.status === 'pending') : [];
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
      if (e.key !== LOCAL_PREFIX + upperCode || !e.newValue) return;
      try {
        const rec = JSON.parse(e.newValue) as LocalRoomRecord;
        params.onState(rec.gameState);
        params.onPlayersChange?.(rec.players);
      } catch {
        // ignore parse error
      }
    };
    window.addEventListener('storage', onStorage);

    // Local presence heartbeat
    let hb: number | undefined;
    if (params.playerId) {
      const ping = () => {
        const rec = readLocalRoom(upperCode);
        if (!rec) return;
        rec.presence[params.playerId!] = Date.now();
        writeLocalRoom(rec);
      };
      ping();
      hb = window.setInterval(ping, 8000);
    }

    let presenceCheck: number | undefined;
    if (params.onPresenceChange) {
      presenceCheck = window.setInterval(() => {
        const rec = readLocalRoom(upperCode);
        if (!rec) return;
        const now = Date.now();
        const online = new Set<string>();
        Object.entries(rec.presence).forEach(([pid, ts]) => {
          if (now - ts < 25000) online.add(pid);
        });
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
