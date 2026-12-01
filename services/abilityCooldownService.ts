import { Ability, Agent } from '../types';

/**
 * Returns the configured cooldown duration (in player turns) for an ability.
 * A cooldown of N means the ability cannot be used for N player turns after use.
 */
export const getAbilityCooldownTurns = (
  ability?: Pick<Ability, 'cooldown'> | null
): number => {
  const raw = Number(ability?.cooldown ?? 0);
  if (!Number.isFinite(raw) || raw <= 0) return 0;
  return Math.floor(raw);
};

/**
 * Returns the number of remaining turns before the agent can reuse the ability.
 */
export const getAbilityCooldownRemaining = (
  agent: Pick<Agent, 'abilityCooldowns'> | undefined | null,
  abilityId: string
): number => {
  if (!agent?.abilityCooldowns || !abilityId) return 0;
  const raw = Number(agent.abilityCooldowns[abilityId] ?? 0);
  if (!Number.isFinite(raw) || raw <= 0) return 0;
  return Math.floor(raw);
};

export const isAbilityOnCooldown = (
  agent: Pick<Agent, 'abilityCooldowns'> | undefined | null,
  abilityId: string
): boolean => getAbilityCooldownRemaining(agent, abilityId) > 0;

/**
 * Sets or clears an ability's remaining cooldown turns on an agent (immutably).
 */
export const setAbilityCooldown = (
  agent: Agent,
  abilityId: string,
  turns: number
): Agent => {
  const nextCooldowns: Record<string, number> = {
    ...(agent.abilityCooldowns || {}),
  };
  const normalized = Number.isFinite(turns) ? Math.floor(turns) : 0;
  if (normalized > 0) {
    nextCooldowns[abilityId] = normalized;
  } else {
    delete nextCooldowns[abilityId];
  }
  return {
    ...agent,
    abilityCooldowns: nextCooldowns,
  };
};

/**
 * Advances all active ability cooldowns by 1 turn, removing expired entries.
 */
export const tickAbilityCooldowns = (agent: Agent): Agent => {
  const current = agent.abilityCooldowns;
  if (!current || Object.keys(current).length === 0) {
    return agent;
  }

  const nextCooldowns: Record<string, number> = {};
  Object.entries(current).forEach(([abilityId, remaining]) => {
    const decremented = Math.floor(Number(remaining) || 0) - 1;
    if (decremented > 0) {
      nextCooldowns[abilityId] = decremented;
    }
  });

  return {
    ...agent,
    abilityCooldowns: nextCooldowns,
  };
};

/**
 * Clears all ability cooldowns on an agent (used at combat start and exit).
 */
export const clearAbilityCooldowns = (agent: Agent): Agent => {
  if (!agent.abilityCooldowns || Object.keys(agent.abilityCooldowns).length === 0) {
    return agent;
  }
  return {
    ...agent,
    abilityCooldowns: {},
  };
};

export const formatRemainingTurnsLabel = (remaining: number): string => {
  const turns = Math.max(0, Math.floor(remaining));
  if (turns <= 0) return '';
  return turns === 1 ? '1 turn left' : `${turns} turns left`;
};

export const formatCooldownBadge = (cooldownTurns: number): string => {
  const turns = Math.max(0, Math.floor(cooldownTurns));
  if (turns <= 0) return '';
  return `${turns}T CD`;
};
