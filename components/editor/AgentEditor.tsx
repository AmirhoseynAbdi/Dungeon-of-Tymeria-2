import React, { useState, useEffect, useMemo } from 'react';
import { Agent, AgentType, AgentRole, Attribute, DamageType, ItemDefinition, WorldNode } from '../../types';
import { StatStepper } from './shared/StatStepper';
import { TagSelector } from './shared/TagSelector';
import {
  Upload,
  Save,
  ArrowLeft,
  Plus,
  Trash2,
  Search,
  User,
  CheckCircle2,
  Pickaxe
} from 'lucide-react';
import { INITIAL_PLAYER } from '../../static/agentData';
import { modService } from '../../services/modService';
import { assetService } from '../../services/assetService';
import { DEFAULT_RESOURCE_CONFIG, isResourceNpc, normalizeResourceConfig } from '../../services/resourceService';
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

const PRESET_PORTRAITS = [
  { label: 'Merchant', value: 'merchant.png' },
  { label: 'Guard', value: 'guard.png' },
  { label: 'Alchemist', value: 'alchemist.png' },
  { label: 'Elder / Leader', value: 'elder.png' },
  { label: 'Goblin Raider', value: 'goblin.png' },
  { label: 'Dire Wolf', value: 'wolf.png' },
  { label: 'Restless Skeleton', value: 'skeleton.png' },
  { label: 'Highway Bandit', value: 'bandit.png' },
  { label: 'Deep Mine', value: 'mine_entrance.png' },
  { label: 'Harvest Farm', value: 'farm_barn.png' },
  { label: 'Woodcutting Camp', value: 'woodcutting.png' },
  { label: 'Fishing Pond', value: 'fishing.png' }
];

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
  inventory: []
});

export const AgentEditor: React.FC<AgentEditorProps> = ({ onBack, initialSelectedId }) => {
  const { actions } = useGame();
  const [agentsMap, setAgentsMap] = useState<Record<string, Agent>>({});
  const [nodesMap, setNodesMap] = useState<Record<string, WorldNode>>({});
  const [itemsMap, setItemsMap] = useState<Record<string, ItemDefinition>>({});
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [agent, setAgent] = useState<Agent>(createBlankAgent());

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
    const cleanAgent: Agent = {
      ...agent,
      id: agent.id.trim(),
      name: agent.name.trim(),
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
                  {PRESET_PORTRAITS.map(p => (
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
                  <option value="BLIGHT">Blight</option>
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
