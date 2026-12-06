import {
  ActionDefinition,
  ActionEffect,
  Agent,
  AudioEffectDirective,
  CardSwipeSlot,
  CinematicEffectDirective,
  ComparisonOp,
  Condition,
  CreateLocationEffectPayload,
  EventOption,
  InlineCinematicPayload,
  InventoryItem,
  NpcAttachedOptionPayload,
  NpcVariables,
  QuestEffectDirective,
  StoryTreeState,
  VariableValue,
  WorldNode,
} from '../types';
import { ITEM_DEFINITIONS } from '../static/itemData';
import { SPELLS } from '../static/spellData';

export const CORE_NPC_VAR_KEYS = [
  'relation',
  'trust',
  'fear',
  'debt',
  'mood',
  'timesMet',
] as const;

export const NPC_MOOD_PRESETS = [
  'calm',
  'friendly',
  'grateful',
  'eager',
  'vigilant',
  'measured',
  'suspicious',
  'wary',
  'angry',
  'afraid',
  'hostile',
] as const;

export interface RelationTierInfo {
  label: 'Devoted' | 'Trusted' | 'Friendly' | 'Neutral' | 'Wary' | 'Hostile';
  tone: 'emerald' | 'sky' | 'stone' | 'amber' | 'rose';
  percent: number; // 0..100 mapped from -100..100
}

export interface VariableEvalContext {
  target: Agent;
  player: Agent;
  location: WorldNode;
  storyTreeState?: StoryTreeState;
  factionStandings?: Record<string, number>;
  worldVariables?: Record<string, VariableValue>;
  turnCount?: number;
  allAgents?: Record<string, Agent>;
}

export interface UniversalMutationInput {
  player: Agent;
  target: Agent;
  location?: WorldNode;
  agents?: Record<string, Agent>;
  worldNodes?: Record<string, WorldNode>;
  factionStandings?: Record<string, number>;
  worldVariables?: Record<string, VariableValue>;
  storyFlags?: string[];
  turnCount?: number;
}

export interface UniversalMutationResult {
  player: Agent;
  target: Agent;
  location?: WorldNode;
  updatedOtherAgents: Record<string, Agent>;
  updatedOtherLocations: Record<string, WorldNode>;
  createdLocations: Record<string, WorldNode>;
  spawnedAgents: Record<string, Agent>;
  despawnedAgentIds: string[];
  playerTeleportLocationId?: string;
  factionChanges: Record<string, { op: 'ADD' | 'SUB' | 'SET'; value: number }>;
  worldVariables: Record<string, VariableValue>;
  worldVariablesChanged: boolean;
  storyFlagsAdded: string[];
  storyFlagsRemoved: string[];
  completeStoryNodeId?: string;
  activateStoryNodeId?: string;
  turnDelta: number;
  turnSet?: number;
  audioDirectives: AudioEffectDirective[];
  cinematicDirectives: CinematicEffectDirective[];
  questDirectives: QuestEffectDirective[];
  effectNotes: string[];
}

export const clamp = (val: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, val));

export const getDefaultVariablesForAgent = (agent: Partial<Agent>): NpcVariables => {
  const type = String(agent.type || 'NPC').toUpperCase();
  const role = String(agent.role || 'NONE').toUpperCase();

  if (type === 'MONSTER' || role === 'BOSS') {
    return {
      relation: -50,
      trust: 0,
      fear: 10,
      debt: 0,
      mood: 'hostile',
      timesMet: 0,
    };
  }
  if (role === 'MERCHANT') {
    return {
      relation: 10,
      trust: 20,
      fear: 5,
      debt: 0,
      mood: 'eager',
      timesMet: 0,
    };
  }
  if (role === 'ALCHEMIST') {
    return {
      relation: 10,
      trust: 18,
      fear: 5,
      debt: 0,
      mood: 'calm',
      timesMet: 0,
    };
  }
  if (role === 'GUARD') {
    return {
      relation: 5,
      trust: 15,
      fear: 0,
      debt: 0,
      mood: 'vigilant',
      timesMet: 0,
    };
  }
  if (role === 'LEADER') {
    return {
      relation: 15,
      trust: 25,
      fear: 0,
      debt: 0,
      mood: 'measured',
      timesMet: 0,
    };
  }
  return {
    relation: 10,
    trust: 20,
    fear: 5,
    debt: 0,
    mood: 'calm',
    timesMet: 0,
  };
};

export const normalizeAgentVariables = (
  agent: Omit<Agent, 'variables'> & { variables?: Partial<NpcVariables> }
): NpcVariables => {
  const defaults = getDefaultVariablesForAgent(agent as Agent);
  const raw: Partial<NpcVariables> = agent.variables || {};
  const merged: NpcVariables = {
    ...defaults,
    ...raw,
    relation: clamp(
      typeof raw.relation === 'number' && !isNaN(raw.relation) ? raw.relation : defaults.relation,
      -100,
      100
    ),
    trust: clamp(
      typeof raw.trust === 'number' && !isNaN(raw.trust) ? raw.trust : defaults.trust,
      0,
      100
    ),
    fear: clamp(
      typeof raw.fear === 'number' && !isNaN(raw.fear) ? raw.fear : defaults.fear,
      0,
      100
    ),
    debt:
      typeof raw.debt === 'number' && !isNaN(raw.debt) ? Math.max(0, raw.debt) : defaults.debt,
    mood: typeof raw.mood === 'string' && raw.mood.trim() ? raw.mood.trim() : defaults.mood,
    timesMet:
      typeof raw.timesMet === 'number' && !isNaN(raw.timesMet)
        ? Math.max(0, Math.round(raw.timesMet))
        : defaults.timesMet,
  };
  return merged;
};

export const getCustomNpcVariables = (
  vars?: NpcVariables
): Array<[string, VariableValue]> => {
  if (!vars) return [];
  const coreSet = new Set<string>(CORE_NPC_VAR_KEYS);
  return Object.entries(vars).filter(([key]) => !coreSet.has(key));
};

export const getRelationTier = (relation: number): RelationTierInfo => {
  const clamped = clamp(Number.isFinite(relation) ? relation : 0, -100, 100);
  const percent = ((clamped + 100) / 200) * 100;
  if (clamped >= 60) return { label: 'Devoted', tone: 'emerald', percent };
  if (clamped >= 30) return { label: 'Trusted', tone: 'emerald', percent };
  if (clamped >= 12) return { label: 'Friendly', tone: 'sky', percent };
  if (clamped > -15) return { label: 'Neutral', tone: 'stone', percent };
  if (clamped > -40) return { label: 'Wary', tone: 'amber', percent };
  return { label: 'Hostile', tone: 'rose', percent };
};

export const coerceVariableValue = (raw: any): VariableValue => {
  if (typeof raw === 'boolean' || typeof raw === 'number') return raw;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (trimmed === 'true') return true;
    if (trimmed === 'false') return false;
    if (trimmed !== '' && !isNaN(Number(trimmed))) return Number(trimmed);
    return trimmed;
  }
  return String(raw ?? '');
};

export const readVariableByPath = (obj: any, path: string): any => {
  if (!obj || !path) return undefined;
  const segments = path.split('.').filter(Boolean);
  let cursor = obj;
  for (const seg of segments) {
    if (cursor === null || cursor === undefined) return undefined;
    cursor = cursor[seg];
  }
  return cursor;
};

export const evaluateComparison = (
  actual: any,
  op: ComparisonOp,
  expected: any
): boolean => {
  const normalizedExpected = coerceVariableValue(expected);
  const normalizedActual =
    actual === undefined || actual === null
      ? typeof normalizedExpected === 'number'
        ? 0
        : typeof normalizedExpected === 'boolean'
          ? false
          : ''
      : actual;

  if (op === 'CONTAINS') {
    if (Array.isArray(normalizedActual)) {
      return normalizedActual.some(
        (item) => String(item).toLowerCase() === String(normalizedExpected).toLowerCase()
      );
    }
    return String(normalizedActual)
      .toLowerCase()
      .includes(String(normalizedExpected).toLowerCase());
  }

  if (op === 'NOT_CONTAINS') {
    return !evaluateComparison(actual, 'CONTAINS', expected);
  }

  if (op === '==' || op === '!=') {
    let eq = false;
    if (typeof normalizedActual === 'boolean' || typeof normalizedExpected === 'boolean') {
      eq = Boolean(normalizedActual) === Boolean(normalizedExpected);
    } else if (
      typeof normalizedActual === 'number' &&
      typeof normalizedExpected === 'number'
    ) {
      eq = normalizedActual === normalizedExpected;
    } else {
      eq =
        String(normalizedActual).toLowerCase() ===
        String(normalizedExpected).toLowerCase();
    }
    return op === '==' ? eq : !eq;
  }

  const numActual = Number(normalizedActual);
  const numExpected = Number(normalizedExpected);
  if (isNaN(numActual) || isNaN(numExpected)) return false;

  switch (op) {
    case '>=':
      return numActual >= numExpected;
    case '<=':
      return numActual <= numExpected;
    case '>':
      return numActual > numExpected;
    case '<':
      return numActual < numExpected;
    default:
      return false;
  }
};

export const evaluateCondition = (
  cond: Condition,
  ctx: VariableEvalContext
): boolean => {
  const { target, player, location, storyTreeState, factionStandings, worldVariables, turnCount } =
    ctx;
  const targetVars = normalizeAgentVariables(target);

  switch (cond.type) {
    case 'AGENT_TYPE':
      return String(target.type).toUpperCase() === String(cond.value).toUpperCase();
    case 'AGENT_ROLE':
      return target.role === cond.value;
    case 'HAS_FACTION':
      return (
        Array.isArray(target.factions) &&
        target.factions.some((f) => f.toUpperCase() === String(cond.value).toUpperCase())
      );
    case 'MIN_POWER':
      return (target.power || 0) >= Number(cond.value);
    case 'MAX_POWER':
      return (target.power || 0) <= Number(cond.value);
    case 'MIN_LOCATION_STABILITY':
      return (location.stability || 0) >= Number(cond.value);
    case 'MAX_LOCATION_STABILITY':
      return (location.stability || 0) <= Number(cond.value);
    case 'HAS_ITEM':
      return player.inventory.some((i) => i.itemId === cond.value && i.quantity > 0);
    case 'HAS_QUEST':
      return Array.isArray(player.questIds) && player.questIds.includes(cond.value);
    case 'IS_UNDER_SIEGE':
      return Boolean(location.isUnderSiege) === Boolean(coerceVariableValue(cond.value));
    case 'HAS_STORY_FLAG':
      return Boolean(storyTreeState?.storyFlags?.includes(String(cond.value)));
    case 'COMPLETED_STORY_NODE':
      return Boolean(storyTreeState?.completedNodeIds?.includes(String(cond.value)));
    case 'ACTIVE_STORY_NODE':
      return storyTreeState?.activeNodeId === String(cond.value);

    case 'NPC_VAR': {
      const key = (cond.key || 'relation').trim();
      const actual = key.startsWith('stats.')
        ? readVariableByPath(target, key)
        : key === 'gold' || key === 'power' || key === 'level'
          ? (target as any)[key]
          : targetVars[key];
      const defaultOp: ComparisonOp =
        typeof coerceVariableValue(cond.value) === 'number' ? '>=' : '==';
      return evaluateComparison(actual, cond.op || defaultOp, cond.value);
    }

    case 'PLAYER_VAR': {
      const key = (cond.key || 'gold').trim();
      let actual: any;
      if (key.startsWith('variables.')) {
        actual = readVariableByPath(player, key);
      } else if (key.startsWith('stats.')) {
        actual = readVariableByPath(player, key);
      } else if (key in player) {
        actual = (player as any)[key];
      } else if (key in player.stats) {
        actual = (player.stats as any)[key];
      } else {
        actual = player.variables?.[key];
      }
      const defaultOp: ComparisonOp =
        typeof coerceVariableValue(cond.value) === 'number' ? '>=' : '==';
      return evaluateComparison(actual, cond.op || defaultOp, cond.value);
    }

    case 'LOCATION_VAR': {
      const key = (cond.key || 'stability').trim();
      const directVal = readVariableByPath(location, key);
      const actual = directVal !== undefined ? directVal : location.variables?.[key];
      const defaultOp: ComparisonOp =
        typeof coerceVariableValue(cond.value) === 'number' ? '>=' : '==';
      return evaluateComparison(actual, cond.op || defaultOp, cond.value);
    }

    case 'FACTION_STANDING': {
      const factionId = (cond.key || 'KINGDOM').trim();
      const actual = factionStandings?.[factionId] ?? 0;
      return evaluateComparison(actual, cond.op || '>=', cond.value);
    }

    case 'WORLD_VAR': {
      const key = (cond.key || 'turnCount').trim();
      const actual = key === 'turnCount' ? turnCount ?? 0 : worldVariables?.[key];
      const defaultOp: ComparisonOp =
        typeof coerceVariableValue(cond.value) === 'number' ? '>=' : '==';
      return evaluateComparison(actual, cond.op || defaultOp, cond.value);
    }

    default:
      return true;
  }
};

export const interpolateTemplate = (text: string, ctx: VariableEvalContext): string => {
  if (!text || !text.includes('{{')) return text;
  const targetWithVars = { ...ctx.target, variables: normalizeAgentVariables(ctx.target) };
  const playerWithVars = { ...ctx.player, variables: ctx.player.variables || {} };

  return text.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (match, expr: string) => {
    const trimmed = expr.trim();
    if (trimmed.startsWith('target.')) {
      const val = readVariableByPath(targetWithVars, trimmed.slice(7));
      return val !== undefined ? String(val) : match;
    }
    if (trimmed.startsWith('player.')) {
      const val = readVariableByPath(playerWithVars, trimmed.slice(7));
      return val !== undefined ? String(val) : match;
    }
    if (trimmed.startsWith('location.')) {
      const val = readVariableByPath(ctx.location, trimmed.slice(9));
      return val !== undefined ? String(val) : match;
    }
    if (trimmed.startsWith('world.')) {
      const key = trimmed.slice(6);
      const val = key === 'turnCount' ? ctx.turnCount ?? 0 : ctx.worldVariables?.[key];
      return val !== undefined ? String(val) : match;
    }
    if (trimmed.startsWith('faction.')) {
      const val = ctx.factionStandings?.[trimmed.slice(8)];
      return val !== undefined ? String(val) : match;
    }
    return match;
  });
};

export const resolveDynamicOption = (
  option: EventOption,
  ctx: VariableEvalContext,
  actionsMap?: Record<string, ActionDefinition>
): EventOption | null => {
  if (option.reqCondition && option.reqCondition.length > 0) {
    const allowed = option.reqCondition.every((c) => evaluateCondition(c, ctx));
    if (!allowed) return null;
  }

  let resolvedLabel = option.label;
  let resolvedAction = option.action;
  let resolvedId = option.id;

  if (Array.isArray(option.variants) && option.variants.length > 0) {
    const matchedVariants = option.variants
      .filter((v) => (v.conditions || []).every((c) => evaluateCondition(c, ctx)))
      .sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));

    if (matchedVariants.length > 0) {
      const best = matchedVariants[0];
      resolvedId = best.id || option.id;
      resolvedLabel = best.label || option.label;
      resolvedAction = best.action || option.action;
    }
  }

  const mergeActionOutcome = (
    base?: ActionDefinition['success'],
    override?: ActionDefinition['success']
  ) => {
    if (!override) return base;
    return {
      ...(base || {}),
      ...override,
      effects: override.effects !== undefined ? override.effects : base?.effects,
    };
  };

  const template = resolvedAction?.id && actionsMap ? actionsMap[resolvedAction.id] : undefined;
  const mergedAction: ActionDefinition = template
    ? {
        ...template,
        ...resolvedAction,
        success: mergeActionOutcome(template.success, resolvedAction.success),
        successAlt: mergeActionOutcome(template.successAlt, resolvedAction.successAlt),
        failure: mergeActionOutcome(template.failure, resolvedAction.failure),
        failureAlt: mergeActionOutcome(template.failureAlt, resolvedAction.failureAlt),
      }
    : resolvedAction;

  const effectiveLabel =
    (resolvedLabel || '').trim() ||
    (mergedAction?.label || '').trim() ||
    mergedAction?.id ||
    'Action';

  return {
    ...option,
    id: resolvedId,
    label: interpolateTemplate(effectiveLabel, ctx),
    action: mergedAction,
  };
};

const SLOT_ORDER: CardSwipeSlot[] = ['LEFT', 'RIGHT', 'UP', 'DOWN'];

export const resolveEventOptions = (
  options: EventOption[],
  ctx: VariableEvalContext,
  actionsMap?: Record<string, ActionDefinition>,
  maxSlots = 4
): EventOption[] => {
  const candidates = options
    .map((opt, idx) => ({
      resolved: resolveDynamicOption(opt, ctx, actionsMap),
      priority: opt.priority ?? 0,
      originalIndex: idx,
    }))
    .filter((entry): entry is { resolved: EventOption; priority: number; originalIndex: number } =>
      Boolean(entry.resolved)
    );

  const hasExplicitSlots = candidates.some((c) => Boolean(c.resolved.slot));
  if (!hasExplicitSlots) {
    // Preserve natural order unless priority differs, then cap to maxSlots
    const hasCustomPriority = candidates.some((c) => c.priority !== 0);
    const ordered = hasCustomPriority
      ? [...candidates].sort(
          (a, b) => b.priority - a.priority || a.originalIndex - b.originalIndex
        )
      : candidates;
    return ordered.slice(0, maxSlots).map((c) => c.resolved);
  }

  const slotPicked: Partial<Record<CardSwipeSlot, EventOption>> = {};
  const unslotted: typeof candidates = [];

  for (const entry of candidates) {
    const slot = entry.resolved.slot;
    if (!slot) {
      unslotted.push(entry);
      continue;
    }
    const existing = slotPicked[slot];
    if (!existing || (entry.resolved.priority ?? 0) > (existing.priority ?? 0)) {
      slotPicked[slot] = entry.resolved;
    }
  }

  const finalList: EventOption[] = [];
  let unslottedCursor = 0;

  for (const slot of SLOT_ORDER) {
    if (finalList.length >= maxSlots) break;
    if (slotPicked[slot]) {
      finalList.push(slotPicked[slot]!);
    } else if (unslottedCursor < unslotted.length) {
      finalList.push(unslotted[unslottedCursor++].resolved);
    }
  }

  return finalList.slice(0, maxSlots);
};

// ============================================================================
// UNIVERSAL GAME-VARIABLE MUTATION ENGINE
// ============================================================================

const applyMutationToEntity = (entity: any, effect: ActionEffect): { entity: any; note?: string } => {
  if (!entity) return { entity };
  const target = JSON.parse(JSON.stringify(entity));

  // Auto-normalize variables object whenever mutating variables.*
  if (effect.field.startsWith('variables.') && !target.variables) {
    target.variables = target.type ? getDefaultVariablesForAgent(target) : {};
  }

  const path = effect.field.split('.').filter(Boolean);
  const lastKey = path.pop();
  if (!lastKey) return { entity: target };

  let current = target;
  for (const segment of path) {
    if (current[segment] === undefined || current[segment] === null || typeof current[segment] !== 'object') {
      current[segment] = {};
    }
    current = current[segment];
  }

  const isVariablesScope = path[path.length - 1] === 'variables';

  // Auto-init array fields
  if (
    current[lastKey] === undefined &&
    (effect.op === 'PUSH' ||
      effect.op === 'ADD' ||
      effect.op === 'REMOVE' ||
      (effect.op === 'SET' &&
        (lastKey === 'dialogues' ||
          lastKey === 'attachedOptions' ||
          lastKey === 'removedOptionIds')))
  ) {
    if (
      [
        'inventory',
        'activeBuffs',
        'questIds',
        'factions',
        'dialogues',
        'resistances',
        'weaknesses',
        'knownAbilities',
        'knownSpells',
        'attachedOptions',
        'removedOptionIds',
        'neighbors',
        'presentAgentIds',
        'resources',
      ].includes(lastKey)
    ) {
      current[lastKey] = [];
    }
  }

  const currentVal = current[lastKey];

  // 0. NPC ATTACHED CARD OPTIONS (adds/replaces/removes card options on an NPC without touching global EventDefinitions)
  if (lastKey === 'attachedOptions') {
    const existing: EventOption[] = Array.isArray(currentVal) ? [...currentVal] : [];
    const toEventOption = (raw: any): EventOption | null => {
      if (!raw || typeof raw !== 'object') return null;
      if (raw.action && typeof raw.action === 'object' && raw.label) {
        return {
          ...raw,
          id: raw.id || `opt_npc_${raw.action.id || Date.now()}`,
        } as EventOption;
      }
      const payload = raw as NpcAttachedOptionPayload;
      const actionId = String(payload.actionId || payload.action?.id || '').trim();
      const label = String(payload.label || '').trim();
      if (!actionId || !label) return null;
      return {
        id: payload.id?.trim() || `opt_npc_${actionId}`,
        label,
        slot: payload.slot,
        priority: payload.priority ?? 10,
        action: payload.action || { id: actionId },
      };
    };

    if (effect.op === 'SET') {
      const incoming = Array.isArray(effect.value)
        ? effect.value.map(toEventOption).filter((o): o is EventOption => Boolean(o))
        : effect.value
          ? [toEventOption(effect.value)].filter((o): o is EventOption => Boolean(o))
          : [];
      current[lastKey] = incoming;
      return { entity: target, note: `card options updated (${incoming.length})` };
    }

    if (effect.op === 'PUSH' || effect.op === 'ADD') {
      const opt = toEventOption(effect.value);
      if (opt) {
        const dupIdx = existing.findIndex((o) => o.id === opt.id);
        if (dupIdx >= 0) existing[dupIdx] = opt;
        else existing.push(opt);
        current[lastKey] = existing;
        // If this option had been previously hidden on this NPC, un-hide it
        if (Array.isArray(target.removedOptionIds)) {
          target.removedOptionIds = target.removedOptionIds.filter((rid: string) => rid !== opt.id);
        }
        return { entity: target, note: `gained option "${opt.label}"` };
      }
      return { entity: target };
    }

    if (effect.op === 'REMOVE') {
      const removeKey =
        typeof effect.value === 'string'
          ? effect.value.trim()
          : String(effect.value?.id || effect.value?.actionId || '').trim();
      if (removeKey) {
        current[lastKey] = existing.filter(
          (o) => o.id !== removeKey && o.action?.id !== removeKey
        );
        return { entity: target, note: `removed option "${removeKey}"` };
      }
      return { entity: target };
    }
  }

  // 1. DIALOGUES
  if (lastKey === 'dialogues') {
    const existingLines: string[] = Array.isArray(currentVal) ? [...currentVal] : [];
    const incomingLines: string[] = Array.isArray(effect.value)
      ? effect.value.map((v: any) => String(v).trim()).filter(Boolean)
      : typeof effect.value === 'string'
        ? effect.value
            .split(/[|\n]/)
            .map((s) => s.trim())
            .filter(Boolean)
        : [];
    if (effect.op === 'SET') {
      current[lastKey] = incomingLines;
    } else if (effect.op === 'PUSH' || effect.op === 'ADD') {
      incomingLines.forEach((line) => {
        if (!existingLines.includes(line)) existingLines.push(line);
      });
      current[lastKey] = existingLines;
    } else if (effect.op === 'REMOVE') {
      current[lastKey] = existingLines.filter((line) => !incomingLines.includes(line));
    }
    return { entity: target };
  }

  // 2. INVENTORY
  if (lastKey === 'inventory' && Array.isArray(currentVal)) {
    let itemPayload: InventoryItem | null = null;
    if (typeof effect.value === 'string' && effect.value.trim()) {
      itemPayload = { itemId: effect.value.trim(), quantity: 1 };
    } else if (typeof effect.value === 'object' && effect.value?.itemId) {
      itemPayload = {
        itemId: effect.value.itemId,
        quantity: typeof effect.value.quantity === 'number' ? effect.value.quantity : 1,
      };
    }
    if (!itemPayload) return { entity: target };

    if (effect.op === 'ADD' || effect.op === 'PUSH') {
      const def = ITEM_DEFINITIONS[itemPayload.itemId];
      const existing = currentVal.find((i: any) => i.itemId === itemPayload!.itemId);
      if (existing && (def?.stackable ?? true)) {
        existing.quantity += itemPayload.quantity;
      } else {
        currentVal.push(itemPayload);
      }
    } else if (effect.op === 'SUB' || effect.op === 'REMOVE') {
      const idx = currentVal.findIndex((i: any) => i.itemId === itemPayload!.itemId);
      if (idx > -1) {
        currentVal[idx].quantity -= itemPayload.quantity;
        if (currentVal[idx].quantity <= 0) currentVal.splice(idx, 1);
      }
    }
    return { entity: target };
  }

  // 3. KNOWN SPELLS (accepts spell key or spell ID)
  if (lastKey === 'knownSpells' && Array.isArray(currentVal)) {
    const rawId = String(effect.value || '').trim();
    const spellObj =
      Object.values(SPELLS).find((s) => s.id === rawId) || (SPELLS as any)[rawId.toUpperCase()];
    if (effect.op === 'PUSH' || effect.op === 'ADD') {
      if (spellObj && !currentVal.some((s: any) => s.id === spellObj.id)) {
        currentVal.push(spellObj);
      }
    } else if (effect.op === 'REMOVE') {
      current[lastKey] = currentVal.filter((s: any) => s.id !== rawId);
    }
    return { entity: target };
  }

  // 4. GENERIC ARRAYS (activeBuffs, factions, questIds, resistances, weaknesses, knownAbilities)
  if (Array.isArray(currentVal)) {
    if (lastKey === 'activeBuffs') {
      if (effect.op === 'PUSH' && typeof effect.value === 'object' && effect.value) {
        const buff = effect.value;
        if (buff.duration || buff.attribute || buff.specialEffect || buff.effects) {
          const duration = buff.duration || 3;
          const effects =
            buff.effects || (buff.attribute ? { [buff.attribute]: buff.amount || 0 } : {});
          const status = buff.status || (buff.specialEffect ? [buff.specialEffect] : []);
          currentVal.push({
            ...buff,
            id: `buff_${Date.now()}_${Math.random()}`,
            sourceId: buff.sourceId || 'action',
            name: buff.name || 'Effect',
            remainingTurns: duration,
            maxTurns: duration,
            effects,
            status,
            isDot: Boolean(
              buff.isDot ||
                (effects &&
                  (effects.hp !== undefined ||
                    effects.mana !== undefined ||
                    effects.stamina !== undefined))
            ),
          });
        }
      }
      return { entity: target };
    }

    const strValue = String(effect.value);
    if (effect.op === 'PUSH' || effect.op === 'ADD') {
      if (strValue && !currentVal.includes(strValue)) currentVal.push(strValue);
    } else if (effect.op === 'REMOVE') {
      const idx = currentVal.indexOf(strValue);
      if (idx > -1) currentVal.splice(idx, 1);
    } else if (effect.op === 'SET') {
      current[lastKey] = Array.isArray(effect.value) ? effect.value : strValue ? [strValue] : [];
    }
    return { entity: target };
  }

  // 5. BOOLEAN / TOGGLE HANDLING (e.g. isUnderSiege, variables.knowsSecret)
  if (effect.op === 'TOGGLE' || typeof currentVal === 'boolean') {
    if (effect.op === 'TOGGLE') {
      current[lastKey] = !Boolean(currentVal);
    } else {
      current[lastKey] = Boolean(coerceVariableValue(effect.value));
    }
    return {
      entity: target,
      note: isVariablesScope ? `${lastKey} = ${String(current[lastKey])}` : undefined,
    };
  }

  // 6. NUMERIC HANDLING (including brand-new numeric custom variables!)
  const coercedVal = coerceVariableValue(effect.value);
  const isNumericMutation =
    typeof currentVal === 'number' ||
    (currentVal === undefined &&
      (effect.op === 'ADD' || effect.op === 'SUB' || effect.op === 'MUL' || typeof coercedVal === 'number'));

  if (isNumericMutation) {
    const baseNum = typeof currentVal === 'number' ? currentVal : 0;
    const numValue = Number(coercedVal);
    if (isNaN(numValue)) {
      if (effect.op === 'SET') {
        current[lastKey] = coercedVal;
      }
      return { entity: target };
    }

    switch (effect.op) {
      case 'SET':
        current[lastKey] = numValue;
        break;
      case 'ADD':
        current[lastKey] = baseNum + numValue;
        break;
      case 'SUB':
        current[lastKey] = baseNum - numValue;
        break;
      case 'MUL':
        current[lastKey] = Math.round(baseNum * numValue);
        break;
    }

    // Domain bounds safety
    if (lastKey === 'hp' && typeof current['maxHp'] === 'number') {
      current[lastKey] = clamp(current[lastKey], 0, current['maxHp']);
    } else if (lastKey === 'mana' && typeof current['maxMana'] === 'number') {
      current[lastKey] = clamp(current[lastKey], 0, current['maxMana']);
    } else if (lastKey === 'stamina' && typeof current['maxStamina'] === 'number') {
      current[lastKey] = clamp(current[lastKey], 0, current['maxStamina']);
    } else if (isVariablesScope && lastKey === 'relation') {
      current[lastKey] = clamp(current[lastKey], -100, 100);
    } else if (isVariablesScope && (lastKey === 'trust' || lastKey === 'fear')) {
      current[lastKey] = clamp(current[lastKey], 0, 100);
    } else if (lastKey === 'stability') {
      current[lastKey] = clamp(current[lastKey], 0, 100);
    } else if (['hp', 'mana', 'stamina', 'gold', 'xp', 'level', 'debt', 'timesMet'].includes(lastKey)) {
      current[lastKey] = Math.max(0, current[lastKey]);
    }

    const delta = current[lastKey] - baseNum;
    const sign = delta >= 0 ? `+${delta}` : `${delta}`;
    return {
      entity: target,
      note: isVariablesScope
        ? effect.op === 'SET'
          ? `${lastKey} = ${current[lastKey]}`
          : `${lastKey} ${sign}`
        : undefined,
    };
  }

  // 7. STRING / GENERAL SET (e.g. variables.mood, icon PNG, controllingFaction, role, backgroundImage, name, description)
  if (effect.op === 'SET') {
    const rawStrFields = new Set([
      'icon',
      'backgroundImage',
      'name',
      'description',
      'locationId',
      'controllingFaction',
      'environmentTheme',
      'type',
      'role',
      'cueId',
      'cadence',
    ]);
    const finalVal =
      rawStrFields.has(lastKey) && typeof effect.value === 'string'
        ? effect.value.trim()
        : coercedVal;
    current[lastKey] = finalVal;
    const note = isVariablesScope
      ? `${lastKey} = ${String(finalVal)}`
      : lastKey === 'icon'
        ? 'appearance changed'
        : lastKey === 'backgroundImage' || lastKey === 'environmentTheme'
          ? `scenery updated`
          : lastKey === 'name'
            ? `renamed to "${String(finalVal)}"`
            : undefined;
    return {
      entity: target,
      note,
    };
  }

  return { entity: target };
};

export const applyUniversalEffects = (
  effects: ActionEffect[],
  input: UniversalMutationInput
): UniversalMutationResult => {
  let player = JSON.parse(JSON.stringify(input.player)) as Agent;
  let target = JSON.parse(JSON.stringify(input.target)) as Agent;
  let location = input.location
    ? (JSON.parse(JSON.stringify(input.location)) as WorldNode)
    : undefined;

  const updatedOtherAgents: Record<string, Agent> = {};
  const updatedOtherLocations: Record<string, WorldNode> = {};
  const createdLocations: Record<string, WorldNode> = {};
  const spawnedAgents: Record<string, Agent> = {};
  const despawnedAgentIds: string[] = [];
  let playerTeleportLocationId: string | undefined;
  const factionChanges: Record<string, { op: 'ADD' | 'SUB' | 'SET'; value: number }> = {};
  const worldVariables: Record<string, VariableValue> = { ...(input.worldVariables || {}) };
  let worldVariablesChanged = false;
  const storyFlagsAdded: string[] = [];
  const storyFlagsRemoved: string[] = [];
  let completeStoryNodeId: string | undefined;
  let activateStoryNodeId: string | undefined;
  let turnDelta = 0;
  let turnSet: number | undefined;
  const audioDirectives: AudioEffectDirective[] = [];
  const cinematicDirectives: CinematicEffectDirective[] = [];
  const questDirectives: QuestEffectDirective[] = [];
  const effectNotes: string[] = [];

  const getMutableLocation = (locId: string): WorldNode | undefined => {
    if (!locId) return undefined;
    if (location && location.id === locId) return location;
    if (updatedOtherLocations[locId]) return updatedOtherLocations[locId];
    if (createdLocations[locId]) return createdLocations[locId];
    if (input.worldNodes?.[locId]) {
      updatedOtherLocations[locId] = JSON.parse(JSON.stringify(input.worldNodes[locId])) as WorldNode;
      return updatedOtherLocations[locId];
    }
    return undefined;
  };

  const commitLocation = (node: WorldNode) => {
    if (location && node.id === location.id) {
      location = node;
    } else {
      updatedOtherLocations[node.id] = node;
      if (createdLocations[node.id]) {
        createdLocations[node.id] = node;
      }
    }
  };

  const syncAgentMoveBetweenLocations = (agentId: string, oldLocId?: string, newLocId?: string) => {
    if (!agentId || !newLocId || oldLocId === newLocId) return;
    if (oldLocId) {
      const oldNode = getMutableLocation(oldLocId);
      if (oldNode) {
        oldNode.presentAgentIds = (oldNode.presentAgentIds || []).filter((id) => id !== agentId);
        commitLocation(oldNode);
      }
    }
    const newNode = getMutableLocation(newLocId);
    if (newNode) {
      if (!Array.isArray(newNode.presentAgentIds)) newNode.presentAgentIds = [];
      if (!newNode.presentAgentIds.includes(agentId)) {
        newNode.presentAgentIds.push(agentId);
      }
      commitLocation(newNode);
    }
  };

  const linkNeighborsBidirectional = (locAId: string, locBId: string, connect: boolean) => {
    if (!locAId || !locBId || locAId === locBId) return;
    const nodeA = getMutableLocation(locAId);
    const nodeB = getMutableLocation(locBId);
    if (nodeA) {
      const list = Array.isArray(nodeA.neighbors) ? [...nodeA.neighbors] : [];
      if (connect) {
        if (!list.includes(locBId)) list.push(locBId);
      } else {
        const idx = list.indexOf(locBId);
        if (idx >= 0) list.splice(idx, 1);
      }
      nodeA.neighbors = list;
      commitLocation(nodeA);
    }
    if (nodeB) {
      const list = Array.isArray(nodeB.neighbors) ? [...nodeB.neighbors] : [];
      if (connect) {
        if (!list.includes(locAId)) list.push(locAId);
      } else {
        const idx = list.indexOf(locAId);
        if (idx >= 0) list.splice(idx, 1);
      }
      nodeB.neighbors = list;
      commitLocation(nodeB);
    }
  };

  const stripAgentFromAllKnownLocations = (agentId: string) => {
    if (location && location.presentAgentIds?.includes(agentId)) {
      location.presentAgentIds = location.presentAgentIds.filter((id) => id !== agentId);
    }
    const allIds = new Set<string>([
      ...Object.keys(input.worldNodes || {}),
      ...Object.keys(updatedOtherLocations),
      ...Object.keys(createdLocations),
    ]);
    allIds.forEach((locId) => {
      if (location && locId === location.id) return;
      const existing = updatedOtherLocations[locId] || createdLocations[locId] || input.worldNodes?.[locId];
      if (existing && existing.presentAgentIds?.includes(agentId)) {
        const cloned = getMutableLocation(locId);
        if (cloned) {
          cloned.presentAgentIds = cloned.presentAgentIds.filter((id) => id !== agentId);
          commitLocation(cloned);
        }
      }
    });
  };

  for (const eff of effects) {
    if (!eff || !eff.target || !eff.field) continue;

    if (eff.target === 'PLAYER') {
      const prevLoc = player.locationId;
      const res = applyMutationToEntity(player, eff);
      player = res.entity;
      if (eff.field === 'locationId' && player.locationId && player.locationId !== prevLoc) {
        syncAgentMoveBetweenLocations(player.id, prevLoc, player.locationId);
        playerTeleportLocationId = player.locationId;
        const destName = getMutableLocation(player.locationId)?.name || player.locationId;
        effectNotes.push(`Moved to ${destName}`);
      } else if (res.note) {
        effectNotes.push(`Hero ${res.note}`);
      }
    } else if (eff.target === 'TARGET') {
      if (eff.field === 'despawn' && Boolean(coerceVariableValue(eff.value))) {
        target.stats.hp = 0;
        despawnedAgentIds.push(target.id);
        stripAgentFromAllKnownLocations(target.id);
        effectNotes.push(`${target.name} departed`);
      } else {
        const prevLoc = target.locationId;
        const res = applyMutationToEntity(target, eff);
        target = res.entity;
        if (eff.field === 'locationId' && target.locationId && target.locationId !== prevLoc) {
          syncAgentMoveBetweenLocations(target.id, prevLoc, target.locationId);
          const destName = getMutableLocation(target.locationId)?.name || target.locationId;
          effectNotes.push(`${target.name} relocated to ${destName}`);
        } else if (res.note) {
          effectNotes.push(`${target.name} ${res.note}`);
        }
      }
    } else if (eff.target === 'AGENT') {
      const specificId = eff.targetId?.trim();
      if (eff.field === 'spawnAtLocation') {
        const template =
          (specificId && (updatedOtherAgents[specificId] || input.agents?.[specificId])) ||
          (eff.value && typeof eff.value === 'object' && eff.value.templateAgentId
            ? input.agents?.[String(eff.value.templateAgentId)]
            : undefined);
        const destLocId =
          typeof eff.value === 'string'
            ? eff.value.trim() || location?.id
            : String(eff.value?.locationId || location?.id || '').trim();
        if (template && destLocId) {
          const customNewId =
            typeof eff.value === 'object' && eff.value?.newId
              ? String(eff.value.newId).trim()
              : `${template.id}_spawn_${Object.keys(spawnedAgents).length + 1}`;
          const cloned: Agent = JSON.parse(JSON.stringify(template));
          cloned.id = customNewId;
          cloned.locationId = destLocId;
          if (typeof eff.value === 'object' && eff.value?.name) {
            cloned.name = String(eff.value.name).trim();
          }
          if (typeof eff.value === 'object' && eff.value?.icon) {
            cloned.icon = String(eff.value.icon).trim();
          }
          if (cloned.stats.hp <= 0) {
            cloned.stats.hp = cloned.stats.maxHp || 30;
          }
          spawnedAgents[cloned.id] = cloned;
          updatedOtherAgents[cloned.id] = cloned;
          const destNode = getMutableLocation(destLocId);
          if (destNode) {
            if (!Array.isArray(destNode.presentAgentIds)) destNode.presentAgentIds = [];
            if (!destNode.presentAgentIds.includes(cloned.id)) {
              destNode.presentAgentIds.push(cloned.id);
            }
            commitLocation(destNode);
          }
          effectNotes.push(`${cloned.name} arrived at ${destNode?.name || destLocId}`);
        }
      } else if (!specificId || specificId === target.id) {
        if (eff.field === 'despawn' && Boolean(coerceVariableValue(eff.value))) {
          target.stats.hp = 0;
          despawnedAgentIds.push(target.id);
          stripAgentFromAllKnownLocations(target.id);
          effectNotes.push(`${target.name} departed`);
        } else {
          const prevLoc = target.locationId;
          const res = applyMutationToEntity(target, eff);
          target = res.entity;
          if (eff.field === 'locationId' && target.locationId && target.locationId !== prevLoc) {
            syncAgentMoveBetweenLocations(target.id, prevLoc, target.locationId);
            const destName = getMutableLocation(target.locationId)?.name || target.locationId;
            effectNotes.push(`${target.name} relocated to ${destName}`);
          } else if (res.note) {
            effectNotes.push(`${target.name} ${res.note}`);
          }
        }
      } else if (specificId === player.id) {
        const prevLoc = player.locationId;
        const res = applyMutationToEntity(player, eff);
        player = res.entity;
        if (eff.field === 'locationId' && player.locationId && player.locationId !== prevLoc) {
          syncAgentMoveBetweenLocations(player.id, prevLoc, player.locationId);
          playerTeleportLocationId = player.locationId;
        } else if (res.note) {
          effectNotes.push(`Hero ${res.note}`);
        }
      } else {
        const source = updatedOtherAgents[specificId] || input.agents?.[specificId];
        if (source) {
          if (eff.field === 'despawn' && Boolean(coerceVariableValue(eff.value))) {
            const despawned = JSON.parse(JSON.stringify(source)) as Agent;
            despawned.stats.hp = 0;
            updatedOtherAgents[specificId] = despawned;
            despawnedAgentIds.push(specificId);
            stripAgentFromAllKnownLocations(specificId);
            effectNotes.push(`${source.name} departed`);
          } else {
            const prevLoc = source.locationId;
            const res = applyMutationToEntity(source, eff);
            updatedOtherAgents[specificId] = res.entity;
            if (eff.field === 'locationId' && res.entity.locationId && res.entity.locationId !== prevLoc) {
              syncAgentMoveBetweenLocations(specificId, prevLoc, res.entity.locationId);
              const destName = getMutableLocation(res.entity.locationId)?.name || res.entity.locationId;
              effectNotes.push(`${source.name} relocated to ${destName}`);
            } else if (res.note) {
              effectNotes.push(`${source.name} ${res.note}`);
            }
          }
        }
      }
    } else if (eff.target === 'WORLD') {
      const specificLocId = eff.targetId?.trim() || location?.id || '';
      if (eff.field === 'neighbors' && (eff.op === 'PUSH' || eff.op === 'ADD' || eff.op === 'REMOVE')) {
        const neighborId = String(eff.value || '').trim();
        if (specificLocId && neighborId) {
          const connect = eff.op !== 'REMOVE';
          linkNeighborsBidirectional(specificLocId, neighborId, connect);
          effectNotes.push(connect ? `Road opened to ${neighborId}` : `Road closed to ${neighborId}`);
        }
      } else if (!specificLocId || (location && specificLocId === location.id)) {
        if (location) {
          const res = applyMutationToEntity(location, eff);
          location = res.entity;
          if (res.note) effectNotes.push(`${location.name} ${res.note}`);
        }
      } else {
        const locSource = getMutableLocation(specificLocId);
        if (locSource) {
          const res = applyMutationToEntity(locSource, eff);
          commitLocation(res.entity);
          if (res.note) effectNotes.push(`${res.entity.name} ${res.note}`);
        }
      }
    } else if (eff.target === 'LOCATION_CREATE') {
      const payload: Partial<CreateLocationEffectPayload> =
        eff.value && typeof eff.value === 'object' ? eff.value : {};
      const rawId = String(payload.id || eff.targetId || '').trim();
      const locName = String(payload.name || rawId || 'New Location').trim();
      const locId =
        rawId ||
        `loc_${locName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '_')
          .replace(/^_|_$/g, '')}_${Object.keys(createdLocations).length + 1}`;
      const neighborIds = Array.isArray(payload.neighbors)
        ? payload.neighbors.map((n) => String(n).trim()).filter(Boolean)
        : location?.id
          ? [location.id]
          : [];
      const newNode: WorldNode = {
        id: locId,
        name: locName,
        type: payload.type || 'LANDMARK',
        description:
          payload.description?.trim() || `A newly charted region known as ${locName}.`,
        x: typeof payload.x === 'number' && !isNaN(payload.x) ? clamp(payload.x, 5, 95) : 52,
        y: typeof payload.y === 'number' && !isNaN(payload.y) ? clamp(payload.y, 5, 95) : 52,
        neighbors: Array.from(new Set(neighborIds)),
        environmentTheme: payload.environmentTheme || 'forest',
        backgroundImage: payload.backgroundImage || '',
        ambientConfig: payload.ambientConfig,
        presentAgentIds: Array.isArray(payload.presentAgentIds)
          ? [...payload.presentAgentIds]
          : [],
        stability:
          typeof payload.stability === 'number' && !isNaN(payload.stability)
            ? clamp(payload.stability, 0, 100)
            : 70,
        controllingFaction: payload.controllingFaction || 'NEUTRAL',
        resources: Array.isArray(payload.resources) ? [...payload.resources] : [],
        isUnderSiege: Boolean(payload.isUnderSiege),
        variables: payload.variables ? { ...payload.variables } : {},
      };
      createdLocations[locId] = newNode;
      updatedOtherLocations[locId] = newNode;
      newNode.neighbors.forEach((neighborId) => {
        linkNeighborsBidirectional(locId, neighborId, true);
      });
      if (payload.teleportPlayer) {
        const prevLoc = player.locationId;
        player.locationId = locId;
        syncAgentMoveBetweenLocations(player.id, prevLoc, locId);
        playerTeleportLocationId = locId;
      }
      effectNotes.push(`Discovered location: ${newNode.name}`);
    } else if (eff.target === 'AUDIO') {
      const f = eff.field;
      if (f === 'playSfx') {
        const sfxKey = String(eff.value || '').trim();
        if (sfxKey) audioDirectives.push({ kind: 'PLAY_SFX', value: sfxKey });
      } else if (f === 'playCustomAudio') {
        const audioId = String(eff.value || '').trim();
        if (audioId) audioDirectives.push({ kind: 'PLAY_CUSTOM_AUDIO', value: audioId });
      } else if (f === 'ambientState') {
        const stateVal = String(eff.value || '').trim();
        if (stateVal) {
          audioDirectives.push({ kind: 'SET_AMBIENT_STATE', value: stateVal });
          effectNotes.push(`Music shifted to ${stateVal}`);
        }
      } else if (f === 'ambientCue') {
        if (typeof eff.value === 'object' && eff.value) {
          audioDirectives.push({
            kind: 'SET_AMBIENT_CUE',
            value: String(eff.value.cueId || 'auto'),
            cadence: eff.value.cadence,
            volume: typeof eff.value.volume === 'number' ? eff.value.volume : undefined,
          });
        } else {
          audioDirectives.push({
            kind: 'SET_AMBIENT_CUE',
            value: String(eff.value || 'auto'),
          });
        }
      } else if (f === 'stopAmbient') {
        audioDirectives.push({ kind: 'STOP_AMBIENT' });
      }
    } else if (eff.target === 'CINEMATIC') {
      if (eff.field === 'sceneId') {
        const sceneId = String(eff.value || '').trim();
        if (sceneId) {
          cinematicDirectives.push({ kind: 'PLAY_SCENE_ID', sceneId });
        }
      } else if (eff.field === 'inline' && eff.value && typeof eff.value === 'object') {
        const inline = eff.value as InlineCinematicPayload;
        if (inline.title || inline.text) {
          cinematicDirectives.push({
            kind: 'PLAY_INLINE',
            inline: {
              ...inline,
              title: inline.title || 'Story Moment',
              text: inline.text || '',
            },
          });
        }
      }
    } else if (eff.target === 'QUEST') {
      const questId = String(eff.targetId || (typeof eff.value === 'string' ? eff.value : eff.value?.questId) || '').trim();
      if (questId) {
        if (eff.field === 'start') {
          questDirectives.push({ kind: 'START_QUEST', questId });
          effectNotes.push(`Quest started`);
        } else if (eff.field === 'complete') {
          questDirectives.push({
            kind: 'COMPLETE_QUEST',
            questId,
            summary: typeof eff.value === 'object' ? eff.value?.summary : undefined,
          });
          effectNotes.push(`Quest completed`);
        } else if (eff.field === 'fail') {
          questDirectives.push({
            kind: 'FAIL_QUEST',
            questId,
            summary: typeof eff.value === 'object' ? eff.value?.summary : undefined,
          });
          effectNotes.push(`Quest failed`);
        } else if (eff.field === 'flag') {
          const flag = String(typeof eff.value === 'object' ? eff.value?.flag : eff.value || '').trim();
          if (flag) {
            questDirectives.push({
              kind: eff.op === 'REMOVE' ? 'REMOVE_QUEST_FLAG' : 'ADD_QUEST_FLAG',
              questId,
              flag,
            });
          }
        }
      }
    } else if (eff.target === 'FACTION') {
      const factionId = (eff.targetId || eff.field).trim();
      const numVal = Number(eff.value);
      if (factionId && !isNaN(numVal)) {
        const op = eff.op === 'SUB' || eff.op === 'SET' ? eff.op : 'ADD';
        factionChanges[factionId] = { op, value: numVal };
        const sign = op === 'SUB' ? `-${numVal}` : op === 'SET' ? `= ${numVal}` : `+${numVal}`;
        effectNotes.push(`Faction ${factionId} ${sign}`);
      }
    } else if (eff.target === 'STORY') {
      if (eff.field === 'storyFlags') {
        const flag = String(eff.value || '').trim();
        if (flag) {
          if (eff.op === 'REMOVE') {
            storyFlagsRemoved.push(flag);
          } else {
            storyFlagsAdded.push(flag);
          }
        }
      } else if (eff.field === 'completeNode') {
        completeStoryNodeId = String(eff.value || '').trim() || undefined;
      } else if (eff.field === 'activateNode') {
        activateStoryNodeId = String(eff.value || '').trim() || undefined;
      }
    } else if (eff.target === 'GAME') {
      if (eff.field === 'turnCount') {
        const n = Number(eff.value);
        if (!isNaN(n)) {
          if (eff.op === 'SET') turnSet = Math.max(1, Math.round(n));
          else if (eff.op === 'SUB') turnDelta -= Math.round(n);
          else turnDelta += Math.round(n);
        }
      } else {
        const varKey = eff.field.startsWith('variables.')
          ? eff.field.slice('variables.'.length)
          : eff.field;
        const container = { variables: worldVariables };
        const res = applyMutationToEntity(container, {
          ...eff,
          field: `variables.${varKey}`,
        });
        Object.assign(worldVariables, res.entity.variables);
        worldVariablesChanged = true;
        if (res.note) effectNotes.push(`World ${res.note}`);
      }
    }
  }

  return {
    player,
    target,
    location,
    updatedOtherAgents,
    updatedOtherLocations,
    createdLocations,
    spawnedAgents,
    despawnedAgentIds,
    playerTeleportLocationId,
    factionChanges,
    worldVariables,
    worldVariablesChanged,
    storyFlagsAdded,
    storyFlagsRemoved,
    completeStoryNodeId,
    activateStoryNodeId,
    turnDelta,
    turnSet,
    audioDirectives,
    cinematicDirectives,
    questDirectives,
    effectNotes,
  };
};
