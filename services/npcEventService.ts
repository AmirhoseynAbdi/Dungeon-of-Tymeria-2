import {
  ActionDefinition,
  Agent,
  EventDefinition,
  EventOption,
  NpcAttachedEvent,
  NpcAttachedEventMode,
} from '../types';
import { evaluateCondition, VariableEvalContext } from './variableEngine';

export interface ResolvedNpcEncounter {
  matchedEvent: EventDefinition;
  combinedRawOptions: EventOption[];
  matchedOverrideAttachment: NpcAttachedEvent | null;
  matchedMergeAttachments: NpcAttachedEvent[];
}

export function normalizeNpcAttachedEvents(
  entries: NpcAttachedEvent[] | undefined | null
): NpcAttachedEvent[] {
  if (!Array.isArray(entries)) return [];
  return entries
    .filter((entry) => entry && typeof entry === 'object' && typeof entry.eventId === 'string')
    .map((entry, idx) => ({
      id: entry.id || `npc_evt_${idx + 1}`,
      eventId: entry.eventId,
      priority: Number.isFinite(entry.priority) ? Number(entry.priority) : 10,
      mode: entry.mode === 'MERGE_OPTIONS' ? 'MERGE_OPTIONS' : 'OVERRIDE',
      conditions: Array.isArray(entry.conditions) ? entry.conditions : [],
      enabled: entry.enabled !== false,
    }));
}

export function createNpcAttachedEvent(
  eventId: string,
  existingCount = 0,
  mode: NpcAttachedEventMode = 'OVERRIDE'
): NpcAttachedEvent {
  return {
    id: `npc_evt_${Date.now().toString(36)}_${existingCount + 1}`,
    eventId,
    priority: Math.max(10, 50 - existingCount * 10),
    mode,
    conditions: [],
    enabled: true,
  };
}

export function createNpcDirectOption(
  existingCount = 0,
  defaultAction?: ActionDefinition
): EventOption {
  const fallbackAction: ActionDefinition = defaultAction
    ? JSON.parse(JSON.stringify(defaultAction))
    : {
        id: `act_npc_opt_${Date.now().toString(36)}_${existingCount + 1}`,
        success: {
          log: 'You speak with them.',
          trigger: 'CLOSE',
        },
      };

  return {
    id: `opt_npc_custom_${Date.now().toString(36)}_${existingCount + 1}`,
    label: `Special Option ${existingCount + 1}`,
    action: fallbackAction,
    priority: 25,
    reqCondition: [],
  };
}

export function createFallbackEventDefinition(target: Agent): EventDefinition {
  return {
    id: 'evt_fallback',
    priority: 0,
    title: target.name,
    description: 'You encounter a figure along the road.',
    conditions: [],
    options: [
      {
        id: 'opt_fallback_leave',
        label: 'Step Away',
        action: {
          id: 'act_leave',
          success: { log: 'You step away.', trigger: 'CLOSE' },
        },
      },
    ],
  };
}

/**
 * Resolves the active EventDefinition and combined raw EventOptions for a target NPC:
 * 1. Evaluates all enabled `target.attachedEvents` sorted by descending priority.
 * 2. Highest-priority matching `OVERRIDE` attachment selects the primary EventDefinition
 *    (otherwise falls back to standard global `EventDefinition` condition matching).
 * 3. All matching `MERGE_OPTIONS` attachments contribute their options onto the NPC card,
 *    inheriting the attachment's priority when an option has no explicit priority.
 * 4. Direct `target.attachedOptions` are layered last so per-NPC options can add or replace
 *    individual choices, while `target.removedOptionIds` filters hidden base options.
 */
export function resolveNpcEncounter(
  target: Agent,
  definitions: EventDefinition[],
  evalCtx: VariableEvalContext
): ResolvedNpcEncounter {
  const defById = new Map<string, EventDefinition>();
  for (const def of definitions) {
    defById.set(def.id, def);
  }

  const normalizedAttachments = normalizeNpcAttachedEvents(target.attachedEvents);
  const sortedAttachments = normalizedAttachments
    .map((entry, idx) => ({ entry, idx }))
    .sort((a, b) => {
      if (b.entry.priority !== a.entry.priority) {
        return b.entry.priority - a.entry.priority;
      }
      return a.idx - b.idx;
    })
    .map((item) => item.entry);

  let matchedOverrideAttachment: NpcAttachedEvent | null = null;
  let matchedOverrideDef: EventDefinition | null = null;
  const matchedMergeEntries: Array<{ attachment: NpcAttachedEvent; def: EventDefinition }> = [];

  for (const attachment of sortedAttachments) {
    if (attachment.enabled === false) continue;
    const def = defById.get(attachment.eventId);
    if (!def) continue;

    const passes = attachment.conditions.every((cond) => evaluateCondition(cond, evalCtx));
    if (!passes) continue;

    if (attachment.mode === 'OVERRIDE') {
      if (!matchedOverrideAttachment) {
        matchedOverrideAttachment = attachment;
        matchedOverrideDef = def;
      }
    } else {
      matchedMergeEntries.push({ attachment, def });
    }
  }

  const globalMatch =
    matchedOverrideDef ||
    definitions.find((def) =>
      (def.conditions || []).every((c) => evaluateCondition(c, evalCtx))
    ) ||
    definitions[definitions.length - 1] ||
    createFallbackEventDefinition(target);

  const removedSet = new Set(target.removedOptionIds || []);
  const combinedRawOptions: EventOption[] = [];

  const upsertOption = (opt: EventOption) => {
    if (removedSet.has(opt.id)) return;
    const existingIdx = combinedRawOptions.findIndex((o) => o.id === opt.id);
    if (existingIdx >= 0) {
      combinedRawOptions[existingIdx] = opt;
    } else {
      combinedRawOptions.push(opt);
    }
  };

  for (const baseOpt of globalMatch.options || []) {
    upsertOption(baseOpt);
  }

  // Apply MERGE_OPTIONS from lowest to highest priority so higher-priority attachments win ID collisions
  for (let i = matchedMergeEntries.length - 1; i >= 0; i--) {
    const { attachment, def } = matchedMergeEntries[i];
    for (const opt of def.options || []) {
      const mergedOpt: EventOption =
        opt.priority !== undefined
          ? opt
          : { ...opt, priority: attachment.priority };
      upsertOption(mergedOpt);
    }
  }

  // Layer direct NPC attachedOptions last
  if (Array.isArray(target.attachedOptions)) {
    for (const directOpt of target.attachedOptions) {
      upsertOption(directOpt);
    }
  }

  return {
    matchedEvent: globalMatch,
    combinedRawOptions,
    matchedOverrideAttachment,
    matchedMergeAttachments: matchedMergeEntries.map((m) => m.attachment),
  };
}
