import React, { useEffect, useMemo, useState } from 'react';
import { Agent, Attribute, EquipmentSlot, ItemDefinition, Spell } from '../types';
import { ITEM_DEFINITIONS } from '../static/itemData';
import { ABILITIES } from '../static/abilityData';
import { assetService } from '../services/assetService';
import { audioService } from '../services/audioService';
import { modService } from '../services/modService';
import { spellService } from '../services/spellService';
import {
  calculateDerivedSummary,
  getStatUpgradePreview,
  STAT_ROLE_SUMMARIES,
} from '../services/statRules';
import { splitPortraitIndicators } from '../services/statusEffectService';
import { CharacterHubTab } from '../services/hubNavigationService';
import {
  buildEquipmentComparison,
  buildGroupedInventoryTiles,
  formatItemStatLines,
  InventoryCategoryFilter,
  InventoryTileEntry,
  isLoreItemDefinition,
  SLOT_LABELS,
} from '../services/inventoryGridService';
import { LoreModal } from './LoreModal';
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Backpack,
  BookOpen,
  CircleDot,
  Coins,
  Crown,
  Footprints,
  Gem,
  Heart,
  Plus,
  Shield,
  Shirt,
  Sparkles,
  Sword,
  User,
  X,
  Zap,
} from 'lucide-react';

interface CharacterHubModalProps {
  isOpen: boolean;
  activeTab: CharacterHubTab;
  onTabChange: (tab: CharacterHubTab) => void;
  onClose: () => void;
  agent: Agent;
  onEquip?: (itemId: string, slot?: EquipmentSlot) => void;
  onUnequip?: (slot: EquipmentSlot) => void;
  onUse?: (itemId: string) => void;
  onUpgradeStat?: (attribute: Attribute) => void;
  onQuickEquipBest?: () => { upgradedCount: number; names: string[] };
  onCastSpell?: (spell: Spell) => void;
}

const EQUIP_SLOTS: Array<{ slot: EquipmentSlot; label: string; icon: any }> = [
  { slot: 'head', label: 'Head', icon: Crown },
  { slot: 'body', label: 'Armor', icon: Shirt },
  { slot: 'mainHand', label: 'Main Hand', icon: Sword },
  { slot: 'offHand', label: 'Off Hand', icon: Shield },
  { slot: 'legs', label: 'Legs', icon: Footprints },
  { slot: 'amulet', label: 'Amulet', icon: Gem },
  { slot: 'ring', label: 'Ring', icon: CircleDot },
];

const ATTRIBUTES: Array<{ key: Attribute; short: string; name: string }> = [
  { key: 'str', short: 'STR', name: 'Strength' },
  { key: 'dex', short: 'DEX', name: 'Dexterity' },
  { key: 'con', short: 'CON', name: 'Constitution' },
  { key: 'int', short: 'INT', name: 'Intelligence' },
  { key: 'wis', short: 'WIS', name: 'Wisdom' },
  { key: 'cha', short: 'CHA', name: 'Charisma' },
];

const RARITY_COLOR: Record<string, string> = {
  common: 'text-[#d9cbb3]',
  uncommon: 'text-[#6ec08c]',
  rare: 'text-[#7bb0f2]',
  epic: 'text-[#c09cf5]',
  legendary: 'text-[#dfb563]',
};

const RARITY_TILE_BORDER: Record<string, string> = {
  common: 'border-[#e8ce9e]/16 hover:border-[#e8ce9e]/38',
  uncommon: 'border-[#59a976]/35 hover:border-[#59a976]/70',
  rare: 'border-[#6c9be8]/40 hover:border-[#6c9be8]/75',
  epic: 'border-[#b489eb]/45 hover:border-[#b489eb]/80',
  legendary: 'border-[#dfb563]/55 hover:border-[#ecc981]',
};

export const CharacterHubModal: React.FC<CharacterHubModalProps> = ({
  isOpen,
  activeTab,
  onTabChange,
  onClose,
  agent,
  onEquip,
  onUnequip,
  onUse,
  onUpgradeStat,
  onQuickEquipBest,
  onCastSpell,
}) => {
  const [invFilter, setInvFilter] = useState<InventoryCategoryFilter>('ALL');
  const [selectedTileKey, setSelectedTileKey] = useState<string | null>(null);
  const [readingLoreItem, setReadingLoreItem] = useState<ItemDefinition | null>(null);
  const [quickEquipNote, setQuickEquipNote] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (readingLoreItem) {
          e.preventDefault();
          setReadingLoreItem(null);
          return;
        }
        e.preventDefault();
        audioService.playUiSound('click');
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose, readingLoreItem]);

  const allItemsMap = useMemo(() => {
    try {
      return modService.getMergedItems();
    } catch {
      return ITEM_DEFINITIONS;
    }
  }, [isOpen]);

  const groupedTiles = useMemo(
    () => buildGroupedInventoryTiles(agent, allItemsMap, invFilter),
    [agent, allItemsMap, invFilter]
  );

  const flatTiles = useMemo<InventoryTileEntry[]>(
    () => groupedTiles.flatMap((g) => g.items),
    [groupedTiles]
  );

  useEffect(() => {
    if (activeTab !== 'inventory') return;
    if (selectedTileKey && flatTiles.some((t) => t.key === selectedTileKey)) {
      return;
    }
    setSelectedTileKey(flatTiles[0]?.key || null);
  }, [activeTab, flatTiles, selectedTileKey]);

  const selectedEntry = useMemo(
    () => flatTiles.find((t) => t.key === selectedTileKey) || flatTiles[0] || null,
    [flatTiles, selectedTileKey]
  );

  const selectedComparison = useMemo(() => {
    if (!selectedEntry || selectedEntry.isEquipped) return null;
    return buildEquipmentComparison(selectedEntry.def, agent.equipment, allItemsMap);
  }, [selectedEntry, agent.equipment, allItemsMap]);

  if (!isOpen) return null;

  const { stats } = agent;
  const unspentPoints = stats.unspentStatPoints || 0;
  const derived = calculateDerivedSummary(stats);
  const { all: activeConditions } = splitPortraitIndicators(agent);
  const bagCount = (agent.inventory || []).reduce((sum, it) => sum + (it.quantity || 0), 0);

  const handleQuickEquip = () => {
    if (!onQuickEquipBest) return;
    audioService.playUiSound('click');
    const res = onQuickEquipBest();
    setQuickEquipNote(
      res.upgradedCount > 0
        ? `Equipped ${res.names.join(', ')}.`
        : 'Best available gear is already equipped.'
    );
    setTimeout(() => setQuickEquipNote(null), 3000);
  };

  const selectedDef = selectedEntry?.def || null;

  return (
    <div className="fixed inset-0 z-[150] bg-black/80 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-4 select-none">
      <div
        data-testid="character-hub-modal"
        className="w-full max-w-5xl h-[86vh] bg-[#1b1612] border border-[#e8ce9e]/18 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-[#e8ce9e]/12 bg-[#241d17] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={assetService.getAvatarUrl(agent.icon)}
              alt={agent.name}
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-xl object-cover object-top border border-[#e8ce9e]/20 bg-[#120f0c] shrink-0"
            />
            <div className="min-w-0">
              <h2 className="text-base font-serif font-semibold text-[#f4ead5] tracking-tight truncate">
                {agent.name}
              </h2>
              <p className="text-[11px] text-[#b6a68d] font-mono tabular-nums truncate">
                Lv.{agent.level} {stats.class} · AC {stats.ac} · {agent.gold}g
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* 3 Unified Character Tabs */}
            <div className="flex items-center rounded-lg bg-[#120f0c] border border-[#e8ce9e]/14 p-0.5 text-xs">
              <button
                type="button"
                data-testid="char-tab-stats"
                onClick={() => {
                  audioService.playUiSound('click');
                  onTabChange('stats');
                }}
                className={`px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                  activeTab === 'stats'
                    ? 'bg-[#dfb563] text-[#120f0c]'
                    : 'text-[#b6a68d] hover:text-[#f4ead5]'
                }`}
              >
                <User size={13} />
                <span>Stats &amp; Gear</span>
              </button>
              <button
                type="button"
                data-testid="char-tab-inventory"
                onClick={() => {
                  audioService.playUiSound('click');
                  onTabChange('inventory');
                }}
                className={`px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                  activeTab === 'inventory'
                    ? 'bg-[#dfb563] text-[#120f0c]'
                    : 'text-[#b6a68d] hover:text-[#f4ead5]'
                }`}
              >
                <Backpack size={13} />
                <span>Inventory ({bagCount})</span>
              </button>
              <button
                type="button"
                data-testid="char-tab-magic"
                onClick={() => {
                  audioService.playUiSound('click');
                  onTabChange('magic');
                }}
                className={`px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                  activeTab === 'magic'
                    ? 'bg-[#dfb563] text-[#120f0c]'
                    : 'text-[#b6a68d] hover:text-[#f4ead5]'
                }`}
              >
                <BookOpen size={13} />
                <span>Grimoire</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                audioService.playUiSound('click');
                onClose();
              }}
              aria-label="Close Character Sheet"
              className="p-1.5 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/14 text-[#b6a68d] hover:text-[#f4ead5] transition-colors cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Body */}
        {activeTab === 'stats' && (
          <div className="flex-1 min-h-0 overflow-y-auto bg-[#120f0c] p-4 sm:p-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Column: Vitals + Equipment Loadout */}
              <div className="lg:col-span-5 space-y-5">
                {/* Vitals */}
                <section className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-[#dfb563]">Vitals &amp; Combat</h3>
                    <span className="text-[11px] font-mono tabular-nums text-[#b6a68d]">
                      XP {stats.xp}/{stats.maxXp} · Power {agent.power}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {[
                      {
                        label: 'Health',
                        val: stats.hp,
                        max: stats.maxHp,
                        color: 'bg-[#cf564e]',
                        icon: Heart,
                        iconColor: 'text-[#cf564e]',
                      },
                      {
                        label: 'Mana',
                        val: stats.mana,
                        max: stats.maxMana,
                        color: 'bg-[#6c9be8]',
                        icon: Zap,
                        iconColor: 'text-[#6c9be8]',
                      },
                      {
                        label: 'Stamina',
                        val: stats.stamina,
                        max: stats.maxStamina,
                        color: 'bg-[#dfb563]',
                        icon: Activity,
                        iconColor: 'text-[#dfb563]',
                      },
                    ].map(({ label, val, max, color, icon: Icon, iconColor }) => (
                      <div
                        key={label}
                        className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-[#1b1612] border border-[#e8ce9e]/12"
                      >
                        <Icon size={14} className={`${iconColor} shrink-0`} />
                        <div className="flex-1 min-w-0">
                          <div className="flex justify-between text-xs mb-1">
                            <span className="text-[#b6a68d]">{label}</span>
                            <span className="font-mono tabular-nums text-[#f4ead5]">
                              {val} / {max}
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-[#120f0c] overflow-hidden">
                            <div
                              className={`h-full rounded-full ${color} transition-all duration-200`}
                              style={{ width: `${Math.min(100, (val / Math.max(1, max)) * 100)}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-1 text-center font-mono tabular-nums">
                    <div className="py-2 px-2 rounded-xl bg-[#1b1612] border border-[#e8ce9e]/10">
                      <div className="text-[10px] text-[#b6a68d]">Armor</div>
                      <div className="text-sm font-semibold text-[#f4ead5]">AC {stats.ac}</div>
                    </div>
                    <div className="py-2 px-2 rounded-xl bg-[#1b1612] border border-[#e8ce9e]/10">
                      <div className="text-[10px] text-[#b6a68d]">Crit Chance</div>
                      <div className="text-sm font-semibold text-[#dfb563]">
                        {derived.critChancePct}%
                      </div>
                    </div>
                    <div className="py-2 px-2 rounded-xl bg-[#1b1612] border border-[#e8ce9e]/10">
                      <div className="text-[10px] text-[#b6a68d]">Gold</div>
                      <div className="text-sm font-semibold text-[#dfb563]">{agent.gold}g</div>
                    </div>
                  </div>
                </section>

                {/* Equipped Loadout */}
                <section className="space-y-2.5 pt-2 border-t border-[#e8ce9e]/10">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-[#dfb563]">Equipped Gear</h3>
                    {onQuickEquipBest && (
                      <button
                        type="button"
                        onClick={handleQuickEquip}
                        className="text-[11px] font-medium text-[#dfb563] hover:text-[#ecc981] transition-colors cursor-pointer"
                      >
                        Equip Best
                      </button>
                    )}
                  </div>
                  {quickEquipNote && (
                    <p className="text-xs text-[#59a976]">{quickEquipNote}</p>
                  )}

                  <div className="space-y-1.5">
                    {EQUIP_SLOTS.map(({ slot, label, icon: SlotIcon }) => {
                      const itemId = agent.equipment?.[slot];
                      const itemDef = itemId ? allItemsMap[itemId] : null;
                      return (
                        <div
                          key={slot}
                          className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-[#1b1612] border border-[#e8ce9e]/10"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-8 h-8 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/10 flex items-center justify-center shrink-0 overflow-hidden">
                              {itemDef?.icon ? (
                                <img
                                  src={assetService.getItemUrl(itemDef.icon)}
                                  alt={itemDef.name}
                                  className="w-6 h-6 object-contain"
                                />
                              ) : (
                                <SlotIcon size={14} className="text-[#786a56]" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="text-[11px] text-[#8f806b]">{label}</div>
                              <div
                                className={`text-xs font-medium truncate ${
                                  itemDef ? RARITY_COLOR[itemDef.rarity] || 'text-[#f4ead5]' : 'text-[#6e614e]'
                                }`}
                              >
                                {itemDef ? itemDef.name : 'Empty'}
                              </div>
                            </div>
                          </div>

                          {itemDef && onUnequip && (
                            <button
                              type="button"
                              onClick={() => {
                                audioService.playUiSound('click');
                                onUnequip(slot);
                              }}
                              className="text-[11px] text-[#b6a68d] hover:text-[#f4ead5] px-2 py-1 rounded-md hover:bg-[#241d17] transition-colors cursor-pointer shrink-0"
                            >
                              Unequip
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>

              {/* Right Column: Attributes & Martial Abilities */}
              <div className="lg:col-span-7 space-y-5">
                <section className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-[#dfb563]">Core Attributes</h3>
                    {unspentPoints > 0 && (
                      <span className="text-xs font-mono font-semibold text-[#dfb563] tabular-nums">
                        {unspentPoints} Stat Point{unspentPoints === 1 ? '' : 's'} Available
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {ATTRIBUTES.map(({ key, short, name }) => {
                      const score = stats[key];
                      const mod = Math.floor((score - 10) / 2);
                      const modText = mod >= 0 ? `+${mod}` : `${mod}`;
                      const upgradePreview = unspentPoints > 0 ? getStatUpgradePreview(stats, key) : null;

                      return (
                        <div
                          key={key}
                          className="p-3.5 rounded-xl bg-[#1b1612] border border-[#e8ce9e]/12 flex flex-col justify-between gap-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="text-xs font-medium text-[#f4ead5]">
                                {name}{' '}
                                <span className="font-mono text-[11px] text-[#8f806b]">
                                  {short}
                                </span>
                              </div>
                              <p className="text-[11px] text-[#b6a68d] mt-0.5 leading-snug">
                                {STAT_ROLE_SUMMARIES[key]}
                              </p>
                            </div>
                            <div className="text-right font-mono tabular-nums shrink-0">
                              <div className="text-lg font-semibold text-[#f4ead5] leading-none">
                                {score}
                              </div>
                              <div className="text-[11px] text-[#dfb563] mt-0.5">{modText}</div>
                            </div>
                          </div>

                          {unspentPoints > 0 && onUpgradeStat && (
                            <button
                              type="button"
                              data-testid={`upgrade-stat-${key}`}
                              onClick={() => {
                                audioService.playUiSound('click');
                                onUpgradeStat(key);
                              }}
                              className="w-full py-1.5 px-2.5 rounded-lg bg-[#dfb563] hover:bg-[#ecc981] text-[#120f0c] font-semibold text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer"
                            >
                              <span className="flex items-center gap-1">
                                <Plus size={12} />
                                <span>Raise {short}</span>
                              </span>
                              {upgradePreview && (
                                <span className="text-[10px] font-mono opacity-85 truncate">
                                  {upgradePreview}
                                </span>
                              )}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* Active Status Effects & Known Abilities */}
                <section className="space-y-3 pt-3 border-t border-[#e8ce9e]/10">
                  <h3 className="text-xs font-semibold text-[#dfb563]">
                    Martial Abilities &amp; Conditions
                  </h3>

                  {activeConditions.length > 0 && (
                    <div className="text-xs text-[#d9cbb3] space-y-1">
                      {activeConditions.map((cond) => (
                        <div key={cond.id} className="flex items-center justify-between py-1">
                          <span className="font-medium text-[#f4ead5]">{cond.label}</span>
                          <span className="font-mono text-[11px] text-[#b6a68d] tabular-nums">
                            {cond.statTag ? `${cond.statTag} · ` : ''}
                            {cond.remainingTurns}t remaining
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {(agent.knownAbilities || []).map((abId) => {
                      const ab = ABILITIES[abId];
                      if (!ab) return null;
                      return (
                        <div
                          key={ab.id}
                          className="p-3 rounded-xl bg-[#1b1612] border border-[#e8ce9e]/10"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[#f4ead5]">
                              {ab.name}
                            </span>
                            {ab.costs?.stamina ? (
                              <span className="font-mono text-[10px] text-[#dfb563] tabular-nums">
                                {ab.costs.stamina} ST
                              </span>
                            ) : null}
                          </div>
                          <p className="text-[11px] text-[#b6a68d] mt-1 leading-snug">
                            {ab.description}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'inventory' && (
          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 bg-[#120f0c] overflow-y-auto lg:overflow-hidden">
            {/* Left: Filter Bar + Grouped Tile-by-Tile Inventory Grid */}
            <div className="lg:col-span-7 border-b lg:border-b-0 lg:border-r border-[#e8ce9e]/14 flex flex-col min-h-0">
              <div className="px-4 py-3 border-b border-[#e8ce9e]/12 flex flex-wrap items-center justify-between gap-2 bg-[#1b1612]/70 shrink-0">
                <div className="flex items-center gap-1 flex-wrap">
                  {(
                    [
                      { id: 'ALL', label: 'All' },
                      { id: 'GEAR', label: 'Gear' },
                      { id: 'CONSUMABLES', label: 'Consumables' },
                      { id: 'LORE', label: 'Lore' },
                      { id: 'MATERIALS', label: 'Materials' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      data-testid={`inv-filter-${tab.id.toLowerCase()}`}
                      onClick={() => {
                        audioService.playUiSound('click');
                        setInvFilter(tab.id);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        invFilter === tab.id
                          ? 'bg-[#241d17] text-[#dfb563] border border-[#dfb563]/35'
                          : 'text-[#b6a68d] hover:text-[#f4ead5] border border-transparent'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-3">
                  {onQuickEquipBest && (
                    <button
                      type="button"
                      onClick={handleQuickEquip}
                      className="text-[11px] font-medium text-[#dfb563] hover:text-[#ecc981] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Equip Best
                    </button>
                  )}
                  <span className="text-xs font-mono tabular-nums text-[#dfb563] inline-flex items-center gap-1">
                    <Coins size={12} /> {agent.gold}g
                  </span>
                </div>
              </div>

              {quickEquipNote && (
                <div className="px-4 py-1.5 bg-[#1b1612] border-b border-[#e8ce9e]/10 text-xs text-[#59a976]">
                  {quickEquipNote}
                </div>
              )}

              <div
                data-testid="inventory-tile-grid"
                className="flex-1 overflow-y-auto p-4 space-y-5"
              >
                {groupedTiles.length === 0 ? (
                  <p className="text-xs text-[#8f806b] py-10 text-center">
                    No items in this category.
                  </p>
                ) : (
                  groupedTiles.map((group) => {
                    const groupTotalQty = group.items.reduce((sum, item) => sum + item.quantity, 0);
                    return (
                      <section
                        key={group.id}
                        data-testid={`inv-group-${group.id}`}
                        className="space-y-2.5"
                      >
                        <div className="flex items-center justify-between border-b border-[#e8ce9e]/12 pb-1.5">
                          <h4 className="text-[11px] font-semibold uppercase tracking-widest text-[#dfb563]">
                            {group.label}
                          </h4>
                          <span className="text-[10px] font-mono tabular-nums text-[#8f806b]">
                            {group.items.length} {group.items.length === 1 ? 'type' : 'types'} · {groupTotalQty} total
                          </span>
                        </div>

                        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2.5">
                          {group.items.map((entry) => {
                            const isSel = selectedEntry?.key === entry.key;
                            const tileComparison = !entry.isEquipped && entry.def.equipSlot
                              ? buildEquipmentComparison(entry.def, agent.equipment, allItemsMap)
                              : null;
                            const isUpgrade =
                              tileComparison?.verdict === 'upgrade' ||
                              tileComparison?.verdict === 'empty_slot';
                            const rarityBorder =
                              RARITY_TILE_BORDER[entry.def.rarity] || RARITY_TILE_BORDER.common;

                            return (
                              <button
                                key={entry.key}
                                type="button"
                                data-testid={`inv-tile-${entry.isEquipped ? 'equipped-' : ''}${entry.itemId}`}
                                onClick={() => {
                                  audioService.playUiSound('click');
                                  setSelectedTileKey(entry.key);
                                }}
                                title={`${entry.def.name}${entry.isEquipped && entry.equippedSlot ? ` (Equipped · ${SLOT_LABELS[entry.equippedSlot]})` : ''}`}
                                className={`group relative aspect-square rounded-xl border p-2 flex flex-col items-center justify-between transition-all cursor-pointer ${
                                  isSel
                                    ? 'bg-[#241d17] border-[#dfb563] ring-1 ring-[#dfb563]/45 shadow-lg'
                                    : `bg-[#1b1612] ${rarityBorder}`
                                }`}
                              >
                                {/* Top status indicators: Equipped mark (left) & Upgrade arrow (right) */}
                                <div className="w-full flex items-center justify-between text-[9px] font-mono leading-none">
                                  {entry.isEquipped ? (
                                    <span
                                      data-testid="inv-tile-equipped-mark"
                                      className="font-bold tracking-wider uppercase text-[#dfb563]"
                                    >
                                      EQ
                                    </span>
                                  ) : (
                                    <span />
                                  )}
                                  {isUpgrade && (
                                    <span
                                      title="Upgrade over currently equipped slot"
                                      className="text-[#59a976] inline-flex items-center"
                                    >
                                      <ArrowUpRight size={11} />
                                    </span>
                                  )}
                                </div>

                                {/* Centered Item Artwork */}
                                <div className="flex-1 flex items-center justify-center w-full min-h-0 py-0.5">
                                  <img
                                    src={assetService.getItemUrl(entry.def.icon)}
                                    alt={entry.def.name}
                                    className="w-10 h-10 sm:w-11 sm:h-11 object-contain group-hover:scale-105 transition-transform"
                                  />
                                </div>

                                {/* Bottom Label + Stack Quantity */}
                                <div className="w-full flex items-end justify-between gap-1">
                                  <span
                                    className={`text-[10px] font-medium truncate leading-tight ${
                                      RARITY_COLOR[entry.def.rarity] || 'text-[#f4ead5]'
                                    }`}
                                  >
                                    {entry.def.name}
                                  </span>
                                  {entry.quantity > 1 && (
                                    <span
                                      data-testid={`inv-tile-qty-${entry.itemId}`}
                                      className="text-[10px] font-mono font-semibold tabular-nums text-[#f4ead5] shrink-0"
                                    >
                                      ×{entry.quantity}
                                    </span>
                                  )}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </section>
                    );
                  })
                )}
              </div>
            </div>

            {/* Right: Item Inspector & Equipped vs. Replacement Comparison */}
            <div
              data-testid="inventory-inspector"
              className="lg:col-span-5 lg:overflow-y-auto p-4 sm:p-5 bg-[#1b1612]/65"
            >
              {selectedEntry && selectedDef ? (
                <div className="flex flex-col h-full justify-between gap-5">
                  <div className="space-y-4">
                    {/* Selected Item Header */}
                    <div className="flex items-start gap-3.5">
                      <div className="w-14 h-14 rounded-xl bg-[#120f0c] border border-[#e8ce9e]/18 flex items-center justify-center shrink-0">
                        <img
                          src={assetService.getItemUrl(selectedDef.icon)}
                          alt={selectedDef.name}
                          className="w-10 h-10 object-contain"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium uppercase tracking-wider text-[#dfb563]">
                          {selectedDef.rarity} · {selectedDef.type}
                          {selectedDef.equipSlot ? ` · ${SLOT_LABELS[selectedDef.equipSlot]}` : ''}
                        </p>
                        <h3 className="text-lg font-serif font-semibold text-[#f4ead5] mt-0.5 leading-snug">
                          {selectedDef.name}
                        </h3>
                        <p className="text-xs font-mono tabular-nums text-[#b6a68d] mt-0.5">
                          Value {selectedDef.value}g
                          {selectedEntry.quantity > 1 ? ` · Stack ×${selectedEntry.quantity}` : ''}
                          {selectedEntry.isEquipped && selectedEntry.equippedSlot
                            ? ` · Equipped (${SLOT_LABELS[selectedEntry.equippedSlot]})`
                            : ''}
                        </p>
                      </div>
                    </div>

                    <p className="text-xs sm:text-sm text-[#d9cbb3] leading-relaxed">
                      {selectedDef.description}
                    </p>

                    {/* Side-by-Side Equipped vs. Replacement Comparison */}
                    {selectedComparison && (
                      <div
                        data-testid="inventory-equip-comparison"
                        className="rounded-xl bg-[#120f0c] border border-[#e8ce9e]/16 p-3.5 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2 border-b border-[#e8ce9e]/12 pb-2">
                          <span className="text-[10px] font-semibold uppercase tracking-widest text-[#b6a68d]">
                            Compare · {selectedComparison.slotLabel}
                          </span>
                          <span
                            className={`text-[10px] font-mono font-semibold uppercase tracking-wider ${
                              selectedComparison.verdict === 'upgrade' ||
                              selectedComparison.verdict === 'empty_slot'
                                ? 'text-[#59a976]'
                                : selectedComparison.verdict === 'downgrade'
                                ? 'text-[#cf564e]'
                                : 'text-[#dfb563]'
                            }`}
                          >
                            {selectedComparison.verdict === 'upgrade'
                              ? 'Upgrade'
                              : selectedComparison.verdict === 'empty_slot'
                              ? 'Empty Slot'
                              : selectedComparison.verdict === 'downgrade'
                              ? 'Lower Stats'
                              : selectedComparison.verdict === 'same'
                              ? 'Identical Item'
                              : 'Trade-Off'}
                          </span>
                        </div>

                        {/* Equipped vs Candidate Header Columns */}
                        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                          <div className="min-w-0 p-2 rounded-lg bg-[#1b1612] border border-[#e8ce9e]/10">
                            <div className="text-[9px] font-mono uppercase tracking-wider text-[#8f806b]">
                              Equipped
                            </div>
                            <div className="flex items-center gap-1.5 mt-1 min-w-0">
                              {selectedComparison.equippedDef ? (
                                <>
                                  <img
                                    src={assetService.getItemUrl(selectedComparison.equippedDef.icon)}
                                    alt={selectedComparison.equippedDef.name}
                                    className="w-6 h-6 object-contain shrink-0"
                                  />
                                  <span
                                    className={`text-xs font-medium truncate ${
                                      RARITY_COLOR[selectedComparison.equippedDef.rarity] ||
                                      'text-[#f4ead5]'
                                    }`}
                                  >
                                    {selectedComparison.equippedDef.name}
                                  </span>
                                </>
                              ) : (
                                <span className="text-xs italic text-[#786a56]">Empty Slot</span>
                              )}
                            </div>
                          </div>

                          <ArrowRight size={14} className="text-[#dfb563] shrink-0" />

                          <div className="min-w-0 p-2 rounded-lg bg-[#241d17] border border-[#dfb563]/35">
                            <div className="text-[9px] font-mono uppercase tracking-wider text-[#dfb563]">
                              Replace With
                            </div>
                            <div className="flex items-center gap-1.5 mt-1 min-w-0">
                              <img
                                src={assetService.getItemUrl(selectedComparison.candidateDef.icon)}
                                alt={selectedComparison.candidateDef.name}
                                className="w-6 h-6 object-contain shrink-0"
                              />
                              <span
                                className={`text-xs font-medium truncate ${
                                  RARITY_COLOR[selectedComparison.candidateDef.rarity] ||
                                  'text-[#f4ead5]'
                                }`}
                              >
                                {selectedComparison.candidateDef.name}
                              </span>
                            </div>
                          </div>
                        </div>

                        {selectedComparison.replacesOffHandDueToTwoHanded &&
                          selectedComparison.offHandDef && (
                            <div className="text-[11px] text-[#ecc981] bg-[#241d17] border border-[#dfb563]/25 rounded-lg px-2.5 py-1.5">
                              Two-Handed: will also unequip {selectedComparison.offHandDef.name} (Off Hand).
                            </div>
                          )}

                        {/* Stat-by-Stat Diff Rows */}
                        <div className="divide-y divide-[#e8ce9e]/10 text-xs font-mono tabular-nums">
                          {selectedComparison.rows.map((row) => (
                            <div
                              key={row.key}
                              className="py-1.5 grid grid-cols-[1fr_auto_auto] items-center gap-2"
                            >
                              <span className="text-[#b6a68d]">{row.label}</span>
                              <span className="text-[#e6dac3]">
                                <span className="text-[#8f806b]">{row.equippedDisplay}</span>
                                <span className="mx-1.5 text-[#8f806b]/60">→</span>
                                <span className="font-semibold text-[#f4ead5]">
                                  {row.candidateDisplay}
                                </span>
                              </span>
                              <span
                                className={`min-w-[52px] text-right font-semibold ${
                                  row.sentiment === 'better'
                                    ? 'text-[#59a976]'
                                    : row.sentiment === 'worse'
                                    ? 'text-[#cf564e]'
                                    : 'text-[#8f806b]'
                                }`}
                              >
                                {row.deltaDisplay}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Standard Item Properties (for equipped gear, consumables, lore, or materials) */}
                    {(!selectedComparison || selectedEntry.isEquipped) &&
                      formatItemStatLines(selectedDef).length > 0 && (
                        <div className="pt-3 border-t border-[#e8ce9e]/12 space-y-1.5">
                          <div className="text-[11px] font-semibold text-[#b6a68d]">Properties</div>
                          {formatItemStatLines(selectedDef).map((line, i) => (
                            <div key={i} className="text-xs font-mono text-[#dfb563]">
                              · {line}
                            </div>
                          ))}
                        </div>
                      )}
                  </div>

                  {/* Action Buttons */}
                  <div className="pt-4 border-t border-[#e8ce9e]/12 flex flex-wrap gap-2">
                    {selectedEntry.isEquipped && selectedEntry.equippedSlot && onUnequip && (
                      <button
                        type="button"
                        data-testid="inv-unequip-btn"
                        onClick={() => {
                          audioService.playUiSound('click');
                          onUnequip(selectedEntry.equippedSlot!);
                        }}
                        className="min-h-[40px] px-4 py-2 rounded-lg bg-[#241d17] hover:bg-[#30271f] text-[#f4ead5] border border-[#e8ce9e]/18 text-xs font-semibold transition-colors cursor-pointer"
                      >
                        Unequip
                      </button>
                    )}

                    {!selectedEntry.isEquipped && selectedDef.equipSlot && onEquip && (
                      <button
                        type="button"
                        data-testid="inv-equip-btn"
                        onClick={() => {
                          audioService.playUiSound('click');
                          onEquip(selectedDef.id, selectedDef.equipSlot);
                        }}
                        className="min-h-[40px] px-4 py-2 rounded-lg bg-[#dfb563] hover:bg-[#ecc981] text-[#120f0c] text-xs font-semibold transition-colors cursor-pointer"
                      >
                        {selectedComparison?.equippedDef
                          ? `Replace ${selectedComparison.equippedDef.name}`
                          : `Equip (${SLOT_LABELS[selectedDef.equipSlot]})`}
                      </button>
                    )}

                    {!selectedEntry.isEquipped &&
                      selectedDef.type === 'CONSUMABLE' &&
                      onUse && (
                        <button
                          type="button"
                          data-testid="inv-use-btn"
                          onClick={() => {
                            audioService.playUiSound('click');
                            onUse(selectedDef.id);
                          }}
                          className="min-h-[40px] px-4 py-2 rounded-lg bg-[#dfb563] hover:bg-[#ecc981] text-[#120f0c] text-xs font-semibold transition-colors cursor-pointer"
                        >
                          Use Item
                        </button>
                      )}

                    {isLoreItemDefinition(selectedDef) && (
                      <button
                        type="button"
                        onClick={() => {
                          audioService.playUiSound('click');
                          setReadingLoreItem(selectedDef);
                        }}
                        className="min-h-[40px] px-4 py-2 rounded-lg bg-[#241d17] hover:bg-[#30271f] text-[#dfb563] border border-[#dfb563]/40 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <BookOpen size={13} />
                        <span>Read Lore</span>
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="h-full flex items-center justify-center text-xs text-[#8f806b]">
                  Select an item tile to inspect its stats and compare gear.
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'magic' && (
          <div className="flex-1 min-h-0 flex flex-col bg-[#120f0c] overflow-hidden">
            {/* Resource Summary */}
            <div className="px-5 py-3 border-b border-[#e8ce9e]/10 bg-[#1b1612]/60 grid grid-cols-2 gap-4 shrink-0">
              <div>
                <div className="flex justify-between text-xs text-[#b6a68d] mb-1">
                  <span>Mana</span>
                  <span className="font-mono tabular-nums text-[#6c9be8]">
                    {stats.mana} / {stats.maxMana}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-[#120f0c] overflow-hidden">
                  <div
                    className="h-full bg-[#6c9be8] transition-all duration-200"
                    style={{ width: `${Math.min(100, (stats.mana / Math.max(1, stats.maxMana)) * 100)}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-xs text-[#b6a68d] mb-1">
                  <span>Health</span>
                  <span className="font-mono tabular-nums text-[#cf564e]">
                    {stats.hp} / {stats.maxHp}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-[#120f0c] overflow-hidden">
                  <div
                    className="h-full bg-[#cf564e] transition-all duration-200"
                    style={{ width: `${Math.min(100, (stats.hp / Math.max(1, stats.maxHp)) * 100)}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-2.5">
              {agent.knownSpells.length === 0 ? (
                <div className="py-12 text-center text-xs text-[#8f806b]">
                  No spells inscribed yet. Discover scrolls or visit an alchemist to expand your grimoire.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {agent.knownSpells.map((spell) => {
                    const canAfford = spellService.canCast(agent, spell);
                    const costBits = spell.costs
                      ? Object.entries(spell.costs).map(([k, v]) => `${v} ${k.toUpperCase()}`)
                      : [];
                    return (
                      <div
                        key={spell.id}
                        className="p-3.5 rounded-xl bg-[#1b1612] border border-[#e8ce9e]/12 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-[#120f0c] border border-[#e8ce9e]/12 flex items-center justify-center text-lg shrink-0">
                            {spell.icon}
                          </div>
                          <div className="min-w-0">
                            <h4 className="text-sm font-serif font-semibold text-[#f4ead5] truncate">
                              {spell.name}
                            </h4>
                            <p className="text-[11px] font-mono tabular-nums text-[#dfb563] mt-0.5">
                              {costBits.join(' · ') || 'No cost'}
                              {spell.targetType ? ` · ${spell.targetType}` : ''}
                            </p>
                            <p className="text-xs text-[#b6a68d] mt-1 leading-snug">
                              {spell.description}
                            </p>
                          </div>
                        </div>

                        {onCastSpell && (
                          <button
                            type="button"
                            disabled={!canAfford}
                            onClick={() => {
                              if (canAfford) {
                                audioService.playUiSound('click');
                                onCastSpell(spell);
                              }
                            }}
                            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors shrink-0 ${
                              canAfford
                                ? 'bg-[#dfb563] hover:bg-[#ecc981] text-[#120f0c] cursor-pointer'
                                : 'bg-[#241d17] text-[#6e614e] cursor-not-allowed'
                            }`}
                          >
                            Cast
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {readingLoreItem && (
        <LoreModal
          isOpen={Boolean(readingLoreItem)}
          item={readingLoreItem}
          onClose={() => setReadingLoreItem(null)}
        />
      )}
    </div>
  );
};
