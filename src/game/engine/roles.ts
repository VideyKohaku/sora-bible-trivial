// Captain / roller rotation among online players (GDD 3.3, system design 7.3 roles).
import { GameState, PlayerRole, PlayerState, TeamState } from '../types';

function nextOnline(members: PlayerState[], afterId: string | null, excludeId?: string | null): string | null {
  if (members.length === 0) return null;
  const start = afterId ? members.findIndex((p) => p.id === afterId) + 1 : 0;
  for (let k = 0; k < members.length; k++) {
    const p = members[(start + k) % members.length];
    if (p.isOnline && p.id !== excludeId) return p.id;
  }
  return null;
}

function rolesAfter(members: PlayerState[], afterId: string | null) {
  const captainId = nextOnline(members, afterId);
  // One online player covers both roles.
  const rollerId = captainId ? (nextOnline(members, captainId, captainId) ?? captainId) : null;
  return { captainId, rollerId };
}

const membersOf = (s: GameState, teamId: string) => s.players.filter((p) => p.teamId === teamId);

/** Keeps players[].role in step with the teams' captain/roller ids. */
function withRoleField(s: GameState): GameState {
  const roleOf = (p: PlayerState): PlayerRole => {
    const team = s.teams.find((t) => t.id === p.teamId);
    if (team?.captainId === p.id) return 'captain';
    if (team?.rollerId === p.id) return 'roller';
    return 'advisor';
  };
  return { ...s, players: s.players.map((p) => ({ ...p, role: roleOf(p) })) };
}

function setRoles(s: GameState, teamId: string, fn: (t: TeamState, members: PlayerState[]) => Partial<TeamState>): GameState {
  const teams = s.teams.map((t) => (t.id === teamId ? { ...t, ...fn(t, membersOf(s, t.id)) } : t));
  return withRoleField({ ...s, teams });
}

/** Hands both roles to the next online players after the current captain. */
export function rotateRoles(s: GameState, teamId: string): GameState {
  return setRoles(s, teamId, (t, members) => rolesAfter(members, t.captainId));
}

/** At turn start: an offline captain is replaced by the next online player. */
export function ensureOnlineCaptain(s: GameState, teamId: string): GameState {
  return setRoles(s, teamId, (t, members) => {
    const captain = members.find((p) => p.id === t.captainId);
    return captain?.isOnline ? {} : rolesAfter(members, t.captainId);
  });
}

/** Fills roles that are empty or point at players who left the team (game start, player sync). */
export function fillMissingRoles(s: GameState): GameState {
  let next = s;
  for (const team of s.teams) {
    const members = membersOf(s, team.id);
    const has = (id: string | null) => members.some((p) => p.id === id);
    if (has(team.captainId) && has(team.rollerId)) continue;
    next = setRoles(next, team.id, (t) =>
      has(t.captainId)
        ? { rollerId: nextOnline(members, t.captainId, t.captainId) ?? t.captainId }
        : rolesAfter(members, null),
    );
  }
  return withRoleField(next);
}

export function setCaptain(s: GameState, teamId: string, playerId: string): GameState {
  if (!membersOf(s, teamId).some((p) => p.id === playerId)) throw new Error('Player is not in this team');
  return setRoles(s, teamId, (t, members) => ({
    captainId: playerId,
    rollerId: t.rollerId === playerId ? (nextOnline(members, playerId, playerId) ?? playerId) : t.rollerId,
  }));
}
