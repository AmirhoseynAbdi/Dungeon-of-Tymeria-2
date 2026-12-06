import { EventDefinition, WorldNode } from '../types';

export const parseDelimitedList = (raw: string, delimiter: string): string[] =>
  raw
    .split(delimiter)
    .map((segment) => segment.trim())
    .filter(Boolean);

export const formatDelimitedList = (
  values: string[] | undefined,
  joiner: string
): string => (values || []).join(joiner);

export interface RenameRecordResult<T extends { id: string }> {
  ok: boolean;
  nextId: string;
  nextRecord: Record<string, T>;
  renamed: boolean;
  error?: string;
}

/**
 * Renames an entry key in a `{ [id]: entity }` map while preserving key order
 * and preventing empty or colliding IDs.
 */
export const renameRecordKey = <T extends { id: string }>(
  record: Record<string, T>,
  oldId: string,
  rawNewId: string
): RenameRecordResult<T> => {
  const nextId = rawNewId.trim();
  if (!nextId) {
    return { ok: false, nextId: oldId, nextRecord: record, renamed: false, error: 'ID cannot be empty.' };
  }
  if (!record[oldId]) {
    return { ok: false, nextId: oldId, nextRecord: record, renamed: false, error: `Entry "${oldId}" no longer exists.` };
  }
  if (nextId === oldId) {
    return { ok: true, nextId: oldId, nextRecord: record, renamed: false };
  }
  if (Object.prototype.hasOwnProperty.call(record, nextId)) {
    return { ok: false, nextId: oldId, nextRecord: record, renamed: false, error: `ID "${nextId}" is already in use.` };
  }

  const nextRecord: Record<string, T> = {};
  for (const [key, value] of Object.entries(record)) {
    if (key === oldId) {
      nextRecord[nextId] = { ...value, id: nextId };
    } else {
      nextRecord[key] = value;
    }
  }
  return { ok: true, nextId, nextRecord, renamed: true };
};

export interface RenameEventResult {
  ok: boolean;
  nextId: string;
  nextEvents: EventDefinition[];
  renamed: boolean;
  error?: string;
}

/**
 * Renames an EventDefinition ID inside an ordered list without losing selection
 * or allowing duplicate/empty IDs.
 */
export const renameEventInList = (
  events: EventDefinition[],
  oldId: string,
  rawNewId: string
): RenameEventResult => {
  const nextId = rawNewId.trim();
  if (!nextId) {
    return { ok: false, nextId: oldId, nextEvents: events, renamed: false, error: 'Event ID cannot be empty.' };
  }
  if (!events.some((e) => e.id === oldId)) {
    return { ok: false, nextId: oldId, nextEvents: events, renamed: false, error: `Event "${oldId}" no longer exists.` };
  }
  if (nextId === oldId) {
    return { ok: true, nextId: oldId, nextEvents: events, renamed: false };
  }
  if (events.some((e) => e.id === nextId)) {
    return { ok: false, nextId: oldId, nextEvents: events, renamed: false, error: `Event ID "${nextId}" already exists.` };
  }

  const nextEvents = events.map((e) => (e.id === oldId ? { ...e, id: nextId } : e));
  return { ok: true, nextId, nextEvents, renamed: true };
};

export interface RenameWorldNodeResult {
  ok: boolean;
  nextId: string;
  nextNodes: Record<string, WorldNode>;
  renamed: boolean;
  error?: string;
}

/**
 * Renames a WorldNode ID and rewrites every reciprocal neighbor reference.
 * Protects the starting "crossroads" hub from being renamed.
 */
export const renameWorldNodeId = (
  nodes: Record<string, WorldNode>,
  oldId: string,
  rawNewId: string
): RenameWorldNodeResult => {
  if (oldId === 'crossroads') {
    return {
      ok: false,
      nextId: oldId,
      nextNodes: nodes,
      renamed: false,
      error: 'The starting "crossroads" Location ID cannot be renamed.',
    };
  }
  const base = renameRecordKey(nodes, oldId, rawNewId);
  if (!base.ok) {
    return {
      ok: false,
      nextId: oldId,
      nextNodes: nodes,
      renamed: false,
      error: base.error,
    };
  }
  if (!base.renamed) {
    return { ok: true, nextId: base.nextId, nextNodes: base.nextRecord, renamed: false };
  }

  const nextNodes: Record<string, WorldNode> = {};
  for (const [key, node] of Object.entries(base.nextRecord)) {
    nextNodes[key] = {
      ...node,
      neighbors: (node.neighbors || []).map((nId) => (nId === oldId ? base.nextId : nId)),
    };
  }
  return { ok: true, nextId: base.nextId, nextNodes, renamed: true };
};
