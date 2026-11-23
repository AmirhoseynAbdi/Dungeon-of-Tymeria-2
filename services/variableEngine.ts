import {
  ActionDefinition,
  ActionEffect,
  Agent,
  CardSwipeSlot,
  ComparisonOp,
  Condition,
  EventOption,
  InventoryItem,
  NpcVariables,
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
  factionChanges: Record<string, { op: 'ADD' | 'SUB' | 'SET'; value: number }>;
  worldVariables: Record<string, VariableValue>;
  worldVariablesChanged: boolean;
  storyFlagsAdded: string[];
  storyFlagsRemoved: string[];
  completeStoryNodeId?: string;
  activateStoryNodeId?: string;
  turnDelta: number;
  turnSet?: number;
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
      const actual = readVariableByPath(location, key);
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

  const template = resolvedAction?.id && actionsMap ? actionsMap[resolvedAction.id] : undefined;
  const mergedAction: ActionDefinition = template
    ? {
        ...template,
        ...resolvedAction,
        success: resolvedAction.success
          ? {
              ...(template.success || {}),
              ...resolvedAction.success,
              effects:
                resolvedAction.success.effects !== undefined
                  ? resolvedAction.success.effects
                  : template.success?.effects,
            }
          : template.success,
        failure: resolvedAction.failure
          ? {
              ...(template.failure || {}),
              ...resolvedAction.failure,
              effects:
                resolvedAction.failure.effects !== undefined
                  ? resolvedAction.failure.effects
                  : template.failure?.effects,
            }
          : template.failure,
      }
    : resolvedAction;

  return {
    ...option,
    id: resolvedId,
    label: interpolateTemplate(resolvedLabel, ctx),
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
    (effect.op === 'PUSH' || effect.op === 'REMOVE' || (effect.op === 'SET' && lastKey === 'dialogues'))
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
      ].includes(lastKey)
    ) {
      current[lastKey] = [];
    }
  }

  const currentVal = current[lastKey];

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

  // 7. STRING / GENERAL SET (e.g. variables.mood, controllingFaction, role, custom text vars)
  if (effect.op === 'SET') {
    current[lastKey] = coercedVal;
    return {
      entity: target,
      note: isVariablesScope ? `${lastKey} = ${String(coercedVal)}` : undefined,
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
  const factionChanges: Record<string, { op: 'ADD' | 'SUB' | 'SET'; value: number }> = {};
  const worldVariables: Record<string, VariableValue> = { ...(input.worldVariables || {}) };
  let worldVariablesChanged = false;
  const storyFlagsAdded: string[] = [];
  const storyFlagsRemoved: string[] = [];
  let completeStoryNodeId: string | undefined;
  let activateStoryNodeId: string | undefined;
  let turnDelta = 0;
  let turnSet: number | undefined;
  const effectNotes: string[] = [];

  for (const eff of effects) {
    if (!eff || !eff.target || !eff.field) continue;

    if (eff.target === 'PLAYER') {
      const res = applyMutationToEntity(player, eff);
      player = res.entity;
      if (res.note) effectNotes.push(`Hero ${res.note}`);
    } else if (eff.target === 'TARGET') {
      const res = applyMutationToEntity(target, eff);
      target = res.entity;
      if (res.note) effectNotes.push(`${target.name} ${res.note}`);
    } else if (eff.target === 'AGENT') {
      const specificId = eff.targetId?.trim();
      if (!specificId || specificId === target.id) {
        const res = applyMutationToEntity(target, eff);
        target = res.entity;
        if (res.note) effectNotes.push(`${target.name} ${res.note}`);
      } else if (specificId === player.id) {
        const res = applyMutationToEntity(player, eff);
        player = res.entity;
        if (res.note) effectNotes.push(`Hero ${res.note}`);
      } else {
        const source = updatedOtherAgents[specificId] || input.agents?.[specificId];
        if (source) {
          const res = applyMutationToEntity(source, eff);
          updatedOtherAgents[specificId] = res.entity;
          if (res.note) effectNotes.push(`${source.name} ${res.note}`);
        }
      }
    } else if (eff.target === 'WORLD') {
      const specificLocId = eff.targetId?.trim();
      if (!specificLocId || (location && specificLocId === location.id)) {
        if (location) {
          const res = applyMutationToEntity(location, eff);
          location = res.entity;
        }
      } else {
        const locSource = updatedOtherLocations[specificLocId] || input.worldNodes?.[specificLocId];
        if (locSource) {
          const res = applyMutationToEntity(locSource, eff);
          updatedOtherLocations[specificLocId] = res.entity;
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
    factionChanges,
    worldVariables,
    worldVariablesChanged,
    storyFlagsAdded,
    storyFlagsRemoved,
    completeStoryNodeId,
    activateStoryNodeId,
    turnDelta,
    turnSet,
    effectNotes,
  };
};
