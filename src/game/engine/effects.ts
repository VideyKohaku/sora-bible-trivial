// Landing on a tile, chance cards, challenges and room events (GDD 5.1, 6.3-6.5, system design 7.3).
import { CHALLENGE_MAX_STEPS, SELECT_TARGET_SEC, SWAP_FALLBACK_STARS } from '../rules';
import { EngineContext, GameState } from '../types';
import { buildBoard } from './board';
import { activeTeam, addStars, currentTurn, enterPhase, gateOf, note, patchTeam, patchTurn, reject, teamById } from './helpers';
import { eventMove, moveTo } from './movement';
import { loadQuestion } from './turn';

const pick = <T>(list: T[], ctx: EngineContext): T => list[Math.floor(ctx.rng() * list.length)] ?? reject('Pack list is empty');

export function landOn(state: GameState, ctx: EngineContext): GameState {
  const team = activeTeam(state);
  const tile = buildBoard(ctx.pack, state.settings.boardLength)[team.position];
  switch (tile.type) {
    case 'point':
    case 'rest':
      return enterPhase(addStars(state, team.id, tile.value ?? 0), 'RESOLVE_TILE', ctx);
    case 'chance':
      return enterPhase(patchTurn(state, { chanceCardId: pick(ctx.pack.chanceCards, ctx).id }), 'CHANCE_CARD', ctx);
    case 'challenge':
      return enterPhase(patchTurn(state, { challengeId: pick(ctx.pack.challenges, ctx).id }), 'CHALLENGE', ctx);
    case 'room':
      return enterPhase(patchTurn(state, { roomEventId: pick(ctx.pack.roomEvents, ctx).id }), 'ROOM_EVENT', ctx);
    default:
      return enterPhase(state, 'RESOLVE_TILE', ctx);
  }
}

/** Uses up the team's shield if it has one; true means the bad effect is blocked. */
function blockedByShield(state: GameState, teamId: string): [GameState, boolean] {
  if (!teamById(state, teamId).shield) return [state, false];
  return [note(patchTeam(state, teamId, (team) => ({ ...team, shield: false })), 'Khiên đã chặn hiệu ứng xấu'), true];
}

function swapWith(state: GameState, actorId: string, targetId: string): GameState {
  const [shielded, blocked] = blockedByShield(state, targetId);
  if (blocked) return shielded;
  const actorPosition = teamById(state, actorId).position;
  const targetPosition = teamById(state, targetId).position;
  return patchTeam(patchTeam(state, actorId, (team) => ({ ...team, position: targetPosition })), targetId, (team) => ({ ...team, position: actorPosition }));
}

export function applyChance(state: GameState, ctx: EngineContext): GameState {
  const turn = currentTurn(state);
  if (!turn.chanceCardId || turn.awaitingSwapTarget) reject('No card to apply');
  const card = ctx.pack.chanceCards.find((candidate) => candidate.id === turn.chanceCardId) ?? reject(`Unknown card ${turn.chanceCardId}`);
  const teamId = turn.teamId;
  let next = state;

  for (const effect of card.effects) {
    let blocked = false;
    switch (effect.type) {
      case 'move':
        if (effect.steps < 0) [next, blocked] = blockedByShield(next, teamId);
        if (!blocked) next = eventMove(next, teamId, effect.steps);
        break;
      case 'addPoints':
        if (effect.points < 0) [next, blocked] = blockedByShield(next, teamId);
        if (!blocked) next = addStars(next, teamId, effect.points);
        break;
      case 'skipTurn':
        [next, blocked] = blockedByShield(next, teamId);
        if (!blocked) next = patchTeam(next, teamId, (team) => ({ ...team, skipNext: true }));
        break;
      case 'timePenalty':
        [next, blocked] = blockedByShield(next, teamId);
        if (!blocked) next = patchTeam(next, teamId, (team) => ({ ...team, nextTurnModifiers: { ...team.nextTurnModifiers, halveAnswerTime: true } }));
        break;
      case 'forceDifficulty':
        next = patchTeam(next, teamId, (team) => ({ ...team, nextTurnModifiers: { ...team.nextTurnModifiers, forcedDifficulty: effect.difficulty } }));
        break;
      case 'shield':
        next = patchTeam(next, teamId, (team) => ({ ...team, shield: true }));
        break;
      case 'moveTo':
        next = moveTo(next, teamId, effect.tileIndex);
        break;
      case 'extraTurn': {
        // At most one extra turn per round; a second one becomes +1 star (GDD 6.3).
        if (teamById(next, teamId).extraTurnRound === next.roundNumber) next = addStars(next, teamId, 1);
        else next = patchTurn(patchTeam(next, teamId, (team) => ({ ...team, extraTurnRound: next.roundNumber })), { extraTurnGranted: true });
        break;
      }
      case 'swapPosition': {
        const from = teamById(next, teamId).position;
        const ahead = next.teams.filter((team) => team.position > from && team.position < gateOf(next));
        const nearest = Math.min(...ahead.map((team) => team.position));
        const candidates = ahead.filter((team) => team.position === nearest).map((team) => team.id);
        if (candidates.length === 0) return enterPhase(addStars(next, teamId, SWAP_FALLBACK_STARS), 'RESOLVE_TILE', ctx);
        if (candidates.length === 1) return enterPhase(swapWith(next, teamId, candidates[0]), 'RESOLVE_TILE', ctx);
        return enterPhase(patchTurn(next, { awaitingSwapTarget: true, swapCandidates: candidates }), 'CHANCE_CARD', ctx, SELECT_TARGET_SEC);
      }
      case 'askBonusQuestion':
        return loadQuestion(patchTurn(next, { bonusRewardSteps: effect.rewardSteps }), ctx, { difficulty: 'easy', isBonus: true });
    }
  }
  return enterPhase(next, 'RESOLVE_TILE', ctx);
}

export function selectTarget(state: GameState, ctx: EngineContext, targetTeamId: string): GameState {
  const turn = currentTurn(state);
  if (!turn.awaitingSwapTarget) reject('No swap target to choose');
  if (!turn.swapCandidates.includes(targetTeamId)) reject('Not a valid swap target');
  const next = patchTurn(swapWith(state, turn.teamId, targetTeamId), { awaitingSwapTarget: false, swapCandidates: [] });
  return enterPhase(next, 'RESOLVE_TILE', ctx);
}

/** Swap timeout: the first candidate in turn order (teams[] is sorted by turnOrder). */
export function selectFirstTarget(state: GameState, ctx: EngineContext): GameState {
  const turn = currentTurn(state);
  const first = state.teams.find((team) => turn.swapCandidates.includes(team.id)) ?? reject('No swap target to choose');
  return selectTarget(state, ctx, first.id);
}

export function judgeChallenge(state: GameState, ctx: EngineContext, passed: boolean, customValue?: number): GameState {
  const turn = currentTurn(state);
  const challenge = ctx.pack.challenges.find((candidate) => candidate.id === turn.challengeId) ?? reject('No challenge in progress');
  if (!passed) return enterPhase(state, 'RESOLVE_TILE', ctx);
  const value = customValue ?? challenge.rewardValue;
  const max = challenge.variableMax ?? challenge.rewardValue;
  if (!Number.isInteger(value) || value < 0 || value > max) reject(`Reward must be 0-${max}`);
  const next =
    challenge.rewardType === 'points'
      ? addStars(state, turn.teamId, value)
      : eventMove(state, turn.teamId, Math.min(value, CHALLENGE_MAX_STEPS));
  return enterPhase(next, 'RESOLVE_TILE', ctx);
}

export function resolveRoomEvent(state: GameState, ctx: EngineContext, passed = true): GameState {
  const turn = currentTurn(state);
  const event = ctx.pack.roomEvents.find((roomEvent) => roomEvent.id === turn.roomEventId) ?? reject('No room event in progress');
  if (event.mode === 'quiz') return loadQuestion(state, ctx, { difficulty: 'easy', isRoomQuiz: true });
  if (!passed) return enterPhase(state, 'RESOLVE_TILE', ctx);
  let next = state;
  for (const team of state.teams) {
    const reward = team.id === turn.teamId ? (event.rewardTriggerPoints ?? event.rewardAllPoints ?? 0) : (event.rewardAllPoints ?? 0);
    next = addStars(next, team.id, reward);
  }
  return enterPhase(next, 'RESOLVE_TILE', ctx);
}
