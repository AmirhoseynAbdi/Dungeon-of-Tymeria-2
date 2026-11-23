import {
  Ability,
  ActionDefinition,
  Agent,
  CustomBackgroundAsset,
  EventDefinition,
  FactionDefinition,
  ItemDefinition,
  QuestDefinition,
  Spell,
  StoryTreeNode,
  WorldNode
} from '../types';
import { INITIAL_AGENTS } from '../static/agentData';
import { MOB_SPAWN_TABLE, MOB_TEMPLATES } from '../static/mobData';
import { INITIAL_WORLD_NODES } from '../static/worldData';
import { EVENT_DEFINITIONS } from '../static/eventData';
import { ACTION_TEMPLATES } from '../static/actionData';
import { ITEM_DEFINITIONS } from '../static/itemData';
import { SPELLS } from '../static/spellData';
import { ABILITIES } from '../static/abilityData';
import { INITIAL_QUESTS } from '../static/questData';
import { STORY_TREE_NODES } from '../static/storyTreeData';
import { INITIAL_FACTIONS } from '../static/factionData';
import { assetService } from './assetService';
import { pruneDeletedCustomBackgroundFromNodes } from './backgroundService';

export const MOD_STORAGE_KEY = 'dungeon_mods';

export interface DeletedIdsRegistry {
  agents?: string[];
  mobs?: string[];
  items?: string[];
  spells?: string[];
  abilities?: string[];
  worldNodes?: string[];
  actionTemplates?: string[];
  events?: string[];
  quests?: string[];
  storyNodes?: string[];
  factions?: string[];
}

export interface ModStorageData {
  agents?: Agent[];
  mobs?: Record<string, Agent>;
  items?: ItemDefinition[];
  spells?: Spell[];
  abilities?: Ability[];
  worldNodes?: Record<string, WorldNode>;
  spawnTable?: Record<string, string[]>;
  actionTemplates?: Record<string, ActionDefinition>;
  events?: EventDefinition[];
  quests?: QuestDefinition[];
  storyNodes?: StoryTreeNode[];
  factions?: FactionDefinition[];
  customBackgrounds?: CustomBackgroundAsset[];
  customMapImage?: string;
  deletedIds?: DeletedIdsRegistry;
}

export interface ModPackEnvelope {
  format: 'dungeon-agent-mod-pack';
  schemaVersion: 2;
  exportedAt: string;
  name?: string;
  mods: ModStorageData;
}

export interface ModPackImportResult {
  ok: boolean;
  summary?: string;
  error?: string;
}

const clone = <T>(val: T): T => JSON.parse(JSON.stringify(val));

// Snapshot immutable baseline defaults before any runtime mutations
const BASE_AGENTS: Record<string, Agent> = clone(INITIAL_AGENTS);
const BASE_MOBS: Record<string, Agent> = clone(MOB_TEMPLATES);
const BASE_WORLD_NODES: Record<string, WorldNode> = clone(INITIAL_WORLD_NODES);
const BASE_EVENTS: EventDefinition[] = clone(EVENT_DEFINITIONS);
const BASE_ACTIONS: Record<string, ActionDefinition> = clone(ACTION_TEMPLATES);
const BASE_ITEMS: Record<string, ItemDefinition> = clone(ITEM_DEFINITIONS);
const BASE_SPELLS: Record<string, Spell> = clone(SPELLS);
const BASE_ABILITIES: Record<string, Ability> = clone(ABILITIES);
const BASE_SPAWN_TABLE: Record<string, string[]> = clone(MOB_SPAWN_TABLE);
const BASE_QUESTS: QuestDefinition[] = clone(INITIAL_QUESTS);
const BASE_STORY_NODES: StoryTreeNode[] = clone(STORY_TREE_NODES);
const BASE_FACTIONS: FactionDefinition[] = clone(INITIAL_FACTIONS);

/**
 * Pure helper to merge a base record with custom additions/overrides and a deleted ID list.
 */
export function mergeEntityRecord<T extends { id: string }>(
  baseRecord: Record<string, T>,
  customListOrRecord: T[] | Record<string, T> | undefined,
  deletedIds: string[] = []
): Record<string, T> {
  const deletedSet = new Set(deletedIds);
  const result: Record<string, T> = {};

  Object.entries(baseRecord).forEach(([key, entity]) => {
    if (!deletedSet.has(key) && !deletedSet.has(entity.id)) {
      result[entity.id || key] = clone(entity);
    }
  });

  if (Array.isArray(customListOrRecord)) {
    customListOrRecord.forEach(entity => {
      if (entity && entity.id && !deletedSet.has(entity.id)) {
        result[entity.id] = clone(entity);
      }
    });
  } else if (customListOrRecord && typeof customListOrRecord === 'object') {
    Object.values(customListOrRecord).forEach(entity => {
      if (entity && entity.id && !deletedSet.has(entity.id)) {
        result[entity.id] = clone(entity);
      }
    });
  }

  return result;
}

/**
 * Pure helper to merge an event definition array with custom overrides and deleted IDs.
 */
export function mergeEventDefinitions(
  baseEvents: EventDefinition[],
  customEvents: EventDefinition[] | undefined,
  deletedIds: string[] = []
): EventDefinition[] {
  const deletedSet = new Set(deletedIds);
  const map = new Map<string, EventDefinition>();

  baseEvents.forEach(evt => {
    if (!deletedSet.has(evt.id)) {
      map.set(evt.id, clone(evt));
    }
  });

  if (Array.isArray(customEvents)) {
    customEvents.forEach(evt => {
      if (evt && evt.id && !deletedSet.has(evt.id)) {
        map.set(evt.id, clone(evt));
      }
    });
  }

  return Array.from(map.values()).sort((a, b) => b.priority - a.priority);
}

/**
 * Pure helper to merge base quest definitions with custom overrides and deleted IDs.
 */
export function mergeQuestDefinitions(
  baseQuests: QuestDefinition[],
  customQuests: QuestDefinition[] | undefined,
  deletedIds: string[] = []
): QuestDefinition[] {
  const deletedSet = new Set(deletedIds);
  const map = new Map<string, QuestDefinition>();

  baseQuests.forEach(q => {
    if (!deletedSet.has(q.id)) {
      map.set(q.id, clone(q));
    }
  });

  if (Array.isArray(customQuests)) {
    customQuests.forEach(q => {
      if (q && q.id && !deletedSet.has(q.id)) {
        map.set(q.id, clone(q));
      }
    });
  }

  return Array.from(map.values());
}

/**
 * Pure helper to merge base Story Tree nodes with custom overrides and deleted IDs.
 */
export function mergeStoryTreeNodes(
  baseNodes: StoryTreeNode[],
  customNodes: StoryTreeNode[] | undefined,
  deletedIds: string[] = []
): StoryTreeNode[] {
  const deletedSet = new Set(deletedIds);
  const map = new Map<string, StoryTreeNode>();

  baseNodes.forEach(node => {
    if (!deletedSet.has(node.id)) {
      map.set(node.id, clone(node));
    }
  });

  if (Array.isArray(customNodes)) {
    customNodes.forEach(node => {
      if (node && node.id && !deletedSet.has(node.id)) {
        map.set(node.id, clone(node));
      }
    });
  }

  return Array.from(map.values()).sort((a, b) => a.tier - b.tier || a.col - b.col);
}

/**
 * Pure helper to merge base Faction definitions with custom overrides and deleted IDs.
 */
export function mergeFactionDefinitions(
  baseFactions: FactionDefinition[],
  customFactions: FactionDefinition[] | undefined,
  deletedIds: string[] = []
): FactionDefinition[] {
  const deletedSet = new Set(deletedIds);
  const map = new Map<string, FactionDefinition>();

  baseFactions.forEach(f => {
    if (!deletedSet.has(f.id)) {
      map.set(f.id, clone(f));
    }
  });

  if (Array.isArray(customFactions)) {
    customFactions.forEach(f => {
      if (f && f.id && !deletedSet.has(f.id)) {
        map.set(f.id, clone(f));
      }
    });
  }

  return Array.from(map.values());
}

class ModService {
  public loadMods(): ModStorageData {
    try {
      if (typeof localStorage === 'undefined') return {};
      const raw = localStorage.getItem(MOD_STORAGE_KEY);
      if (!raw) return {};
      return JSON.parse(raw) as ModStorageData;
    } catch (e) {
      console.error('Failed to parse dungeon_mods:', e);
      return {};
    }
  }

  public saveMods(mods: ModStorageData): void {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(MOD_STORAGE_KEY, JSON.stringify(mods));
      this.syncRuntimeRegistries(mods);
    } catch (e) {
      console.error('Failed to save dungeon_mods:', e);
    }
  }

  public resetAllMods(): void {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(MOD_STORAGE_KEY);
    }
    this.syncRuntimeRegistries({});
  }

  public getMergedItems(mods: ModStorageData = this.loadMods()): Record<string, ItemDefinition> {
    return mergeEntityRecord(BASE_ITEMS, mods.items, mods.deletedIds?.items);
  }

  public getMergedSpells(mods: ModStorageData = this.loadMods()): Record<string, Spell> {
    const baseById: Record<string, Spell> = {};
    Object.values(BASE_SPELLS).forEach(s => {
      baseById[s.id] = s;
    });
    return mergeEntityRecord(baseById, mods.spells, mods.deletedIds?.spells);
  }

  public getMergedAbilities(mods: ModStorageData = this.loadMods()): Record<string, Ability> {
    return mergeEntityRecord(BASE_ABILITIES, mods.abilities, mods.deletedIds?.abilities);
  }

  public getMergedActions(mods: ModStorageData = this.loadMods()): Record<string, ActionDefinition> {
    return mergeEntityRecord(BASE_ACTIONS, mods.actionTemplates, mods.deletedIds?.actionTemplates);
  }

  public getMergedEvents(mods: ModStorageData = this.loadMods()): EventDefinition[] {
    return mergeEventDefinitions(BASE_EVENTS, mods.events, mods.deletedIds?.events);
  }

  public getMergedQuests(mods: ModStorageData = this.loadMods()): QuestDefinition[] {
    return mergeQuestDefinitions(BASE_QUESTS, mods.quests, mods.deletedIds?.quests);
  }

  public getMergedStoryNodes(mods: ModStorageData = this.loadMods()): StoryTreeNode[] {
    return mergeStoryTreeNodes(BASE_STORY_NODES, mods.storyNodes, mods.deletedIds?.storyNodes);
  }

  public getMergedFactions(mods: ModStorageData = this.loadMods()): FactionDefinition[] {
    return mergeFactionDefinitions(BASE_FACTIONS, mods.factions, mods.deletedIds?.factions);
  }

  public getMergedMobs(mods: ModStorageData = this.loadMods()): Record<string, Agent> {
    const customMobsFromAgents = (mods.agents || []).filter(a => a.type === 'MONSTER');
    const merged = mergeEntityRecord(BASE_MOBS, mods.mobs, [
      ...(mods.deletedIds?.mobs || []),
      ...(mods.deletedIds?.agents || [])
    ]);
    customMobsFromAgents.forEach(m => {
      if (!mods.deletedIds?.agents?.includes(m.id) && !mods.deletedIds?.mobs?.includes(m.id)) {
        merged[m.id] = clone(m);
      }
    });
    return merged;
  }

  public getMergedAgents(mods: ModStorageData = this.loadMods()): Record<string, Agent> {
    return mergeEntityRecord(BASE_AGENTS, mods.agents, mods.deletedIds?.agents);
  }

  public getAllAgentsAndMobs(mods: ModStorageData = this.loadMods()): Record<string, Agent> {
    const agents = this.getMergedAgents(mods);
    const mobs = this.getMergedMobs(mods);
    return { ...mobs, ...agents };
  }

  public getMergedWorldNodes(mods: ModStorageData = this.loadMods()): Record<string, WorldNode> {
    const mergedNodes = mergeEntityRecord(
      BASE_WORLD_NODES,
      mods.worldNodes,
      mods.deletedIds?.worldNodes
    );
    const mergedAgents = this.getAllAgentsAndMobs(mods);
    const deletedAgentSet = new Set([
      ...(mods.deletedIds?.agents || []),
      ...(mods.deletedIds?.mobs || [])
    ]);

    // Ensure custom agents with a locationId are present in that node's presentAgentIds,
    // and deleted agents are pruned from all nodes
    Object.values(mergedNodes).forEach(node => {
      node.presentAgentIds = (node.presentAgentIds || []).filter(id => !deletedAgentSet.has(id));
      node.neighbors = (node.neighbors || []).filter(nId => Boolean(mergedNodes[nId]));
    });

    Object.values(mergedAgents).forEach(agent => {
      if (agent.id === 'player') return;
      const targetNode = mergedNodes[agent.locationId];
      // Only auto-attach if it's a world instance in INITIAL_AGENTS or custom mods.agents
      const isWorldAgent = Boolean(BASE_AGENTS[agent.id]) || (mods.agents || []).some(a => a.id === agent.id);
      if (isWorldAgent && targetNode && !targetNode.presentAgentIds.includes(agent.id)) {
        targetNode.presentAgentIds.push(agent.id);
      }
    });

    return mergedNodes;
  }

  public getMergedSpawnTable(mods: ModStorageData = this.loadMods()): Record<string, string[]> {
    const base = clone(BASE_SPAWN_TABLE);
    const custom = mods.spawnTable || {};
    const merged = { ...base, ...custom };
    const deletedMobs = new Set([
      ...(mods.deletedIds?.mobs || []),
      ...(mods.deletedIds?.agents || [])
    ]);
    Object.keys(merged).forEach(locId => {
      merged[locId] = (merged[locId] || []).filter(id => !deletedMobs.has(id));
    });
    return merged;
  }

  // --- CRUD HELPERS ---

  public upsertAgent(agent: Agent): void {
    const mods = this.loadMods();
    const list = mods.agents ? [...mods.agents] : [];
    const idx = list.findIndex(a => a.id === agent.id);
    if (idx >= 0) list[idx] = clone(agent);
    else list.push(clone(agent));
    mods.agents = list;

    if (mods.deletedIds?.agents) {
      mods.deletedIds.agents = mods.deletedIds.agents.filter(id => id !== agent.id);
    }
    if (mods.deletedIds?.mobs) {
      mods.deletedIds.mobs = mods.deletedIds.mobs.filter(id => id !== agent.id);
    }

    // If agent has a locationId, ensure worldNodes override includes it if worldNodes was customized
    if (mods.worldNodes && agent.locationId && mods.worldNodes[agent.locationId]) {
      const node = mods.worldNodes[agent.locationId];
      if (!node.presentAgentIds.includes(agent.id)) {
        node.presentAgentIds.push(agent.id);
      }
    }

    this.saveMods(mods);
  }

  public deleteAgent(agentId: string): void {
    if (agentId === 'player') return; // Never delete the player entity
    const mods = this.loadMods();
    mods.agents = (mods.agents || []).filter(a => a.id !== agentId);
    if (mods.mobs && mods.mobs[agentId]) {
      delete mods.mobs[agentId];
    }
    if (!mods.deletedIds) mods.deletedIds = {};
    const delAgents = new Set(mods.deletedIds.agents || []);
    delAgents.add(agentId);
    mods.deletedIds.agents = Array.from(delAgents);

    const delMobs = new Set(mods.deletedIds.mobs || []);
    delMobs.add(agentId);
    mods.deletedIds.mobs = Array.from(delMobs);

    if (mods.worldNodes) {
      Object.values(mods.worldNodes).forEach(n => {
        n.presentAgentIds = (n.presentAgentIds || []).filter(id => id !== agentId);
      });
    }
    this.saveMods(mods);
  }

  public upsertMobTemplate(mob: Agent, assignedLocationIds?: string[]): void {
    const mods = this.loadMods();
    const cleanMob: Agent = clone({
      ...mob,
      type: 'MONSTER'
    });

    if (!mods.mobs) mods.mobs = {};
    mods.mobs[cleanMob.id] = cleanMob;

    // Also update any matching monster entry in mods.agents so both registries stay in sync
    if (mods.agents) {
      const idx = mods.agents.findIndex(a => a.id === cleanMob.id);
      if (idx >= 0) {
        mods.agents[idx] = clone(cleanMob);
      }
    }

    if (mods.deletedIds?.mobs) {
      mods.deletedIds.mobs = mods.deletedIds.mobs.filter(id => id !== cleanMob.id);
    }
    if (mods.deletedIds?.agents) {
      mods.deletedIds.agents = mods.deletedIds.agents.filter(id => id !== cleanMob.id);
    }

    if (assignedLocationIds) {
      const currentSpawnTable = this.getMergedSpawnTable(mods);
      const selectedSet = new Set(assignedLocationIds);
      const allNodes = this.getMergedWorldNodes(mods);
      Object.keys(allNodes).forEach(nodeId => {
        const list = currentSpawnTable[nodeId] ? [...currentSpawnTable[nodeId]] : [];
        if (selectedSet.has(nodeId)) {
          if (!list.includes(cleanMob.id)) list.push(cleanMob.id);
        } else {
          currentSpawnTable[nodeId] = list.filter(id => id !== cleanMob.id);
          return;
        }
        currentSpawnTable[nodeId] = list;
      });
      mods.spawnTable = currentSpawnTable;
    }

    this.saveMods(mods);
  }

  public deleteMobTemplate(mobId: string): void {
    this.deleteAgent(mobId);
  }

  public upsertItem(item: ItemDefinition): void {
    const mods = this.loadMods();
    const list = mods.items ? [...mods.items] : [];
    const idx = list.findIndex(i => i.id === item.id);
    if (idx >= 0) list[idx] = clone(item);
    else list.push(clone(item));
    mods.items = list;

    if (mods.deletedIds?.items) {
      mods.deletedIds.items = mods.deletedIds.items.filter(id => id !== item.id);
    }
    this.saveMods(mods);
  }

  public deleteItem(itemId: string): void {
    const mods = this.loadMods();
    mods.items = (mods.items || []).filter(i => i.id !== itemId);
    if (!mods.deletedIds) mods.deletedIds = {};
    const del = new Set(mods.deletedIds.items || []);
    del.add(itemId);
    mods.deletedIds.items = Array.from(del);
    this.saveMods(mods);
  }

  public upsertSpell(spell: Spell): void {
    const mods = this.loadMods();
    const list = mods.spells ? [...mods.spells] : [];
    const idx = list.findIndex(s => s.id === spell.id);
    if (idx >= 0) list[idx] = clone(spell);
    else list.push(clone(spell));
    mods.spells = list;

    if (mods.deletedIds?.spells) {
      mods.deletedIds.spells = mods.deletedIds.spells.filter(id => id !== spell.id);
    }
    this.saveMods(mods);
  }

  public deleteSpell(spellId: string): void {
    const mods = this.loadMods();
    mods.spells = (mods.spells || []).filter(s => s.id !== spellId);
    if (!mods.deletedIds) mods.deletedIds = {};
    const del = new Set(mods.deletedIds.spells || []);
    del.add(spellId);
    mods.deletedIds.spells = Array.from(del);
    this.saveMods(mods);
  }

  public upsertAbility(ability: Ability): void {
    const mods = this.loadMods();
    const list = mods.abilities ? [...mods.abilities] : [];
    const idx = list.findIndex(a => a.id === ability.id);
    if (idx >= 0) list[idx] = clone(ability);
    else list.push(clone(ability));
    mods.abilities = list;

    if (mods.deletedIds?.abilities) {
      mods.deletedIds.abilities = mods.deletedIds.abilities.filter(id => id !== ability.id);
    }
    this.saveMods(mods);
  }

  public deleteAbility(abilityId: string): void {
    const mods = this.loadMods();
    mods.abilities = (mods.abilities || []).filter(a => a.id !== abilityId);
    if (!mods.deletedIds) mods.deletedIds = {};
    const del = new Set(mods.deletedIds.abilities || []);
    del.add(abilityId);
    mods.deletedIds.abilities = Array.from(del);
    this.saveMods(mods);
  }

  public saveAllEvents(events: EventDefinition[], deletedEventIds?: string[]): void {
    const mods = this.loadMods();
    mods.events = clone(events);
    if (deletedEventIds) {
      if (!mods.deletedIds) mods.deletedIds = {};
      mods.deletedIds.events = Array.from(new Set([...(mods.deletedIds.events || []), ...deletedEventIds]));
    }
    this.saveMods(mods);
  }

  public deleteEvent(eventId: string): void {
    const mods = this.loadMods();
    const currentEvents = this.getMergedEvents(mods).filter(e => e.id !== eventId);
    mods.events = currentEvents;
    if (!mods.deletedIds) mods.deletedIds = {};
    const del = new Set(mods.deletedIds.events || []);
    del.add(eventId);
    mods.deletedIds.events = Array.from(del);
    this.saveMods(mods);
  }

  public upsertQuest(quest: QuestDefinition): void {
    const mods = this.loadMods();
    const list = mods.quests ? [...mods.quests] : [];
    const idx = list.findIndex(q => q.id === quest.id);
    if (idx >= 0) list[idx] = clone(quest);
    else list.push(clone(quest));
    mods.quests = list;

    if (mods.deletedIds?.quests) {
      mods.deletedIds.quests = mods.deletedIds.quests.filter(id => id !== quest.id);
    }
    this.saveMods(mods);
  }

  public saveAllQuests(quests: QuestDefinition[], deletedQuestIds?: string[]): void {
    const mods = this.loadMods();
    mods.quests = clone(quests);
    if (deletedQuestIds) {
      if (!mods.deletedIds) mods.deletedIds = {};
      mods.deletedIds.quests = Array.from(
        new Set([...(mods.deletedIds.quests || []), ...deletedQuestIds])
      );
    }
    this.saveMods(mods);
  }

  public deleteQuest(questId: string): void {
    const mods = this.loadMods();
    const currentQuests = this.getMergedQuests(mods).filter(q => q.id !== questId);
    mods.quests = currentQuests;
    if (!mods.deletedIds) mods.deletedIds = {};
    const del = new Set(mods.deletedIds.quests || []);
    del.add(questId);
    mods.deletedIds.quests = Array.from(del);
    this.saveMods(mods);
  }

  public saveAllActions(actionsMap: Record<string, ActionDefinition>, deletedActionIds?: string[]): void {
    const mods = this.loadMods();
    mods.actionTemplates = clone(actionsMap);
    if (deletedActionIds) {
      if (!mods.deletedIds) mods.deletedIds = {};
      mods.deletedIds.actionTemplates = Array.from(
        new Set([...(mods.deletedIds.actionTemplates || []), ...deletedActionIds])
      );
    }
    this.saveMods(mods);
  }

  public deleteAction(actionId: string): void {
    const mods = this.loadMods();
    const current = this.getMergedActions(mods);
    delete current[actionId];
    mods.actionTemplates = current;
    if (!mods.deletedIds) mods.deletedIds = {};
    const del = new Set(mods.deletedIds.actionTemplates || []);
    del.add(actionId);
    mods.deletedIds.actionTemplates = Array.from(del);
    this.saveMods(mods);
  }

  public getCustomBackgrounds(mods: ModStorageData = this.loadMods()): CustomBackgroundAsset[] {
    return Array.isArray(mods.customBackgrounds) ? clone(mods.customBackgrounds) : [];
  }

  public upsertCustomBackground(asset: CustomBackgroundAsset): CustomBackgroundAsset[] {
    const mods = this.loadMods();
    const list = mods.customBackgrounds ? [...mods.customBackgrounds] : [];
    const idx = list.findIndex(b => b.id === asset.id);
    if (idx >= 0) list[idx] = clone(asset);
    else list.unshift(clone(asset));
    mods.customBackgrounds = list;
    this.saveMods(mods);
    return clone(list);
  }

  public deleteCustomBackground(assetId: string): CustomBackgroundAsset[] {
    const mods = this.loadMods();
    const nextList = (mods.customBackgrounds || []).filter(b => b.id !== assetId);
    mods.customBackgrounds = nextList;
    if (mods.worldNodes) {
      mods.worldNodes = pruneDeletedCustomBackgroundFromNodes(mods.worldNodes, assetId);
    }
    this.saveMods(mods);
    return clone(nextList);
  }

  public saveAllWorldNodes(nodes: Record<string, WorldNode>, deletedNodeIds?: string[], customMapImage?: string): void {
    const mods = this.loadMods();
    mods.worldNodes = clone(nodes);
    if (customMapImage) mods.customMapImage = customMapImage;
    if (deletedNodeIds) {
      if (!mods.deletedIds) mods.deletedIds = {};
      mods.deletedIds.worldNodes = Array.from(
        new Set([...(mods.deletedIds.worldNodes || []), ...deletedNodeIds])
      );
    }
    this.saveMods(mods);
  }

  public deleteWorldNode(nodeId: string): void {
    if (nodeId === 'crossroads') return; // Keep starting node safe
    const mods = this.loadMods();
    const current = this.getMergedWorldNodes(mods);
    delete current[nodeId];
    Object.values(current).forEach(n => {
      n.neighbors = (n.neighbors || []).filter(id => id !== nodeId);
    });
    mods.worldNodes = current;
    if (!mods.deletedIds) mods.deletedIds = {};
    const del = new Set(mods.deletedIds.worldNodes || []);
    del.add(nodeId);
    mods.deletedIds.worldNodes = Array.from(del);
    this.saveMods(mods);
  }

  /**
   * Synchronizes the in-memory static registries (`ITEM_DEFINITIONS`, `SPELLS`, `ABILITIES`,
   * `ACTION_TEMPLATES`, `MOB_TEMPLATES`, `MOB_SPAWN_TABLE`) with any saved mods or deletions.
   */
  public syncRuntimeRegistries(mods: ModStorageData = this.loadMods()): void {
    const mergedItems = this.getMergedItems(mods);
    Object.keys(ITEM_DEFINITIONS).forEach(k => delete ITEM_DEFINITIONS[k]);
    Object.assign(ITEM_DEFINITIONS, mergedItems);

    const mergedSpells = this.getMergedSpells(mods);
    Object.keys(SPELLS).forEach(k => delete SPELLS[k]);
    Object.values(mergedSpells).forEach(s => {
      SPELLS[s.id.toUpperCase()] = s;
      SPELLS[s.id] = s;
    });

    const mergedAbilities = this.getMergedAbilities(mods);
    Object.keys(ABILITIES).forEach(k => delete ABILITIES[k]);
    Object.assign(ABILITIES, mergedAbilities);

    const mergedActions = this.getMergedActions(mods);
    Object.keys(ACTION_TEMPLATES).forEach(k => delete ACTION_TEMPLATES[k]);
    Object.assign(ACTION_TEMPLATES, mergedActions);

    const mergedMobs = this.getMergedMobs(mods);
    Object.keys(MOB_TEMPLATES).forEach(k => delete MOB_TEMPLATES[k]);
    Object.assign(MOB_TEMPLATES, mergedMobs);

    const mergedSpawns = this.getMergedSpawnTable(mods);
    Object.keys(MOB_SPAWN_TABLE).forEach(k => delete MOB_SPAWN_TABLE[k]);
    Object.assign(MOB_SPAWN_TABLE, mergedSpawns);

    assetService.setCustomBackgrounds(mods.customBackgrounds || []);
    assetService.setCustomMapImage(mods.customMapImage || null);
  }

  // --- STORY TREE & FACTION CRUD ---

  public upsertStoryNode(node: StoryTreeNode): void {
    const mods = this.loadMods();
    const list = mods.storyNodes ? [...mods.storyNodes] : [];
    const idx = list.findIndex(n => n.id === node.id);
    if (idx >= 0) list[idx] = clone(node);
    else list.push(clone(node));
    mods.storyNodes = list;

    if (mods.deletedIds?.storyNodes) {
      mods.deletedIds.storyNodes = mods.deletedIds.storyNodes.filter(id => id !== node.id);
    }
    this.saveMods(mods);
  }

  public deleteStoryNode(nodeId: string): void {
    const mods = this.loadMods();
    const remaining = this.getMergedStoryNodes(mods)
      .filter(n => n.id !== nodeId)
      .map(n => ({
        ...n,
        prerequisites: (n.prerequisites || []).filter(p => p !== nodeId),
        mutuallyExclusiveWith: (n.mutuallyExclusiveWith || []).filter(m => m !== nodeId),
      }));
    mods.storyNodes = remaining;
    if (!mods.deletedIds) mods.deletedIds = {};
    const del = new Set(mods.deletedIds.storyNodes || []);
    del.add(nodeId);
    mods.deletedIds.storyNodes = Array.from(del);
    this.saveMods(mods);
  }

  public upsertFaction(faction: FactionDefinition): void {
    const mods = this.loadMods();
    const list = mods.factions ? [...mods.factions] : [];
    const idx = list.findIndex(f => f.id === faction.id);
    if (idx >= 0) list[idx] = clone(faction);
    else list.push(clone(faction));
    mods.factions = list;

    if (mods.deletedIds?.factions) {
      mods.deletedIds.factions = mods.deletedIds.factions.filter(id => id !== faction.id);
    }
    this.saveMods(mods);
  }

  public deleteFaction(factionId: string): void {
    const mods = this.loadMods();
    const remaining = this.getMergedFactions(mods)
      .filter(f => f.id !== factionId)
      .map(f => ({
        ...f,
        rivalFactionIds: (f.rivalFactionIds || []).filter(r => r !== factionId),
      }));
    mods.factions = remaining;
    if (!mods.deletedIds) mods.deletedIds = {};
    const del = new Set(mods.deletedIds.factions || []);
    del.add(factionId);
    mods.deletedIds.factions = Array.from(del);
    this.saveMods(mods);
  }

  // --- PORTABLE JSON MOD PACK EXPORT / IMPORT ---

  public exportModPack(packName = 'Dungeon Agent Realm Pack'): ModPackEnvelope {
    return {
      format: 'dungeon-agent-mod-pack',
      schemaVersion: 2,
      exportedAt: new Date().toISOString(),
      name: packName,
      mods: this.loadMods(),
    };
  }

  public importModPack(rawJson: string): ModPackImportResult {
    try {
      const parsed = JSON.parse(rawJson);
      if (!parsed || typeof parsed !== 'object') {
        return { ok: false, error: 'File does not contain a valid JSON object.' };
      }

      let incomingMods: ModStorageData | null = null;
      if (parsed.format === 'dungeon-agent-mod-pack' && parsed.mods && typeof parsed.mods === 'object') {
        incomingMods = parsed.mods as ModStorageData;
      } else if (
        'agents' in parsed ||
        'worldNodes' in parsed ||
        'storyNodes' in parsed ||
        'factions' in parsed ||
        'quests' in parsed ||
        'items' in parsed ||
        'events' in parsed
      ) {
        incomingMods = parsed as ModStorageData;
      }

      if (!incomingMods) {
        return {
          ok: false,
          error: 'Unrecognized realm pack format. Expected a Dungeon Agent Mod Pack JSON.',
        };
      }

      this.saveMods(clone(incomingMods));

      const counts: string[] = [];
      if (incomingMods.storyNodes?.length) counts.push(`${incomingMods.storyNodes.length} Story Nodes`);
      if (incomingMods.factions?.length) counts.push(`${incomingMods.factions.length} Factions`);
      if (incomingMods.quests?.length) counts.push(`${incomingMods.quests.length} Quests`);
      if (incomingMods.agents?.length) counts.push(`${incomingMods.agents.length} Agents`);
      if (incomingMods.items?.length) counts.push(`${incomingMods.items.length} Items`);
      if (incomingMods.events?.length) counts.push(`${incomingMods.events.length} Events`);

      return {
        ok: true,
        summary:
          counts.length > 0
            ? `Imported realm pack (${counts.join(', ')}).`
            : 'Imported realm pack configuration.',
      };
    } catch {
      return { ok: false, error: 'Invalid JSON syntax — unable to parse realm pack.' };
    }
  }
}

export const modService = new ModService();
