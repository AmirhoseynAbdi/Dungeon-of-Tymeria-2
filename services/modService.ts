import {
  Ability,
  ActionDefinition,
  Agent,
  CustomAudioAsset,
  CustomBackgroundAsset,
  EventDefinition,
  FactionDefinition,
  ItemDefinition,
  NarrativeScene,
  QuestDefinition,
  Spell,
  StoryPackManifest,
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
import { INITIAL_NARRATIVES } from '../static/narrativeData';
import { assetService } from './assetService';
import { resolvePackAssetTheme } from './gothamAssetPack';
import { audioService } from './audioService';
import { pruneDeletedCustomBackgroundFromNodes } from './backgroundService';
import { mergeNarrativeScenes } from './narrativeService';
import {
  applyPackActionOverlay,
  applyPackAgentOverlay,
  applyPackCreatorConfigOverlay,
  applyPackEventOverlay,
  applyPackFactionOverlay,
  applyPackHeroClassOverlay,
  applyPackHeroOriginOverlay,
  applyPackItemOverlay,
  applyPackMobOverlay,
  applyPackNarrativeOverlay,
  applyPackQuestOverlay,
  applyPackSpawnTableOverlay,
  applyPackStoryNodeOverlay,
  applyPackWorldNodeOverlay,
} from './packContentService';
import {
  CharacterCreatorConfig,
  DEFAULT_CREATOR_CONFIG,
  HERO_CLASSES,
  HERO_ORIGINS,
  HeroClassPreset,
  HeroOriginPreset,
  mergeHeroClasses,
  mergeHeroOrigins,
  normalizeCreatorConfig,
  syncHeroCreatorRegistry,
} from './characterCreatorService';
import {
  IntroSequenceConfig,
  normalizeIntroConfig,
} from './introSequenceService';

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
  narratives?: string[];
  heroClasses?: string[];
  heroOrigins?: string[];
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
  narratives?: NarrativeScene[];
  heroClasses?: HeroClassPreset[];
  heroOrigins?: HeroOriginPreset[];
  characterCreatorConfig?: CharacterCreatorConfig;
  introConfig?: IntroSequenceConfig;
  customBackgrounds?: CustomBackgroundAsset[];
  customAudioAssets?: CustomAudioAsset[];
  customMapImage?: string;
  activeStoryPack?: StoryPackManifest | null;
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
const BASE_NARRATIVES: NarrativeScene[] = clone(INITIAL_NARRATIVES);
const BASE_HERO_CLASSES: HeroClassPreset[] = clone(HERO_CLASSES);
const BASE_HERO_ORIGINS: HeroOriginPreset[] = clone(HERO_ORIGINS);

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
  private modsSavedListeners = new Set<(mods: ModStorageData) => void>();

  public subscribeModsSaved(listener: (mods: ModStorageData) => void): () => void {
    this.modsSavedListeners.add(listener);
    return () => {
      this.modsSavedListeners.delete(listener);
    };
  }

  private notifyModsSaved(mods: ModStorageData): void {
    this.modsSavedListeners.forEach((listener) => {
      try {
        listener(mods);
      } catch (err) {
        console.error('modsSaved listener failed:', err);
      }
    });
  }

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

  public saveMods(mods: ModStorageData, options?: { silent?: boolean }): void {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(MOD_STORAGE_KEY, JSON.stringify(mods));
      this.syncRuntimeRegistries(mods);
      if (!options?.silent) {
        this.notifyModsSaved(mods);
      }
    } catch (e) {
      console.error('Failed to save dungeon_mods:', e);
    }
  }

  public resetAllMods(options?: { silent?: boolean }): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(MOD_STORAGE_KEY);
      }
    } catch {
      // Ignore restricted storage environments
    }
    this.syncRuntimeRegistries({});
    if (!options?.silent) {
      this.notifyModsSaved({});
    }
  }

  public getMergedItems(mods: ModStorageData = this.loadMods()): Record<string, ItemDefinition> {
    const merged = mergeEntityRecord(BASE_ITEMS, mods.items, mods.deletedIds?.items);
    const packTheme = resolvePackAssetTheme(mods.activeStoryPack);
    return applyPackItemOverlay(merged, BASE_ITEMS, packTheme, mods.deletedIds?.items);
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
    const merged = mergeEntityRecord(BASE_ACTIONS, mods.actionTemplates, mods.deletedIds?.actionTemplates);
    const packTheme = resolvePackAssetTheme(mods.activeStoryPack);
    return applyPackActionOverlay(merged, packTheme, mods.deletedIds?.actionTemplates);
  }

  public getMergedEvents(mods: ModStorageData = this.loadMods()): EventDefinition[] {
    const merged = mergeEventDefinitions(BASE_EVENTS, mods.events, mods.deletedIds?.events);
    const packTheme = resolvePackAssetTheme(mods.activeStoryPack);
    return applyPackEventOverlay(merged, packTheme, mods.deletedIds?.events);
  }

  public getMergedQuests(mods: ModStorageData = this.loadMods()): QuestDefinition[] {
    const merged = mergeQuestDefinitions(BASE_QUESTS, mods.quests, mods.deletedIds?.quests);
    const packTheme = resolvePackAssetTheme(mods.activeStoryPack);
    return applyPackQuestOverlay(merged, BASE_QUESTS, packTheme, mods.deletedIds?.quests);
  }

  public getMergedStoryNodes(mods: ModStorageData = this.loadMods()): StoryTreeNode[] {
    const merged = mergeStoryTreeNodes(BASE_STORY_NODES, mods.storyNodes, mods.deletedIds?.storyNodes);
    const packTheme = resolvePackAssetTheme(mods.activeStoryPack);
    return applyPackStoryNodeOverlay(merged, BASE_STORY_NODES, packTheme, mods.deletedIds?.storyNodes);
  }

  public getMergedFactions(mods: ModStorageData = this.loadMods()): FactionDefinition[] {
    const merged = mergeFactionDefinitions(BASE_FACTIONS, mods.factions, mods.deletedIds?.factions);
    const packTheme = resolvePackAssetTheme(mods.activeStoryPack);
    return applyPackFactionOverlay(merged, BASE_FACTIONS, packTheme, mods.deletedIds?.factions);
  }

  public getMergedNarratives(mods: ModStorageData = this.loadMods()): NarrativeScene[] {
    const merged = mergeNarrativeScenes(BASE_NARRATIVES, mods.narratives, mods.deletedIds?.narratives);
    const packTheme = resolvePackAssetTheme(mods.activeStoryPack);
    return applyPackNarrativeOverlay(merged, packTheme, mods.deletedIds?.narratives);
  }

  public getMergedHeroClasses(mods: ModStorageData = this.loadMods()): HeroClassPreset[] {
    const merged = mergeHeroClasses(BASE_HERO_CLASSES, mods.heroClasses, mods.deletedIds?.heroClasses);
    const packTheme = resolvePackAssetTheme(mods.activeStoryPack);
    return applyPackHeroClassOverlay(merged, packTheme, mods.deletedIds?.heroClasses);
  }

  public getMergedHeroOrigins(mods: ModStorageData = this.loadMods()): HeroOriginPreset[] {
    const merged = mergeHeroOrigins(BASE_HERO_ORIGINS, mods.heroOrigins, mods.deletedIds?.heroOrigins);
    const packTheme = resolvePackAssetTheme(mods.activeStoryPack);
    return applyPackHeroOriginOverlay(merged, packTheme, mods.deletedIds?.heroOrigins);
  }

  public getCharacterCreatorConfig(mods: ModStorageData = this.loadMods()): CharacterCreatorConfig {
    const normalized = normalizeCreatorConfig(mods.characterCreatorConfig || DEFAULT_CREATOR_CONFIG);
    const packTheme = resolvePackAssetTheme(mods.activeStoryPack);
    return applyPackCreatorConfigOverlay(normalized, packTheme);
  }

  public getActiveStoryPack(mods: ModStorageData = this.loadMods()): StoryPackManifest | null {
    return mods.activeStoryPack ? clone(mods.activeStoryPack) : null;
  }

  public setActiveStoryPack(manifest: StoryPackManifest | null): void {
    const mods = this.loadMods();
    mods.activeStoryPack = manifest ? clone(manifest) : null;
    this.saveMods(mods);
  }

  public getCompleteDesignedData(mods: ModStorageData = this.loadMods()): ModStorageData {
    const mergedAgents = Object.values(this.getMergedAgents(mods)).filter(a => a.id !== 'player');
    return {
      worldNodes: this.getMergedWorldNodes(mods),
      agents: mergedAgents,
      mobs: this.getMergedMobs(mods),
      spawnTable: this.getMergedSpawnTable(mods),
      quests: this.getMergedQuests(mods),
      storyNodes: this.getMergedStoryNodes(mods),
      factions: this.getMergedFactions(mods),
      narratives: this.getMergedNarratives(mods),
      events: this.getMergedEvents(mods),
      actionTemplates: this.getMergedActions(mods),
      items: Object.values(this.getMergedItems(mods)),
      spells: Object.values(this.getMergedSpells(mods)),
      abilities: Object.values(this.getMergedAbilities(mods)),
      heroClasses: this.getMergedHeroClasses(mods),
      heroOrigins: this.getMergedHeroOrigins(mods),
      characterCreatorConfig: this.getCharacterCreatorConfig(mods),
      introConfig: this.getIntroSequenceConfig(mods),
      customBackgrounds: this.getCustomBackgrounds(mods),
      customAudioAssets: this.getCustomAudioAssets(mods),
      ...(mods.customMapImage ? { customMapImage: mods.customMapImage } : {}),
      ...(mods.deletedIds ? { deletedIds: clone(mods.deletedIds) } : {}),
    };
  }

  public getIntroSequenceConfig(mods: ModStorageData = this.loadMods()): IntroSequenceConfig {
    const packTheme = resolvePackAssetTheme(mods.activeStoryPack);
    return normalizeIntroConfig(mods.introConfig, packTheme);
  }

  public saveIntroSequenceConfig(config: IntroSequenceConfig): IntroSequenceConfig {
    const mods = this.loadMods();
    const packTheme = resolvePackAssetTheme(mods.activeStoryPack);
    const normalized = normalizeIntroConfig(config, packTheme);
    mods.introConfig = normalized;
    this.saveMods(mods);
    return normalized;
  }

  public resetIntroSequenceConfig(): IntroSequenceConfig {
    const mods = this.loadMods();
    delete mods.introConfig;
    this.saveMods(mods);
    const packTheme = resolvePackAssetTheme(mods.activeStoryPack);
    return normalizeIntroConfig(undefined, packTheme);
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
    const packTheme = resolvePackAssetTheme(mods.activeStoryPack);
    return applyPackMobOverlay(merged, packTheme, [
      ...(mods.deletedIds?.mobs || []),
      ...(mods.deletedIds?.agents || [])
    ]);
  }

  public getMergedAgents(mods: ModStorageData = this.loadMods()): Record<string, Agent> {
    const merged = mergeEntityRecord(BASE_AGENTS, mods.agents, mods.deletedIds?.agents);
    const packTheme = resolvePackAssetTheme(mods.activeStoryPack);
    return applyPackAgentOverlay(merged, BASE_AGENTS, packTheme, mods.deletedIds?.agents);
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
    const activeWorldAgents = this.getMergedAgents(mods);
    const mergedAgents = this.getAllAgentsAndMobs(mods);
    const deletedAgentSet = new Set([
      ...(mods.deletedIds?.agents || []),
      ...(mods.deletedIds?.mobs || [])
    ]);

    // Ensure only active pack/world agents remain in presentAgentIds and deleted/replaced agents are pruned
    Object.values(mergedNodes).forEach(node => {
      node.presentAgentIds = (node.presentAgentIds || []).filter(
        id => !deletedAgentSet.has(id) && (id === 'player' || Boolean(mergedAgents[id]))
      );
      node.neighbors = (node.neighbors || []).filter(nId => Boolean(mergedNodes[nId]));
    });

    Object.values(activeWorldAgents).forEach(agent => {
      if (agent.id === 'player') return;
      const targetNode = mergedNodes[agent.locationId];
      if (targetNode && !targetNode.presentAgentIds.includes(agent.id)) {
        targetNode.presentAgentIds.push(agent.id);
      }
    });

    const packTheme = resolvePackAssetTheme(mods.activeStoryPack);
    return applyPackWorldNodeOverlay(mergedNodes, packTheme, mods.deletedIds?.worldNodes);
  }

  public getMergedSpawnTable(mods: ModStorageData = this.loadMods()): Record<string, string[]> {
    const base = clone(BASE_SPAWN_TABLE);
    const custom = mods.spawnTable || {};
    const merged = { ...base, ...custom };
    const deletedMobList = [
      ...(mods.deletedIds?.mobs || []),
      ...(mods.deletedIds?.agents || [])
    ];
    const deletedMobs = new Set(deletedMobList);
    Object.keys(merged).forEach(locId => {
      merged[locId] = (merged[locId] || []).filter(id => !deletedMobs.has(id));
    });
    const packTheme = resolvePackAssetTheme(mods.activeStoryPack);
    return applyPackSpawnTableOverlay(merged, packTheme, deletedMobList);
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

  public getCustomAudioAssets(mods: ModStorageData = this.loadMods()): CustomAudioAsset[] {
    return Array.isArray(mods.customAudioAssets) ? clone(mods.customAudioAssets) : [];
  }

  public upsertCustomAudioAsset(asset: CustomAudioAsset): CustomAudioAsset[] {
    const mods = this.loadMods();
    const list = mods.customAudioAssets ? [...mods.customAudioAssets] : [];
    const idx = list.findIndex(a => a.id === asset.id);
    if (idx >= 0) list[idx] = clone(asset);
    else list.unshift(clone(asset));
    mods.customAudioAssets = list;
    this.saveMods(mods);
    return clone(list);
  }

  public deleteCustomAudioAsset(assetId: string): CustomAudioAsset[] {
    const mods = this.loadMods();
    const nextList = (mods.customAudioAssets || []).filter(a => a.id !== assetId);
    mods.customAudioAssets = nextList;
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

    assetService.setPackAssetTheme(resolvePackAssetTheme(mods.activeStoryPack));
    assetService.setCustomBackgrounds(mods.customBackgrounds || []);
    assetService.setCustomMapImage(mods.customMapImage || null);
    audioService.setCustomAudioAssets(mods.customAudioAssets || []);

    syncHeroCreatorRegistry(
      this.getMergedHeroClasses(mods),
      this.getMergedHeroOrigins(mods),
      this.getCharacterCreatorConfig(mods)
    );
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

  public upsertNarrative(scene: NarrativeScene): void {
    const mods = this.loadMods();
    const list = mods.narratives ? [...mods.narratives] : [];
    const idx = list.findIndex(n => n.id === scene.id);
    if (idx >= 0) list[idx] = clone(scene);
    else list.push(clone(scene));
    mods.narratives = list;

    if (mods.deletedIds?.narratives) {
      mods.deletedIds.narratives = mods.deletedIds.narratives.filter(id => id !== scene.id);
    }
    this.saveMods(mods);
  }

  public saveAllNarratives(scenes: NarrativeScene[]): void {
    const mods = this.loadMods();
    mods.narratives = clone(scenes);
    if (mods.deletedIds?.narratives) {
      const kept = new Set(scenes.map(s => s.id));
      mods.deletedIds.narratives = mods.deletedIds.narratives.filter(id => !kept.has(id));
    }
    this.saveMods(mods);
  }

  public deleteNarrative(narrativeId: string): void {
    const mods = this.loadMods();
    const remaining = this.getMergedNarratives(mods).filter(n => n.id !== narrativeId);
    mods.narratives = remaining;
    if (!mods.deletedIds) mods.deletedIds = {};
    const del = new Set(mods.deletedIds.narratives || []);
    del.add(narrativeId);
    mods.deletedIds.narratives = Array.from(del);
    this.saveMods(mods);
  }

  // --- HERO CLASSES, ORIGINS & CHARACTER CREATOR RULES CRUD ---

  public upsertHeroClass(heroClass: HeroClassPreset): void {
    const mods = this.loadMods();
    const list = mods.heroClasses ? [...mods.heroClasses] : [];
    const idx = list.findIndex(c => c.id === heroClass.id);
    if (idx >= 0) list[idx] = clone(heroClass);
    else list.push(clone(heroClass));
    mods.heroClasses = list;

    if (mods.deletedIds?.heroClasses) {
      mods.deletedIds.heroClasses = mods.deletedIds.heroClasses.filter(id => id !== heroClass.id);
    }
    this.saveMods(mods);
  }

  public deleteHeroClass(classId: string): boolean {
    const mods = this.loadMods();
    const current = this.getMergedHeroClasses(mods);
    if (current.length <= 1) return false;
    mods.heroClasses = (mods.heroClasses || []).filter(c => c.id !== classId);
    if (!mods.deletedIds) mods.deletedIds = {};
    const del = new Set(mods.deletedIds.heroClasses || []);
    del.add(classId);
    mods.deletedIds.heroClasses = Array.from(del);
    this.saveMods(mods);
    return true;
  }

  public upsertHeroOrigin(origin: HeroOriginPreset): void {
    const mods = this.loadMods();
    const list = mods.heroOrigins ? [...mods.heroOrigins] : [];
    const idx = list.findIndex(o => o.id === origin.id);
    if (idx >= 0) list[idx] = clone(origin);
    else list.push(clone(origin));
    mods.heroOrigins = list;

    if (mods.deletedIds?.heroOrigins) {
      mods.deletedIds.heroOrigins = mods.deletedIds.heroOrigins.filter(id => id !== origin.id);
    }
    this.saveMods(mods);
  }

  public deleteHeroOrigin(originId: string): boolean {
    const mods = this.loadMods();
    const current = this.getMergedHeroOrigins(mods);
    if (current.length <= 1) return false;
    mods.heroOrigins = (mods.heroOrigins || []).filter(o => o.id !== originId);
    if (!mods.deletedIds) mods.deletedIds = {};
    const del = new Set(mods.deletedIds.heroOrigins || []);
    del.add(originId);
    mods.deletedIds.heroOrigins = Array.from(del);
    this.saveMods(mods);
    return true;
  }

  public saveCharacterCreatorConfig(config: Partial<CharacterCreatorConfig>): CharacterCreatorConfig {
    const mods = this.loadMods();
    const normalized = normalizeCreatorConfig({
      ...this.getCharacterCreatorConfig(mods),
      ...config,
    });
    mods.characterCreatorConfig = normalized;
    this.saveMods(mods);
    return normalized;
  }

  public resetHeroCreatorDefaults(): void {
    const mods = this.loadMods();
    delete mods.heroClasses;
    delete mods.heroOrigins;
    delete mods.characterCreatorConfig;
    if (mods.deletedIds) {
      delete mods.deletedIds.heroClasses;
      delete mods.deletedIds.heroOrigins;
    }
    this.saveMods(mods);
  }

  // --- PORTABLE JSON MOD PACK EXPORT / IMPORT ---

  public exportModPack(packName = 'Side Story Realm Pack'): ModPackEnvelope {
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
        'events' in parsed ||
        'heroClasses' in parsed ||
        'heroOrigins' in parsed ||
        'characterCreatorConfig' in parsed ||
        'introConfig' in parsed
      ) {
        incomingMods = parsed as ModStorageData;
      }

      if (!incomingMods) {
        return {
          ok: false,
          error: 'Unrecognized realm pack format. Expected a Side Story Mod Pack JSON.',
        };
      }

      this.saveMods(clone(incomingMods));

      const counts: string[] = [];
      if (incomingMods.heroClasses?.length) counts.push(`${incomingMods.heroClasses.length} Classes`);
      if (incomingMods.heroOrigins?.length) counts.push(`${incomingMods.heroOrigins.length} Origins`);
      if (incomingMods.introConfig) counts.push('Custom Intro');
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
