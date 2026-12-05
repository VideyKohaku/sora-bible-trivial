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
    const s = lobby();
    expect(s.phase).toBe('LOBBY');
    expect(s.teams.map((t) => t.color)).toEqual([1, 2, 3, 4]);
    expect(s.teams[0].name).toBe('Đoàn Chăn Chiên');
  });
});

describe('reduce (lobby)', () => {
  it('syncs players and toggles lock without touching stateVersion', () => {
    const s = lobby();
    const players = [{ id: 'p1', teamId: 'team-1', name: 'Bảo', role: 'advisor' as const, isOnline: true }];
    const a = reduce(s, { type: 'SYNC_PLAYERS', players }, ctx);
    expect(a.players).toEqual(players);
    const b = reduce(a, { type: 'TOGGLE_LOCK' }, ctx);
    expect(b.isLocked).toBe(true);
    expect(b.stateVersion).toBe(s.stateVersion);
  });

  it('refuses actions that are not implemented yet', () => {
    expect(() => reduce(lobby(), { type: 'START_GAME' }, ctx)).toThrow(/Not implemented/);
  });
});

describe('team profiles (GDD 8.3)', () => {
  it('uses pack presets and library avatars by default', () => {
    const s = lobby();
    expect(s.teams[0].tokenKey).toBe('shepherd');
    expect(s.teams[0].avatar).toBe('/packs/giang-sinh/avatars/shepherd.png');
  });

  it('takes custom names and avatars at creation, including a swap', () => {
    const s = createInitialState({
      roomId: 'r1', code: 'ABCDE', pack: CHRISTMAS_PACK, settings: defaultSettings(), teamCount: 2,
      teams: [{ name: '  Nhóm A ', avatarKey: 'magi' }, { name: 'Nhóm B', avatarKey: 'shepherd' }],
    });
    expect(s.teams.map((t) => [t.name, t.tokenKey])).toEqual([['Nhóm A', 'magi'], ['Nhóm B', 'shepherd']]);
  });

  it('rejects duplicate avatars at creation', () => {
    const make = () => createInitialState({
      roomId: 'r1', code: 'ABCDE', pack: CHRISTMAS_PACK, settings: defaultSettings(), teamCount: 2,
      teams: [{ name: 'A', avatarKey: 'magi' }, { name: 'B', avatarKey: 'magi' }],
    });
    expect(make).toThrow(/share an avatar/);
  });

  it('SET_TEAM_PROFILE renames and changes avatar in the lobby', () => {
    const s = reduce(lobby(), { type: 'SET_TEAM_PROFILE', teamId: 'team-1', name: 'Đoàn Mới', avatarKey: 'phao-lo' }, ctx);
    expect(s.teams[0]).toMatchObject({ name: 'Đoàn Mới', tokenKey: 'phao-lo', avatar: '/packs/giang-sinh/avatars/phao-lo.png' });
  });

  it('SET_TEAM_PROFILE rejects bad input and other phases', () => {
    const s = lobby();
    expect(() => reduce(s, { type: 'SET_TEAM_PROFILE', teamId: 'team-1', avatarKey: 'magi' }, ctx)).toThrow(/share an avatar/);
    expect(() => reduce(s, { type: 'SET_TEAM_PROFILE', teamId: 'team-1', avatarKey: 'nobody' }, ctx)).toThrow(/Unknown avatar/);
    expect(() => reduce(s, { type: 'SET_TEAM_PROFILE', teamId: 'team-1', name: '   ' }, ctx)).toThrow(/Team name/);
    expect(() => reduce({ ...s, phase: 'TURN_START' }, { type: 'SET_TEAM_PROFILE', teamId: 'team-1', name: 'X' }, ctx)).toThrow(/lobby/);
  });
});
