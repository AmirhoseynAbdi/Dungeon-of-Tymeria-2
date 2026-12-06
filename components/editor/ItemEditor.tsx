import React, { useState, useEffect, useMemo } from 'react';
import {
  ItemDefinition,
  ItemType,
  ItemRarity,
  DamageType,
  Attribute,
  LoreFont
} from '../../types';
import { StatStepper } from './shared/StatStepper';
import { SlotPaperDoll } from './shared/SlotPaperDoll';
import {
  Upload,
  Save,
  ArrowLeft,
  Shield,
  Swords,
  Sparkles,
  Dices,
  Ban,
  Plus,
  Trash2,
  Search,
  Package,
  CheckCircle2,
  Hammer,
  Lock,
  BookOpen,
  Image as ImageIcon,
  Type as TypeIcon
} from 'lucide-react';
import { modService } from '../../services/modService';
import { assetService } from '../../services/assetService';
import { LORE_FONT_META, LoreModal } from '../LoreModal';
import {
  RARITY_SPAWN_WEIGHTS,
  isItemSpawnableInNpcInventory,
  getItemSpawnChance
} from '../../services/spawnService';
import { useGame } from '../../context/GameContext';

interface ItemEditorProps {
  onBack: () => void;
  initialSelectedId?: string | null;
}

const ITEM_TYPES: ItemType[] = [
  'WEAPON',
  'ARMOR',
  'ACCESSORY',
  'CONSUMABLE',
  'RESOURCE',
  'QUEST',
  'LUXURY',
  'LORE'
];
const RARITIES: ItemRarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
const RARITY_COLOR_CLASSES: Record<ItemRarity, string> = {
  common: 'text-stone-300 border-stone-600 bg-stone-800/70',
  uncommon: 'text-emerald-300 border-emerald-600/60 bg-emerald-950/60',
  rare: 'text-sky-300 border-sky-600/60 bg-sky-950/60',
  epic: 'text-purple-300 border-purple-600/60 bg-purple-950/60',
  legendary: 'text-amber-300 border-amber-500/70 bg-amber-950/60'
};
const DAMAGE_TYPES: DamageType[] = [
  'slashing',
  'piercing',
  'bludgeoning',
  'fire',
  'ice',
  'lightning',
  'poison',
  'force',
  'radiant',
  'necrotic'
];
const ATTRIBUTES: Attribute[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
const DIE_TYPES = ['d4', 'd6', 'd8', 'd10', 'd12', 'd20'];

const createBlankItem = (): ItemDefinition => ({
  id: `item_${Date.now()}`,
  name: 'New Realm Item',
  type: 'WEAPON',
  description: 'A newly forged artifact.',
  stackable: false,
  value: 50,
  icon: 'default_item.png',
  rarity: 'common',
  spawnable: true,
  craftableOnly: false,
  equipSlot: 'mainHand',
  damageDice: '1d6',
  damageType: 'slashing',
  attackAttribute: 'str',
  damageAttribute: 'str',
  bonuses: {},
  effect: {},
  buff: { duration: 3 }
});

export const ItemEditor: React.FC<ItemEditorProps> = ({ onBack, initialSelectedId }) => {
  const { actions } = useGame();
  const [itemsMap, setItemsMap] = useState<Record<string, ItemDefinition>>({});
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [spawnFilter, setSpawnFilter] = useState<'ALL' | 'SPAWNABLE' | 'CRAFTABLE_ONLY' | 'NOT_SPAWNABLE'>('ALL');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [item, setItem] = useState<ItemDefinition>(createBlankItem());
  const [diceCount, setDiceCount] = useState(1);
  const [diceFace, setDiceFace] = useState('d6');
  const [diceMod, setDiceMod] = useState(0);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [isLoreModalPreviewOpen, setIsLoreModalPreviewOpen] = useState(false);

  const showToast = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => {
      setStatusMsg(prev => (prev === msg ? null : prev));
    }, 3000);
  };

  const syncItemIntoForm = (loaded: ItemDefinition) => {
    const copy: ItemDefinition = JSON.parse(JSON.stringify(loaded));
    if (!copy.bonuses) copy.bonuses = {};
    if (!copy.effect) copy.effect = {};
    if (!copy.buff) copy.buff = { duration: 3 };
    if (copy.spawnable === undefined) {
      copy.spawnable = copy.craftableOnly ? false : copy.type !== 'QUEST';
    }
    if (copy.craftableOnly === undefined) {
      copy.craftableOnly = false;
    }
    setItem(copy);

    if (copy.damageDice) {
      const parts = copy.damageDice.split('d');
      if (parts.length === 2) {
        setDiceCount(parseInt(parts[0]) || 1);
        const rest = parts[1].split('+');
        setDiceFace('d' + (parseInt(rest[0]) || 6));
        setDiceMod(rest.length > 1 ? parseInt(rest[1]) || 0 : 0);
      }
    }
  };

  const loadData = (selectId?: string | null) => {
    const mods = modService.loadMods();
    const allItems = modService.getMergedItems(mods);
    setItemsMap(allItems);

    if (selectId === '__NEW__') {
      const blank = createBlankItem();
      setSelectedId(blank.id);
      syncItemIntoForm(blank);
      return;
    }

    const targetId =
      selectId && allItems[selectId] ? selectId : Object.keys(allItems)[0] || null;
    if (targetId && allItems[targetId]) {
      setSelectedId(targetId);
      syncItemIntoForm(allItems[targetId]);
    }
  };

  useEffect(() => {
    loadData(initialSelectedId);
  }, [initialSelectedId]);

  useEffect(() => {
    if (item.type === 'WEAPON') {
      const modStr = diceMod > 0 ? `+${diceMod}` : '';
      const diceStr = `${diceCount}${diceFace}${modStr}`;
      if (item.damageDice !== diceStr) {
        setItem(prev => ({ ...prev, damageDice: diceStr }));
      }
    }
  }, [diceCount, diceFace, diceMod, item.type]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = reader.result as string;
        setPreviewImage(result);
        setItem(prev => ({ ...prev, icon: result }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleLoreImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = reader.result as string;
        setItem(prev => ({ ...prev, loreImage: result }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSave = () => {
    if (!item.id.trim() || !item.name.trim()) {
      showToast('Both ID and Name are required.');
      return;
    }

    const cleanItem: ItemDefinition = {
      ...item,
      id: item.id.trim(),
      name: item.name.trim(),
      spawnable: item.craftableOnly ? false : item.spawnable !== false,
      craftableOnly: Boolean(item.craftableOnly)
    };
    if (!cleanItem.spawnable) {
      delete cleanItem.spawnChance;
    }
    if (Object.keys(cleanItem.bonuses || {}).length === 0) delete cleanItem.bonuses;
    if (Object.keys(cleanItem.effect || {}).length === 0) delete cleanItem.effect;
    if (!cleanItem.buff?.attribute && !cleanItem.buff?.specialEffect) delete cleanItem.buff;
    if (['WEAPON', 'ARMOR', 'ACCESSORY'].includes(cleanItem.type)) cleanItem.stackable = false;

    modService.upsertItem(cleanItem);
    actions.reloadMods();
    loadData(cleanItem.id);
    showToast(`Saved item "${cleanItem.name}" (${cleanItem.id})`);
  };

  const handleDelete = (idToDelete: string) => {
    const removedName = itemsMap[idToDelete]?.name || idToDelete;
    modService.deleteItem(idToDelete);
    actions.reloadMods();
    loadData(null);
    showToast(`Removed item "${removedName}"`);
  };

  const handleCreateNew = () => {
    const blank = createBlankItem();
    setSelectedId(blank.id);
    syncItemIntoForm(blank);
    showToast('Creating new item — configure stats and click Save Item.');
  };

  const updateBonus = (stat: string, val: number) => {
    const newBonuses = { ...item.bonuses };
    if (val === 0) {
      // @ts-ignore
      delete newBonuses[stat];
    } else {
      // @ts-ignore
      newBonuses[stat] = val;
    }
    setItem({ ...item, bonuses: newBonuses });
  };

  const filteredItems = useMemo(() => {
    return (Object.values(itemsMap) as ItemDefinition[])
      .filter(i => (typeFilter === 'ALL' ? true : i.type === typeFilter))
      .filter(i => {
        if (spawnFilter === 'ALL') return true;
        const spawnable = isItemSpawnableInNpcInventory(i);
        if (spawnFilter === 'SPAWNABLE') return spawnable;
        if (spawnFilter === 'CRAFTABLE_ONLY') return Boolean(i.craftableOnly);
        if (spawnFilter === 'NOT_SPAWNABLE') return !spawnable && !i.craftableOnly;
        return true;
      })
      .filter(
        i =>
          i.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          i.id.toLowerCase().includes(searchTerm.toLowerCase())
      );
  }, [itemsMap, typeFilter, spawnFilter, searchTerm]);

  const isGear = ['WEAPON', 'ARMOR', 'ACCESSORY'].includes(item.type);
  const isWeapon = item.type === 'WEAPON';
  const isConsumable = item.type === 'CONSUMABLE';
  const isLore = item.type === 'LORE';
  const isSpawnableActive = item.spawnable !== false && !item.craftableOnly;
  const effectiveSpawnChance = isSpawnableActive
    ? typeof item.spawnChance === 'number'
      ? item.spawnChance
      : RARITY_SPAWN_WEIGHTS[item.rarity] ?? 25
    : 0;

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
            <Package size={18} /> Item Forge & Manager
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
            className="bg-stone-800 hover:bg-stone-700 text-amber-400 border border-amber-700/50 px-3 py-1.5 rounded-lg flex items-center gap-1.5 font-bold text-xs uppercase tracking-wider"
          >
            <Plus size={15} /> New Item
          </button>
          {itemsMap[item.id] && (
            <button
              type="button"
              onClick={() => handleDelete(item.id)}
              className="bg-red-950/70 hover:bg-red-900 text-red-300 border border-red-800/70 px-3 py-1.5 rounded-lg flex items-center gap-1.5 font-bold text-xs uppercase tracking-wider"
            >
              <Trash2 size={15} /> Remove
            </button>
          )}
          <button
            type="button"
            onClick={handleSave}
            className="bg-emerald-700 hover:bg-emerald-600 text-white px-4 py-1.5 rounded-lg flex items-center gap-1.5 font-bold text-xs uppercase tracking-wider shadow-lg transition-all"
          >
            <Save size={15} /> Save Item
          </button>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        {/* LEFT SIDEBAR: EXISTING ITEMS */}
        <div className="w-64 md:w-72 bg-stone-900 border-r border-stone-800 flex flex-col shrink-0 overflow-hidden">
          <div className="p-3 border-b border-stone-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                Existing Items ({filteredItems.length})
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
                placeholder="Search items..."
                className="w-full bg-stone-950 border border-stone-800 rounded-lg pl-7 pr-2 py-1.5 text-xs text-white outline-none focus:border-rpg-gold"
              />
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <select
                value={typeFilter}
                onChange={e => setTypeFilter(e.target.value)}
                className="w-full bg-stone-950 border border-stone-800 rounded-lg px-2 py-1 text-[11px] text-stone-300"
              >
                <option value="ALL">All Types</option>
                {ITEM_TYPES.map(t => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <select
                value={spawnFilter}
                onChange={e => setSpawnFilter(e.target.value as any)}
                data-testid="item-spawn-filter"
                className="w-full bg-stone-950 border border-stone-800 rounded-lg px-2 py-1 text-[11px] text-stone-300"
              >
                <option value="ALL">All Spawn Rules</option>
                <option value="SPAWNABLE">Spawnable Only</option>
                <option value="CRAFTABLE_ONLY">Craftable Only</option>
                <option value="NOT_SPAWNABLE">Not Spawnable</option>
              </select>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {filteredItems.map(entry => {
              const isSelected = selectedId === entry.id || item.id === entry.id;
              const entrySpawnable = isItemSpawnableInNpcInventory(entry);
              const entryChance = getItemSpawnChance(entry);
              return (
                <div
                  key={entry.id}
                  onClick={() => {
                    setSelectedId(entry.id);
                    syncItemIntoForm(entry);
                  }}
                  className={`group flex items-center justify-between p-2.5 rounded-lg cursor-pointer transition-all border ${
                    isSelected
                      ? 'bg-stone-800 border-rpg-gold/60 text-white shadow'
                      : 'border-transparent text-stone-400 hover:bg-stone-800/50 hover:text-stone-200'
                  }`}
                >
                  <div className="min-w-0 flex-1 pr-2">
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="text-xs font-bold truncate">{entry.name}</div>
                      {entry.craftableOnly ? (
                        <span className="shrink-0 text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-950/90 text-amber-300 border border-amber-700/60">
                          Craft Only
                        </span>
                      ) : entrySpawnable ? (
                        <span className="shrink-0 text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-emerald-950/80 text-emerald-300 border border-emerald-700/50">
                          Spawn {entryChance}%
                        </span>
                      ) : (
                        <span className="shrink-0 text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-stone-800 text-stone-400 border border-stone-700">
                          No Spawn
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-stone-500 flex items-center gap-1.5 mt-0.5">
                      <span className="uppercase">{entry.type}</span>
                      <span>•</span>
                      <span className="capitalize text-stone-400">{entry.rarity}</span>
                      <span>•</span>
                      <span className="text-amber-400 font-mono">{entry.value}g</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={e => {
                      e.stopPropagation();
                      handleDelete(entry.id);
                    }}
                    className="opacity-70 group-hover:opacity-100 p-1 text-stone-500 hover:text-red-400 shrink-0"
                    title="Delete item"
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
          {/* SECTION 1: BASICS */}
          <div className="grid grid-cols-1 md:grid-cols-[150px_1fr] gap-6 bg-stone-900/60 p-4 md:p-6 rounded-xl border border-stone-800">
            <div className="flex flex-col gap-2">
              <label className="text-xs font-bold text-stone-500 uppercase">Icon</label>
              <div className="relative w-32 h-32 bg-stone-950 border-2 border-dashed border-stone-700 rounded-xl flex flex-col items-center justify-center overflow-hidden hover:border-rpg-gold transition-colors group cursor-pointer">
                {previewImage ? (
                  <img src={previewImage} className="w-full h-full object-cover" alt="Preview" />
                ) : (
                  <div className="text-stone-600 group-hover:text-rpg-gold flex flex-col items-center">
                    <Upload size={24} className="mb-1" />
                    <span className="text-[10px] uppercase font-bold">Upload</span>
                  </div>
                )}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="absolute inset-0 opacity-0 cursor-pointer"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 content-start">
              <div className="col-span-2">
                <label className="block text-xs font-bold text-stone-500 uppercase mb-1">ID</label>
                <input
                  type="text"
                  value={item.id}
                  onChange={e => setItem({ ...item, id: e.target.value })}
                  className="w-full bg-stone-950 border border-stone-700 rounded p-2 text-sm font-mono text-white"
                  placeholder="item_rusty_sword"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-bold text-stone-500 uppercase mb-1">
                  Name
                </label>
                <input
                  type="text"
                  value={item.name}
                  onChange={e => setItem({ ...item, name: e.target.value })}
                  className="w-full bg-stone-950 border border-stone-700 rounded p-2 text-sm font-bold text-white"
                  placeholder="Rusty Sword"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-500 uppercase mb-1">
                  Type
                </label>
                <select
                  data-testid="item-editor-type-select"
                  value={item.type}
                  onChange={e => {
                    const newType = e.target.value as ItemType;
                    setItem({
                      ...item,
                      type: newType,
                      equipSlot: newType === 'WEAPON' ? 'mainHand' : undefined,
                      icon:
                        newType === 'LORE' && item.icon === 'default_item.png'
                          ? 'notebook'
                          : item.icon,
                      loreFont:
                        newType === 'LORE' && !item.loreFont ? 'handwritten' : item.loreFont,
                      loreText:
                        newType === 'LORE' && !item.loreText
                          ? 'Entry I — Record your realm lore, journal notes, or ciphered clues here...'
                          : item.loreText
                    });
                  }}
                  className="w-full bg-stone-950 border border-stone-700 rounded p-2 text-sm text-stone-300"
                >
                  {ITEM_TYPES.map(t => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-500 uppercase mb-1">
                  Rarity
                </label>
                <select
                  value={item.rarity}
                  onChange={e => setItem({ ...item, rarity: e.target.value as ItemRarity })}
                  className="w-full bg-stone-950 border border-stone-700 rounded p-2 text-sm text-stone-300 capitalize"
                >
                  {RARITIES.map(r => (
                    <option key={r} value={r}>
                      {r} ({RARITY_SPAWN_WEIGHTS[r]}% base spawn)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-500 uppercase mb-1">
                  Value (Gold)
                </label>
                <input
                  type="number"
                  value={item.value}
                  onChange={e => setItem({ ...item, value: parseInt(e.target.value) || 0 })}
                  className="w-full bg-stone-950 border border-stone-700 rounded p-2 text-sm text-yellow-500 font-mono"
                />
              </div>
              <div className="flex flex-col justify-center gap-2 pt-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={item.stackable}
                    onChange={e => setItem({ ...item, stackable: e.target.checked })}
                    className="w-4 h-4 bg-stone-900 border-stone-700 rounded"
                  />
                  <span className="text-xs font-bold text-stone-400 uppercase">Stackable</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    data-testid="item-spawnable-checkbox"
                    checked={isSpawnableActive}
                    onChange={e => {
                      const checked = e.target.checked;
                      setItem({
                        ...item,
                        spawnable: checked,
                        craftableOnly: checked ? false : item.craftableOnly
                      });
                    }}
                    className="w-4 h-4 accent-emerald-500 bg-stone-900 border-stone-700 rounded"
                  />
                  <span className="text-xs font-bold text-emerald-400 uppercase">
                    Spawnable in NPCs
                  </span>
                </label>
              </div>

              <div className="col-span-2 md:col-span-4">
                <label className="block text-xs font-bold text-stone-500 uppercase mb-1">
                  Description
                </label>
                <textarea
                  value={item.description}
                  onChange={e => setItem({ ...item, description: e.target.value })}
                  className="w-full bg-stone-950 border border-stone-700 rounded p-2 text-sm text-stone-300 h-20 resize-none"
                />
              </div>
            </div>
          </div>

          {/* SECTION 1.5: NPC INVENTORY SPAWNING, RARITY & ACQUISITION RULES */}
          <div className="bg-stone-900/60 p-4 md:p-6 rounded-xl border border-stone-800 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-800 pb-3">
              <div className="flex items-center gap-2">
                <Dices size={20} className="text-emerald-400" />
                <div>
                  <h3 className="text-emerald-400 font-serif font-bold tracking-wider text-sm md:text-base">
                    NPC Inventory Spawning & Acquisition Mode
                  </h3>
                  <p className="text-[11px] text-stone-400">
                    Control whether this item spawns in NPC/Monster/City inventories by rarity, is craftable-only, or is non-spawnable.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {item.craftableOnly ? (
                  <span className="px-2.5 py-1 rounded-lg bg-amber-950/90 border border-amber-600/60 text-amber-300 text-xs font-bold uppercase tracking-wider">
                    Only Craftable (0% NPC Spawn)
                  </span>
                ) : isSpawnableActive ? (
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-950/90 border border-emerald-600/60 text-emerald-300 text-xs font-bold uppercase tracking-wider">
                    Spawnable • {effectiveSpawnChance}% Roll Weight ({item.rarity})
                  </span>
                ) : (
                  <span className="px-2.5 py-1 rounded-lg bg-stone-800 border border-stone-700 text-stone-300 text-xs font-bold uppercase tracking-wider">
                    Not Spawnable (0% NPC Spawn)
                  </span>
                )}
              </div>
            </div>

            {/* 3-Mode Selector */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <button
                type="button"
                data-testid="acquisition-mode-spawnable"
                onClick={() =>
                  setItem({
                    ...item,
                    spawnable: true,
                    craftableOnly: false
                  })
                }
                className={`p-3.5 rounded-xl border text-left transition-all flex flex-col gap-1.5 ${
                  isSpawnableActive
                    ? 'bg-emerald-950/40 border-emerald-500/80 text-white shadow-md'
                    : 'bg-stone-950/70 border-stone-800 text-stone-400 hover:border-stone-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                    <Dices size={14} /> Spawnable in NPCs
                  </span>
                  <input
                    type="radio"
                    readOnly
                    checked={isSpawnableActive}
                    className="accent-emerald-500"
                  />
                </div>
                <p className="text-[11px] text-stone-400 leading-relaxed">
                  Spawns dynamically in NPC, Monster, and Merchant inventories weighted by item rarity.
                </p>
              </button>

              <button
                type="button"
                data-testid="acquisition-mode-craftable"
                onClick={() =>
                  setItem({
                    ...item,
                    spawnable: false,
                    craftableOnly: true
                  })
                }
                className={`p-3.5 rounded-xl border text-left transition-all flex flex-col gap-1.5 ${
                  item.craftableOnly
                    ? 'bg-amber-950/40 border-amber-500/80 text-white shadow-md'
                    : 'bg-stone-950/70 border-stone-800 text-stone-400 hover:border-stone-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                    <Hammer size={14} /> Only Craftable
                  </span>
                  <input
                    type="radio"
                    readOnly
                    checked={Boolean(item.craftableOnly)}
                    className="accent-amber-500"
                  />
                </div>
                <p className="text-[11px] text-stone-400 leading-relaxed">
                  Never spawns in NPC inventories. Can only be brewed or forged via Alchemy & Crafting recipes.
                </p>
              </button>

              <button
                type="button"
                data-testid="acquisition-mode-nospawn"
                onClick={() =>
                  setItem({
                    ...item,
                    spawnable: false,
                    craftableOnly: false
                  })
                }
                className={`p-3.5 rounded-xl border text-left transition-all flex flex-col gap-1.5 ${
                  !isSpawnableActive && !item.craftableOnly
                    ? 'bg-stone-800/80 border-stone-500 text-white shadow-md'
                    : 'bg-stone-950/70 border-stone-800 text-stone-400 hover:border-stone-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-stone-300 flex items-center gap-1.5">
                    <Lock size={14} /> Not Spawnable
                  </span>
                  <input
                    type="radio"
                    readOnly
                    checked={!isSpawnableActive && !item.craftableOnly}
                    className="accent-stone-400"
                  />
                </div>
                <p className="text-[11px] text-stone-400 leading-relaxed">
                  Excluded from random NPC spawning and market production. Reserved for quests or unique rewards.
                </p>
              </button>
            </div>

            {/* Rarity Spawn Weight & Custom Override Controls */}
            {isSpawnableActive && (
              <div className="bg-stone-950/80 p-4 rounded-xl border border-stone-800 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <label className="block text-xs font-bold text-stone-300 uppercase">
                      Rarity Spawn Tier (Select Rarity to Set Default NPC Spawn Rate)
                    </label>
                    <p className="text-[11px] text-stone-500">
                      Higher rarity items appear less frequently when rolling NPC & monster inventories.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {RARITIES.map(r => {
                    const active = item.rarity === r;
                    const weight = RARITY_SPAWN_WEIGHTS[r];
                    return (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setItem({ ...item, rarity: r })}
                        className={`p-2.5 rounded-lg border text-center transition-all ${
                          active
                            ? `${RARITY_COLOR_CLASSES[r]} ring-1 ring-current shadow`
                            : 'bg-stone-900/60 border-stone-800 text-stone-400 hover:border-stone-700'
                        }`}
                      >
                        <div className="text-xs font-bold capitalize">{r}</div>
                        <div className="text-[11px] font-mono opacity-90">{weight}% Spawn</div>
                      </button>
                    );
                  })}
                </div>

                <div className="pt-2 border-t border-stone-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={typeof item.spawnChance === 'number'}
                      onChange={e => {
                        if (e.target.checked) {
                          setItem({
                            ...item,
                            spawnChance: RARITY_SPAWN_WEIGHTS[item.rarity] ?? 25
                          });
                        } else {
                          const next = { ...item };
                          delete next.spawnChance;
                          setItem(next);
                        }
                      }}
                      className="w-4 h-4 accent-emerald-500 rounded"
                    />
                    <span className="text-xs font-bold text-stone-300 uppercase">
                      Override Rarity with Custom Spawn Chance (%)
                    </span>
                  </label>

                  {typeof item.spawnChance === 'number' && (
                    <div className="flex items-center gap-3">
                      <input
                        type="range"
                        min={1}
                        max={100}
                        value={item.spawnChance}
                        onChange={e =>
                          setItem({
                            ...item,
                            spawnChance: Math.max(1, Math.min(100, parseInt(e.target.value) || 1))
                          })
                        }
                        className="w-36 accent-emerald-500"
                      />
                      <div className="flex items-center gap-1 bg-stone-900 border border-stone-700 rounded px-2 py-1">
                        <input
                          type="number"
                          min={1}
                          max={100}
                          value={item.spawnChance}
                          onChange={e =>
                            setItem({
                              ...item,
                              spawnChance: Math.max(1, Math.min(100, parseInt(e.target.value) || 1))
                            })
                          }
                          className="w-12 bg-transparent text-right font-mono text-xs font-bold text-emerald-400 outline-none"
                        />
                        <span className="text-xs text-stone-400 font-mono">%</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* SECTION 2: GEAR STATS */}
          {isGear && (
            <div className="bg-stone-900/60 p-6 rounded-xl border border-stone-800">
              <div className="flex items-center gap-2 mb-6 border-b border-stone-800 pb-2">
                <Shield size={20} className="text-rpg-gold" />
                <h3 className="text-rpg-gold font-serif font-bold tracking-wider">
                  Equipment Stats
                </h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-[250px_1fr] gap-8">
                <div className="flex flex-col items-center border-r border-stone-800 pr-4">
                  <SlotPaperDoll
                    itemType={item.type}
                    selectedSlot={item.equipSlot}
                    onSelect={slot => setItem({ ...item, equipSlot: slot })}
                  />

                  {isWeapon && (
                    <label className="flex items-center gap-2 mt-4 cursor-pointer p-2 rounded bg-red-900/20 border border-red-900/50">
                      <input
                        type="checkbox"
                        checked={item.isTwoHanded || false}
                        onChange={e => setItem({ ...item, isTwoHanded: e.target.checked })}
                        className="w-4 h-4 bg-stone-950 border-stone-700"
                      />
                      <span className="text-xs font-bold text-red-400 uppercase flex items-center gap-1">
                        <Ban size={12} /> Two-Handed
                      </span>
                    </label>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-500 uppercase mb-4 text-center">
                    Passive Bonuses
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                    <StatStepper
                      label="STR"
                      value={item.bonuses?.str || 0}
                      onChange={v => updateBonus('str', v)}
                      min={-5}
                      max={10}
                    />
                    <StatStepper
                      label="DEX"
                      value={item.bonuses?.dex || 0}
                      onChange={v => updateBonus('dex', v)}
                      min={-5}
                      max={10}
                    />
                    <StatStepper
                      label="INT"
                      value={item.bonuses?.int || 0}
                      onChange={v => updateBonus('int', v)}
                      min={-5}
                      max={10}
                    />
                    <StatStepper
                      label="AC"
                      value={item.bonuses?.ac || 0}
                      onChange={v => updateBonus('ac', v)}
                      min={-5}
                      max={10}
                    />
                    <StatStepper
                      label="HP"
                      value={item.bonuses?.maxHp || 0}
                      onChange={v => updateBonus('maxHp', v)}
                      min={-50}
                      max={100}
                    />
                    <StatStepper
                      label="FLAT DMG"
                      value={item.bonuses?.damage || 0}
                      onChange={v => updateBonus('damage', v)}
                      min={0}
                      max={10}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 3: WEAPON DETAILS */}
          {isWeapon && (
            <div className="bg-stone-900/60 p-6 rounded-xl border border-stone-800">
              <div className="flex items-center gap-2 mb-6 border-b border-stone-800 pb-2">
                <Swords size={20} className="text-red-400" />
                <h3 className="text-red-400 font-serif font-bold tracking-wider">
                  Weapon Properties
                </h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <Dices size={14} className="text-stone-500" />
                    <label className="block text-xs font-bold text-stone-500 uppercase">
                      Damage Dice
                    </label>
                  </div>
                  <div className="flex items-center gap-2 bg-stone-950 border border-stone-700 rounded p-2">
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={diceCount}
                      onChange={e => setDiceCount(Math.max(1, parseInt(e.target.value) || 1))}
                      className="w-12 bg-transparent text-center font-bold text-white outline-none border-r border-stone-700 pr-2"
                    />
                    <select
                      value={diceFace}
                      onChange={e => setDiceFace(e.target.value)}
                      className="bg-transparent text-stone-300 font-bold outline-none text-center"
                    >
                      {DIE_TYPES.map(d => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                    <span className="text-stone-500 font-bold">+</span>
                    <input
                      type="number"
                      value={diceMod}
                      onChange={e => setDiceMod(parseInt(e.target.value) || 0)}
                      className="w-12 bg-transparent text-center font-bold text-blue-300 outline-none border-l border-stone-700 pl-2"
                    />
                  </div>
                  <div className="text-center text-[10px] text-stone-500 mt-1 uppercase tracking-wider font-mono">
                    Formula: {item.damageDice}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-500 uppercase mb-1">
                    Damage Type
                  </label>
                  <select
                    value={item.damageType || 'slashing'}
                    onChange={e => setItem({ ...item, damageType: e.target.value as DamageType })}
                    className="w-full bg-stone-950 border border-stone-700 rounded p-2.5 text-sm capitalize text-stone-300"
                  >
                    {DAMAGE_TYPES.map(d => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-500 uppercase mb-1">
                    Scaling Attribute
                  </label>
                  <select
                    value={item.attackAttribute || 'str'}
                    onChange={e =>
                      setItem({
                        ...item,
                        attackAttribute: e.target.value as Attribute,
                        damageAttribute: e.target.value as Attribute
                      })
                    }
                    className="w-full bg-stone-950 border border-stone-700 rounded p-2.5 text-sm uppercase text-stone-300"
                  >
                    {ATTRIBUTES.map(a => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 4: CONSUMABLE EFFECTS */}
          {isConsumable && (
            <div className="bg-stone-900/60 p-6 rounded-xl border border-stone-800">
              <div className="flex items-center gap-2 mb-6 border-b border-stone-800 pb-2">
                <Sparkles size={20} className="text-blue-400" />
                <h3 className="text-blue-400 font-serif font-bold tracking-wider">
                  Consumable Effects
                </h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div>
                  <h4 className="text-xs font-bold text-stone-500 uppercase mb-3">
                    Instant Restore
                  </h4>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] uppercase font-bold text-stone-500 mb-1">
                        Heal HP
                      </label>
                      <input
                        type="number"
                        value={item.effect?.hp || 0}
                        onChange={e =>
                          setItem({
                            ...item,
                            effect: { ...item.effect, hp: parseInt(e.target.value) || 0 }
                          })
                        }
                        className="w-full bg-stone-950 border border-stone-700 rounded p-2 text-green-400 font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase font-bold text-stone-500 mb-1">
                        Restore Mana
                      </label>
                      <input
                        type="number"
                        value={item.effect?.mana || 0}
                        onChange={e =>
                          setItem({
                            ...item,
                            effect: { ...item.effect, mana: parseInt(e.target.value) || 0 }
                          })
                        }
                        className="w-full bg-stone-950 border border-stone-700 rounded p-2 text-blue-400 font-bold"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-bold text-stone-500 uppercase mb-3">
                    Temporary Buff
                  </h4>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[9px] uppercase font-bold text-stone-500 mb-1">
                        Stat
                      </label>
                      <select
                        value={item.buff?.attribute || ''}
                        onChange={e =>
                          setItem({
                            ...item,
                            buff: {
                              ...item.buff,
                              attribute: e.target.value as any,
                              duration: item.buff?.duration || 3
                            }
                          })
                        }
                        className="w-full bg-stone-950 border border-stone-700 rounded p-2 text-xs uppercase text-stone-300"
                      >
                        <option value="">None</option>
                        {ATTRIBUTES.map(a => (
                          <option key={a} value={a}>
                            {a}
                          </option>
                        ))}
                        <option value="ac">AC</option>
                        <option value="maxHp">Max HP</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[9px] uppercase font-bold text-stone-500 mb-1">
                        Amount
                      </label>
                      <input
                        type="number"
                        value={item.buff?.amount || 0}
                        onChange={e =>
                          setItem({
                            ...item,
                            buff: { ...item.buff, amount: parseInt(e.target.value) || 0 }
                          })
                        }
                        className="w-full bg-stone-950 border border-stone-700 rounded p-2 text-xs font-bold text-white text-center"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] uppercase font-bold text-stone-500 mb-1">
                        Turns
                      </label>
                      <input
                        type="number"
                        value={item.buff?.duration || 3}
                        onChange={e =>
                          setItem({
                            ...item,
                            buff: { ...item.buff, duration: parseInt(e.target.value) || 1 }
                          })
                        }
                        className="w-full bg-stone-950 border border-stone-700 rounded p-2 text-xs text-center"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 5: LORE / NOTEBOOK CONTENT & DRAWING */}
          {isLore && (
            <div
              data-testid="item-editor-lore-section"
              className="bg-stone-900/60 p-6 rounded-xl border border-amber-700/40 space-y-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-800 pb-3">
                <div className="flex items-center gap-2.5">
                  <BookOpen size={20} className="text-rpg-gold" />
                  <div>
                    <h3 className="text-rpg-gold font-serif font-bold tracking-wider text-sm md:text-base">
                      Lore & Notebook Module Designer
                    </h3>
                    <p className="text-[11px] text-stone-400">
                      Attach a drawing or photo, choose a display font, and write scrollable lore text that opens when clicked in-game.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="item-editor-open-lore-modal-btn"
                  onClick={() => setIsLoreModalPreviewOpen(true)}
                  className="px-3.5 py-1.5 rounded-lg bg-[#d9b664] hover:bg-[#e5c67a] text-[#0b0d0e] text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
                >
                  <BookOpen size={14} /> Test Reader Module
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Left Column: Font Selector + Drawing Attachment + Text Editor */}
                <div className="space-y-5">
                  {/* Font Selector */}
                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-bold text-stone-300 uppercase mb-2">
                      <TypeIcon size={14} className="text-rpg-gold" /> Lore Typography Font
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {(['handwritten', 'serif', 'runic', 'mono'] as LoreFont[]).map((fontKey) => {
                        const meta = LORE_FONT_META[fontKey];
                        const active = (item.loreFont || 'serif') === fontKey;
                        return (
                          <button
                            key={fontKey}
                            type="button"
                            data-testid={`lore-font-${fontKey}`}
                            onClick={() => setItem({ ...item, loreFont: fontKey })}
                            className={`p-2.5 rounded-lg border text-left transition-all cursor-pointer ${
                              active
                                ? 'bg-amber-950/50 border-rpg-gold text-white shadow'
                                : 'bg-stone-950 border-stone-800 text-stone-400 hover:border-stone-700'
                            }`}
                          >
                            <div className="text-xs font-bold text-rpg-gold">{meta.label}</div>
                            <div className="text-[10px] text-stone-400 mt-0.5">{meta.badge}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Attached Photo / Drawing */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <label className="flex items-center gap-1.5 text-xs font-bold text-stone-300 uppercase">
                        <ImageIcon size={14} className="text-rpg-gold" /> Attached Drawing / Photo
                      </label>
                      {item.loreImage && (
                        <button
                          type="button"
                          onClick={() => setItem({ ...item, loreImage: undefined })}
                          className="text-[11px] text-rose-400 hover:underline font-medium"
                        >
                          Remove Drawing
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <label className="px-3 py-2 rounded-lg bg-stone-950 hover:bg-stone-800 border border-stone-700 text-xs font-bold text-stone-200 flex items-center gap-1.5 cursor-pointer transition-colors">
                        <Upload size={14} className="text-rpg-gold" /> Upload Photo / Drawing
                        <input
                          type="file"
                          data-testid="item-editor-lore-image-upload"
                          accept="image/*"
                          onChange={handleLoreImageUpload}
                          className="hidden"
                        />
                      </label>

                      <select
                        data-testid="item-editor-lore-preset-select"
                        value={
                          assetService.getPresetLoreDrawings().some((p) => p.id === item.loreImage)
                            ? item.loreImage
                            : ''
                        }
                        onChange={(e) =>
                          setItem({
                            ...item,
                            loreImage: e.target.value || undefined,
                          })
                        }
                        className="bg-stone-950 border border-stone-700 rounded-lg px-2.5 py-2 text-xs text-stone-300"
                      >
                        <option value="">Or pick preset illustration...</option>
                        {assetService.getPresetLoreDrawings().map((preset) => (
                          <option key={preset.id} value={preset.id}>
                            {preset.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Long-Form Lore Text Input */}
                  <div>
                    <label className="block text-xs font-bold text-stone-300 uppercase mb-1.5">
                      Notebook / Lore Text Content
                    </label>
                    <textarea
                      data-testid="item-editor-lore-text"
                      value={item.loreText || ''}
                      onChange={(e) => setItem({ ...item, loreText: e.target.value })}
                      placeholder="Write the journal pages, historical chronicle, or secret notes..."
                      className="w-full bg-stone-950 border border-stone-700 rounded-xl p-3 text-sm text-stone-200 h-48 resize-y leading-relaxed"
                    />
                  </div>
                </div>

                {/* Right Column: Live Scrollable In-Game Module Preview */}
                <div className="flex flex-col">
                  <label className="block text-xs font-bold text-stone-400 uppercase mb-2">
                    Live In-Game Reader Preview (Scrollable)
                  </label>
                  <div
                    data-testid="item-editor-lore-preview"
                    className="flex-1 rounded-2xl border border-[#d9b664]/35 bg-[#141210] overflow-hidden flex flex-col max-h-[380px]"
                  >
                    <div className="px-4 py-3 border-b border-[#d9b664]/20 bg-[#1c1813] flex items-center justify-between shrink-0">
                      <span className="font-serif font-bold text-sm text-[#f3efe7] truncate">
                        {item.name || 'Untitled Notebook'}
                      </span>
                      <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-[#d9b664]/15 text-[#d9b664]">
                        {LORE_FONT_META[item.loreFont || 'serif'].label}
                      </span>
                    </div>
                    <div className="p-4 overflow-y-auto space-y-4 flex-1">
                      {assetService.getLoreImageUrl(item.loreImage) && (
                        <div className="rounded-lg overflow-hidden border border-[#d9b664]/25 bg-[#0b0d0e]">
                          <img
                            src={assetService.getLoreImageUrl(item.loreImage)!}
                            alt="Lore preview"
                            className="w-full max-h-40 object-contain"
                          />
                        </div>
                      )}
                      <div
                        data-testid="item-editor-lore-preview-text"
                        data-lore-font={item.loreFont || 'serif'}
                        className={`p-3.5 rounded-xl bg-[#1a1510]/90 border border-[#d9b664]/15 whitespace-pre-line ${
                          LORE_FONT_META[item.loreFont || 'serif'].className
                        }`}
                      >
                        {item.loreText || item.description || 'No lore text entered yet.'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <LoreModal
        item={isLoreModalPreviewOpen ? item : null}
        onClose={() => setIsLoreModalPreviewOpen(false)}
      />
    </div>
  );
};
