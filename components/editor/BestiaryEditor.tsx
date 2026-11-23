import React, { useState, useEffect, useMemo } from 'react';
import {
  Ability,
  Agent,
  AgentRole,
  DamageType,
  InventoryItem,
  ItemDefinition,
  LootDropEntry,
  MonsterAggression,
  MonsterBehaviorProfile,
  MonsterCombatTactic,
  MonsterTelegraphStyle,
  Spell,
  WorldNode
} from '../../types';
import { StatStepper } from './shared/StatStepper';
import { TagSelector } from './shared/TagSelector';
import {
  ArrowLeft,
  Save,
  Plus,
  Trash2,
  Search,
  Skull,
  Shield,
  Swords,
  Sparkles,
  Brain,
  Coins,
  Dices,
  Upload,
  CheckCircle2,
  MapPin,
  Flame,
  Eye
} from 'lucide-react';
import { modService } from '../../services/modService';
import { assetService } from '../../services/assetService';
import {
  computeMonsterThreatRating,
  rollMonsterLootTable,
  ThreatTier
} from '../../services/bestiaryService';
import { useGame } from '../../context/GameContext';

interface BestiaryEditorProps {
  onBack: () => void;
  initialSelectedId?: string | null;
}

const DAMAGE_TYPES: DamageType[] = [
  'slashing',
  'piercing',
  'bludgeoning',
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

const MONSTER_ROLES: { value: AgentRole; label: string }[] = [
  { value: 'NONE', label: 'Standard Creature (NONE)' },
  { value: 'BOSS', label: 'Apex Boss / Warlord (BOSS)' }
];

const MONSTER_PORTRAITS = [
  { label: 'Goblin Raider', value: 'goblin.png' },
  { label: 'Dire Wolf', value: 'wolf.png' },
  { label: 'Highway Bandit', value: 'bandit.png' },
  { label: 'Iron-Tusk Orc', value: 'orc.png' },
  { label: 'Restless Specter', value: 'ghost.png' },
  { label: 'Cavern Crawler', value: 'crawler.png' },
  { label: 'Skeleton Warrior', value: 'skeleton.png' },
  { label: 'Dark Warlord', value: 'guard.png' }
];

const AGGRESSION_MODES: {
  id: MonsterAggression;
  label: string;
  desc: string;
}[] = [
  {
    id: 'AGGRESSIVE',
    label: 'Aggressive',
    desc: 'Attacks on sight and presses the assault steadily.'
  },
  {
    id: 'AMBUSH',
    label: 'Ambush Predator',
    desc: 'Strikes unexpectedly and opportunistically targets vulnerable prey.'
  },
  {
    id: 'TERRITORIAL',
    label: 'Territorial',
    desc: 'Fiercely defends its biome lair against intruders.'
  },
  {
    id: 'BERSERK',
    label: 'Berserk',
    desc: 'Reckless offense (+25 attack priority) and never retreats.'
  },
  {
    id: 'DEFENSIVE',
    label: 'Defensive',
    desc: 'Prioritizes self-preservation, buffs, and healing when wounded.'
  }
];

const COMBAT_TACTICS: {
  id: MonsterCombatTactic;
  label: string;
  desc: string;
}[] = [
  {
    id: 'BALANCED',
    label: 'Balanced',
    desc: 'Weighs attacks, abilities, and spells evenly by expected value.'
  },
  {
    id: 'MELEE_RUSH',
    label: 'Melee Rush',
    desc: 'Prioritizes physical weapon strikes and martial skills.'
  },
  {
    id: 'SPELLCASTER',
    label: 'Arcane Spellcaster',
    desc: 'Strongly favors casting offensive & elemental spells over melee.'
  },
  {
    id: 'DEBUFFER',
    label: 'Venom & Debuffer',
    desc: 'Prioritizes status effects (poison, stun, blind) and stat curses.'
  },
  {
    id: 'EXECUTIONER',
    label: 'Executioner',
    desc: 'Focuses fire on targets below 40% HP to finish them off.'
  },
  {
    id: 'TANK',
    label: 'Armored Juggernaut',
    desc: 'Prioritizes armor buffs, shields, and outlasting opponents.'
  }
];

const THREAT_BADGE_STYLES: Record<ThreatTier, string> = {
  MINION: 'bg-stone-800 text-stone-300 border-stone-600',
  SKIRMISHER: 'bg-emerald-950/80 text-emerald-300 border-emerald-600/60',
  ELITE: 'bg-sky-950/80 text-sky-300 border-sky-600/60',
  APEX: 'bg-purple-950/80 text-purple-300 border-purple-600/60',
  OVERLORD: 'bg-red-950/90 text-amber-300 border-amber-500/80'
};

const TELEGRAPH_STYLES: {
  id: MonsterTelegraphStyle;
  label: string;
  desc: string;
}[] = [
  {
    id: 'BALANCED',
    label: 'Balanced Intent',
    desc: 'Mixes standard strikes, skills, and occasional defensive stances.'
  },
  {
    id: 'HEAVY_HITTER',
    label: 'Heavy Hitter',
    desc: 'Telegraphs high-damage martial strikes & crushing blows players should Guard against.'
  },
  {
    id: 'WARDEN',
    label: 'Warden / Bulwark',
    desc: 'Frequently braces into Guard (+4 AC & Counter-Riposte) when threatened.'
  },
  {
    id: 'HEXER',
    label: 'Hexer / Caster',
    desc: 'Prioritizes telegraphed spells and debilitating status curses.'
  }
];

const DEFAULT_BEHAVIOR: MonsterBehaviorProfile = {
  aggression: 'AGGRESSIVE',
  combatTactic: 'BALANCED',
  telegraphStyle: 'BALANCED',
  fleeThresholdPct: 15,
  guardThresholdPct: 30,
  preferWeakestTarget: true,
  preferSpellcasting: false,
  loreNotes: 'A dangerous creature stalking the realm.'
};

const createBlankMonsterTemplate = (): Agent => ({
  id: `mob_custom_${Date.now()}`,
  name: 'New Bestiary Monster',
  type: 'MONSTER',
  role: 'NONE',
  level: 2,
  icon: 'wolf.png',
  locationId: 'crossroads',
  gold: 20,
  power: 15,
  stats: {
    name: 'New Bestiary Monster',
    class: 'Beast',
    level: 2,
    hp: 24,
    maxHp: 24,
    mana: 10,
    maxMana: 10,
    stamina: 10,
    maxStamina: 10,
    concentration: 1,
    maxConcentration: 1,
    ac: 12,
    xp: 60,
    maxXp: 100,
    str: 13,
    dex: 13,
    con: 12,
    int: 8,
    wis: 10,
    cha: 6
  },
  inventory: [],
  lootTable: [
    { itemId: 'wolf_pelt', dropChance: 80, minQuantity: 1, maxQuantity: 2 },
    { itemId: 'potion_heal_minor', dropChance: 35, minQuantity: 1, maxQuantity: 1 }
  ],
  behaviorProfile: { ...DEFAULT_BEHAVIOR },
  equipment: {},
  activeBuffs: [],
  knownSpells: [],
  knownAbilities: ['quick_slash'],
  resistances: [],
  weaknesses: ['fire'],
  factions: ['WILD'],
  relationships: [],
  questIds: []
});

export const BestiaryEditor: React.FC<BestiaryEditorProps> = ({
  onBack,
  initialSelectedId
}) => {
  const { actions } = useGame();
  const [mobsMap, setMobsMap] = useState<Record<string, Agent>>({});
  const [itemsMap, setItemsMap] = useState<Record<string, ItemDefinition>>({});
  const [spellsMap, setSpellsMap] = useState<Record<string, Spell>>({});
  const [abilitiesMap, setAbilitiesMap] = useState<Record<string, Ability>>({});
  const [nodesMap, setNodesMap] = useState<Record<string, WorldNode>>({});
  const [spawnTable, setSpawnTable] = useState<Record<string, string[]>>({});

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'NONE' | 'BOSS'>('ALL');
  const [activeTab, setActiveTab] = useState<'ALL' | 'STATS' | 'LOOT' | 'BEHAVIOR'>('ALL');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [mob, setMob] = useState<Agent>(createBlankMonsterTemplate());
  const [assignedLocations, setAssignedLocations] = useState<string[]>([]);
  const [newLootItemId, setNewLootItemId] = useState<string>('wolf_pelt');
  const [simulatedLootResult, setSimulatedLootResult] = useState<InventoryItem[] | null>(null);

  const showToast = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => {
      setStatusMsg(prev => (prev === msg ? null : prev));
    }, 3000);
  };

  const syncMonsterIntoForm = (
    loaded: Agent,
    currentSpawnTable: Record<string, string[]>
  ) => {
    const copy: Agent = JSON.parse(JSON.stringify(loaded));
    copy.type = 'MONSTER';
    if (!copy.lootTable) {
      copy.lootTable = (copy.inventory || []).map(inv => ({
        itemId: inv.itemId,
        dropChance: 75,
        minQuantity: 1,
        maxQuantity: Math.max(1, inv.quantity)
      }));
    }
    if (!copy.behaviorProfile) {
      copy.behaviorProfile = { ...DEFAULT_BEHAVIOR };
    }
    if (!copy.equipment) copy.equipment = {};
    if (!copy.knownSpells) copy.knownSpells = [];
    if (!copy.knownAbilities) copy.knownAbilities = [];
    if (!copy.resistances) copy.resistances = [];
    if (!copy.weaknesses) copy.weaknesses = [];
    if (!copy.factions || copy.factions.length === 0) copy.factions = ['HORDE'];

    setMob(copy);
    setSimulatedLootResult(null);

    const locs = Object.entries(currentSpawnTable)
      .filter(([, list]) => list && list.includes(copy.id))
      .map(([locId]) => locId);
    setAssignedLocations(locs);
  };

  const loadData = (selectId?: string | null) => {
    const mods = modService.loadMods();
    const mergedMobs = modService.getMergedMobs(mods);
    const mergedItems = modService.getMergedItems(mods);
    const mergedSpells = modService.getMergedSpells(mods);
    const mergedAbilities = modService.getMergedAbilities(mods);
    const mergedNodes = modService.getMergedWorldNodes(mods);
    const mergedSpawns = modService.getMergedSpawnTable(mods);

    setMobsMap(mergedMobs);
    setItemsMap(mergedItems);
    setSpellsMap(mergedSpells);
    setAbilitiesMap(mergedAbilities);
    setNodesMap(mergedNodes);
    setSpawnTable(mergedSpawns);

    const firstItemId = Object.keys(mergedItems).find(id => id !== 'gold') || 'wolf_pelt';
    setNewLootItemId(prev => (mergedItems[prev] ? prev : firstItemId));

    if (selectId === '__NEW__') {
      const blank = createBlankMonsterTemplate();
      setSelectedId(blank.id);
      syncMonsterIntoForm(blank, mergedSpawns);
      return;
    }

    const targetId =
      selectId && mergedMobs[selectId]
        ? selectId
        : Object.keys(mergedMobs)[0] || null;

    if (targetId && mergedMobs[targetId]) {
      setSelectedId(targetId);
      syncMonsterIntoForm(mergedMobs[targetId], mergedSpawns);
    }
  };

  useEffect(() => {
    loadData(initialSelectedId);
  }, [initialSelectedId]);

  const handleCreateNew = () => {
    const blank = createBlankMonsterTemplate();
    setSelectedId(blank.id);
    syncMonsterIntoForm(blank, spawnTable);
    showToast('Creating new monster template — configure stats, loot & behavior, then Save.');
  };

  const handleSave = () => {
    if (!mob.id.trim() || !mob.name.trim()) {
      showToast('Both Template ID and Monster Name are required.');
      return;
    }

    const threat = computeMonsterThreatRating(mob);
    const cleanMob: Agent = {
      ...mob,
      id: mob.id.trim(),
      name: mob.name.trim(),
      type: 'MONSTER',
      power: mob.power || threat.score,
      stats: {
        ...mob.stats,
        name: mob.name.trim(),
        level: mob.level,
        hp: mob.stats.maxHp,
        mana: mob.stats.maxMana,
        stamina: mob.stats.maxStamina
      }
    };

    modService.upsertMobTemplate(cleanMob, assignedLocations);
    actions.reloadMods();
    loadData(cleanMob.id);
    showToast(`Saved monster template "${cleanMob.name}" (${cleanMob.id})`);
  };

  const handleDelete = (idToDelete: string) => {
    const removedName = mobsMap[idToDelete]?.name || idToDelete;
    modService.deleteMobTemplate(idToDelete);
    actions.reloadMods();
    loadData(null);
    showToast(`Removed monster template "${removedName}"`);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = reader.result as string;
        setMob(prev => ({ ...prev, icon: result }));
      };
      reader.readAsDataURL(file);
    }
  };

  const addLootEntry = () => {
    if (!newLootItemId) return;
    const nextTable: LootDropEntry[] = [
      ...(mob.lootTable || []),
      {
        itemId: newLootItemId,
        dropChance: 50,
        minQuantity: 1,
        maxQuantity: 1
      }
    ];
    setMob({ ...mob, lootTable: nextTable });
  };

  const updateLootEntry = (idx: number, patch: Partial<LootDropEntry>) => {
    const nextTable = [...(mob.lootTable || [])];
    if (!nextTable[idx]) return;
    nextTable[idx] = { ...nextTable[idx], ...patch };
    setMob({ ...mob, lootTable: nextTable });
  };

  const removeLootEntry = (idx: number) => {
    const nextTable = [...(mob.lootTable || [])];
    nextTable.splice(idx, 1);
    setMob({ ...mob, lootTable: nextTable });
  };

  const handleSimulateLoot = () => {
    const aggregated: Record<string, number> = {};
    for (let i = 0; i < 10; i++) {
      const drops = rollMonsterLootTable(mob.lootTable, itemsMap);
      drops.forEach(d => {
        aggregated[d.itemId] = (aggregated[d.itemId] || 0) + d.quantity;
      });
    }
    const summary: InventoryItem[] = Object.entries(aggregated).map(([itemId, quantity]) => ({
      itemId,
      quantity
    }));
    setSimulatedLootResult(summary);
  };

  const toggleLocationSpawn = (nodeId: string) => {
    setAssignedLocations(prev =>
      prev.includes(nodeId) ? prev.filter(id => id !== nodeId) : [...prev, nodeId]
    );
  };

  const toggleKnownAbility = (abilityId: string) => {
    const current = mob.knownAbilities || [];
    const next = current.includes(abilityId)
      ? current.filter(id => id !== abilityId)
      : [...current, abilityId];
    setMob({ ...mob, knownAbilities: next });
  };

  const toggleKnownSpell = (spell: Spell) => {
    const current = mob.knownSpells || [];
    const exists = current.some(s => s.id === spell.id);
    const next = exists ? current.filter(s => s.id !== spell.id) : [...current, spell];
    setMob({ ...mob, knownSpells: next });
  };

  const filteredMobs = useMemo(() => {
    return (Object.values(mobsMap) as Agent[])
      .filter(m => (roleFilter === 'ALL' ? true : m.role === roleFilter))
      .filter(
        m =>
          m.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          m.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
          (m.stats?.class || '').toLowerCase().includes(searchTerm.toLowerCase())
      );
  }, [mobsMap, roleFilter, searchTerm]);

  const threat = useMemo(() => computeMonsterThreatRating(mob), [mob]);
  const behavior = mob.behaviorProfile || DEFAULT_BEHAVIOR;
  const weaponItems = useMemo(
    () => (Object.values(itemsMap) as ItemDefinition[]).filter(i => i.type === 'WEAPON'),
    [itemsMap]
  );
  const armorItems = useMemo(
    () => (Object.values(itemsMap) as ItemDefinition[]).filter(i => i.type === 'ARMOR'),
    [itemsMap]
  );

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
          <div>
            <h2 className="text-base md:text-lg font-serif font-bold text-red-400 tracking-widest uppercase flex items-center gap-2">
              <Skull size={18} /> Bestiary & Monster Architect
            </h2>
            <p className="text-[10px] text-stone-400 hidden sm:block">
              Design monster templates with custom combat stats, weighted loot tables & behavior profiles
            </p>
          </div>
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
            data-testid="bestiary-create-btn"
            onClick={handleCreateNew}
            className="bg-stone-800 hover:bg-stone-700 text-amber-400 border border-amber-700/50 px-3 py-1.5 rounded-lg flex items-center gap-1.5 font-bold text-xs uppercase tracking-wider"
          >
            <Plus size={15} /> New Monster
          </button>
          {mobsMap[mob.id] && (
            <button
              type="button"
              onClick={() => handleDelete(mob.id)}
              className="bg-red-950/70 hover:bg-red-900 text-red-300 border border-red-800/70 px-3 py-1.5 rounded-lg flex items-center gap-1.5 font-bold text-xs uppercase tracking-wider"
            >
              <Trash2 size={15} /> Delete
            </button>
          )}
          <button
            type="button"
            data-testid="bestiary-save-btn"
            onClick={handleSave}
            className="bg-emerald-700 hover:bg-emerald-600 text-white px-4 py-1.5 rounded-lg flex items-center gap-1.5 font-bold text-xs uppercase tracking-wider shadow-lg transition-all"
          >
            <Save size={15} /> Save Monster
          </button>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        {/* LEFT SIDEBAR: MONSTER TEMPLATES */}
        <div className="w-64 md:w-76 bg-stone-900 border-r border-stone-800 flex flex-col shrink-0 overflow-hidden">
          <div className="p-3 border-b border-stone-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                Bestiary Templates ({filteredMobs.length})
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
                data-testid="bestiary-search-input"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                placeholder="Search monsters..."
                className="w-full bg-stone-950 border border-stone-800 rounded-lg pl-7 pr-2 py-1.5 text-xs text-white outline-none focus:border-red-500"
              />
            </div>
            <select
              value={roleFilter}
              onChange={e => setRoleFilter(e.target.value as any)}
              className="w-full bg-stone-950 border border-stone-800 rounded-lg px-2 py-1 text-xs text-stone-300"
            >
              <option value="ALL">All Monster Classifications</option>
              <option value="NONE">Standard Monsters (NONE)</option>
              <option value="BOSS">Apex Bosses (BOSS)</option>
            </select>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
            {filteredMobs.map(entry => {
              const isSelected = selectedId === entry.id || mob.id === entry.id;
              const entryThreat = computeMonsterThreatRating(entry);
              const lootCount = entry.lootTable?.length || entry.inventory?.length || 0;
              const tactic = entry.behaviorProfile?.combatTactic || 'BALANCED';
              return (
                <div
                  key={entry.id}
                  onClick={() => {
                    setSelectedId(entry.id);
                    syncMonsterIntoForm(entry, spawnTable);
                  }}
                  className={`group flex items-center gap-2.5 p-2.5 rounded-xl cursor-pointer transition-all border ${
                    isSelected
                      ? 'bg-stone-800 border-red-500/70 text-white shadow-md'
                      : 'border-transparent text-stone-400 hover:bg-stone-800/50 hover:text-stone-200'
                  }`}
                >
                  <div className="w-10 h-10 rounded-lg overflow-hidden border border-stone-700 bg-stone-950 shrink-0">
                    <img
                      src={assetService.getAvatarUrl(entry.icon)}
                      alt={entry.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-bold truncate">{entry.name}</span>
                      <span
                        className={`shrink-0 text-[9px] font-bold uppercase px-1.5 py-0.5 rounded border ${
                          THREAT_BADGE_STYLES[entryThreat.tier]
                        }`}
                      >
                        {entryThreat.tier}
                      </span>
                    </div>
                    <div className="text-[10px] text-stone-500 flex items-center gap-1.5 mt-0.5">
                      <span>Lvl {entry.level}</span>
                      <span>•</span>
                      <span className="truncate">{entry.stats?.class || 'Monster'}</span>
                      <span>•</span>
                      <span className="text-amber-400 font-mono">{lootCount} drops</span>
                    </div>
                    <div className="text-[9px] text-stone-400 uppercase tracking-wider mt-0.5 font-mono">
                      Behavior: {tactic}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* RIGHT WORKSPACE */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Sub-navigation bar */}
          <div className="px-4 md:px-6 py-2.5 bg-stone-900/80 border-b border-stone-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'ALL', label: 'Full Dossier' },
                  { id: 'STATS', label: 'Stats & Affinities' },
                  { id: 'LOOT', label: `Loot Table (${mob.lootTable?.length || 0})` },
                  { id: 'BEHAVIOR', label: 'Behavior & Spawns' }
                ] as const
              ).map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-all ${
                    activeTab === tab.id
                      ? 'bg-red-950/90 text-red-300 border border-red-600/60 shadow'
                      : 'bg-stone-950 text-stone-400 border border-stone-800 hover:text-stone-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <span
                className={`text-xs font-bold uppercase px-2.5 py-1 rounded-lg border ${
                  THREAT_BADGE_STYLES[threat.tier]
                }`}
              >
                Threat: {threat.tier} ({threat.score} Rating)
              </span>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6 pb-20">
            {/* SECTION 1: IDENTITY & PORTRAIT */}
            <div className="grid grid-cols-1 md:grid-cols-[180px_1fr] gap-6 bg-stone-900/60 p-4 md:p-6 rounded-xl border border-stone-800">
              <div className="flex flex-col items-center gap-3">
                <div className="relative w-32 h-32 rounded-2xl bg-stone-950 border-2 border-stone-700 overflow-hidden shadow-xl group">
                  <img
                    src={assetService.getAvatarUrl(mob.icon)}
                    alt={mob.name}
                    className="w-full h-full object-cover"
                  />
                  <label className="absolute inset-0 bg-black/70 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center cursor-pointer transition-opacity">
                    <Upload size={20} className="text-rpg-gold mb-1" />
                    <span className="text-[10px] font-bold uppercase text-white">Upload Art</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                <select
                  value={mob.icon}
                  onChange={e => setMob({ ...mob, icon: e.target.value })}
                  className="w-full bg-stone-950 border border-stone-700 rounded-lg px-2 py-1.5 text-xs text-stone-300"
                >
                  {MONSTER_PORTRAITS.map(p => (
                    <option key={p.value} value={p.value}>
                      Art: {p.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 content-start">
                <div className="col-span-2">
                  <label className="block text-xs font-bold text-stone-500 uppercase mb-1">
                    Template ID
                  </label>
                  <input
                    type="text"
                    data-testid="bestiary-id-input"
                    value={mob.id}
                    onChange={e => setMob({ ...mob, id: e.target.value })}
                    className="w-full bg-stone-950 border border-stone-700 rounded-lg p-2 text-sm font-mono text-white"
                    placeholder="mob_shadow_stalker"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-bold text-stone-500 uppercase mb-1">
                    Monster Name
                  </label>
                  <input
                    type="text"
                    data-testid="bestiary-name-input"
                    value={mob.name}
                    onChange={e =>
                      setMob({
                        ...mob,
                        name: e.target.value,
                        stats: { ...mob.stats, name: e.target.value }
                      })
                    }
                    className="w-full bg-stone-950 border border-stone-700 rounded-lg p-2 text-sm font-bold text-white"
                    placeholder="Shadow Stalker"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-500 uppercase mb-1">
                    Creature Class
                  </label>
                  <input
                    type="text"
                    value={mob.stats.class || 'Beast'}
                    onChange={e =>
                      setMob({
                        ...mob,
                        stats: { ...mob.stats, class: e.target.value }
                      })
                    }
                    className="w-full bg-stone-950 border border-stone-700 rounded-lg p-2 text-sm text-stone-200"
                    placeholder="Beast, Undead, Construct..."
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-500 uppercase mb-1">
                    Classification Role
                  </label>
                  <select
                    value={mob.role}
                    onChange={e => setMob({ ...mob, role: e.target.value as AgentRole })}
                    className="w-full bg-stone-950 border border-stone-700 rounded-lg p-2 text-sm text-stone-200"
                  >
                    {MONSTER_ROLES.map(r => (
                      <option key={r.value} value={r.value}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-500 uppercase mb-1">
                    Level
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={mob.level}
                    onChange={e => {
                      const lvl = Math.max(1, parseInt(e.target.value) || 1);
                      setMob({
                        ...mob,
                        level: lvl,
                        stats: { ...mob.stats, level: lvl }
                      });
                    }}
                    className="w-full bg-stone-950 border border-stone-700 rounded-lg p-2 text-sm font-mono text-white"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-bold text-stone-500 uppercase mb-1">
                      Gold Drop
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={mob.gold}
                      onChange={e => setMob({ ...mob, gold: Math.max(0, parseInt(e.target.value) || 0) })}
                      className="w-full bg-stone-950 border border-stone-700 rounded-lg p-2 text-sm font-mono text-yellow-400"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-stone-500 uppercase mb-1">
                      XP Bounty
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={mob.stats.xp || 50}
                      onChange={e =>
                        setMob({
                          ...mob,
                          stats: { ...mob.stats, xp: Math.max(1, parseInt(e.target.value) || 50) }
                        })
                      }
                      className="w-full bg-stone-950 border border-stone-700 rounded-lg p-2 text-sm font-mono text-purple-300"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* SECTION 2: COMBAT STATS, ATTRIBUTES & LOADOUT */}
            {(activeTab === 'ALL' || activeTab === 'STATS') && (
              <div className="bg-stone-900/60 p-4 md:p-6 rounded-xl border border-stone-800 space-y-6">
                <div className="flex items-center justify-between border-b border-stone-800 pb-3">
                  <div className="flex items-center gap-2">
                    <Shield size={20} className="text-rpg-gold" />
                    <div>
                      <h3 className="text-rpg-gold font-serif font-bold tracking-wider">
                        Combat Stats, Attributes & Affinities
                      </h3>
                      <p className="text-[11px] text-stone-400">
                        Configure vitals, D20 ability scores, equipped weapons, spells, and elemental weaknesses.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Vitals & D20 Attributes */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <StatStepper
                    label="MAX HP"
                    value={mob.stats.maxHp}
                    onChange={v =>
                      setMob({ ...mob, stats: { ...mob.stats, maxHp: v, hp: v } })
                    }
                    min={5}
                    max={500}
                  />
                  <StatStepper
                    label="ARMOR CLASS (AC)"
                    value={mob.stats.ac}
                    onChange={v => setMob({ ...mob, stats: { ...mob.stats, ac: v } })}
                    min={5}
                    max={25}
                  />
                  <StatStepper
                    label="MAX MANA"
                    value={mob.stats.maxMana}
                    onChange={v =>
                      setMob({ ...mob, stats: { ...mob.stats, maxMana: v, mana: v } })
                    }
                    min={0}
                    max={200}
                  />
                  <StatStepper
                    label="MAX STAMINA"
                    value={mob.stats.maxStamina}
                    onChange={v =>
                      setMob({ ...mob, stats: { ...mob.stats, maxStamina: v, stamina: v } })
                    }
                    min={0}
                    max={100}
                  />
                  <div className="flex flex-col justify-center bg-[#0b0d0e] border border-white/10 rounded-xl px-3 py-2">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                      Turn Actions
                    </span>
                    <span className="text-sm font-mono font-semibold text-[#d9b664] mt-0.5">
                      1 / Turn (Fixed)
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 pt-2">
                  {(['str', 'dex', 'con', 'int', 'wis', 'cha'] as const).map(attr => (
                    <StatStepper
                      key={attr}
                      label={attr.toUpperCase()}
                      value={mob.stats[attr]}
                      onChange={v =>
                        setMob({ ...mob, stats: { ...mob.stats, [attr]: v } })
                      }
                      min={1}
                      max={30}
                    />
                  ))}
                </div>

                {/* Equipment & Combat Kit */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-stone-800">
                  <div className="space-y-4">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-stone-400 flex items-center gap-1.5">
                      <Swords size={14} className="text-red-400" /> Equipped Armaments
                    </h4>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-stone-500 mb-1">
                          Main-Hand Weapon
                        </label>
                        <select
                          value={mob.equipment?.mainHand || ''}
                          onChange={e =>
                            setMob({
                              ...mob,
                              equipment: {
                                ...mob.equipment,
                                mainHand: e.target.value || undefined
                              }
                            })
                          }
                          className="w-full bg-stone-950 border border-stone-700 rounded-lg p-2 text-xs text-stone-200"
                        >
                          <option value="">Unarmed / Natural Claws (1d4)</option>
                          {weaponItems.map(w => (
                            <option key={w.id} value={w.id}>
                              {w.name} ({w.damageDice})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-stone-500 mb-1">
                          Body Armor
                        </label>
                        <select
                          value={mob.equipment?.body || ''}
                          onChange={e =>
                            setMob({
                              ...mob,
                              equipment: {
                                ...mob.equipment,
                                body: e.target.value || undefined
                              }
                            })
                          }
                          className="w-full bg-stone-950 border border-stone-700 rounded-lg p-2 text-xs text-stone-200"
                        >
                          <option value="">Natural Hide (None)</option>
                          {armorItems.map(a => (
                            <option key={a.id} value={a.id}>
                              {a.name} (+{a.bonuses?.ac || 0} AC)
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Combat Abilities */}
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-stone-500 mb-1.5">
                        Known Martial Abilities ({mob.knownAbilities?.length || 0})
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {(Object.values(abilitiesMap) as Ability[]).map(ab => {
                          const active = (mob.knownAbilities || []).includes(ab.id);
                          return (
                            <button
                              key={ab.id}
                              type="button"
                              onClick={() => toggleKnownAbility(ab.id)}
                              className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all ${
                                active
                                  ? 'bg-amber-950/80 border-amber-500 text-amber-300'
                                  : 'bg-stone-950 border-stone-800 text-stone-400 hover:border-stone-700'
                              }`}
                            >
                              {ab.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Known Spells */}
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-stone-500 mb-1.5">
                        Known Arcane Spells ({mob.knownSpells?.length || 0})
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {(Object.values(spellsMap) as Spell[]).map(sp => {
                          const active = (mob.knownSpells || []).some(s => s.id === sp.id);
                          return (
                            <button
                              key={sp.id}
                              type="button"
                              onClick={() => toggleKnownSpell(sp)}
                              className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all ${
                                active
                                  ? 'bg-sky-950/80 border-sky-500 text-sky-300'
                                  : 'bg-stone-950 border-stone-800 text-stone-400 hover:border-stone-700'
                              }`}
                            >
                              {sp.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Elemental Resistances & Weaknesses */}
                  <div className="space-y-4">
                    <TagSelector
                      label="Damage Resistances (50% Reduced Damage)"
                      options={DAMAGE_TYPES}
                      selected={mob.resistances || []}
                      onChange={tags => setMob({ ...mob, resistances: tags as DamageType[] })}
                      color="blue"
                    />
                    <TagSelector
                      label="Damage Weaknesses (1.5x Vulnerability)"
                      options={DAMAGE_TYPES}
                      selected={mob.weaknesses || []}
                      onChange={tags => setMob({ ...mob, weaknesses: tags as DamageType[] })}
                      color="red"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* SECTION 3: CUSTOM LOOT TABLE & DROP SIMULATOR */}
            {(activeTab === 'ALL' || activeTab === 'LOOT') && (
              <div className="bg-stone-900/60 p-4 md:p-6 rounded-xl border border-stone-800 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-800 pb-3">
                  <div className="flex items-center gap-2">
                    <Coins size={20} className="text-amber-400" />
                    <div>
                      <h3 className="text-amber-400 font-serif font-bold tracking-wider">
                        Custom Loot Table & Drop Probabilities
                      </h3>
                      <p className="text-[11px] text-stone-400">
                        Configure item drop chances (1%–100%) and quantity ranges rolled when this monster is slain.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    data-testid="bestiary-simulate-loot-btn"
                    onClick={handleSimulateLoot}
                    className="bg-amber-950/80 hover:bg-amber-900 text-amber-300 border border-amber-600/60 px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all"
                  >
                    <Dices size={14} /> Test Roll Loot (10 Kills)
                  </button>
                </div>

                {/* Add Loot Entry Bar */}
                <div className="flex flex-wrap items-center gap-2 bg-stone-950 p-3 rounded-xl border border-stone-800">
                  <select
                    value={newLootItemId}
                    onChange={e => setNewLootItemId(e.target.value)}
                    data-testid="bestiary-loot-item-select"
                    className="flex-1 min-w-[200px] bg-stone-900 border border-stone-700 rounded-lg px-3 py-2 text-xs text-white"
                  >
                    {(Object.values(itemsMap) as ItemDefinition[])
                      .filter(i => i.id !== 'gold')
                      .map(itemDef => (
                        <option key={itemDef.id} value={itemDef.id}>
                          {itemDef.name} ({itemDef.rarity.toUpperCase()} • {itemDef.value}g)
                        </option>
                      ))}
                  </select>
                  <button
                    type="button"
                    data-testid="bestiary-add-loot-btn"
                    onClick={addLootEntry}
                    className="bg-emerald-700 hover:bg-emerald-600 text-white px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider flex items-center gap-1.5"
                  >
                    <Plus size={14} /> Add Loot Drop
                  </button>
                </div>

                {/* Loot Table Rows */}
                {(!mob.lootTable || mob.lootTable.length === 0) ? (
                  <div className="p-6 text-center border-2 border-dashed border-stone-800 rounded-xl text-stone-500 text-xs font-bold uppercase">
                    No Custom Loot Drops Configured — Add an item above to build this monster's loot table.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {mob.lootTable.map((entry, idx) => {
                      const itemDef = itemsMap[entry.itemId];
                      return (
                        <div
                          key={`${entry.itemId}_${idx}`}
                          className="grid grid-cols-1 md:grid-cols-[1fr_220px_160px_40px] items-center gap-3 bg-stone-950/90 border border-stone-800 p-3 rounded-xl"
                        >
                          <div>
                            <div className="text-xs font-bold text-white flex items-center gap-2">
                              <span>{itemDef?.name || entry.itemId}</span>
                              {itemDef && (
                                <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-stone-800 text-stone-300 font-mono">
                                  {itemDef.rarity} • {itemDef.value}g
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-stone-500 font-mono">
                              ID: {entry.itemId}
                            </div>
                          </div>

                          {/* Drop Chance Slider + Input */}
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-bold uppercase text-stone-400 w-12">
                              Chance
                            </span>
                            <input
                              type="range"
                              min={1}
                              max={100}
                              value={entry.dropChance}
                              onChange={e =>
                                updateLootEntry(idx, {
                                  dropChance: Math.max(1, Math.min(100, parseInt(e.target.value) || 1))
                                })
                              }
                              className="flex-1 accent-amber-500"
                            />
                            <span className="text-xs font-mono font-bold text-amber-400 w-10 text-right">
                              {entry.dropChance}%
                            </span>
                          </div>

                          {/* Min / Max Quantity */}
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-bold uppercase text-stone-400">
                              Qty
                            </span>
                            <input
                              type="number"
                              min={1}
                              max={20}
                              value={entry.minQuantity}
                              onChange={e => {
                                const minQ = Math.max(1, parseInt(e.target.value) || 1);
                                updateLootEntry(idx, {
                                  minQuantity: minQ,
                                  maxQuantity: Math.max(minQ, entry.maxQuantity)
                                });
                              }}
                              className="w-12 bg-stone-900 border border-stone-700 rounded p-1 text-center text-xs font-mono text-white"
                            />
                            <span className="text-stone-500 text-xs">to</span>
                            <input
                              type="number"
                              min={entry.minQuantity}
                              max={50}
                              value={entry.maxQuantity}
                              onChange={e => {
                                const maxQ = Math.max(
                                  entry.minQuantity,
                                  parseInt(e.target.value) || entry.minQuantity
                                );
                                updateLootEntry(idx, { maxQuantity: maxQ });
                              }}
                              className="w-12 bg-stone-900 border border-stone-700 rounded p-1 text-center text-xs font-mono text-white"
                            />
                          </div>

                          <button
                            type="button"
                            onClick={() => removeLootEntry(idx)}
                            className="p-1.5 text-stone-500 hover:text-red-400 justify-self-end"
                            title="Remove loot entry"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* 10x Kill Loot Simulation Output */}
                {simulatedLootResult && (
                  <div
                    data-testid="bestiary-loot-simulation-output"
                    className="bg-amber-950/20 border border-amber-700/50 rounded-xl p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                        <Sparkles size={14} /> 10-Kill Loot Roll Simulation Results
                      </span>
                      <span className="text-[11px] font-mono text-yellow-400">
                        +{mob.gold * 10}g Guaranteed Coin
                      </span>
                    </div>
                    {simulatedLootResult.length === 0 ? (
                      <p className="text-xs text-stone-400">No items dropped across 10 simulated kills.</p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {simulatedLootResult.map(drop => {
                          const def = itemsMap[drop.itemId];
                          return (
                            <span
                              key={drop.itemId}
                              className="px-2.5 py-1 rounded-lg bg-stone-900 border border-amber-600/40 text-xs text-stone-200 font-medium"
                            >
                              {def?.name || drop.itemId}{' '}
                              <strong className="text-amber-400 font-mono">x{drop.quantity}</strong>
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* SECTION 4: COMBAT BEHAVIOR PROFILE & REGIONAL SPAWN POOL */}
            {(activeTab === 'ALL' || activeTab === 'BEHAVIOR') && (
              <div className="bg-stone-900/60 p-4 md:p-6 rounded-xl border border-stone-800 space-y-6">
                <div className="flex items-center justify-between border-b border-stone-800 pb-3">
                  <div className="flex items-center gap-2">
                    <Brain size={20} className="text-purple-400" />
                    <div>
                      <h3 className="text-purple-400 font-serif font-bold tracking-wider">
                        Combat Behavior & Regional Spawn Pools
                      </h3>
                      <p className="text-[11px] text-stone-400">
                        Configure how this monster selects targets and actions in combat, and which world regions it inhabits.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Aggression Archetype */}
                <div>
                  <label className="block text-xs font-bold text-stone-300 uppercase mb-2 flex items-center gap-1.5">
                    <Flame size={14} className="text-red-400" /> Aggression Disposition
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
                    {AGGRESSION_MODES.map(mode => {
                      const active = behavior.aggression === mode.id;
                      return (
                        <button
                          key={mode.id}
                          type="button"
                          data-testid={`behavior-aggression-${mode.id}`}
                          onClick={() =>
                            setMob({
                              ...mob,
                              behaviorProfile: { ...behavior, aggression: mode.id }
                            })
                          }
                          className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between gap-1.5 ${
                            active
                              ? 'bg-red-950/50 border-red-500 text-white shadow'
                              : 'bg-stone-950/80 border-stone-800 text-stone-400 hover:border-stone-700'
                          }`}
                        >
                          <div className="text-xs font-bold uppercase tracking-wider text-red-300">
                            {mode.label}
                          </div>
                          <p className="text-[10px] text-stone-400 leading-relaxed">{mode.desc}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Combat Tactic */}
                <div>
                  <label className="block text-xs font-bold text-stone-300 uppercase mb-2 flex items-center gap-1.5">
                    <Eye size={14} className="text-purple-400" /> Combat Decision Tactic
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {COMBAT_TACTICS.map(tac => {
                      const active = behavior.combatTactic === tac.id;
                      return (
                        <button
                          key={tac.id}
                          type="button"
                          data-testid={`behavior-tactic-${tac.id}`}
                          onClick={() =>
                            setMob({
                              ...mob,
                              behaviorProfile: { ...behavior, combatTactic: tac.id }
                            })
                          }
                          className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between gap-1.5 ${
                            active
                              ? 'bg-purple-950/50 border-purple-500 text-white shadow'
                              : 'bg-stone-950/80 border-stone-800 text-stone-400 hover:border-stone-700'
                          }`}
                        >
                          <div className="text-xs font-bold uppercase tracking-wider text-purple-300">
                            {tac.label}
                          </div>
                          <p className="text-[10px] text-stone-400 leading-relaxed">{tac.desc}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Tactical Intent Telegraphing */}
                <div className="bg-stone-950/80 p-4 rounded-xl border border-stone-800 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <label className="block text-xs font-bold text-amber-300 uppercase">
                        Tactical Intent Telegraphing Style
                      </label>
                      <p className="text-[11px] text-stone-400">
                        Controls what upcoming action badge this monster displays above its standee during combat.
                      </p>
                    </div>
                    <span className="text-[11px] font-mono text-stone-300">
                      Preview: {behavior.telegraphStyle || 'BALANCED'} · Guard below {behavior.guardThresholdPct ?? 30}% HP
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                    {TELEGRAPH_STYLES.map((st) => {
                      const active = (behavior.telegraphStyle || 'BALANCED') === st.id;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          data-testid={`behavior-telegraph-${st.id}`}
                          onClick={() =>
                            setMob({
                              ...mob,
                              behaviorProfile: { ...behavior, telegraphStyle: st.id }
                            })
                          }
                          className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                            active
                              ? 'bg-amber-950/50 border-amber-500 text-white'
                              : 'bg-stone-900/70 border-stone-800 text-stone-400 hover:border-stone-700'
                          }`}
                        >
                          <div className="text-xs font-bold uppercase text-amber-300">{st.label}</div>
                          <p className="text-[10px] text-stone-400 mt-0.5 leading-snug">{st.desc}</p>
                        </button>
                      );
                    })}
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-bold text-stone-300 uppercase">
                        Guard &amp; Brace HP Threshold
                      </label>
                      <span className="text-xs font-mono font-bold text-sky-300">
                        {behavior.guardThresholdPct ?? 30}% HP
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={60}
                      step={5}
                      value={behavior.guardThresholdPct ?? 30}
                      onChange={(e) =>
                        setMob({
                          ...mob,
                          behaviorProfile: {
                            ...behavior,
                            guardThresholdPct: parseInt(e.target.value, 10) || 0
                          }
                        })
                      }
                      className="w-full accent-sky-400"
                    />
                  </div>
                </div>

                {/* Threshold & Target Heuristics */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-stone-950/80 p-4 rounded-xl border border-stone-800">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-bold text-stone-300 uppercase">
                        Defensive / Flee HP Threshold
                      </label>
                      <span className="text-xs font-mono font-bold text-amber-400">
                        {behavior.fleeThresholdPct}% HP
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={50}
                      step={5}
                      value={behavior.fleeThresholdPct}
                      onChange={e =>
                        setMob({
                          ...mob,
                          behaviorProfile: {
                            ...behavior,
                            fleeThresholdPct: parseInt(e.target.value) || 0
                          }
                        })
                      }
                      className="w-full accent-purple-500"
                    />
                    <p className="text-[10px] text-stone-500 mt-1">
                      Below this HP %, the monster prioritizes healing or defensive actions.
                    </p>
                  </div>

                  <label className="flex items-center gap-2.5 cursor-pointer p-2 rounded-lg bg-stone-900/60 border border-stone-800">
                    <input
                      type="checkbox"
                      checked={Boolean(behavior.preferWeakestTarget)}
                      onChange={e =>
                        setMob({
                          ...mob,
                          behaviorProfile: {
                            ...behavior,
                            preferWeakestTarget: e.target.checked
                          }
                        })
                      }
                      className="w-4 h-4 accent-purple-500 rounded"
                    />
                    <div>
                      <div className="text-xs font-bold text-stone-200 uppercase">
                        Target Weakest Prey
                      </div>
                      <div className="text-[10px] text-stone-400">
                        Focuses attacks on the opponent with the lowest remaining HP%.
                      </div>
                    </div>
                  </label>

                  <label className="flex items-center gap-2.5 cursor-pointer p-2 rounded-lg bg-stone-900/60 border border-stone-800">
                    <input
                      type="checkbox"
                      checked={Boolean(behavior.preferSpellcasting)}
                      onChange={e =>
                        setMob({
                          ...mob,
                          behaviorProfile: {
                            ...behavior,
                            preferSpellcasting: e.target.checked
                          }
                        })
                      }
                      className="w-4 h-4 accent-purple-500 rounded"
                    />
                    <div>
                      <div className="text-xs font-bold text-stone-200 uppercase">
                        Favor Arcane Spells
                      </div>
                      <div className="text-[10px] text-stone-400">
                        Grants +30 combat priority to known spells whenever mana is available.
                      </div>
                    </div>
                  </label>
                </div>

                {/* Bestiary Lore Notes */}
                <div>
                  <label className="block text-xs font-bold text-stone-400 uppercase mb-1">
                    Bestiary Field Notes & Ecology Lore
                  </label>
                  <textarea
                    value={behavior.loreNotes || ''}
                    onChange={e =>
                      setMob({
                        ...mob,
                        behaviorProfile: { ...behavior, loreNotes: e.target.value }
                      })
                    }
                    className="w-full bg-stone-950 border border-stone-700 rounded-lg p-2.5 text-sm text-stone-200 h-16 resize-none"
                    placeholder="Describe this creature's hunting habits, habitat, and lore..."
                  />
                </div>

                {/* Regional Spawn Table Assignment */}
                <div className="pt-2 border-t border-stone-800">
                  <label className="block text-xs font-bold text-stone-300 uppercase mb-2 flex items-center gap-1.5">
                    <MapPin size={14} className="text-emerald-400" /> Assigned Regional Spawn Pools (
                    {assignedLocations.length} Regions)
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                    {Object.values(nodesMap).map((node: WorldNode) => {
                      const active = assignedLocations.includes(node.id);
                      return (
                        <button
                          key={node.id}
                          type="button"
                          onClick={() => toggleLocationSpawn(node.id)}
                          className={`p-2.5 rounded-lg border text-left transition-all flex items-center justify-between ${
                            active
                              ? 'bg-emerald-950/60 border-emerald-500/80 text-emerald-200'
                              : 'bg-stone-950 border-stone-800 text-stone-400 hover:border-stone-700'
                          }`}
                        >
                          <div className="min-w-0 pr-2">
                            <div className="text-xs font-bold truncate">{node.name}</div>
                            <div className="text-[9px] uppercase text-stone-500">{node.type}</div>
                          </div>
                          <input
                            type="checkbox"
                            readOnly
                            checked={active}
                            className="accent-emerald-500 shrink-0"
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
