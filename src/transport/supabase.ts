// Supabase adapter: state arrives on the private broadcast channel room:CODE, sent only by host_commit_state (system design 11.3).
import { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { GamePack, GameState, PlayerState } from '../game/types';
import { generateToken } from './ids';
import { RoomBundle, RoomCommand, RoomTransport } from './types';

const RESUBSCRIBE_DELAY_MS = 3000;

function toBundle(row: Record<string, unknown>): RoomBundle {
  return {
    id: String(row.id),
    code: String(row.code),
    stateVersion: Number(row.state_version),
    packSnapshot: row.pack_snapshot as GamePack,
    gameState: row.current_turn as GameState,
  };
}

export function createSupabaseTransport(supabaseClient: SupabaseClient): RoomTransport {
  // The players table sends no DELETE to a filtered subscription, so a kick refreshes the host's roster itself.
  const playerRefreshers = new Set<() => Promise<void>>();

  async function ensureAuthUid(): Promise<string> {
    const { data: sess } = await supabaseClient.auth.getSession();
    if (sess.session?.user?.id) return sess.session.user.id;

    const { data, error } = await supabaseClient.auth.signInAnonymously();
    if (error || !data.user) {
      throw new Error(error?.message ?? 'Không thể khởi tạo phiên ẩn danh Supabase.');
    }
    return data.user.id;
  }

  async function getRoom(code: string): Promise<RoomBundle | null> {
    const { data, error } = await supabaseClient.rpc('get_room_by_code', { p_code: code.trim().toUpperCase() });
    if (error || !data) return null;
    return toBundle(data as Record<string, unknown>);
  }

  async function fetchPlayers(roomId: string): Promise<PlayerState[] | null> {
    const { data } = await supabaseClient.from('players').select('id, name, role, team_key').eq('room_id', roomId).order('created_at');
    if (!data) return null;
    return data.map((row) => ({
      id: String(row.id),
      teamId: row.team_key ? String(row.team_key) : null,
      name: String(row.name),
      role: (row.role as PlayerState['role']) ?? 'advisor',
      isOnline: true,
    }));
  }

  const commitState: RoomTransport['commitState'] = async (params) => {
    const { data, error } = await supabaseClient.rpc('host_commit_state', {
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
  };

  async function fetchPendingCommands(roomId: string): Promise<RoomCommand[]> {
    const { data, error } = await supabaseClient
      .from('commands')
      .select('*')
      .eq('room_id', roomId)
      .eq('status', 'pending')
      .order('created_at', { ascending: true });

    if (error || !data) return [];
    return data as RoomCommand[];
  }

  return {
    modeLabel: 'Supabase Realtime',

    async createRoom(params) {
      await ensureAuthUid(); // create_game_room stores auth.uid() as host_auth_uid
      const { data, error } = await supabaseClient.rpc('create_game_room', {
        p_code: params.code.toUpperCase(),
        p_host_token: params.hostToken,
        p_settings: params.initialState.settings,
        p_pack_snapshot: params.packSnapshot,
        p_current_turn: params.initialState,
        p_teams: params.initialState.teams.map((team) => ({
          name: team.name,
          color: team.color,
          tokenKey: team.tokenKey,
          slogan: team.slogan,
          turnOrder: team.turnOrder,
        })),
      });

      if (error || !data) {
        throw new Error(error?.message ?? 'Không tạo được phòng trên Supabase.');
      }

      const roomRow = data as Record<string, unknown>;
      const roomId = String(roomRow.id);
      // The server picks the room id, so the state written at creation still carries the client's draft id.
      const saved = await commitState({
        roomId,
        code: String(roomRow.code),
        hostToken: params.hostToken,
        expectedVersion: Number(roomRow.state_version),
        nextState: { ...params.initialState, roomId },
      });

      return {
        id: roomId,
        code: String(roomRow.code),
        stateVersion: saved.stateVersion,
        packSnapshot: params.packSnapshot,
        gameState: saved,
        displayKey: String(roomRow.display_key),
      };
    },

    getRoom,

    async serverNow() {
      const { data, error } = await supabaseClient.rpc('server_now');
      if (error || data == null) throw new Error(error?.message ?? 'server_now failed');
      return Number(data);
    },

    async joinAsDisplay(code, displayKey) {
      await ensureAuthUid();
      const { error } = await supabaseClient.rpc('join_as_display', { p_code: code.trim().toUpperCase(), p_key: displayKey });
      if (error) throw new Error(error.message === 'UNAUTHORIZED' ? 'Link màn chiếu không đúng hoặc đã cũ.' : error.message);
    },

    commitState,

    async joinAsPlayer(params) {
      const authUid = await ensureAuthUid();
      const { data, error } = await supabaseClient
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
    },

    async kickPlayer(params) {
      const { error } = await supabaseClient.rpc('host_kick_player', {
        p_room_id: params.roomId,
        p_host_token: params.hostToken,
        p_player_id: params.playerId,
      });
      if (error) throw new Error(error.message);
      await Promise.all([...playerRefreshers].map((refresh) => refresh()));
    },

    async sendCommand(params) {
      const authUid = await ensureAuthUid();
      const { error } = await supabaseClient.from('commands').insert({
        room_id: params.roomId,
        player_id: params.playerId,
        auth_uid: authUid,
        turn_number: params.turnNumber,
        kind: params.kind,
        payload: params.payload,
        client_request_id: generateToken(),
      });

      if (error) throw new Error(error.message);
    },

    fetchPendingCommands: (roomId) => fetchPendingCommands(roomId),

    subscribe(params) {
      const topic = `room:${params.code.toUpperCase()}`;
      let channel: RealtimeChannel | null = null;
      let isClosed = false;
      let retryTimer: number | undefined;

      const refreshPlayers = async () => {
        const players = await fetchPlayers(params.roomId);
        if (players && !isClosed) params.onPlayersChange?.(players);
      };
      if (params.onPlayersChange) playerRefreshers.add(refreshPlayers);

      // Whatever was sent while this client was not subscribed (first join or a reconnect).
      const catchUp = async () => {
        const bundle = await getRoom(params.code);
        if (bundle && !isClosed) params.onState({ ...bundle.gameState, stateVersion: bundle.stateVersion });
        if (params.onPlayersChange) await refreshPlayers();
        if (params.onCommand) (await fetchPendingCommands(params.roomId)).forEach((command) => !isClosed && params.onCommand?.(command));
      };

      const resubscribeLater = () => {
        if (isClosed || retryTimer) return;
        if (channel) void supabaseClient.removeChannel(channel);
        channel = null;
        retryTimer = window.setTimeout(() => {
          retryTimer = undefined;
          void open();
        }, RESUBSCRIBE_DELAY_MS);
      };

      const open = async () => {
        try {
          await ensureAuthUid();
          await supabaseClient.realtime.setAuth();
        } catch {
          resubscribeLater();
          return;
        }
        if (isClosed) return;

        const next = supabaseClient.channel(topic, {
          config: { private: true, ...(params.playerId && { presence: { key: params.playerId } }) },
        });
        next.on('broadcast', { event: 'state' }, ({ payload }) => {
          const message = payload as { stateVersion: number; state: GameState };
          params.onState({ ...message.state, stateVersion: Number(message.stateVersion) });
        });
        if (params.onCommand) {
          next.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'commands', filter: `room_id=eq.${params.roomId}` }, (change) =>
            params.onCommand?.(change.new as RoomCommand),
          );
        }
        if (params.onPlayersChange) {
          next.on('postgres_changes', { event: '*', schema: 'public', table: 'players', filter: `room_id=eq.${params.roomId}` }, () => void refreshPlayers());
        }
        if (params.onPresenceChange) {
          next.on('presence', { event: 'sync' }, () => params.onPresenceChange?.(new Set(Object.keys(next.presenceState()))));
        }
        next.subscribe((status) => {
          if (status === 'SUBSCRIBED') {
            if (params.playerId) void next.track({ playerId: params.playerId, onlineAt: new Date().toISOString() });
            void catchUp();
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            // A new project can fail the first private join with MissingPartition (system design 12.4).
            resubscribeLater();
          }
        });
        channel = next;
      };

      void open();

      return () => {
        isClosed = true;
        playerRefreshers.delete(refreshPlayers);
        if (retryTimer) clearTimeout(retryTimer);
        if (channel) void supabaseClient.removeChannel(channel);
      };
    },
  };
}
