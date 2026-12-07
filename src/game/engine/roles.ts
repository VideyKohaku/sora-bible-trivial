// Captain / roller rotation among online players (GDD 3.3, system design 7.3 roles).
import { GameState, PlayerRole, PlayerState, TeamState } from '../types';

function nextOnline(members: PlayerState[], afterId: string | null, excludeId?: string | null): string | null {
  if (members.length === 0) return null;
  const start = afterId ? members.findIndex((candidate) => candidate.id === afterId) + 1 : 0;
  for (let offset = 0; offset < members.length; offset++) {
    const player = members[(start + offset) % members.length];
    if (player.isOnline && player.id !== excludeId) return player.id;
  }
  return null;
}

function rolesAfter(members: PlayerState[], afterId: string | null) {
  const captainId = nextOnline(members, afterId);
  // One online player covers both roles.
  const rollerId = captainId ? (nextOnline(members, captainId, captainId) ?? captainId) : null;
  return { captainId, rollerId };
}

const membersOf = (state: GameState, teamId: string) => state.players.filter((player) => player.teamId === teamId);

/** Keeps players[].role in step with the teams' captain/roller ids. */
function withRoleField(state: GameState): GameState {
  const roleOf = (player: PlayerState): PlayerRole => {
    const team = state.teams.find((candidate) => candidate.id === player.teamId);
    if (team?.captainId === player.id) return 'captain';
    if (team?.rollerId === player.id) return 'roller';
    return 'advisor';
  };
  return { ...state, players: state.players.map((player) => ({ ...player, role: roleOf(player) })) };
}

function setRoles(state: GameState, teamId: string, fn: (team: TeamState, members: PlayerState[]) => Partial<TeamState>): GameState {
  const teams = state.teams.map((team) => (team.id === teamId ? { ...team, ...fn(team, membersOf(state, team.id)) } : team));
  return withRoleField({ ...state, teams });
}

/** Hands both roles to the next online players after the current captain. */
export function rotateRoles(state: GameState, teamId: string): GameState {
  return setRoles(state, teamId, (team, members) => rolesAfter(members, team.captainId));
}

/** At turn start: an offline captain is replaced by the next online player. */
export function ensureOnlineCaptain(state: GameState, teamId: string): GameState {
  return setRoles(state, teamId, (team, members) => {
    const captain = members.find((player) => player.id === team.captainId);
    return captain?.isOnline ? {} : rolesAfter(members, team.captainId);
  });
}

/** Fills roles that are empty or point at players who left the team (game start, player sync). */
export function fillMissingRoles(state: GameState): GameState {
  let next = state;
  for (const team of state.teams) {
    const members = membersOf(state, team.id);
    const has = (id: string | null) => members.some((player) => player.id === id);
    if (has(team.captainId) && has(team.rollerId)) continue;
    next = setRoles(next, team.id, (candidate) =>
      has(candidate.captainId)
        ? { rollerId: nextOnline(members, candidate.captainId, candidate.captainId) ?? candidate.captainId }
        : rolesAfter(members, null),
    );
  }
  return withRoleField(next);
}

export function setCaptain(state: GameState, teamId: string, playerId: string): GameState {
  if (!membersOf(state, teamId).some((player) => player.id === playerId)) throw new Error('Player is not in this team');
  return setRoles(state, teamId, (team, members) => ({
    captainId: playerId,
    rollerId: team.rollerId === playerId ? (nextOnline(members, playerId, playerId) ?? playerId) : team.rollerId,
  }));
}
