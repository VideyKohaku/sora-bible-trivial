// Pack checks (system design 8.3). Returns readable errors; an empty list means the pack is usable.
import { BOARD_LENGTHS, CHALLENGE_MAX_STEPS, EVENT_MOVE_CAP, MAX_TEAMS } from '../../rules';
import { GamePack } from '../../types';

export function validatePack(pack: GamePack): string[] {
  const errors: string[] = [];
  const zoneIds = new Set(pack.zones.map((zone) => zone.id));

  for (const length of BOARD_LENGTHS) {
    const tiles = pack.boards[length];
    if (!tiles) continue;
    const at = (i: number) => `Board ${length}, tile ${i}`;
    if (tiles.length !== length) errors.push(`Board ${length} has ${tiles.length} tiles`);
    tiles.forEach((tileDef, i) => {
      const expected = i === 0 ? 'start' : i === tiles.length - 2 ? 'gate' : i === tiles.length - 1 ? 'finish' : null;
      if (expected && tileDef.type !== expected) errors.push(`${at(i)} must be ${expected}`);
      if (!expected && (tileDef.type === 'start' || tileDef.type === 'gate' || tileDef.type === 'finish')) errors.push(`${at(i)}: ${tileDef.type} is only allowed at its fixed place`);
      if (!zoneIds.has(tileDef.zone)) errors.push(`${at(i)}: unknown zone ${tileDef.zone}`);
      if ((tileDef.type === 'point' || tileDef.type === 'rest') && !(Number.isInteger(tileDef.value) && (tileDef.value ?? 0) > 0)) errors.push(`${at(i)}: needs a positive value`);
    });
  }
  if (!BOARD_LENGTHS.some((boardLength) => pack.boards[boardLength])) errors.push('Pack has no board');

  if (pack.chanceCards.length === 0) errors.push('Pack has no chance cards');
  for (const card of pack.chanceCards) {
    card.effects.forEach((effect, i) => {
      if (effect.type === 'move' && (effect.steps === 0 || Math.abs(effect.steps) > EVENT_MOVE_CAP)) errors.push(`Chance ${card.id}: move must be 1..${EVENT_MOVE_CAP} steps either way`);
      // These two hand control to another phase, so nothing may follow them.
      if ((effect.type === 'swapPosition' || effect.type === 'askBonusQuestion') && i !== card.effects.length - 1) errors.push(`Chance ${card.id}: ${effect.type} must be the last effect`);
      if (effect.type === 'askBonusQuestion' && (effect.rewardSteps < 1 || effect.rewardSteps > EVENT_MOVE_CAP)) errors.push(`Chance ${card.id}: bonus reward must be 1..${EVENT_MOVE_CAP} steps`);
    });
  }

  if (pack.challenges.length === 0) errors.push('Pack has no challenges');
  for (const challenge of pack.challenges) {
    const max = Math.max(challenge.rewardValue, challenge.variableMax ?? 0);
    if (challenge.rewardType === 'move' && max > CHALLENGE_MAX_STEPS) errors.push(`Challenge ${challenge.id}: move reward is at most ${CHALLENGE_MAX_STEPS}`);
    if (challenge.rewardValue <= 0 || challenge.durationSec <= 0) errors.push(`Challenge ${challenge.id}: reward and duration must be positive`);
  }

  if (pack.roomEvents.length === 0) errors.push('Pack has no room events');
  if (pack.teamPresets.length < MAX_TEAMS) errors.push(`Pack needs ${MAX_TEAMS} team presets`);
  const avatars = new Set(pack.avatarLibrary.map((avatar) => avatar.key));
  for (const preset of pack.teamPresets) if (!avatars.has(preset.tokenKey)) errors.push(`Preset ${preset.name}: unknown avatar ${preset.tokenKey}`);
  return errors;
}
