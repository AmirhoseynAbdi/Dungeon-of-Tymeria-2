import React, { useState, useEffect, useMemo } from 'react';
import {
  ActionDefinition,
  Agent,
  AgentType,
  AgentRole,
  Attribute,
  DamageType,
  EventDefinition,
  EventOption,
  FactionDefinition,
  ItemDefinition,
  NarrativeScene,
  NpcAttachedEvent,
  VariableValue,
  WorldNode,
} from '../../types';
import { StatStepper } from './shared/StatStepper';
import { TagSelector } from './shared/TagSelector';
import { NpcAttachedEventsPanel } from './NpcAttachedEventsPanel';
import {
  Upload,
  Save,
  ArrowLeft,
  Plus,
  Trash2,
  Search,
  User,
  CheckCircle2,
  Pickaxe,
  HeartHandshake,
  SlidersHorizontal
} from 'lucide-react';
import { INITIAL_PLAYER } from '../../static/agentData';
import { modService } from '../../services/modService';
import { assetService } from '../../services/assetService';
import { DEFAULT_RESOURCE_CONFIG, isResourceNpc, normalizeResourceConfig } from '../../services/resourceService';
import { normalizeNpcAttachedEvents } from '../../services/npcEventService';
import {
  CORE_NPC_VAR_KEYS,
  NPC_MOOD_PRESETS,
  getCustomNpcVariables,
  getRelationTier,
  normalizeAgentVariables,
} from '../../services/variableEngine';
import { useGame } from '../../context/GameContext';

interface AgentEditorProps {
  onBack: () => void;
  initialSelectedId?: string | null;
}

const DAMAGE_TYPES: DamageType[] = [
  'fire',
  'ice',
  'lightning',
  'poison',
  'necrotic',
  'radiant',
  'physical',
  'psychic',
  'force'
];
const FACTIONS = ['kingdom', 'empire', 'bandits', 'neutral', 'elves', 'dwarves', 'monsters'];

const createBlankAgent = (): Agent => ({
  ...INITIAL_PLAYER,
  id: `card_${Date.now()}`,
  name: 'New Realm Card',
  type: 'NPC',
  role: 'VILLAGER',
  locationId: 'oakhaven',
  icon: 'merchant.png',
  level: 1,
  gold: 25,
  power: 8,
  stats: {
    ...INITIAL_PLAYER.stats,
    name: 'New Realm Card',
    class: 'Commoner',
    hp: 20,
    maxHp: 20,
    mana: 10,
    maxMana: 10,
    ac: 11
  },
  resistances: [],
  weaknesses: [],
  factions: ['neutral'],
  inventory: [],
  variables: {
    relation: 10,
    trust: 20,
    fear: 5,
    debt: 0,
    mood: 'calm',
    timesMet: 0,
  }
});

const PERSONAL_VAR_QUICK_PRESETS: Array<{ key: string; value: VariableValue; label: string }> = [
  { key: 'favorsOwed', value: 0, label: 'favorsOwed (0)' },
  { key: 'vipAccess', value: false, label: 'vipAccess (false)' },
  { key: 'knowsSecret', value: false, label: 'knowsSecret (false)' },
  { key: 'bribesTaken', value: 0, label: 'bribesTaken (0)' },
  { key: 'loyaltyRank', value: 1, label: 'loyaltyRank (1)' },
];

export const AgentEditor: React.FC<AgentEditorProps> = ({ onBack, initialSelectedId }) => {
  const { actions } = useGame();
  const [agentsMap, setAgentsMap] = useState<Record<string, Agent>>({});
  const [nodesMap, setNodesMap] = useState<Record<string, WorldNode>>({});
  const [itemsMap, setItemsMap] = useState<Record<string, ItemDefinition>>({});
  const [eventsList, setEventsList] = useState<EventDefinition[]>([]);
  const [actionsMap, setActionsMap] = useState<Record<string, ActionDefinition>>({});
  const [factionsList, setFactionsList] = useState<FactionDefinition[]>([]);
  const [narrativesList, setNarrativesList] = useState<NarrativeScene[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [agent, setAgent] = useState<Agent>(createBlankAgent());
  const [newVarKey, setNewVarKey] = useState('');
  const [newVarType, setNewVarType] = useState<'number' | 'string' | 'boolean'>('number');
  const [newVarValue, setNewVarValue] = useState('0');

  const showToast = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => {
      setStatusMsg(prev => (prev === msg ? null : prev));
    }, 3000);
  };

  const loadData = (selectId?: string | null) => {
    const mods = modService.loadMods();
    const allAgents = modService.getAllAgentsAndMobs(mods);
    const allNodes = modService.getMergedWorldNodes(mods);
    const allItems = modService.getMergedItems(mods);
    setAgentsMap(allAgents);
    setNodesMap(allNodes);
    setItemsMap(allItems);
    setEventsList(modService.getMergedEvents(mods));
    setActionsMap(modService.getMergedActions(mods));
    setFactionsList(modService.getMergedFactions(mods));
    setNarrativesList(modService.getMergedNarratives(mods));

    if (selectId === '__NEW__') {
      const blank = createBlankAgent();
      setSelectedId(blank.id);
      setAgent(blank);
      return;
    }

    const targetId =
      selectId && allAgents[selectId]
        ? selectId
        : Object.keys(allAgents).find(id => id !== 'player') || null;

    if (targetId && allAgents[targetId]) {
      setSelectedId(targetId);
      setAgent(JSON.parse(JSON.stringify(allAgents[targetId])));
    }
  };

  useEffect(() => {
    loadData(initialSelectedId);
  }, [initialSelectedId]);

  const handleSelectExisting = (id: string) => {
    const target = agentsMap[id];
    if (!target) return;
    setSelectedId(id);
    setAgent(JSON.parse(JSON.stringify(target)));
  };

  const handleCreateNew = () => {
    const blank = createBlankAgent();
    setSelectedId(blank.id);
    setAgent(blank);
    showToast('Creating new card entity — fill out details and click Save Card.');
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = reader.result as string;
        setAgent(prev => ({ ...prev, icon: result }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSave = () => {
    if (!agent.id.trim() || !agent.name.trim()) {
      showToast('Both Unique ID and Display Name are required.');
      return;
    }
    const normalizedAttachedEvents = normalizeNpcAttachedEvents(agent.attachedEvents).filter(
      (entry) => Boolean(entry.eventId)
    );
    const normalizedAttachedOptions = Array.isArray(agent.attachedOptions)
      ? agent.attachedOptions
          .filter((opt) => opt && opt.label.trim().length > 0)
          .map((opt) => ({
            ...opt,
            label: opt.label.trim(),
          }))
      : [];

    const cleanAgent: Agent = {
      ...agent,
      id: agent.id.trim(),
      name: agent.name.trim(),
      variables: normalizeAgentVariables(agent),
      attachedEvents: normalizedAttachedEvents.length > 0 ? normalizedAttachedEvents : undefined,
      attachedOptions: normalizedAttachedOptions.length > 0 ? normalizedAttachedOptions : undefined,
      resourceConfig: isResourceNpc(agent)
        ? normalizeResourceConfig(agent.resourceConfig)
        : agent.resourceConfig,
      stats: {
        ...agent.stats,
        name: agent.name.trim(),
        hp: agent.stats.maxHp
      }
    };
    modService.upsertAgent(cleanAgent);
    actions.reloadMods();
    loadData(cleanAgent.id);
    showToast(`Saved card "${cleanAgent.name}" (${cleanAgent.id})`);
  };

  const normalizedVars = useMemo(() => normalizeAgentVariables(agent), [agent]);
  const customVarsList = useMemo(() => getCustomNpcVariables(normalizedVars), [normalizedVars]);
  const relationTier = useMemo(() => getRelationTier(normalizedVars.relation), [normalizedVars.relation]);

  const updateNpcVar = (key: string, value: VariableValue) => {
    setAgent((prev) => ({
      ...prev,
      variables: {
        ...normalizeAgentVariables(prev),
        [key]: value,
      },
    }));
  };

  const removeCustomNpcVar = (key: string) => {
    if ((CORE_NPC_VAR_KEYS as readonly string[]).includes(key)) return;
    setAgent((prev) => {
      const nextVars = { ...normalizeAgentVariables(prev) };
      delete nextVars[key];
      return {
        ...prev,
        variables: nextVars,
      };
    });
  };

  const handleAddCustomVar = () => {
    const cleanedKey = newVarKey.trim().replace(/\s+/g, '_');
    if (!cleanedKey) {
      showToast('Enter a variable name first (e.g. favorsOwed).');
      return;
    }
    if ((CORE_NPC_VAR_KEYS as readonly string[]).includes(cleanedKey)) {
      showToast(`"${cleanedKey}" is already a built-in relationship variable above.`);
      return;
    }
    const parsedVal: VariableValue =
      newVarType === 'number'
        ? Number(newVarValue) || 0
        : newVarType === 'boolean'
          ? newVarValue === 'true'
          : newVarValue;
    updateNpcVar(cleanedKey, parsedVal);
    setNewVarKey('');
    setNewVarValue(newVarType === 'number' ? '0' : newVarType === 'boolean' ? 'false' : '');
  };

  const handleDelete = (idToDelete: string) => {
    if (!idToDelete || idToDelete === 'player') return;
    const removedName = agentsMap[idToDelete]?.name || idToDelete;
    modService.deleteAgent(idToDelete);
    actions.reloadMods();
    loadData(null);
    showToast(`Removed card "${removedName}"`);
  };

  const filteredAgents = useMemo(() => {
    return (Object.values(agentsMap) as Agent[])
      .filter(a => a.id !== 'player')
      .filter(a => (typeFilter === 'ALL' ? true : a.type === typeFilter))
      .filter(
        a =>
          a.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          a.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
          a.role.toLowerCase().includes(searchTerm.toLowerCase())
      );
  }, [agentsMap, typeFilter, searchTerm]);

  const avatarPreviewUrl = assetService.getAvatarUrl(agent.icon);

  return (
    <div className="flex flex-col h-full bg-stone-950 text-stone-200 overflow-hidden">
      {/* Header */}
      <div className="p-3 md:p-4 border-b border-stone-800 bg-stone-900 flex flex-wrap justify-between items-center gap-2 shadow-md z-10 shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 text-stone-400 hover:text-white bg-stone-800 px-3 py-1.5 rounded-lg border border-stone-700 text-xs font-bold uppercase transition-colors"
          >
            <ArrowLeft size={16} /> Back
          </button>
          <h2 className="text-base md:text-lg font-serif font-bold text-rpg-gold tracking-widest uppercase flex items-center gap-2">
            <User size={18} /> Cards: NPCs & Mobs Manager
          </h2>
        </div>

        <div className="flex items-center gap-2">
          {statusMsg && (
            <div className="flex items-center gap-1.5 bg-emerald-950/90 border border-emerald-700 text-emerald-300 px-3 py-1.5 rounded-lg text-xs font-medium">
              <CheckCircle2 size={14} />
              <span>{statusMsg}</span>
            </div>
          )}
          <button
            type="button"
            onClick={handleCreateNew}
            className="bg-stone-800 hover:bg-stone-700 text-amber-400 border border-amber-700/50 px-3 py-1.5 rounded-lg flex items-center gap-1.5 font-bold text-xs uppercase tracking-wider transition-all"
          >
            <Plus size={15} /> New Card
          </button>
          {agentsMap[agent.id] && agent.id !== 'player' && (
            <button
              type="button"
              onClick={() => handleDelete(agent.id)}
              className="bg-red-950/70 hover:bg-red-900 text-red-300 border border-red-800/70 px-3 py-1.5 rounded-lg flex items-center gap-1.5 font-bold text-xs uppercase tracking-wider transition-all"
            >
              <Trash2 size={15} /> Remove
            </button>
          )}
          <button
            type="button"
            onClick={handleSave}
            className="bg-emerald-700 hover:bg-emerald-600 text-white px-4 py-1.5 rounded-lg flex items-center gap-1.5 font-bold text-xs uppercase tracking-wider shadow-lg transition-all"
          >
            <Save size={15} /> Save Card
          </button>
        </div>
      </div>

      {/* Main Split View */}
      <div className="flex-1 flex overflow-hidden">
        {/* LEFT SIDEBAR: EXISTING CARDS (NPCS, MOBS, LANDMARKS) */}
        <div className="w-64 md:w-72 bg-stone-900 border-r border-stone-800 flex flex-col shrink-0 overflow-hidden">
          <div className="p-3 border-b border-stone-800 space-y-2 bg-stone-900/90">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                Existing Cards ({filteredAgents.length})
              </span>
              <button
                type="button"
                onClick={handleCreateNew}
                className="text-[11px] font-bold text-rpg-gold hover:underline flex items-center gap-1"
              >
                <Plus size={12} /> Add New
              </button>
            </div>
            <div className="relative">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-500" />
              <input
                type="text"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                placeholder="Search NPCs, mobs..."
                className="w-full bg-stone-950 border border-stone-800 rounded-lg pl-7 pr-2 py-1.5 text-xs text-white outline-none focus:border-rpg-gold"
              />
            </div>
            <div className="flex flex-wrap gap-1">
              {[
                { key: 'ALL', label: 'All' },
                { key: 'NPC', label: 'NPC' },
                { key: 'RESOURCE_NPC', label: 'Resource' },
                { key: 'MONSTER', label: 'Mob' },
                { key: 'CITY', label: 'City' },
              ].map(t => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTypeFilter(t.key)}
                  className={`flex-1 py-1 px-1.5 rounded text-[10px] font-bold uppercase border whitespace-nowrap ${
                    typeFilter === t.key
                      ? 'bg-stone-800 text-white border-stone-600'
                      : 'bg-stone-950 text-stone-500 border-stone-800'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {filteredAgents.map(item => {
              const isSelected = selectedId === item.id || agent.id === item.id;
              return (
                <div
                  key={item.id}
                  onClick={() => handleSelectExisting(item.id)}
                  className={`group flex items-center justify-between p-2 rounded-lg cursor-pointer transition-all border ${
                    isSelected
                      ? 'bg-stone-800 border-rpg-gold/60 text-white shadow'
                      : 'bg-stone-900/40 border-transparent text-stone-400 hover:bg-stone-800/60 hover:text-stone-200'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={assetService.getAvatarUrl(item.icon)}
                      alt={item.name}
                      className="w-9 h-9 rounded-md object-cover border border-stone-700 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{item.name}</div>
                      <div className="text-[10px] text-stone-500 flex items-center gap-1.5">
                        <span className="uppercase">{item.type}</span>
                        <span>•</span>
                        <span className="uppercase">{item.role}</span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={e => {
                      e.stopPropagation();
                      handleDelete(item.id);
                    }}
                    className="opacity-70 group-hover:opacity-100 p-1 text-stone-500 hover:text-red-400 transition-colors"
                    title="Delete card"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* RIGHT: FORM */}
        <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6 pb-20">
          {/* SECTION 1: IDENTITY */}
          <div className="grid grid-cols-1 lg:grid-cols-[200px_1fr] gap-6 bg-stone-900/60 p-4 md:p-6 rounded-xl border border-stone-800">
            {/* Image Upload & Portrait Picker */}
            <div className="flex flex-col gap-3 items-center">
              <label className="text-xs font-bold text-stone-400 uppercase">Card Portrait</label>
              <div className="relative w-40 h-44 bg-stone-950 border-2 border-stone-700 rounded-xl flex flex-col items-center justify-center overflow-hidden hover:border-rpg-gold transition-colors group cursor-pointer shadow-lg">
                <img src={avatarPreviewUrl} className="w-full h-full object-cover" alt="Preview" />
                <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center transition-opacity text-rpg-gold">
                  <Upload size={24} className="mb-1" />
                  <span className="text-[10px] uppercase font-bold">Upload Custom</span>
                </div>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="absolute inset-0 opacity-0 cursor-pointer"
                />
              </div>

              <div className="w-full">
                <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1">
                  Preset Artwork
                </label>
                <select
                  value={agent.icon}
                  onChange={e => setAgent({ ...agent, icon: e.target.value })}
                  className="w-full bg-stone-950 border border-stone-700 rounded p-2 text-xs text-stone-300"
                >
                  {assetService.getPresetPortraits().map(p => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Core Info Inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 content-start">
              <div>
                <label className="block text-xs font-bold text-stone-500 uppercase mb-1">
                  Unique Card ID
                </label>
                <input
                  type="text"
                  value={agent.id}
                  onChange={e => setAgent({ ...agent, id: e.target.value })}
                  placeholder="e.g. npc_blacksmith_bob"
                  className="w-full bg-stone-950 border border-stone-700 rounded p-2.5 text-sm text-white focus:border-rpg-gold outline-none font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-500 uppercase mb-1">
                  Card Display Name
                </label>
                <input
                  type="text"
                  value={agent.name}
                  onChange={e =>
                    setAgent({
                      ...agent,
                      name: e.target.value,
                      stats: { ...agent.stats, name: e.target.value }
                    })
                  }
                  placeholder="e.g. Master Blacksmith"
                  className="w-full bg-stone-950 border border-stone-700 rounded p-2.5 text-sm text-white focus:border-rpg-gold outline-none font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-500 uppercase mb-1">
                  Card Type
                </label>
                <select
                  data-testid="agent-editor-type-select"
                  value={agent.type}
                  onChange={e => {
                    const nextType = e.target.value as AgentType;
                    setAgent({
                      ...agent,
                      type: nextType,
                      resourceConfig:
                        nextType === 'RESOURCE_NPC'
                          ? normalizeResourceConfig(agent.resourceConfig || DEFAULT_RESOURCE_CONFIG)
                          : agent.resourceConfig,
                    });
                  }}
                  className="w-full bg-stone-950 border border-stone-700 rounded p-2.5 text-sm text-white focus:border-rpg-gold outline-none"
                >
                  <option value="NPC">NPC</option>
                  <option value="RESOURCE_NPC">Resource NPC (resource_npc)</option>
                  <option value="MONSTER">Monster</option>
                  <option value="CITY">Landmark / City</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-500 uppercase mb-1">
                  Encounter Role
                </label>
                <select
                  value={agent.role}
                  onChange={e => setAgent({ ...agent, role: e.target.value as AgentRole })}
                  className="w-full bg-stone-950 border border-stone-700 rounded p-2.5 text-sm text-white focus:border-rpg-gold outline-none"
                >
                  <option value="NONE">None</option>
                  <option value="MERCHANT">Merchant (Trade)</option>
                  <option value="GUARD">Guard</option>
                  <option value="VILLAGER">Villager</option>
                  <option value="LEADER">Leader (Quest)</option>
                  <option value="BOSS">Boss</option>
                  <option value="ALCHEMIST">Alchemist (Brew)</option>
                  <option value="HERO">Hero</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-500 uppercase mb-1">
                  Assigned Location Deck
                </label>
                <select
                  value={agent.locationId || ''}
                  onChange={e => setAgent({ ...agent, locationId: e.target.value })}
                  className="w-full bg-stone-950 border border-stone-700 rounded p-2.5 text-sm text-amber-300 focus:border-rpg-gold outline-none"
                >
                  <option value="">Global Spawn Pool (No fixed location)</option>
                  {(Object.values(nodesMap) as WorldNode[]).map(node => (
                    <option key={node.id} value={node.id}>
                      {node.name} ({node.id})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-stone-500 uppercase mb-1">
                    Level
                  </label>
                  <input
                    type="number"
                    value={agent.level}
                    onChange={e => setAgent({ ...agent, level: parseInt(e.target.value) || 1 })}
                    className="w-full bg-stone-950 border border-stone-700 rounded p-2.5 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-500 uppercase mb-1">
                    Gold Carried
                  </label>
                  <input
                    type="number"
                    value={agent.gold}
                    onChange={e => setAgent({ ...agent, gold: parseInt(e.target.value) || 0 })}
                    className="w-full bg-stone-950 border border-stone-700 rounded p-2.5 text-sm text-rpg-gold"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* RESOURCE NPC CONFIGURATION */}
          {isResourceNpc(agent) && (() => {
            const cfg = normalizeResourceConfig(agent.resourceConfig);
            const materialChoices = (Object.values(itemsMap) as ItemDefinition[])
              .filter(item => item.id !== 'gold' && item.id !== 'sludge' && item.type === 'RESOURCE');

            const updateResourceConfig = (patch: Partial<typeof cfg>) => {
              setAgent({
                ...agent,
                resourceConfig: normalizeResourceConfig({ ...cfg, ...patch }),
              });
            };

            const toggleYieldItem = (itemId: string) => {
              const exists = cfg.yieldItems.includes(itemId);
              if (exists && cfg.yieldItems.length <= 1) return; // Always keep at least 1 yield item
              const nextYields = exists
                ? cfg.yieldItems.filter(id => id !== itemId)
                : [...cfg.yieldItems, itemId];
              updateResourceConfig({ yieldItems: nextYields });
            };

            return (
              <div
                data-testid="resource-npc-config-panel"
                className="bg-stone-900/70 p-4 md:p-6 rounded-xl border border-emerald-700/40 space-y-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-800 pb-3">
                  <div className="flex items-center gap-2">
                    <Pickaxe size={17} className="text-emerald-400" />
                    <h3 className="text-emerald-300 font-serif font-bold tracking-wider uppercase text-sm">
                      Resource Station Configuration (resource_npc)
                    </h3>
                  </div>
                  <span className="text-[11px] font-mono text-stone-400">
                    Yields {cfg.minAmount}–{cfg.maxAmount} materials (+{(cfg.scalingStat || 'str').toUpperCase()} bonus)
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-[10px] font-bold text-stone-400 uppercase mb-1">
                      Gather Action Label
                    </label>
                    <input
                      type="text"
                      data-testid="resource-gather-label-input"
                      value={cfg.gatherLabel || ''}
                      onChange={e =>
                        setAgent({
                          ...agent,
                          resourceConfig: { ...cfg, gatherLabel: e.target.value },
                        })
                      }
                      placeholder="e.g. Mine Ore, Chop Timber, Fish"
                      className="w-full bg-stone-950 border border-stone-700 rounded p-2 text-xs text-white focus:border-emerald-500 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-stone-400 uppercase mb-1">
                      Min Amount
                    </label>
                    <input
                      type="number"
                      min={1}
                      data-testid="resource-min-amount-input"
                      value={cfg.minAmount}
                      onChange={e => {
                        const val = Math.max(1, parseInt(e.target.value, 10) || 1);
                        updateResourceConfig({
                          minAmount: val,
                          maxAmount: Math.max(val, cfg.maxAmount),
                        });
                      }}
                      className="w-full bg-stone-950 border border-stone-700 rounded p-2 text-xs text-white font-mono text-center"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-stone-400 uppercase mb-1">
                      Max Amount
                    </label>
                    <input
                      type="number"
                      min={cfg.minAmount}
                      data-testid="resource-max-amount-input"
                      value={cfg.maxAmount}
                      onChange={e => {
                        const val = Math.max(cfg.minAmount, parseInt(e.target.value, 10) || cfg.minAmount);
                        updateResourceConfig({ maxAmount: val });
                      }}
                      className="w-full bg-stone-950 border border-stone-700 rounded p-2 text-xs text-white font-mono text-center"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-stone-400 uppercase mb-1">
                      Cooldown (Turns)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={cfg.cooldownTurns ?? 1}
                      onChange={e =>
                        updateResourceConfig({
                          cooldownTurns: Math.max(0, parseInt(e.target.value, 10) || 0),
                        })
                      }
                      className="w-full bg-stone-950 border border-stone-700 rounded p-2 text-xs text-white font-mono text-center"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                  <div>
                    <label className="block text-[10px] font-bold text-stone-400 uppercase mb-1">
                      Bonus Scaling Stat
                    </label>
                    <select
                      data-testid="resource-scaling-stat-select"
                      value={cfg.scalingStat || 'str'}
                      onChange={e => updateResourceConfig({ scalingStat: e.target.value as Attribute })}
                      className="w-full bg-stone-950 border border-stone-700 rounded p-2 text-xs text-amber-300 outline-none"
                    >
                      <option value="str">STR (Strength · Default)</option>
                      <option value="dex">DEX (Dexterity)</option>
                      <option value="con">CON (Constitution)</option>
                      <option value="int">INT (Intelligence)</option>
                      <option value="wis">WIS (Wisdom)</option>
                      <option value="cha">CHA (Charisma)</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2 text-[11px] text-stone-400">
                    Each +2 stat modifier above +0 adds +1 guaranteed bonus unit to the random roll (e.g., Stat 14 = +1 bonus, Stat 18 = +2 bonus).
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-stone-400 uppercase mb-2">
                    Yield Materials Pool ({cfg.yieldItems.length} selected)
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {materialChoices.map(item => {
                      const active = cfg.yieldItems.includes(item.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => toggleYieldItem(item.id)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                            active
                              ? 'bg-emerald-900/60 border-emerald-500 text-emerald-100'
                              : 'bg-stone-950 border-stone-800 text-stone-400 hover:border-stone-600'
                          }`}
                        >
                          {item.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* ATTACH EVENT TO NPC (MULTIPLE CONDITIONAL EVENTS & DIRECT OPTIONS) */}
          <NpcAttachedEventsPanel
            attachedEvents={agent.attachedEvents || []}
            attachedOptions={agent.attachedOptions || []}
            onChangeAttachedEvents={(nextEvents: NpcAttachedEvent[]) =>
              setAgent((prev) => ({ ...prev, attachedEvents: nextEvents }))
            }
            onChangeAttachedOptions={(nextOptions: EventOption[]) =>
              setAgent((prev) => ({ ...prev, attachedOptions: nextOptions }))
            }
            eventsList={eventsList}
            actionsMap={actionsMap}
            factions={factionsList}
            narratives={narrativesList}
          />

          {/* NPC RELATIONSHIP & PERSONAL VARIABLES */}
          {!isResourceNpc(agent) && (
            <div
              data-testid="agent-variables-editor"
              className="bg-stone-900/70 p-4 md:p-6 rounded-xl border border-amber-700/35 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-800 pb-3">
                <div className="flex items-center gap-2">
                  <HeartHandshake size={18} className="text-rpg-gold" />
                  <div>
                    <h3 className="text-rpg-gold font-serif font-bold tracking-wider uppercase text-sm">
                      Relationship &amp; Personal Variables
                    </h3>
                    <p className="text-[11px] text-stone-400">
                      Card options read these values to unlock or morph choices, and actions can modify them dynamically.
                    </p>
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-md text-xs font-mono font-bold border ${
                    relationTier.tone === 'emerald'
                      ? 'bg-emerald-950/70 border-emerald-700 text-emerald-300'
                      : relationTier.tone === 'sky'
                        ? 'bg-sky-950/70 border-sky-700 text-sky-300'
                        : relationTier.tone === 'amber'
                          ? 'bg-amber-950/70 border-amber-700 text-amber-300'
                          : relationTier.tone === 'rose'
                            ? 'bg-rose-950/70 border-rose-700 text-rose-300'
                            : 'bg-stone-900 border-stone-700 text-stone-300'
                  }`}
                >
                  {relationTier.label} ({normalizedVars.relation >= 0 ? `+${normalizedVars.relation}` : normalizedVars.relation})
                </span>
              </div>

              {/* Relation Slider (-100..+100) */}
              <div className="bg-stone-950/70 p-3.5 rounded-lg border border-stone-800 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold text-stone-300 uppercase">
                    Relation with Player (-100 Hostile to +100 Devoted)
                  </label>
                  <input
                    type="number"
                    min={-100}
                    max={100}
                    data-testid="agent-var-relation-input"
                    value={normalizedVars.relation}
                    onChange={(e) =>
                      updateNpcVar(
                        'relation',
                        Math.max(-100, Math.min(100, parseInt(e.target.value, 10) || 0))
                      )
                    }
                    className="w-20 bg-stone-900 border border-stone-700 rounded px-2 py-1 text-xs font-mono text-center text-white"
                  />
                </div>
                <input
                  type="range"
                  min={-100}
                  max={100}
                  value={normalizedVars.relation}
                  onChange={(e) => updateNpcVar('relation', parseInt(e.target.value, 10))}
                  className="w-full accent-amber-400 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] font-mono text-stone-500">
                  <span>-100 Hostile</span>
                  <span>-40 Wary</span>
                  <span>0 Neutral</span>
                  <span>+30 Trusted</span>
                  <span>+100 Devoted</span>
                </div>
              </div>

              {/* Core Built-In NPC Variables */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-stone-400 uppercase mb-1">
                    Trust (0-100)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    data-testid="agent-var-trust-input"
                    value={normalizedVars.trust}
                    onChange={(e) =>
                      updateNpcVar('trust', Math.max(0, Math.min(100, parseInt(e.target.value, 10) || 0)))
                    }
                    className="w-full bg-stone-950 border border-stone-700 rounded p-2 text-xs font-mono text-white text-center"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-stone-400 uppercase mb-1">
                    Fear (0-100)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    data-testid="agent-var-fear-input"
                    value={normalizedVars.fear}
                    onChange={(e) =>
                      updateNpcVar('fear', Math.max(0, Math.min(100, parseInt(e.target.value, 10) || 0)))
                    }
                    className="w-full bg-stone-950 border border-stone-700 rounded p-2 text-xs font-mono text-white text-center"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-stone-400 uppercase mb-1">
                    Debt (Gold)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={normalizedVars.debt}
                    onChange={(e) =>
                      updateNpcVar('debt', Math.max(0, parseInt(e.target.value, 10) || 0))
                    }
                    className="w-full bg-stone-950 border border-stone-700 rounded p-2 text-xs font-mono text-amber-300 text-center"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-stone-400 uppercase mb-1">
                    Times Met
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={normalizedVars.timesMet}
                    onChange={(e) =>
                      updateNpcVar('timesMet', Math.max(0, parseInt(e.target.value, 10) || 0))
                    }
                    className="w-full bg-stone-950 border border-stone-700 rounded p-2 text-xs font-mono text-stone-200 text-center"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-stone-400 uppercase mb-1">
                    Current Mood
                  </label>
                  <select
                    value={normalizedVars.mood}
                    onChange={(e) => updateNpcVar('mood', e.target.value)}
                    className="w-full bg-stone-950 border border-stone-700 rounded p-2 text-xs text-amber-200 capitalize"
                  >
                    {!NPC_MOOD_PRESETS.includes(normalizedVars.mood as any) && (
                      <option value={normalizedVars.mood}>{normalizedVars.mood}</option>
                    )}
                    {NPC_MOOD_PRESETS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Custom Personal Variables */}
              <div className="pt-3 border-t border-stone-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-stone-300 uppercase">
                    <SlidersHorizontal size={13} className="text-rpg-gold" />
                    Personal Custom Variables ({customVarsList.length})
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {PERSONAL_VAR_QUICK_PRESETS.filter(
                      (p) => normalizedVars[p.key] === undefined
                    ).map((preset) => (
                      <button
                        key={preset.key}
                        type="button"
                        onClick={() => updateNpcVar(preset.key, preset.value)}
                        className="text-[10px] font-mono px-2 py-0.5 rounded bg-stone-950 hover:bg-stone-800 text-amber-300 border border-stone-700 cursor-pointer"
                      >
                        + {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                {customVarsList.length > 0 ? (
                  <div className="space-y-2">
                    {customVarsList.map(([key, val]) => (
                      <div
                        key={key}
                        data-testid={`custom-var-row-${key}`}
                        className="flex flex-wrap items-center gap-2 bg-stone-950 border border-stone-800 rounded-lg p-2"
                      >
                        <span className="text-xs font-mono font-semibold text-amber-300 min-w-[140px]">
                          {key}
                        </span>
                        <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-stone-900 border border-stone-800 text-stone-400">
                          {typeof val}
                        </span>
                        {typeof val === 'boolean' ? (
                          <button
                            type="button"
                            onClick={() => updateNpcVar(key, !val)}
                            className={`px-3 py-1 rounded text-xs font-mono font-bold border cursor-pointer ${
                              val
                                ? 'bg-emerald-950/70 border-emerald-600 text-emerald-300'
                                : 'bg-stone-900 border-stone-700 text-stone-400'
                            }`}
                          >
                            {val ? 'true (Yes)' : 'false (No)'}
                          </button>
                        ) : typeof val === 'number' ? (
                          <input
                            type="number"
                            value={val}
                            onChange={(e) => updateNpcVar(key, Number(e.target.value) || 0)}
                            className="flex-1 min-w-[100px] bg-stone-900 border border-stone-700 rounded px-2 py-1 text-xs font-mono text-white"
                          />
                        ) : (
                          <input
                            type="text"
                            value={String(val)}
                            onChange={(e) => updateNpcVar(key, e.target.value)}
                            className="flex-1 min-w-[120px] bg-stone-900 border border-stone-700 rounded px-2 py-1 text-xs font-mono text-white"
                          />
                        )}
                        <button
                          type="button"
                          onClick={() => removeCustomNpcVar(key)}
                          aria-label={`Remove variable ${key}`}
                          className="text-stone-500 hover:text-red-400 p-1 ml-auto cursor-pointer"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-stone-500 italic">
                    No custom personal variables yet. Add one below (for example: favorsOwed, knowsSecret, discountTier).
                  </p>
                )}

                {/* Add New Personal Variable Row */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-1">
                  <input
                    type="text"
                    data-testid="new-custom-var-key"
                    value={newVarKey}
                    onChange={(e) => setNewVarKey(e.target.value)}
                    placeholder="Variable name (e.g. favorsOwed)"
                    className="sm:col-span-4 bg-stone-950 border border-stone-700 rounded px-2.5 py-1.5 text-xs font-mono text-white focus:border-rpg-gold outline-none"
                  />
                  <select
                    data-testid="new-custom-var-type"
                    value={newVarType}
                    onChange={(e) => {
                      const nextT = e.target.value as 'number' | 'string' | 'boolean';
                      setNewVarType(nextT);
                      setNewVarValue(nextT === 'number' ? '0' : nextT === 'boolean' ? 'false' : '');
                    }}
                    className="sm:col-span-3 bg-stone-950 border border-stone-700 rounded px-2 py-1.5 text-xs text-stone-200"
                  >
                    <option value="number">Number</option>
                    <option value="boolean">True / False</option>
                    <option value="string">Text</option>
                  </select>
                  {newVarType === 'boolean' ? (
                    <select
                      data-testid="new-custom-var-value"
                      value={newVarValue}
                      onChange={(e) => setNewVarValue(e.target.value)}
                      className="sm:col-span-3 bg-stone-950 border border-stone-700 rounded px-2 py-1.5 text-xs font-mono text-white"
                    >
                      <option value="false">false (No)</option>
                      <option value="true">true (Yes)</option>
                    </select>
                  ) : (
                    <input
                      type={newVarType === 'number' ? 'number' : 'text'}
                      data-testid="new-custom-var-value"
                      value={newVarValue}
                      onChange={(e) => setNewVarValue(e.target.value)}
                      placeholder="Initial value"
                      className="sm:col-span-3 bg-stone-950 border border-stone-700 rounded px-2.5 py-1.5 text-xs font-mono text-white"
                    />
                  )}
                  <button
                    type="button"
                    data-testid="add-custom-var-btn"
                    onClick={handleAddCustomVar}
                    className="sm:col-span-2 bg-amber-900/50 hover:bg-amber-800/70 text-amber-200 border border-amber-700/60 rounded px-2.5 py-1.5 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Plus size={13} /> Add
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* NPC DIALOGUES CONFIGURATION */}
          <div className="bg-stone-900/60 p-4 md:p-6 rounded-xl border border-stone-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-800 pb-2">
              <h3 className="text-rpg-gold font-serif font-bold tracking-wider text-sm">
                NPC Dialogue Lines (Skippable Speech Sequence)
              </h3>
              <span className="text-[11px] font-mono text-stone-400">
                {(agent.dialogues || []).filter(Boolean).length} custom line(s)
              </span>
            </div>
            <p className="text-xs text-stone-400">
              Enter one dialogue line per row. Players can click &ldquo;Next ▸&rdquo; on the encounter speech bubble to cycle through these lines, and Action Outcomes can silently replace them for future encounters.
            </p>
            <textarea
              rows={3}
              data-testid="agent-dialogues-textarea"
              value={(agent.dialogues || []).join('\n')}
              onChange={(e) => {
                const lines = e.target.value.split('\n');
                setAgent({
                  ...agent,
                  dialogues: lines,
                });
              }}
              placeholder={"Finest wares in the realm—care to trade?\nCaravans from Ironhold were delayed by raiders.\nSpeak up if you spot a bargain."}
              className="w-full bg-stone-950 border border-stone-700 rounded-lg p-2.5 text-xs text-stone-100 focus:border-rpg-gold outline-none font-serif leading-relaxed"
            />
          </div>

          {/* SECTION 2: STATS */}
          <div className="bg-stone-900/60 p-4 md:p-6 rounded-xl border border-stone-800">
            <h3 className="text-rpg-gold font-serif font-bold tracking-wider mb-6 border-b border-stone-800 pb-2">
              Attributes & Combat Vitals
            </h3>

            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-x-4 gap-y-6 mb-6">
              <StatStepper
                label="STR"
                value={agent.stats.str}
                onChange={v => setAgent({ ...agent, stats: { ...agent.stats, str: v } })}
              />
              <StatStepper
                label="DEX"
                value={agent.stats.dex}
                onChange={v => setAgent({ ...agent, stats: { ...agent.stats, dex: v } })}
              />
              <StatStepper
                label="CON"
                value={agent.stats.con}
                onChange={v => setAgent({ ...agent, stats: { ...agent.stats, con: v } })}
              />
              <StatStepper
                label="INT"
                value={agent.stats.int}
                onChange={v => setAgent({ ...agent, stats: { ...agent.stats, int: v } })}
              />
              <StatStepper
                label="WIS"
                value={agent.stats.wis}
                onChange={v => setAgent({ ...agent, stats: { ...agent.stats, wis: v } })}
              />
              <StatStepper
                label="CHA"
                value={agent.stats.cha}
                onChange={v => setAgent({ ...agent, stats: { ...agent.stats, cha: v } })}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-red-400 uppercase mb-1">
                  Max HP
                </label>
                <input
                  type="number"
                  value={agent.stats.maxHp}
                  onChange={e => {
                    const val = parseInt(e.target.value) || 1;
                    setAgent({
                      ...agent,
                      stats: { ...agent.stats, maxHp: val, hp: val }
                    });
                  }}
                  className="w-full bg-stone-950 border border-stone-700 rounded p-2.5 text-center font-bold text-base"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-blue-400 uppercase mb-1">
                  Max Mana
                </label>
                <input
                  type="number"
                  value={agent.stats.maxMana}
                  onChange={e => {
                    const val = parseInt(e.target.value) || 0;
                    setAgent({
                      ...agent,
                      stats: { ...agent.stats, maxMana: val, mana: val }
                    });
                  }}
                  className="w-full bg-stone-950 border border-stone-700 rounded p-2.5 text-center font-bold text-base"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-400 uppercase mb-1">
                  Armor Class (AC)
                </label>
                <input
                  type="number"
                  value={agent.stats.ac}
                  onChange={e =>
                    setAgent({
                      ...agent,
                      stats: { ...agent.stats, ac: parseInt(e.target.value) || 10 }
                    })
                  }
                  className="w-full bg-stone-950 border border-stone-700 rounded p-2.5 text-center font-bold text-base"
                />
              </div>
            </div>
          </div>

          {/* SECTION 3: TRAITS & FACTIONS */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-stone-900/60 p-4 rounded-xl border border-stone-800">
              <TagSelector
                label="Resistances"
                options={DAMAGE_TYPES}
                selected={agent.resistances}
                onChange={tags => setAgent({ ...agent, resistances: tags as DamageType[] })}
                color="green"
              />
            </div>
            <div className="bg-stone-900/60 p-4 rounded-xl border border-stone-800">
              <TagSelector
                label="Weaknesses"
                options={DAMAGE_TYPES}
                selected={agent.weaknesses}
                onChange={tags => setAgent({ ...agent, weaknesses: tags as DamageType[] })}
                color="red"
              />
            </div>
            <div className="bg-stone-900/60 p-4 rounded-xl border border-stone-800">
              <TagSelector
                label="Factions (monsters/bandits = hostile)"
                options={FACTIONS}
                selected={agent.factions}
                onChange={tags => setAgent({ ...agent, factions: tags as any })}
                color="purple"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
