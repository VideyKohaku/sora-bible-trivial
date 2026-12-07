import { beforeEach, describe, expect, it } from 'vitest';
import { CHRISTMAS_PACK } from '../game/content/packs/christmas';
import { createInitialState, defaultSettings } from '../game/state';
import { localTransport as t } from './local';

// Minimal localStorage for Node.
const store = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    get length() { return store.size; },
    key: (i: number) => [...store.keys()][i] ?? null,
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
  },
});

const CODE = 'ABCDE';
const state = createInitialState({ roomId: 'r1', code: CODE, pack: CHRISTMAS_PACK, settings: defaultSettings(), teamCount: 4 });
const players = () => [...store.keys()].filter((k) => k.startsWith(`tqbr_p_${CODE}_`));

describe('local transport', () => {
  beforeEach(async () => {
    store.clear();
    await t.createRoom({ code: CODE, hostToken: 'h', packSnapshot: CHRISTMAS_PACK, initialState: state });
  });

  it('a host commit never drops a player who joined after the host read the room', async () => {
    const stale = await t.getRoom(CODE);
    await t.joinAsPlayer({ roomId: 'r1', code: CODE, teamId: state.teams[0].id, name: 'An' });
    await t.commitState({ roomId: 'r1', code: CODE, hostToken: 'h', expectedVersion: stale!.stateVersion, nextState: stale!.gameState });
    expect(players()).toHaveLength(1);
  });

  it('commands stay pending until a commit marks them, and kick removes the player', async () => {
    const p = await t.joinAsPlayer({ roomId: 'r1', code: CODE, teamId: state.teams[0].id, name: 'An' });
    await t.sendCommand({ roomId: 'r1', code: CODE, playerId: p.id, turnNumber: 1, kind: 'request_roll', payload: {} });
    const pending = await t.fetchPendingCommands('r1', CODE);
    expect(pending).toHaveLength(1);
    await t.commitState({ roomId: 'r1', code: CODE, hostToken: 'h', expectedVersion: 1, nextState: state, rejectedCommandIds: [pending[0].id] });
    expect(await t.fetchPendingCommands('r1', CODE)).toHaveLength(0);
    await t.kickPlayer({ roomId: 'r1', code: CODE, hostToken: 'h', playerId: p.id });
    expect(players()).toHaveLength(0);
  });
});
