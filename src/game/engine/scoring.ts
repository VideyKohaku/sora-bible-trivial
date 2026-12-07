// Rankings (GDD 4.4 item 5): position, then stars, then correct answers; equal on all three shares the rank.
import { TeamState } from '../types';

export interface Ranking {
  teamId: string;
  rank: number;
}

export function computeRankings(teams: TeamState[]): Ranking[] {
  const better = (a: TeamState, b: TeamState) =>
    a.position !== b.position ? a.position > b.position : a.stars !== b.stars ? a.stars > b.stars : a.correctCount > b.correctCount;
  return teams
    .map((t) => ({ teamId: t.id, rank: 1 + teams.filter((o) => better(o, t)).length }))
    .sort((a, b) => a.rank - b.rank);
}
