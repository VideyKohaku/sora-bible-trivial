import { describe, expect, it } from 'vitest';
import { CHRISTMAS_PACK } from '../content/packs/christmas';
import { createInitialState, defaultSettings } from '../state';
import { EngineContext } from '../types';
import { reduce } from './reduce';

const ctx: EngineContext = { pack: CHRISTMAS_PACK, questionBank: [], now: 0, rng: () => 0 };
const lobby = () =>
  createInitialState({ roomId: 'r1', code: 'ABCDE', pack: CHRISTMAS_PACK, settings: defaultSettings(), teamCount: 4 });

describe('initial state', () => {
  it('builds teams from pack presets with fixed colour slots', () => {
    const state = lobby();
    expect(state.phase).toBe('LOBBY');
    expect(state.teams.map((team) => team.color)).toEqual([1, 2, 3, 4]);
    expect(state.teams[0].name).toBe('Đoàn Chăn Chiên');
  });
});

describe('reduce (lobby)', () => {
  it('syncs players and toggles lock without touching stateVersion', () => {
    const state = lobby();
    const players = [{ id: 'p1', teamId: 'team-1', name: 'Bảo', role: 'advisor' as const, isOnline: true }];
    const synced = reduce(state, { type: 'SYNC_PLAYERS', players }, ctx);
    expect(synced.players).toEqual(players);
    const locked = reduce(synced, { type: 'TOGGLE_LOCK' }, ctx);
    expect(locked.isLocked).toBe(true);
    expect(locked.stateVersion).toBe(state.stateVersion);
  });

});

describe('team profiles (GDD 8.3)', () => {
  it('uses pack presets and library avatars by default', () => {
    const state = lobby();
    expect(state.teams[0].tokenKey).toBe('shepherd');
    expect(state.teams[0].avatar).toBe('/packs/giang-sinh/avatars/shepherd.png');
  });

  it('takes custom names and avatars at creation, including a swap', () => {
    const state = createInitialState({
      roomId: 'r1', code: 'ABCDE', pack: CHRISTMAS_PACK, settings: defaultSettings(), teamCount: 2,
      teams: [{ name: '  Nhóm A ', avatarKey: 'magi' }, { name: 'Nhóm B', avatarKey: 'shepherd' }],
    });
    expect(state.teams.map((team) => [team.name, team.tokenKey])).toEqual([['Nhóm A', 'magi'], ['Nhóm B', 'shepherd']]);
  });

  it('rejects duplicate avatars at creation', () => {
    const make = () => createInitialState({
      roomId: 'r1', code: 'ABCDE', pack: CHRISTMAS_PACK, settings: defaultSettings(), teamCount: 2,
      teams: [{ name: 'A', avatarKey: 'magi' }, { name: 'B', avatarKey: 'magi' }],
    });
    expect(make).toThrow(/share an avatar/);
  });

  it('SET_TEAM_PROFILE renames and changes avatar in the lobby', () => {
    const state = reduce(lobby(), { type: 'SET_TEAM_PROFILE', teamId: 'team-1', name: 'Đoàn Mới', avatarKey: 'phao-lo' }, ctx);
    expect(state.teams[0]).toMatchObject({ name: 'Đoàn Mới', tokenKey: 'phao-lo', avatar: '/packs/giang-sinh/avatars/phao-lo.png' });
  });

  it('SET_TEAM_PROFILE rejects bad input and other phases', () => {
    const state = lobby();
    expect(() => reduce(state, { type: 'SET_TEAM_PROFILE', teamId: 'team-1', avatarKey: 'magi' }, ctx)).toThrow(/share an avatar/);
    expect(() => reduce(state, { type: 'SET_TEAM_PROFILE', teamId: 'team-1', avatarKey: 'nobody' }, ctx)).toThrow(/Unknown avatar/);
    expect(() => reduce(state, { type: 'SET_TEAM_PROFILE', teamId: 'team-1', name: '   ' }, ctx)).toThrow(/Team name/);
    expect(() => reduce({ ...state, phase: 'TURN_START' }, { type: 'SET_TEAM_PROFILE', teamId: 'team-1', name: 'X' }, ctx)).toThrow(/Not allowed in TURN_START/);
  });
});
