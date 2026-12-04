// Phase 0: verify the schema on a real Supabase project (system design 12.4, tests B, D, E + broadcast).
// Run: node --env-file=.env scripts/phase0-verify.mjs
// Creates one room whose code starts with "ZT"; clean up with SQL: delete from public.rooms where code like 'ZT%';
import { createClient } from '@supabase/supabase-js';

const URL = process.env.VITE_SUPABASE_URL;
const KEY = process.env.VITE_SUPABASE_ANON_KEY;
if (!URL || !KEY) throw new Error('Missing VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY');

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function client(signIn = true) {
  const sb = createClient(URL, KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  let uid = null;
  if (signIn) {
    const { data, error } = await sb.auth.signInAnonymously();
    if (error) throw new Error(`signInAnonymously: ${error.message}`);
    uid = data.user.id;
    await sb.realtime.setAuth(data.session.access_token);
  }
  return { sb, uid };
}

function listen(sb, code) {
  return new Promise((resolve) => {
    const got = [];
    const ch = sb
      .channel(`room:${code}`, { config: { private: true } })
      .on('broadcast', { event: 'state' }, (m) => got.push(m.payload))
      .subscribe((status, err) => {
        if (status !== 'SUBSCRIBED' && status !== 'CHANNEL_ERROR' && status !== 'TIMED_OUT') return;
        resolve({ ch, status, err: err?.message, got });
      });
  });
}

const host = await client();
const pB = await client();
const pC = await client();
const disp = await client();
const stranger = await client();
const anon = await client(false);

// --- Create room ---
const code = 'ZT' + Math.random().toString(36).slice(2, 5).toUpperCase();
const hostToken = crypto.randomUUID();
const created = await host.sb.rpc('create_game_room', {
  p_code: code,
  p_host_token: hostToken,
  p_settings: {},
  p_pack_snapshot: {},
  p_current_turn: { phase: 'LOBBY' },
  p_teams: [{ name: 'A', color: '#f00', tokenKey: 'x', turnOrder: 0 }],
});
check('host creates room', !created.error && !!created.data?.display_key, created.error?.message);
if (created.error) process.exit(1);
const roomId = created.data.id;
const displayKey = created.data.display_key;
console.log(`room ${code} ${roomId}`);

const noAuthCreate = await anon.sb.rpc('create_game_room', {
  p_code: code + 'X', p_host_token: 'x', p_settings: {}, p_pack_snapshot: {}, p_current_turn: {}, p_teams: [],
});
check('signed-out client cannot create room', !!noAuthCreate.error, noAuthCreate.error?.message);

// --- Players join ---
const joinB = await pB.sb.from('players').insert({ room_id: roomId, auth_uid: pB.uid, name: 'B' }).select('id').single();
check('player B joins', !joinB.error, joinB.error?.message);
const joinC = await pC.sb.from('players').insert({ room_id: roomId, auth_uid: pC.uid, name: 'C' }).select('id').single();
check('player C joins', !joinC.error, joinC.error?.message);
const fakeJoin = await stranger.sb.from('players').insert({ room_id: roomId, auth_uid: pB.uid, name: 'fake' });
check("cannot join with someone else's auth_uid", !!fakeJoin.error, fakeJoin.error?.message);
if (!joinB.data || !joinC.data) {
  console.log(`\nStopped: players could not join. Clean up: delete from public.rooms where code = '${code}';`);
  process.exit(1);
}
const playerB = joinB.data.id;
const playerC = joinC.data.id;

// --- Display ---
const badDisp = await stranger.sb.rpc('join_as_display', { p_code: code, p_key: 'wrong' });
check('display with wrong key is rejected', !!badDisp.error, badDisp.error?.message);
const okDisp = await disp.sb.rpc('join_as_display', { p_code: code, p_key: displayKey });
check('display with correct key joins', !okDisp.error, okDisp.error?.message);

// --- Commands ---
const cmd = (sb, player_id, auth_uid, id) =>
  sb.from('commands').insert({ room_id: roomId, player_id, auth_uid, kind: 'submit_answer', payload: { choice: 1 }, client_request_id: id });
const own = await cmd(pB.sb, playerB, pB.uid, 'b1').select('id').single();
check('B sends a command as itself', !own.error, own.error?.message);
const impA = await cmd(pB.sb, playerC, pB.uid, 'b2');
check('B impersonating C (player_id) is rejected', !!impA.error, impA.error?.message);
const impB = await cmd(pB.sb, playerC, pC.uid, 'b3');
check('B impersonating C (auth_uid) is rejected', !!impB.error, impB.error?.message);
const ownC = await cmd(pC.sb, playerC, pC.uid, 'c1');
check('C sends a command as itself', !ownC.error, ownC.error?.message);

const hostCmds = await host.sb.from('commands').select('id').eq('room_id', roomId);
check('host reads all commands of the room', hostCmds.data?.length === 2, `${hostCmds.data?.length} rows`);
const bCmds = await pB.sb.from('commands').select('player_id').eq('room_id', roomId);
check('B sees only its own commands', bCmds.data?.length === 1 && bCmds.data[0].player_id === playerB, `${bCmds.data?.length} rows`);

// --- Test E: enumeration ---
for (const [who, c] of [['stranger', stranger], ['signed-out', anon]]) {
  for (const t of ['rooms', 'room_displays', 'teams', 'players', 'commands', 'answers']) {
    const r = await c.sb.from(t).select('*').limit(5);
    check(`E: ${who} cannot read ${t}`, !!r.error || r.data.length === 0, r.error?.message ?? `${r.data.length} rows`);
  }
  const v = await c.sb.from('rooms_public').select('*').limit(1);
  check(`E: ${who} has no rooms_public`, !!v.error, v.error?.message);
}
const bRooms = await pB.sb.from('rooms').select('*');
check('E: player cannot read rooms directly either', !!bRooms.error || bRooms.data.length === 0);

// --- Test B: unauthorized writes ---
const upd = await pB.sb.from('rooms').update({ phase: 'HACKED' }).eq('id', roomId).select();
const wrongTok = await pB.sb.rpc('host_commit_state', { p_room_id: roomId, p_host_token: 'wrong', p_expected_version: 1, p_next_state: { phase: 'HACKED' } });
check('B: commit RPC with wrong token is rejected', !!wrongTok.error, wrongTok.error?.message);
const claim = await stranger.sb.rpc('claim_host', { p_code: code, p_host_token: 'wrong' });
check('B: claim_host with wrong token is rejected', !!claim.error, claim.error?.message);
const kick = await pB.sb.rpc('host_kick_player', { p_room_id: roomId, p_host_token: 'wrong', p_player_id: playerC });
check('B: kick with wrong token is rejected', !!kick.error, kick.error?.message);
const after = await anon.sb.rpc('get_room_by_code', { p_code: code });
check('B: direct update on rooms has no effect', after.data?.phase === 'LOBBY' && (upd.data?.length ?? 0) === 0, after.data?.phase);

// --- Broadcast (G1) + test D ---
const lHost = await listen(host.sb, code);
const lB = await listen(pB.sb, code);
const lDisp = await listen(disp.sb, code);
const lStr = await listen(stranger.sb, code);
check('host subscribes to private channel', lHost.status === 'SUBSCRIBED', lHost.err);
check('player subscribes to private channel', lB.status === 'SUBSCRIBED', lB.err);
check('display subscribes to private channel', lDisp.status === 'SUBSCRIBED', lDisp.err);
check('D: stranger cannot subscribe', lStr.status !== 'SUBSCRIBED', lStr.status);

const forged = await lB.ch.send({ type: 'broadcast', event: 'state', payload: { forged: true } });

const commit = await host.sb.rpc('host_commit_state', {
  p_room_id: roomId, p_host_token: hostToken, p_expected_version: 1, p_next_state: { phase: 'LOBBY', marker: 'v2' },
  p_processed_command_ids: own.data ? [own.data.id] : [],
});
check('host commit with correct token', !commit.error && commit.data?.state_version === 2, commit.error?.message);
const cas = await host.sb.rpc('host_commit_state', { p_room_id: roomId, p_host_token: hostToken, p_expected_version: 1, p_next_state: { phase: 'LOBBY' } });
check('CAS: commit with stale version is rejected', !!cas.error, cas.error?.message);

await sleep(3000);
const gotV2 = (l) => l.got.some((p) => p.stateVersion === 2 && p.state?.marker === 'v2');
check('G1: player receives state via broadcast', gotV2(lB), `${lB.got.length} msg`);
check('G1: display receives state via broadcast', gotV2(lDisp), `${lDisp.got.length} msg`);
check('D: stranger receives no state', lStr.got.length === 0, `${lStr.got.length} msg`);
check('D: player cannot forge a state event', !lHost.got.some((p) => p.forged) && !lDisp.got.some((p) => p.forged), `send=${forged}`);

const bStatus = await pB.sb.from('commands').select('status').eq('client_request_id', 'b1').single();
check('command is marked processed', bStatus.data?.status === 'processed', bStatus.data?.status);

for (const c of [host, pB, pC, disp, stranger]) await c.sb.removeAllChannels();

const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} PASS. Clean up: delete from public.rooms where code = '${code}';`);
process.exit(failed ? 1 : 0);
