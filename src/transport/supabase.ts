// Supabase adapter. Phase 2 replaces postgres_changes on rooms with the private broadcast channel (system design 11.3).
import { SupabaseClient } from '@supabase/supabase-js';
import { GamePack, GameState, PlayerState } from '../game/types';
import { generateToken } from './ids';
import { RoomCommand, RoomTransport } from './types';

export function createSupabaseTransport(sb: SupabaseClient): RoomTransport {
  async function ensureAuthUid(): Promise<string> {
    const { data: sess } = await sb.auth.getSession();
    if (sess.session?.user?.id) return sess.session.user.id;

    const { data, error } = await sb.auth.signInAnonymously();
    if (error || !data.user) {
      throw new Error(error?.message ?? 'Không thể khởi tạo phiên ẩn danh Supabase.');
    }
    return data.user.id;
  }

  return {
    modeLabel: 'Supabase Realtime',

    async createRoom(params) {
      await ensureAuthUid(); // create_game_room stores auth.uid() as host_auth_uid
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

      // Sync the real roomId into the initial snapshot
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
    },

    async getRoom(code) {
      const { data, error } = await sb.rpc('get_room_by_code', { p_code: code.trim().toUpperCase() });
      if (error || !data) return null;
      const row = data as Record<string, unknown>;
      return {
        id: String(row.id),
        code: String(row.code),
        stateVersion: Number(row.state_version),
        packSnapshot: row.pack_snapshot as GamePack,
        gameState: row.current_turn as GameState,
      };
    },

    async commitState(params) {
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
    },

    async joinAsPlayer(params) {
      const authUid = await ensureAuthUid();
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
    },

    async kickPlayer(params) {
      const { error } = await sb.rpc('host_kick_player', {
        p_room_id: params.roomId,
        p_host_token: params.hostToken,
        p_player_id: params.playerId,
      });
      if (error) throw new Error(error.message);
    },

    async sendCommand(params) {
      const authUid = await ensureAuthUid();
      const { error } = await sb.from('commands').insert({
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

    async fetchPendingCommands(roomId) {
      const { data, error } = await sb
        .from('commands')
        .select('*')
        .eq('room_id', roomId)
        .eq('status', 'pending')
        .order('created_at', { ascending: true });

      if (error || !data) return [];
      return data as RoomCommand[];
    },

    subscribe(params) {
      const channel = sb.channel(`room:${params.code.toUpperCase()}`, {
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
    },
  };
}
