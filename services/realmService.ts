import {
  Agent,
  FactionDefinition,
  FactionStandingTier,
  QuestDefinition,
  RealmChronicleCategory,
  RealmChronicleEntry,
  StoryTreeState,
  StoryWorldChange,
  WorldNode,
} from '../types';
import { applyStoryWorldChanges } from './storyTreeService';

export const MAX_CHRONICLE_ENTRIES = 80;

export function clampStanding(value: number): number {
  return Math.max(-100, Math.min(100, Math.round(value)));
}

export function getFactionStandingTier(score: number): FactionStandingTier {
  if (score >= 60) return 'Allied';
  if (score >= 20) return 'Friendly';
  if (score > -20) return 'Neutral';
  if (score > -60) return 'Wary';
  return 'Hostile';
}

export function createInitialFactionStandings(
  factions: FactionDefinition[]
): Record<string, number> {
  const map: Record<string, number> = {};
  factions.forEach((f) => {
    map[f.id] = clampStanding(f.startingStanding ?? 0);
  });
  return map;
}

export function normalizeFactionStandings(
  saved: Record<string, number> | undefined,
  factions: FactionDefinition[]
): Record<string, number> {
  const base = createInitialFactionStandings(factions);
  if (!saved || typeof saved !== 'object') return base;
  Object.entries(saved).forEach(([id, val]) => {
    if (typeof val === 'number' && Number.isFinite(val)) {
      base[id] = clampStanding(val);
    }
  });
  return base;
}

export function createInitialRealmChronicle(): RealmChronicleEntry[] {
  return [
    {
      id: 'chronicle_dawn_1',
      turn: 0,
      timestamp: Date.now(),
      category: 'WORLD',
      title: 'The Crossroads Stir',
      summary:
        'Reports of Iron Horde warbands massing beyond the northern gate reach the Crossroads. The Crown, Oakhaven Syndicate, and Ironhold clans await decisive leadership.',
      locationId: 'crossroads',
      impactNotes: ['Campaign Begun', 'Realm Focus Tree Unlocked'],
    },
  ];
}

export function appendChronicleEntry(
  entries: RealmChronicleEntry[],
  entry: Omit<RealmChronicleEntry, 'id' | 'timestamp'> & { id?: string; timestamp?: number }
): RealmChronicleEntry[] {
  const normalized: RealmChronicleEntry = {
    id: entry.id || `chron_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    timestamp: entry.timestamp || Date.now(),
    turn: entry.turn,
    category: entry.category,
    title: entry.title,
    summary: entry.summary,
    locationId: entry.locationId,
    factionId: entry.factionId,
    impactNotes: entry.impactNotes,
  };
  return [normalized, ...entries].slice(0, MAX_CHRONICLE_ENTRIES);
}

export interface FactionDeltaResult {
  standings: Record<string, number>;
  logs: string[];
  impactNotes: string[];
}

export function applyFactionStandingDelta(
  currentStandings: Record<string, number>,
  factionId: string,
  delta: number,
  factions: FactionDefinition[],
  includeRivalSpillover = true
): FactionDeltaResult {
  if (!factionId || !delta) {
    return { standings: { ...currentStandings }, logs: [], impactNotes: [] };
  }

  const next = { ...currentStandings };
  const targetFaction = factions.find((f) => f.id === factionId);
  const label = targetFaction?.name || factionId;
  const before = next[factionId] ?? targetFaction?.startingStanding ?? 0;
  const after = clampStanding(before + delta);
  next[factionId] = after;

  const sign = delta > 0 ? '+' : '';
  const logs = [`Faction Standing: ${label} ${sign}${delta} (${after}, ${getFactionStandingTier(after)}).`];
  const impactNotes = [`${label} ${sign}${delta}`];

  // Subtle diplomatic spillover onto non-Horde rival factions when gaining standing
  if (includeRivalSpillover && delta > 0 && targetFaction?.rivalFactionIds?.length) {
    const rivalPenalty = Math.max(1, Math.round(delta * 0.25));
    targetFaction.rivalFactionIds.forEach((rivalId) => {
      if (rivalId === 'HORDE') return; // Iron Horde is already hostile by default
      const rival = factions.find((f) => f.id === rivalId);
      if (!rival) return;
      const rBefore = next[rivalId] ?? rival.startingStanding ?? 0;
      const rAfter = clampStanding(rBefore - rivalPenalty);
      next[rivalId] = rAfter;
      impactNotes.push(`${rival.name} -${rivalPenalty}`);
    });
  }

  return { standings: next, logs, impactNotes };
}

export interface RealmPulseSummary {
  averageStability: number;
  besiegedLocations: WorldNode[];
  contestedLocations: WorldNode[];
  territoryCounts: Record<string, number>;
  activeTensions: Array<{
    factionA: FactionDefinition;
    factionB: FactionDefinition;
    reason: string;
  }>;
}

export function resolveCanonicalFactionId(
  raw: string | undefined,
  knownFactionIds: Iterable<string>
): string {
  const known = new Set(Array.from(knownFactionIds).map((id) => id.toUpperCase()));
  const upper = (raw || '').trim().toUpperCase();
  if (!upper || upper === 'NEUTRAL' || upper === 'WILD') return '';
  if (known.has(upper)) return upper;
  if (upper === 'KINGDOM' || upper === 'ROYAL' || upper === 'ALERION') {
    return known.has('CROWN') ? 'CROWN' : upper;
  }
  if (upper === 'MERCHANT' || upper === 'GUILD' || upper === 'SYNDICATE' || upper === 'OAKHAVEN') {
    return known.has('MERCHANTS') ? 'MERCHANTS' : upper;
  }
  if (upper === 'DWARF' || upper === 'IRONHOLD') {
    return known.has('DWARVES') ? 'DWARVES' : upper;
  }
  if (upper === 'ELF' || upper === 'ELDORIA') {
    return known.has('ELVES') ? 'ELVES' : upper;
  }
  if (upper === 'DRUID' || upper === 'FOREST' || upper === 'GROVE') {
    return known.has('DRUIDS') ? 'DRUIDS' : upper;
  }
  return upper;
}

export function computeRealmPulse(
  worldNodes: Record<string, WorldNode>,
  factions: FactionDefinition[],
  standings: Record<string, number>
): RealmPulseSummary {
  const nodes = Object.values(worldNodes);
  const count = Math.max(1, nodes.length);
  const totalStability = nodes.reduce((sum, n) => sum + (n.stability ?? 50), 0);

  const besiegedLocations = nodes.filter((n) => Boolean(n.isUnderSiege));
  const contestedLocations = nodes.filter(
    (n) => Boolean(n.isUnderSiege) || (n.stability ?? 50) <= 50
  );

  const territoryCounts: Record<string, number> = {};
  const knownIds = factions.map((f) => f.id);
  factions.forEach((f) => {
    territoryCounts[f.id] = 0;
  });
  nodes.forEach((n) => {
    const ctrl = resolveCanonicalFactionId(n.controllingFaction, knownIds);
    if (ctrl in territoryCounts) {
      territoryCounts[ctrl] += 1;
    } else if (ctrl) {
      territoryCounts[ctrl] = (territoryCounts[ctrl] || 0) + 1;
    }
  });

  const seenPairs = new Set<string>();
  const activeTensions: RealmPulseSummary['activeTensions'] = [];

  factions.forEach((fA) => {
    (fA.rivalFactionIds || []).forEach((rivalId) => {
      const fB = factions.find((f) => f.id === rivalId);
      if (!fB) return;
      const key = [fA.id, fB.id].sort().join('__');
      if (seenPairs.has(key)) return;
      seenPairs.add(key);

      const sA = standings[fA.id] ?? fA.startingStanding;
      const sB = standings[fB.id] ?? fB.startingStanding;
      let reason = 'Strategic rivalry across contested trade and frontier borders.';
      if (fA.id === 'HORDE' || fB.id === 'HORDE') {
        reason =
          contestedLocations.length > 0
            ? `Active frontier raids across ${contestedLocations.length} unstable region${contestedLocations.length === 1 ? '' : 's'}.`
            : 'Iron Horde warbands contained near the Obsidian Cavern Gate.';
      } else if (Math.abs(sA - sB) >= 25) {
        reason = 'Diverging alignment as the hero favors one doctrine over its rival.';
      }

      activeTensions.push({ factionA: fA, factionB: fB, reason });
    });
  });

  return {
    averageStability: Math.round(totalStability / count),
    besiegedLocations,
    contestedLocations,
    territoryCounts,
    activeTensions,
  };
}

export interface WorldTurnSimulationResult {
  worldNodes: Record<string, WorldNode>;
  chronicleEntries: RealmChronicleEntry[];
  logs: string[];
}

/**
 * Deterministic lightweight world tick evaluated when turns advance.
 * Every 3 turns, besieged or hostile frontier strongholds press on neighbors while high-stability cities recover.
 */
export function simulateWorldTurnTick(
  worldNodes: Record<string, WorldNode>,
  turnCount: number
): WorldTurnSimulationResult {
  if (turnCount <= 0 || turnCount % 3 !== 0) {
    return { worldNodes, chronicleEntries: [], logs: [] };
  }

  const nextNodes: Record<string, WorldNode> = {};
  Object.entries(worldNodes).forEach(([id, node]) => {
    nextNodes[id] = { ...node };
  });

  const logs: string[] = [];
  const chronicleEntries: RealmChronicleEntry[] = [];

  Object.values(nextNodes).forEach((node) => {
    // Besieged or hostile warlord strongholds destabilize direct neighbors (-2% stability)
    const isRaiderStronghold =
      Boolean(node.isUnderSiege) ||
      (node.controllingFaction?.toUpperCase() === 'HORDE' && (node.stability ?? 50) <= 35);

    if (isRaiderStronghold) {
      (node.neighbors || []).forEach((neighborId) => {
        const neighbor = nextNodes[neighborId];
        if (!neighbor || (neighbor.stability ?? 50) <= 15) return;
        const prevStability = worldNodes[neighborId]?.stability ?? neighbor.stability ?? 50;
        const nextStability = Math.max(10, (neighbor.stability ?? 50) - 2);
        neighbor.stability = nextStability;

        if (nextStability <= 50 && prevStability > 50) {
          const msg = `Frontier raids from ${node.name} unsettle ${neighbor.name} (Stability ${nextStability}%).`;
          logs.push(msg);
          chronicleEntries.push({
            id: `chron_raid_${neighborId}_${turnCount}`,
            turn: turnCount,
            timestamp: Date.now(),
            category: 'WORLD',
            title: `Frontier Pressure at ${neighbor.name}`,
            summary: msg,
            locationId: neighbor.id,
            impactNotes: [`${neighbor.name} -2% Stability`],
          });
        }
      });
    }

    // Stable, peaceful settlements slowly mend (+1% stability up to 95%)
    if (node.stability >= 70 && node.stability < 95 && !node.isUnderSiege) {
      node.stability = Math.min(95, node.stability + 1);
    }
  });

  return { worldNodes: nextNodes, chronicleEntries, logs };
}

/**
 * Applies any FACTION_STANDING entries inside a StoryWorldChange[] list and returns
 * the updated standings plus human-readable notes.
 */
export function applyFactionChangesFromWorldChanges(
  changes: StoryWorldChange[],
  currentStandings: Record<string, number>,
  factions: FactionDefinition[]
): FactionDeltaResult {
  let standings = { ...currentStandings };
  const logs: string[] = [];
  const impactNotes: string[] = [];

  changes.forEach((change) => {
    if (change.kind === 'FACTION_STANDING' && change.factionId && change.standingDelta) {
      const res = applyFactionStandingDelta(
        standings,
        change.factionId,
        change.standingDelta,
        factions
      );
      standings = res.standings;
      logs.push(...res.logs);
      impactNotes.push(...res.impactNotes);
    } else if (change.kind === 'PLAYER_FACTION' && change.faction) {
      // Map common Story Tree faction memberships to faction standing boosts
      const normalized = change.faction.toLowerCase();
      const matchedFaction =
        factions.find((f) => normalized.includes(f.id.toLowerCase())) ||
        (normalized.includes('ironhold') ? factions.find((f) => f.id === 'DWARVES') : undefined) ||
        (normalized.includes('syndicate') || normalized.includes('merchant')
          ? factions.find((f) => f.id === 'MERCHANTS')
          : undefined) ||
        (normalized.includes('eldoria') || normalized.includes('spire')
          ? factions.find((f) => f.id === 'ELVES')
          : undefined) ||
        (normalized.includes('alerion') || normalized.includes('crown') || normalized.includes('warden')
          ? factions.find((f) => f.id === 'CROWN')
          : undefined);

      if (matchedFaction) {
        const res = applyFactionStandingDelta(standings, matchedFaction.id, 15, factions);
        standings = res.standings;
        logs.push(...res.logs);
        impactNotes.push(...res.impactNotes);
      }
    }
  });

  return { standings, logs, impactNotes };
}

export interface QuestWorldImpactResult {
  worldNodes: Record<string, WorldNode>;
  agents: Record<string, Agent>;
  storyTreeState: StoryTreeState;
  factionStandings: Record<string, number>;
  chronicleEntry: RealmChronicleEntry;
  logs: string[];
}

/**
 * Bridges Side Quest completion directly into live World Nodes, Agents, Factions,
 * Story Flags, and the Realm Chronicle so Side Quests reshape the world alongside Story Tree focuses.
 */
export function applyQuestWorldImpact(
  quest: QuestDefinition,
  worldNodes: Record<string, WorldNode>,
  agents: Record<string, Agent>,
  playerId: string,
  storyTreeState: StoryTreeState,
  factionStandings: Record<string, number>,
  factions: FactionDefinition[],
  turnCount: number
): QuestWorldImpactResult {
  const impact = quest.worldImpact;
  const changes = impact?.worldChanges || [];
  const appliedWorld = applyStoryWorldChanges(changes, agents, worldNodes, playerId);

  let nextStandings = { ...factionStandings };
  const logs = [...appliedWorld.logs];
  const impactNotes: string[] = changes.map((c) => c.summary);

  if (impact?.factionDeltas) {
    Object.entries(impact.factionDeltas).forEach(([factionId, delta]) => {
      if (!delta) return;
      const res = applyFactionStandingDelta(nextStandings, factionId, delta, factions);
      nextStandings = res.standings;
      logs.push(...res.logs);
      impactNotes.push(...res.impactNotes);
    });
  }

  const fromWorldChanges = applyFactionChangesFromWorldChanges(changes, nextStandings, factions);
  nextStandings = fromWorldChanges.standings;
  logs.push(...fromWorldChanges.logs);
  impactNotes.push(...fromWorldChanges.impactNotes);

  const nextStoryFlags = Array.from(
    new Set([...(storyTreeState.storyFlags || []), ...(impact?.storyFlagsGranted || [])])
  );
  const nextStoryTreeState: StoryTreeState = {
    ...storyTreeState,
    storyFlags: nextStoryFlags,
  };

  const chronicleEntry: RealmChronicleEntry = {
    id: `chron_quest_${quest.id}_${turnCount}`,
    turn: turnCount,
    timestamp: Date.now(),
    category: 'QUEST' as RealmChronicleCategory,
    title: impact?.chronicleTitle || `Side Quest Resolved: ${quest.title}`,
    summary: impact?.chronicleSummary || quest.summary,
    locationId: quest.starterCard.locationId,
    impactNotes: impactNotes.length > 0 ? Array.from(new Set(impactNotes)) : [`Completed ${quest.title}`],
  };

  return {
    worldNodes: appliedWorld.worldNodes,
    agents: appliedWorld.agents,
    storyTreeState: nextStoryTreeState,
    factionStandings: nextStandings,
    chronicleEntry,
    logs,
  };
}
