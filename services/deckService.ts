import { Agent, WorldNode } from '../types';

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
