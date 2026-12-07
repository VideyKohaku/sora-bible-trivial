// Pack checks (system design 8.3). Returns readable errors; an empty list means the pack is usable.
import { BOARD_LENGTHS, CHALLENGE_MAX_STEPS, EVENT_MOVE_CAP, MAX_TEAMS } from '../../rules';
import { GamePack } from '../../types';

export function validatePack(pack: GamePack): string[] {
  const errors: string[] = [];
  const zoneIds = new Set(pack.zones.map((z) => z.id));

  for (const length of BOARD_LENGTHS) {
    const tiles = pack.boards[length];
    if (!tiles) continue;
    const at = (i: number) => `Board ${length}, tile ${i}`;
    if (tiles.length !== length) errors.push(`Board ${length} has ${tiles.length} tiles`);
    tiles.forEach((t, i) => {
      const expected = i === 0 ? 'start' : i === tiles.length - 2 ? 'gate' : i === tiles.length - 1 ? 'finish' : null;
      if (expected && t.type !== expected) errors.push(`${at(i)} must be ${expected}`);
      if (!expected && (t.type === 'start' || t.type === 'gate' || t.type === 'finish')) errors.push(`${at(i)}: ${t.type} is only allowed at its fixed place`);
      if (!zoneIds.has(t.zone)) errors.push(`${at(i)}: unknown zone ${t.zone}`);
      if ((t.type === 'point' || t.type === 'rest') && !(Number.isInteger(t.value) && (t.value ?? 0) > 0)) errors.push(`${at(i)}: needs a positive value`);
    });
  }
  if (!BOARD_LENGTHS.some((l) => pack.boards[l])) errors.push('Pack has no board');

  if (pack.chanceCards.length === 0) errors.push('Pack has no chance cards');
  for (const card of pack.chanceCards) {
    card.effects.forEach((e, i) => {
      if (e.type === 'move' && (e.steps === 0 || Math.abs(e.steps) > EVENT_MOVE_CAP)) errors.push(`Chance ${card.id}: move must be 1..${EVENT_MOVE_CAP} steps either way`);
      // These two hand control to another phase, so nothing may follow them.
      if ((e.type === 'swapPosition' || e.type === 'askBonusQuestion') && i !== card.effects.length - 1) errors.push(`Chance ${card.id}: ${e.type} must be the last effect`);
      if (e.type === 'askBonusQuestion' && (e.rewardSteps < 1 || e.rewardSteps > EVENT_MOVE_CAP)) errors.push(`Chance ${card.id}: bonus reward must be 1..${EVENT_MOVE_CAP} steps`);
    });
  }

  if (pack.challenges.length === 0) errors.push('Pack has no challenges');
  for (const c of pack.challenges) {
    const max = Math.max(c.rewardValue, c.variableMax ?? 0);
    if (c.rewardType === 'move' && max > CHALLENGE_MAX_STEPS) errors.push(`Challenge ${c.id}: move reward is at most ${CHALLENGE_MAX_STEPS}`);
    if (c.rewardValue <= 0 || c.durationSec <= 0) errors.push(`Challenge ${c.id}: reward and duration must be positive`);
  }

  if (pack.roomEvents.length === 0) errors.push('Pack has no room events');
  if (pack.teamPresets.length < MAX_TEAMS) errors.push(`Pack needs ${MAX_TEAMS} team presets`);
  const avatars = new Set(pack.avatarLibrary.map((a) => a.key));
  for (const p of pack.teamPresets) if (!avatars.has(p.tokenKey)) errors.push(`Preset ${p.name}: unknown avatar ${p.tokenKey}`);
  return errors;
}
