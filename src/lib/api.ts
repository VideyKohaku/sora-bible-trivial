import { GamePack, GameState, PlayerState } from '../game/types';
import { getSupabaseClient, isSupabaseConfigured } from './supabase';

export type CommandKind = 'submit_answer' | 'request_roll' | 'select_target';

export interface RoomCommand {
  id: string;
  room_id: string;
  player_id: string;
  turn_number: number;
  kind: CommandKind;
  payload: Record<string, unknown>;
  status: 'pending' | 'processed' | 'rejected';
  client_request_id: string;
  created_at: string;
}

export interface RoomBundle {
  id: string;
  code: string;
  stateVersion: number;
  packSnapshot: GamePack;
  gameState: GameState;
}

const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function generateRoomCode(length = 5): string {
  let out = '';
  for (let i = 0; i < length; i++) {
    out += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return out;
}

export function generateToken(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID() + '-' + crypto.randomUUID();
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

// ============================================================================
// LOCAL DEMO ADAPTER (BroadcastChannel + localStorage) — chạy ngay không cần .env
// ============================================================================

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

// ============================================================================
// UNIFIED TRANSPORT API (Supabase + Local fallback)
// ============================================================================

export async function ensurePlayerAuthUid(): Promise<string> {
  const sb = getSupabaseClient();
  if (!sb) {
    let uid = localStorage.getItem('tqbr_local_uid');
    if (!uid) {
      uid = generateToken();
      localStorage.setItem('tqbr_local_uid', uid);
    }
    return uid;
  }

  const { data: sess } = await sb.auth.getSession();
  if (sess.session?.user?.id) return sess.session.user.id;

  const { data, error } = await sb.auth.signInAnonymously();
  if (error || !data.user) {
    throw new Error(error?.message ?? 'Không thể khởi tạo phiên ẩn danh Supabase.');
  }
  return data.user.id;
}

export async function createRoom(params: {
  code: string;
  hostToken: string;
  packSnapshot: GamePack;
  initialState: GameState;
}): Promise<RoomBundle> {
  const sb = getSupabaseClient();
  if (!sb) {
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
  }

  await ensurePlayerAuthUid(); // create_game_room stores auth.uid() as host_auth_uid
  const { data, error } = await sb.rpc('create_game_room', {
    p_code: params.code.toUpperCase(),
    p_host_token: params.hostToken,
    p_settings: params.initialState.settings,
    p_pack_snapshot: params.packSnapshot,
    p_current_turn: params.initialState,
    p_teams: params.initialState.teams.map((t) => ({
      name: t.name,
      color: t.color,
      tokenKey: t.tokenKey,
      slogan: t.slogan,
      turnOrder: t.turnOrder,
    })),
  });

  if (error || !data) {
    throw new Error(error?.message ?? 'Không tạo được phòng trên Supabase.');
  }

  const roomRow = data as Record<string, unknown>;
  const roomId = String(roomRow.id);
  const stateWithId: GameState = { ...params.initialState, roomId };

  // Đồng bộ roomId thật vào snapshot ban đầu
  await sb.rpc('host_commit_state', {
    p_room_id: roomId,
    p_host_token: params.hostToken,
    p_expected_version: 1,
    p_next_state: stateWithId,
  });

  return {
    id: roomId,
    code: String(roomRow.code),
    stateVersion: 2,
    packSnapshot: params.packSnapshot,
    gameState: { ...stateWithId, stateVersion: 2 },
  };
}

export async function fetchRoomByCode(code: string): Promise<RoomBundle | null> {
  const upper = code.trim().toUpperCase();
  const sb = getSupabaseClient();
  if (!sb) {
    const rec = readLocalRoom(upper);
    if (!rec) return null;
    return {
      id: rec.id,
      code: rec.code,
      stateVersion: rec.stateVersion,
      packSnapshot: rec.packSnapshot,
      gameState: rec.gameState,
    };
  }

  const { data, error } = await sb.rpc('get_room_by_code', { p_code: upper });
  if (error || !data) return null;
  const row = data as Record<string, unknown>;
  return {
    id: String(row.id),
    code: String(row.code),
    stateVersion: Number(row.state_version),
    packSnapshot: row.pack_snapshot as GamePack,
    gameState: row.current_turn as GameState,
  };
}

export async function commitHostState(params: {
  roomId: string;
  code: string;
  hostToken: string;
  expectedVersion: number;
  nextState: GameState;
  processedCommandIds?: string[];
  rejectedCommandIds?: string[];
}): Promise<GameState> {
  const sb = getSupabaseClient();
  if (!sb) {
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
  }

  const { data, error } = await sb.rpc('host_commit_state', {
    p_room_id: params.roomId,
    p_host_token: params.hostToken,
    p_expected_version: params.expectedVersion,
    p_next_state: params.nextState,
    p_processed_command_ids: params.processedCommandIds ?? [],
    p_rejected_command_ids: params.rejectedCommandIds ?? [],
  });

  if (error || !data) {
    throw new Error(error?.message ?? 'CONFLICT_OR_UNAUTHORIZED');
  }

  const row = data as Record<string, unknown>;
  return {
    ...(row.current_turn as GameState),
    stateVersion: Number(row.state_version),
  };
}

export async function joinRoomAsPlayer(params: {
  roomId: string;
  code: string;
  teamId: string;
  name: string;
}): Promise<PlayerState> {
  const authUid = await ensurePlayerAuthUid();
  const sb = getSupabaseClient();

  if (!sb) {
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
  }

  const { data, error } = await sb
    .from('players')
    .insert({
      room_id: params.roomId,
      team_id: null,
      team_key: params.teamId,
      auth_uid: authUid,
      name: params.name.trim(),
      role: 'advisor',
    })
    .select('id, name, role, team_key')
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? 'Không thể tham gia phòng.');
  }

  return {
    id: String(data.id),
    teamId: String(data.team_key ?? params.teamId),
    name: String(data.name),
    role: 'advisor',
    isOnline: true,
  };
}

export async function kickPlayerFromRoom(params: {
  roomId: string;
  code: string;
  hostToken: string;
  playerId: string;
}): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) {
    const rec = readLocalRoom(params.code);
    if (!rec || rec.hostToken !== params.hostToken) return;
    rec.players = rec.players.filter((p) => p.id !== params.playerId);
    writeLocalRoom(rec);
    broadcastLocal(rec.code, { type: 'PLAYERS', payload: rec.players });
    return;
  }

  const { error } = await sb.rpc('host_kick_player', {
    p_room_id: params.roomId,
    p_host_token: params.hostToken,
    p_player_id: params.playerId,
  });
  if (error) throw new Error(error.message);
}

export async function sendPlayerCommand(params: {
  roomId: string;
  code: string;
  playerId: string;
  turnNumber: number;
  kind: CommandKind;
  payload: Record<string, unknown>;
}): Promise<void> {
  const clientRequestId = generateToken();
  const sb = getSupabaseClient();

  if (!sb) {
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
      client_request_id: clientRequestId,
      created_at: new Date().toISOString(),
    };
    rec.commands.push(cmd);
    writeLocalRoom(rec);
    broadcastLocal(rec.code, { type: 'COMMAND', payload: cmd });
    return;
  }

  const authUid = await ensurePlayerAuthUid();
  const { error } = await sb.from('commands').insert({
    room_id: params.roomId,
    player_id: params.playerId,
    auth_uid: authUid,
    turn_number: params.turnNumber,
    kind: params.kind,
    payload: params.payload,
    client_request_id: clientRequestId,
  });

  if (error) throw new Error(error.message);
}

export async function fetchPendingCommands(roomId: string, code: string): Promise<RoomCommand[]> {
  const sb = getSupabaseClient();
  if (!sb) {
    const rec = readLocalRoom(code);
    return rec ? rec.commands.filter((c) => c.status === 'pending') : [];
  }

  const { data, error } = await sb
    .from('commands')
    .select('*')
    .eq('room_id', roomId)
    .eq('status', 'pending')
    .order('created_at', { ascending: true });

  if (error || !data) return [];
  return data as RoomCommand[];
}

export function subscribeToRoom(params: {
  roomId: string;
  code: string;
  playerId?: string;
  onState: (state: GameState) => void;
  onCommand?: (cmd: RoomCommand) => void;
  onPlayersChange?: (players: PlayerState[]) => void;
  onPresenceChange?: (onlinePlayerIds: Set<string>) => void;
}): () => void {
  const upperCode = params.code.toUpperCase();
  const sb = getSupabaseClient();

  if (!sb) {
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
  }

  // Supabase Realtime: postgres_changes + Presence
  const channel = sb.channel(`room:${upperCode}`, {
    config: { presence: { key: params.playerId ?? `host-${Date.now()}` } },
  });

  channel
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `id=eq.${params.roomId}` },
      (payload) => {
        const row = payload.new as Record<string, unknown>;
        if (row.current_turn) {
          const st = row.current_turn as GameState;
          params.onState({ ...st, stateVersion: Number(row.state_version ?? st.stateVersion) });
        }
      }
    )
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'commands', filter: `room_id=eq.${params.roomId}` },
      (payload) => {
        if (params.onCommand) {
          params.onCommand(payload.new as RoomCommand);
        }
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'players', filter: `room_id=eq.${params.roomId}` },
      async () => {
        if (!params.onPlayersChange) return;
        const { data } = await sb.from('players').select('id, name, role, team_key').eq('room_id', params.roomId);
        if (data) {
          params.onPlayersChange(
            data.map((p) => ({
              id: String(p.id),
              teamId: p.team_key ? String(p.team_key) : null,
              name: String(p.name),
              role: (p.role as PlayerState['role']) ?? 'advisor',
              isOnline: true,
            }))
          );
        }
      }
    )
    .on('presence', { event: 'sync' }, () => {
      if (!params.onPresenceChange) return;
      const state = channel.presenceState();
      params.onPresenceChange(new Set(Object.keys(state)));
    })
    .subscribe(async (status) => {
      if (status === 'SUBSCRIBED' && params.playerId) {
        await channel.track({ playerId: params.playerId, onlineAt: new Date().toISOString() });
      }
    });

  return () => {
    void sb.removeChannel(channel);
  };
}

export function getTransportModeLabel(): string {
  return isSupabaseConfigured ? 'Supabase Realtime' : 'Local Demo (BroadcastChannel)';
}
