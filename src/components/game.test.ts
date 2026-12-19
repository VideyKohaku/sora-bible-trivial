import { describe, expect, it } from 'vitest';
import { run, started } from '../game/engine/testkit';
import { GameState } from '../game/types';
import { lastRoundButtonLabel, lastRoundNotice } from './game';

const lastRoundOn = (state: GameState) => run(state, [{ type: 'END_BY_TIME_LIMIT' }]);

describe('last round wording', () => {
  it('names the teams still to play when the first team is on its turn', () => {
    const firstTeamTurn = started(3);
    const [, second, third] = firstTeamTurn.teams.map((team) => team.name);
    expect(lastRoundButtonLabel(firstTeamTurn)).toBe('Vòng cuối (thêm 2 lượt nữa)');
    expect(lastRoundNotice(lastRoundOn(firstTeamTurn))).toBe(`Vòng cuối! Còn lượt: ${second}, ${third}`);
  });

  it('warns that the game ends after this turn when the last team is playing', () => {
    const lastTeamTurn = run(started(3), [{ type: 'NEXT_TURN' }, { type: 'NEXT_TURN' }]);
    expect(lastRoundButtonLabel(lastTeamTurn)).toBe('Vòng cuối (kết thúc sau lượt này)');
    expect(lastRoundNotice(lastRoundOn(lastTeamTurn))).toBe('Vòng cuối! Đây là lượt cuối cùng');
  });

  it('leaves out a team that loses its next turn', () => {
    const firstTeamTurn = started(3);
    const thirdLosesTurn = { ...firstTeamTurn, teams: firstTeamTurn.teams.map((team, index) => (index === 2 ? { ...team, skipNext: true } : team)) };
    expect(lastRoundButtonLabel(thirdLosesTurn)).toBe('Vòng cuối (thêm 1 lượt nữa)');
  });
});
