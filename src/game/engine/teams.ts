// Team name + avatar (GDD 8.3): free name, avatar from pack.avatarLibrary, no two teams share an avatar.
import { TEAM_NAME_MAX } from '../rules';
import { GamePack, TeamState } from '../types';

export function avatarSrc(pack: GamePack, key: string): string {
  const def = pack.avatarLibrary.find((a) => a.key === key);
  if (!def) throw new Error(`Unknown avatar: ${key}`);
  return def.src;
}

export function cleanTeamName(name: string): string {
  const clean = name.trim();
  if (!clean || clean.length > TEAM_NAME_MAX) throw new Error(`Team name must be 1-${TEAM_NAME_MAX} characters`);
  return clean;
}

export function assertUniqueAvatars(teams: TeamState[]): void {
  const keys = teams.map((t) => t.tokenKey);
  if (new Set(keys).size !== keys.length) throw new Error('Two teams share an avatar');
}

/** Returns teams with one team's name and/or avatar changed; throws on an invalid change. */
export function setTeamProfile(
  teams: TeamState[],
  pack: GamePack,
  teamId: string,
  patch: { name?: string; avatarKey?: string },
): TeamState[] {
  const team = teams.find((t) => t.id === teamId);
  if (!team) throw new Error(`Unknown team: ${teamId}`);
  const next = { ...team };
  if (patch.name !== undefined) next.name = cleanTeamName(patch.name);
  if (patch.avatarKey !== undefined) {
    next.avatar = avatarSrc(pack, patch.avatarKey);
    next.tokenKey = patch.avatarKey;
  }
  const result = teams.map((t) => (t.id === teamId ? next : t));
  assertUniqueAvatars(result);
  return result;
}
