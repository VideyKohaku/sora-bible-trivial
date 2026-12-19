-- Audit (7): rename rooms.current_turn -> state; drop the unused teams / answers tables and players.team_id.
-- For a database built from schema.sql before 2026-12-09. A new database only needs schema.sql.
-- Rooms open while this runs break: older clients still send p_current_turn.

begin;

-- The column always held the whole GameState, not only the current turn
alter table public.rooms rename column current_turn to state;

-- Teams and the answer log live in GameState; nothing read these
alter table public.players drop column team_id;
drop table public.answers;
drop table public.teams;

-- The signature changed (p_current_turn, p_teams -> p_state), so create or replace would add an overload
drop function public.create_game_room(text, text, jsonb, jsonb, jsonb, jsonb);

create function public.create_game_room(
  p_code text,
  p_host_token text,
  p_settings jsonb,
  p_pack_snapshot jsonb,
  p_state jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room public.rooms;
  v_display_key text := encode(extensions.gen_random_bytes(16), 'hex');
begin
  if auth.uid() is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  insert into public.rooms (code, host_token_hash, host_auth_uid, display_key_hash, phase, state_version, settings, pack_snapshot, state)
  values (
    upper(p_code),
    public.hash_host_token(p_host_token),
    auth.uid(),
    public.hash_host_token(v_display_key),
    coalesce(p_state->>'phase', 'LOBBY'),
    1,
    p_settings,
    p_pack_snapshot,
    p_state
  )
  returning * into v_room;

  return jsonb_build_object(
    'id', v_room.id,
    'code', v_room.code,
    'phase', v_room.phase,
    'state_version', v_room.state_version,
    'is_locked', v_room.is_locked,
    'settings', v_room.settings,
    'pack_snapshot', v_room.pack_snapshot,
    'state', v_room.state,
    'display_key', v_display_key
  );
end;
$$;

create or replace function public.get_room_by_code(p_code text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', r.id,
    'code', r.code,
    'phase', r.phase,
    'state_version', r.state_version,
    'is_locked', r.is_locked,
    'settings', r.settings,
    'pack_snapshot', r.pack_snapshot,
    'state', r.state,
    'last_activity', r.last_activity
  )
  from public.rooms r
  where r.code = upper(p_code)
  limit 1;
$$;

create or replace function public.host_commit_state(
  p_room_id uuid,
  p_host_token text,
  p_expected_version integer,
  p_next_state jsonb,
  p_processed_command_ids uuid[] default '{}',
  p_rejected_command_ids uuid[] default '{}'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_updated public.rooms;
begin
  update public.rooms
  set
    state = p_next_state,
    phase = coalesce(p_next_state->>'phase', phase),
    state_version = state_version + 1,
    is_locked = coalesce((p_next_state->>'isLocked')::boolean, is_locked),
    last_activity = now()
  where id = p_room_id
    and host_token_hash = public.hash_host_token(p_host_token)
    and state_version = p_expected_version
  returning * into v_updated;

  if not found then
    raise exception 'CONFLICT_OR_UNAUTHORIZED';
  end if;

  if coalesce(array_length(p_processed_command_ids, 1), 0) > 0 then
    update public.commands set status = 'processed'
    where room_id = p_room_id and id = any(p_processed_command_ids);
  end if;

  if coalesce(array_length(p_rejected_command_ids, 1), 0) > 0 then
    update public.commands set status = 'rejected'
    where room_id = p_room_id and id = any(p_rejected_command_ids);
  end if;

  perform realtime.send(
    jsonb_build_object('stateVersion', v_updated.state_version, 'state', v_updated.state),
    'state',
    'room:' || v_updated.code,
    true
  );

  return jsonb_build_object(
    'id', v_updated.id,
    'state_version', v_updated.state_version,
    'phase', v_updated.phase,
    'state', v_updated.state
  );
end;
$$;

commit;
