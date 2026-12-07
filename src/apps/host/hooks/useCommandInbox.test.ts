import { describe, expect, it } from 'vitest';
import { RoomCommand } from '../../../transport/types';
import { commandToAction } from './useCommandInbox';

const makeCommand = (kind: RoomCommand['kind'], payload: Record<string, unknown>): RoomCommand => ({
  id: 'c1',
  room_id: 'r1',
  player_id: 'p1',
  turn_number: 3,
  kind,
  payload,
  status: 'pending',
  client_request_id: 'q1',
  created_at: '2026-12-08T10:00:00.000Z',
});
const base = { playerId: 'p1', turnNumber: 3 };

describe('commandToAction', () => {
  it('maps each phone command to its engine action', () => {
    expect(commandToAction(makeCommand('choose_difficulty', { difficulty: 'hard' }))).toEqual({ type: 'CHOOSE_DIFFICULTY', ...base, difficulty: 'hard' });
    expect(commandToAction(makeCommand('submit_answer', { choice: 2 }))).toEqual({
      type: 'SUBMIT_ANSWER',
      ...base,
      choice: 2,
      receivedAt: Date.parse('2026-12-08T10:00:00.000Z'),
    });
    expect(commandToAction(makeCommand('request_roll', {}))).toEqual({ type: 'ROLL', ...base });
    expect(commandToAction(makeCommand('select_target', { targetTeamId: 'team-2' }))).toEqual({ type: 'SELECT_TARGET', ...base, targetTeamId: 'team-2' });
  });

  it('returns null for an unknown kind', () => {
    expect(commandToAction(makeCommand('bogus' as RoomCommand['kind'], {}))).toBeNull();
  });
});
