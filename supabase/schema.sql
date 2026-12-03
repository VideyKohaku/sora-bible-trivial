-- Team Quiz Board Race — Supabase Schema & Security Setup
-- Chạy script này trong Supabase SQL Editor trước khi dùng chế độ Supabase thật.
-- Yêu cầu bật Anonymous Sign-Ins trong Supabase Dashboard -> Authentication -> Providers.

create extension if not exists pgcrypto;

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  host_token_hash text not null,
  phase text not null default 'LOBBY',
  state_version integer not null default 1,
  is_locked boolean not null default false,
  settings jsonb not null default '{}'::jsonb,
  pack_snapshot jsonb not null,
  current_turn jsonb not null,
  last_activity timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists rooms_code_idx on public.rooms (code);
create index if not exists rooms_last_activity_idx on public.rooms (last_activity);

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
  auth_uid uuid,
  name text not null,
  role text not null default 'advisor',
  created_at timestamptz not null default now()
);

create table if not exists public.commands (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  auth_uid uuid,
  turn_number integer not null default 0,
  kind text not null check (kind in ('submit_answer', 'request_roll', 'select_target')),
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

-- View công khai an toàn (ẩn host_token_hash khỏi mọi API SELECT)
create or replace view public.rooms_public as
select
  id,
  code,
  phase,
  state_version,
  is_locked,
  settings,
  pack_snapshot,
  current_turn,
  last_activity,
  created_at
from public.rooms;

-- RLS
alter table public.rooms enable row level security;
alter table public.teams enable row level security;
alter table public.players enable row level security;
alter table public.commands enable row level security;
alter table public.answers enable row level security;

-- Không cho SELECT/UPDATE/DELETE trực tiếp bảng rooms (đọc qua RPC get_room_by_code hoặc view nếu cần)
create policy "rooms_no_direct_write" on public.rooms for all using (false) with check (false);

-- Teams & Players: chỉ đọc theo room_id (dùng qua RPC hoặc filter room_id)
create policy "teams_select_by_room" on public.teams for select using (true);
create policy "players_select_by_room" on public.players for select using (true);
create policy "players_insert_self" on public.players for insert
  with check (auth.uid() is not null and (auth_uid is null or auth_uid = auth.uid()));

-- Commands: player chỉ insert lệnh cho chính auth_uid của mình
create policy "commands_insert_self" on public.commands for insert
  with check (
    auth.uid() is not null
    and auth_uid = auth.uid()
    and exists (
      select 1 from public.players p
      where p.id = player_id and p.room_id = commands.room_id and p.auth_uid = auth.uid()
    )
  );
create policy "commands_select_all" on public.commands for select using (true);

create policy "answers_select_all" on public.answers for select using (true);

-- Helper hash token
create or replace function public.hash_host_token(p_token text)
returns text
language sql
immutable
as $$
  select encode(digest(p_token, 'sha256'), 'hex');
$$;

-- Tạo phòng mới (trả về bản ghi an toàn không lộ host_token_hash)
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
set search_path = public
as $$
declare
  v_room public.rooms;
  v_team jsonb;
begin
  insert into public.rooms (code, host_token_hash, phase, state_version, settings, pack_snapshot, current_turn)
  values (
    upper(p_code),
    public.hash_host_token(p_host_token),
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
    'current_turn', v_room.current_turn
  );
end;
$$;

-- Đọc phòng theo mã code (không cho select toàn bộ bảng rooms)
create or replace function public.get_room_by_code(p_code text)
returns jsonb
language sql
security definer
set search_path = public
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

-- Host commit GameState với kiểm tra host_token + CAS state_version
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
set search_path = public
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

  if array_length(p_processed_command_ids, 1) > 0 then
    update public.commands
    set status = 'processed'
    where room_id = p_room_id and id = any(p_processed_command_ids);
  end if;

  if array_length(p_rejected_command_ids, 1) > 0 then
    update public.commands
    set status = 'rejected'
    where room_id = p_room_id and id = any(p_rejected_command_ids);
  end if;

  return jsonb_build_object(
    'id', v_updated.id,
    'state_version', v_updated.state_version,
    'phase', v_updated.phase,
    'current_turn', v_updated.current_turn
  );
end;
$$;

-- Host kick player
create or replace function public.host_kick_player(
  p_room_id uuid,
  p_host_token text,
  p_player_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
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

-- Bật Realtime cho rooms, players, commands (trong Supabase Dashboard hoặc câu lệnh dưới)
alter publication supabase_realtime add table public.rooms;
alter publication supabase_realtime add table public.players;
alter publication supabase_realtime add table public.commands;

-- Dọn phòng cũ quá 24 giờ (chạy qua pg_cron nếu bật extension pg_cron)
-- select cron.schedule('cleanup-old-quiz-rooms', '0 * * * *', $$
--   delete from public.rooms where last_activity < now() - interval '24 hours';
-- $$);
