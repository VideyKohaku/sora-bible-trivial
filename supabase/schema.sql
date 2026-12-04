-- Team Quiz Board Race: Supabase schema (matches system design 1.1, sections 10.2, 10.4, 11.3, 12, 13, 21)
-- Safe to re-run. Before running:
--   1. Enable Anonymous Sign-Ins (Authentication -> Providers).
--   2. Enable Realtime Authorization / private channels, turn off "Allow public access" (Realtime -> Settings).

create extension if not exists pgcrypto with schema extensions;

-- ============ Tables ============

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  host_token_hash text not null,
  host_auth_uid uuid not null,
  display_key_hash text not null,
  phase text not null default 'LOBBY',
  state_version integer not null default 1,
  is_locked boolean not null default false,
  settings jsonb not null default '{}'::jsonb,
  pack_snapshot jsonb not null,
  current_turn jsonb not null,
  last_activity timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists rooms_last_activity_idx on public.rooms (last_activity);
create index if not exists rooms_host_auth_uid_idx on public.rooms (host_auth_uid);

create table if not exists public.room_displays (
  room_id uuid not null references public.rooms(id) on delete cascade,
  auth_uid uuid not null,
  created_at timestamptz not null default now(),
  primary key (room_id, auth_uid)
);

create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  name text not null,
  color text not null,
  token_key text not null,
  slogan text not null default '',
  turn_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.players (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  team_id uuid references public.teams(id) on delete set null,
  team_key text not null default 'team-1',
  auth_uid uuid not null,
  name text not null,
  role text not null default 'advisor',
  created_at timestamptz not null default now()
);
create index if not exists players_room_auth_idx on public.players (room_id, auth_uid);

create table if not exists public.commands (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  auth_uid uuid not null,
  turn_number integer not null default 0,
  kind text not null check (kind in ('choose_difficulty', 'submit_answer', 'request_roll', 'select_target')),
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending', 'processed', 'rejected')),
  client_request_id text not null,
  created_at timestamptz not null default now(),
  unique (room_id, client_request_id)
);
create index if not exists commands_room_pending_idx on public.commands (room_id, status, created_at);

create table if not exists public.answers (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  team_id text not null,
  player_id text,
  question_id text not null,
  choice integer,
  is_correct boolean not null default false,
  created_at timestamptz not null default now()
);

-- Old view removed: rooms are read only through RPC get_room_by_code (10.2)
drop view if exists public.rooms_public;

-- ============ Helper ============

-- On Supabase, pgcrypto lives in the extensions schema
create or replace function public.hash_host_token(p_token text)
returns text
language sql
immutable
set search_path = ''
as $$
  select encode(extensions.digest(p_token, 'sha256'), 'hex');
$$;

create or replace function public.is_room_host(p_room_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.rooms r
    where r.id = p_room_id and r.host_auth_uid = auth.uid()
  );
$$;

-- Host, player or display of the room (10.2)
create or replace function public.is_room_member(p_room_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null and (
    exists (select 1 from public.rooms r where r.id = p_room_id and r.host_auth_uid = auth.uid())
    or exists (select 1 from public.players p where p.room_id = p_room_id and p.auth_uid = auth.uid())
    or exists (select 1 from public.room_displays d where d.room_id = p_room_id and d.auth_uid = auth.uid())
  );
$$;

-- Realtime channel topic is 'room:CODE' (11.3)
create or replace function public.is_room_member_by_topic(p_topic text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select public.is_room_member(r.id)
    from public.rooms r
    where p_topic like 'room:%' and r.code = upper(substr(p_topic, 6))
  ), false);
$$;

-- ============ Table RLS ============

alter table public.rooms enable row level security;
alter table public.room_displays enable row level security;
alter table public.teams enable row level security;
alter table public.players enable row level security;
alter table public.commands enable row level security;
alter table public.answers enable row level security;

-- rooms, room_displays: no policies, so clients cannot read or write them directly, only through RPC
drop policy if exists "rooms_no_direct_write" on public.rooms;

drop policy if exists "teams_select_by_room" on public.teams;
drop policy if exists "teams_select_member" on public.teams;
create policy "teams_select_member" on public.teams for select to authenticated
  using (public.is_room_member(room_id));

drop policy if exists "players_select_by_room" on public.players;
drop policy if exists "players_select_member" on public.players;
-- auth_uid = auth.uid(): insert ... returning must read the new row, which is_room_member cannot see yet
create policy "players_select_member" on public.players for select to authenticated
  using (auth_uid = auth.uid() or public.is_room_member(room_id));

drop policy if exists "players_insert_self" on public.players;
create policy "players_insert_self" on public.players for insert to authenticated
  with check (auth_uid = auth.uid());

drop policy if exists "commands_select_all" on public.commands;
drop policy if exists "commands_select_host_or_sender" on public.commands;
create policy "commands_select_host_or_sender" on public.commands for select to authenticated
  using (auth_uid = auth.uid() or public.is_room_host(room_id));

drop policy if exists "commands_insert_self" on public.commands;
create policy "commands_insert_self" on public.commands for insert to authenticated
  with check (
    auth_uid = auth.uid()
    and exists (
      select 1 from public.players p
      where p.id = player_id and p.room_id = commands.room_id and p.auth_uid = auth.uid()
    )
  );

drop policy if exists "answers_select_all" on public.answers;
drop policy if exists "answers_select_host" on public.answers;
create policy "answers_select_host" on public.answers for select to authenticated
  using (public.is_room_host(room_id));

-- ============ RLS on realtime.messages (11.3, checklist 21 item 3) ============

drop policy if exists "room_members_receive" on realtime.messages;
create policy "room_members_receive" on realtime.messages for select to authenticated
  using (public.is_room_member_by_topic(realtime.topic()));

-- Clients may only send presence; the 'state' event is sent only by host_commit_state
drop policy if exists "room_members_presence" on realtime.messages;
create policy "room_members_presence" on realtime.messages for insert to authenticated
  with check (
    realtime.messages.extension = 'presence'
    and public.is_room_member_by_topic(realtime.topic())
  );

-- ============ RPC ============

create or replace function public.server_now()
returns bigint
language sql
volatile
set search_path = ''
as $$
  select (extract(epoch from clock_timestamp()) * 1000)::bigint;
$$;

-- Create a room; returns display_key once (13.3). Host must sign in anonymously first.
create or replace function public.create_game_room(
  p_code text,
  p_host_token text,
  p_settings jsonb,
  p_pack_snapshot jsonb,
  p_current_turn jsonb,
  p_teams jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room public.rooms;
  v_team jsonb;
  v_display_key text := encode(extensions.gen_random_bytes(16), 'hex');
begin
  if auth.uid() is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  insert into public.rooms (code, host_token_hash, host_auth_uid, display_key_hash, phase, state_version, settings, pack_snapshot, current_turn)
  values (
    upper(p_code),
    public.hash_host_token(p_host_token),
    auth.uid(),
    public.hash_host_token(v_display_key),
    coalesce(p_current_turn->>'phase', 'LOBBY'),
    1,
    p_settings,
    p_pack_snapshot,
    p_current_turn
  )
  returning * into v_room;

  for v_team in select * from jsonb_array_elements(p_teams)
  loop
    insert into public.teams (room_id, name, color, token_key, slogan, turn_order)
    values (
      v_room.id,
      v_team->>'name',
      v_team->>'color',
      v_team->>'tokenKey',
      coalesce(v_team->>'slogan', ''),
      coalesce((v_team->>'turnOrder')::int, 0)
    );
  end loop;

  return jsonb_build_object(
    'id', v_room.id,
    'code', v_room.code,
    'phase', v_room.phase,
    'state_version', v_room.state_version,
    'is_locked', v_room.is_locked,
    'settings', v_room.settings,
    'pack_snapshot', v_room.pack_snapshot,
    'current_turn', v_room.current_turn,
    'display_key', v_display_key
  );
end;
$$;

-- Read a room by code (anyone with the code can read it; hashes are not exposed)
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
    'current_turn', r.current_turn,
    'last_activity', r.last_activity
  )
  from public.rooms r
  where r.code = upper(p_code)
  limit 1;
$$;

-- Host commits GameState: check host_token + CAS, then send state over private Broadcast (11.3)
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
    current_turn = p_next_state,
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
    jsonb_build_object('stateVersion', v_updated.state_version, 'state', v_updated.current_turn),
    'state',
    'room:' || v_updated.code,
    true
  );

  return jsonb_build_object(
    'id', v_updated.id,
    'state_version', v_updated.state_version,
    'phase', v_updated.phase,
    'current_turn', v_updated.current_turn
  );
end;
$$;

create or replace function public.host_kick_player(
  p_room_id uuid,
  p_host_token text,
  p_player_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.rooms
    where id = p_room_id and host_token_hash = public.hash_host_token(p_host_token)
  ) then
    raise exception 'UNAUTHORIZED';
  end if;

  delete from public.players where id = p_player_id and room_id = p_room_id;
end;
$$;

-- Display authenticates with the display key (13.3)
create or replace function public.join_as_display(p_code text, p_key text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room_id uuid;
begin
  if auth.uid() is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  select id into v_room_id from public.rooms
  where code = upper(p_code) and display_key_hash = public.hash_host_token(p_key);

  if v_room_id is null then
    raise exception 'UNAUTHORIZED';
  end if;

  insert into public.room_displays (room_id, auth_uid)
  values (v_room_id, auth.uid())
  on conflict do nothing;
end;
$$;

-- Open the Controller on another device: move host_auth_uid to the new device (12.3)
create or replace function public.claim_host(p_code text, p_host_token text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  update public.rooms
  set host_auth_uid = auth.uid(), last_activity = now()
  where code = upper(p_code) and host_token_hash = public.hash_host_token(p_host_token);

  if not found then
    raise exception 'UNAUTHORIZED';
  end if;
end;
$$;

-- ============ Realtime publication: only commands, players for the host (checklist 21 item 8) ============

do $$
begin
  if exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'rooms') then
    alter publication supabase_realtime drop table public.rooms;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'commands') then
    alter publication supabase_realtime add table public.commands;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'players') then
    alter publication supabase_realtime add table public.players;
  end if;
end $$;

-- ============ Delete rooms idle for 24 hours (checklist 21 item 9, needs pg_cron) ============
-- select cron.schedule('cleanup-old-quiz-rooms', '0 * * * *', $$
--   delete from public.rooms where last_activity < now() - interval '24 hours';
-- $$);
