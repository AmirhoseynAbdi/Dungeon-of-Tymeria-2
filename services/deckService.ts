import { Agent, EventOption, WorldNode } from '../types';

/**
 * Fisher-Yates shuffle returning a new array.
 */
export function shuffleArray<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const temp = result[i];
    result[i] = result[j];
    result[j] = temp;
  }
  return result;
}

/**
 * Collects all living, non-player agents (NPCs, Facilities, City Keep, Monsters, Bosses)
 * at a location and returns a shuffled deck of agent IDs.
 */
export function buildLocationDeck(
  location: WorldNode | undefined,
  agents: Record<string, Agent>,
  playerAgentId: string,
  rng: () => number = Math.random
): string[] {
  if (!location) return [];

  const rawIds: string[] = [];
  if (location.associatedAgentId) {
    rawIds.push(location.associatedAgentId);
  }
  if (Array.isArray(location.presentAgentIds)) {
    rawIds.push(...location.presentAgentIds);
  }
  Object.values(agents).forEach((a) => {
    if (a && a.locationId === location.id && a.id !== playerAgentId) {
      rawIds.push(a.id);
    }
  });

  const uniqueValidIds = Array.from(new Set(rawIds)).filter((id) => {
    if (!id || id === playerAgentId) return false;
    const agent = agents[id];
    if (!agent) return false;
    if (agent.stats && agent.stats.hp <= 0) return false;
    return true;
  });

  return shuffleArray(uniqueValidIds, rng);
}

/**
 * Resolves the active card Agent at `currentIndex` (or the next valid living agent in the deck).
 */
export function getActiveDeckCard(
  deck: readonly string[],
  currentIndex: number,
  agents: Record<string, Agent>,
  playerAgentId: string
): { agent: Agent | null; resolvedIndex: number; remainingCount: number } {
  if (!deck || deck.length === 0 || currentIndex < 0) {
    return { agent: null, resolvedIndex: 0, remainingCount: 0 };
  }

  for (let idx = currentIndex; idx < deck.length; idx++) {
    const id = deck[idx];
    const candidate = agents[id];
    if (candidate && candidate.id !== playerAgentId && candidate.stats.hp > 0) {
      let remaining = 0;
      for (let r = idx; r < deck.length; r++) {
        const a = agents[deck[r]];
        if (a && a.id !== playerAgentId && a.stats.hp > 0) {
          remaining++;
        }
      }
      return { agent: candidate, resolvedIndex: idx, remainingCount: remaining };
    }
  }

  return { agent: null, resolvedIndex: deck.length, remainingCount: 0 };
}

/**
 * Advances the deck index to the next valid card.
 */
export function advanceDeckIndex(
  deck: readonly string[],
  currentIndex: number,
  agents: Record<string, Agent>,
  playerAgentId: string
): { nextIndex: number; isExhausted: boolean } {
  const startNext = currentIndex + 1;
  const resolved = getActiveDeckCard(deck, startNext, agents, playerAgentId);
  if (!resolved.agent) {
    return { nextIndex: deck.length, isExhausted: true };
  }
  return { nextIndex: resolved.resolvedIndex, isExhausted: false };
}

/**
 * Reconciles `currentIndex` when `deckIds` mutates (e.g. a quest starter is prepended
 * or a defeated/refused card is removed) so the visible card never jumps unexpectedly
 * or gets stranded out-of-bounds.
 */
export function reconcileDeckState(
  prevDeck: readonly string[],
  prevIndex: number,
  nextDeck: readonly string[]
): number {
  if (nextDeck.length === 0) return 0;
  if (prevDeck.length === 0) return 0;
  if (prevIndex >= prevDeck.length) {
    // Deck was already exhausted: stay exhausted unless genuinely new unseen cards were added
    const prevSet = new Set(prevDeck);
    const firstNewIdx = nextDeck.findIndex((id) => !prevSet.has(id));
    return firstNewIdx >= 0 ? firstNewIdx : nextDeck.length;
  }

  const safePrevIdx = Math.max(0, Math.min(prevIndex, prevDeck.length - 1));
  const activeId = prevDeck[safePrevIdx];

  // 1. If the currently displayed card still exists in nextDeck, stay anchored to it
  const anchoredIdx = nextDeck.indexOf(activeId);
  if (anchoredIdx >= 0) {
    return anchoredIdx;
  }

  // 2. If the active card was removed (e.g. quest accepted/refused or foe defeated),
  // move cleanly to the first surviving card that originally appeared after it.
  for (let i = safePrevIdx + 1; i < prevDeck.length; i++) {
    const nextIdx = nextDeck.indexOf(prevDeck[i]);
    if (nextIdx >= 0) {
      return nextIdx;
    }
  }

  // 3. Otherwise, if new unseen cards were added, show the first new card; else mark exhausted.
  const prevSet = new Set(prevDeck);
  const firstNewIdx = nextDeck.findIndex((id) => !prevSet.has(id));
  return firstNewIdx >= 0 ? firstNewIdx : nextDeck.length;
}

export const MODAL_TRIGGER_ACTION_TYPES = new Set([
  'COMBAT_START',
  'SIEGE_START',
  'DEFEND_START',
  'TRADE_START',
  'ALCHEMY_START',
  'OPEN_MAP',
  'COMBAT',
  'SIEGE',
  'DEFEND',
  'TRADE',
  'ALCHEMY',
  'MAP',
  'CLOSE',
  'GATHER_RESOURCE_NPC',
]);

export function isDirectModalAction(option: EventOption): boolean {
  if (!option.action) return false;
  if (option.id === 'opt_resource_leave' || option.action.id === 'act_leave') {
    return true;
  }
  if (option.action.type && MODAL_TRIGGER_ACTION_TYPES.has(option.action.type)) {
    return true;
  }
  if (
    !option.action.isCheck &&
    option.action.success?.trigger &&
    MODAL_TRIGGER_ACTION_TYPES.has(option.action.success.trigger)
  ) {
    return true;
  }
  return false;
}
