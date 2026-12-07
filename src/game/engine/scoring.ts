// Rankings (GDD 4.4 item 5): position, then stars, then correct answers; equal on all three shares the rank.
import { TeamState } from '../types';

export interface Ranking {
  teamId: string;
  rank: number;
}

export function computeRankings(teams: TeamState[]): Ranking[] {
  const isAhead = (candidate: TeamState, other: TeamState) =>
    candidate.position !== other.position
      ? candidate.position > other.position
      : candidate.stars !== other.stars
        ? candidate.stars > other.stars
        : candidate.correctCount > other.correctCount;
  return teams
    .map((team) => ({ teamId: team.id, rank: 1 + teams.filter((other) => isAhead(other, team)).length }))
    .sort((left, right) => left.rank - right.rank);
}
