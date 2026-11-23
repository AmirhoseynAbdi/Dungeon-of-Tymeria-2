import React, { useMemo, useState, useEffect } from 'react';
import { Agent, EquipmentSlot, ItemDefinition } from '../types';
import { ITEM_DEFINITIONS } from '../static/itemData';
import { assetService } from '../services/assetService';
import { audioService } from '../services/audioService';
import { economyService } from '../services/economyService';
import { modService } from '../services/modService';
import { LoreModal } from './LoreModal';
import { BookOpen } from 'lucide-react';

interface InventoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  agent: Agent;
  onEquip?: (itemId: string, slot?: EquipmentSlot) => void;
  onUnequip?: (slot: EquipmentSlot) => void;
  onUse?: (itemId: string) => void;
}

type InventoryTab = 'ALL' | 'GEAR' | 'CONSUMABLES' | 'LORE' | 'MATERIALS';

interface SelectedInventoryEntry {
  itemId: string;
  isEquipped: boolean;
  slot?: EquipmentSlot;
  quantity: number;
  category: 'gear' | 'consumables' | 'lore' | 'materials';
}

const RARITY_COLOR: Record<string, string> = {
  common: 'text-stone-300',
  uncommon: 'text-emerald-300',
  rare: 'text-sky-300',
  epic: 'text-violet-300',
  legendary: 'text-[#d9b664]',
};

function isLoreItemDef(def?: ItemDefinition | null): boolean {
  if (!def) return false;
  return def.type === 'LORE' || Boolean(def.loreText) || Boolean(def.loreImage);
}

function getItemStatLines(def: ItemDefinition): string[] {
  const lines: string[] = [];
  if (def.damageDice) {
    lines.push(
      `DMG ${def.damageDice}${def.damageType ? ` (${def.damageType})` : ''}${def.isTwoHanded ? ' · Two-Handed' : ''}`
    );
  }
  if (def.bonuses) {
    Object.entries(def.bonuses).forEach(([k, v]) => {
      if (typeof v === 'number' && v !== 0) {
        lines.push(`${v > 0 ? '+' : ''}${v} ${k.toUpperCase()}`);
      }
    });
  }
  if (def.effect) {
    Object.entries(def.effect).forEach(([k, v]) => {
      if (typeof v === 'number' && v !== 0) {
        lines.push(`Restores ${v > 0 ? '+' : ''}${v} ${k.toUpperCase()}`);
      }
    });
  }
  if (def.buff) {
    lines.push(
      `Buff: ${def.buff.attribute ? `+${def.buff.amount || 0} ${String(def.buff.attribute).toUpperCase()}` : def.buff.specialEffect || 'Active'} (${def.buff.duration}t)`
    );
  }
  if (def.teachesSpellId) {
    lines.push('Teaches new spell on use');
  }
  if (isLoreItemDef(def)) {
    lines.push('Click or tap to open & read');
  }
  return lines;
}

export const InventoryModal: React.FC<InventoryModalProps> = ({
  isOpen,
  onClose,
  agent,
  onEquip,
  onUnequip,
  onUse,
}) => {
  const [activeTab, setActiveTab] = useState<InventoryTab>('ALL');
  const [selected, setSelected] = useState<SelectedInventoryEntry | null>(null);
  const [activeLoreItem, setActiveLoreItem] = useState<ItemDefinition | null>(null);

  const itemsCatalog = useMemo(() => {
    return modService.getMergedItems();
  }, [agent, isOpen]);

  const displayItems = useMemo(() => {
    return economyService.categorizeInventory(agent, itemsCatalog);
  }, [agent, itemsCatalog]);

  useEffect(() => {
    if (!isOpen) {
      setSelected(null);
      setActiveLoreItem(null);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        audioService.playUiSound('click');
        if (activeLoreItem) {
          setActiveLoreItem(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose, activeLoreItem]);

  useEffect(() => {
    if (!selected) return;
    const stillPresent =
      (selected.isEquipped && selected.slot && agent.equipment?.[selected.slot] === selected.itemId) ||
      agent.inventory.some((i) => i.itemId === selected.itemId && i.quantity > 0);
    if (!stillPresent) {
      setSelected(null);
    }
  }, [agent.inventory, agent.equipment, selected]);

  if (!isOpen) return null;

  const selectedDef = selected
    ? itemsCatalog[selected.itemId] || ITEM_DEFINITIONS[selected.itemId]
    : null;
  const selectedStatLines = selectedDef ? getItemStatLines(selectedDef) : [];

  const renderGridSection = (
    title: string,
    items: any[],
    category: 'gear' | 'consumables' | 'lore' | 'materials',
    emptyText: string
  ) => (
    <div className="mb-5 last:mb-0">
      <h3 className="text-[10px] font-semibold text-stone-500 uppercase tracking-widest mb-2.5">
        {title} ({items.length})
      </h3>
      <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-6 gap-2.5">
        {items.map((item, idx) => {
          const def = itemsCatalog[item.itemId] || ITEM_DEFINITIONS[item.itemId];
          if (!def) return null;
          const isSelected =
            selected?.itemId === item.itemId &&
            Boolean(selected?.isEquipped) === Boolean(item.isEquipped) &&
            selected?.slot === item.slot;
          const isLore = isLoreItemDef(def);

          return (
            <button
              key={`${item.itemId}-${item.slot || 'bag'}-${idx}`}
              type="button"
              data-testid={`inventory-item-${item.itemId}`}
              onClick={() => {
                audioService.playUiSound('click');
                setSelected({
                  itemId: item.itemId,
                  isEquipped: Boolean(item.isEquipped),
                  slot: item.slot,
                  quantity: item.quantity || 1,
                  category,
                });
                if (isLore) {
                  setActiveLoreItem(def);
                }
              }}
              className={`flex flex-col items-center border rounded-xl p-2 relative aspect-square justify-center transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-[#1a1e24] border-[#d9b664] ring-1 ring-[#d9b664]/45'
                  : item.isEquipped
                    ? 'bg-[#16191e] border-[#d9b664]/50 hover:border-[#d9b664]'
                    : isLore
                      ? 'bg-[#171410] border-[#d9b664]/35 hover:border-[#d9b664] hover:bg-[#1f1a14]'
                      : 'bg-[#111316] border-white/8 hover:border-white/25 hover:bg-[#16191e]'
              }`}
            >
              <div className="relative">
                <img
                  src={assetService.getItemUrl(def.icon)}
                  alt={def.name}
                  className="w-10 h-10 md:w-12 md:h-12 mb-1 object-contain"
                />
                {!item.isEquipped && item.quantity > 1 && (
                  <span className="absolute -bottom-1 -right-1 text-[10px] font-mono tabular-nums bg-[#0b0d0e] border border-white/10 px-1.5 rounded text-stone-200">
                    x{item.quantity}
                  </span>
                )}
                {item.isEquipped && (
                  <span className="absolute -top-1.5 -right-2 text-[8px] font-semibold bg-[#d9b664] text-[#0b0d0e] px-1.5 py-0.5 rounded uppercase">
                    Eqp
                  </span>
                )}
                {!item.isEquipped && isLore && (
                  <span className="absolute -top-1.5 -right-2 text-[8px] font-semibold bg-[#d9b664]/20 text-[#d9b664] border border-[#d9b664]/40 px-1.5 py-0.5 rounded uppercase">
                    Read
                  </span>
                )}
              </div>
              <span
                className={`text-[10px] font-medium truncate w-full text-center mt-1 ${
                  item.isEquipped || isLore ? 'text-[#d9b664]' : 'text-stone-300'
                }`}
              >
                {def.name}
              </span>
            </button>
          );
        })}
        {items.length === 0 && (
          <div className="col-span-4 sm:col-span-5 md:col-span-6 text-center text-xs text-stone-500 py-5">
            {emptyText}
          </div>
        )}
      </div>
    </div>
  );

  const totalCount =
    displayItems.gear.length +
    displayItems.consumables.length +
    displayItems.lore.length +
    displayItems.materials.length;

  return (
    <div
      data-testid="inventory-modal"
      className="fixed inset-0 z-[160] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md"
    >
      <div className="relative w-full max-w-md md:max-w-3xl bg-[#111316] rounded-2xl shadow-2xl border border-white/12 flex flex-col max-h-[88vh] overflow-hidden">
        {/* Header */}
        <div className="flex justify-between items-center px-5 py-3.5 border-b border-white/10 bg-[#16191e] shrink-0">
          <div>
            <h2 className="text-base md:text-lg font-serif font-semibold text-[#f3efe7] tracking-tight">
              Inventory
            </h2>
            <p className="text-[11px] text-stone-400">
              Select an item to inspect stats or tap a notebook to read lore entries
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Inventory"
            className="p-1.5 text-stone-400 hover:text-white bg-[#0b0d0e] border border-white/10 rounded-lg transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Category Filter Tabs */}
        <div className="px-4 py-2 border-b border-white/10 bg-[#111316] flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
          {(
            [
              { id: 'ALL', label: `All (${totalCount})` },
              { id: 'GEAR', label: `Equipment (${displayItems.gear.length})` },
              { id: 'CONSUMABLES', label: `Consumables (${displayItems.consumables.length})` },
              { id: 'LORE', label: `Lore & Notes (${displayItems.lore.length})` },
              { id: 'MATERIALS', label: `Materials & Quest (${displayItems.materials.length})` },
            ] as { id: InventoryTab; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              data-testid={`inventory-tab-${tab.id.toLowerCase()}`}
              onClick={() => {
                audioService.playUiSound('click');
                setActiveTab(tab.id);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-[#d9b664] text-[#0b0d0e] border-[#d9b664] font-semibold'
                  : 'bg-[#16191e] text-stone-400 border-white/10 hover:text-stone-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Main Item Grid */}
        <div className="p-4 sm:p-5 overflow-y-auto no-scrollbar flex-1 bg-[#0b0d0e]">
          {(activeTab === 'ALL' || activeTab === 'LORE') &&
            (activeTab === 'LORE' || displayItems.lore.length > 0) &&
            renderGridSection(
              'Lore & Notebooks',
              displayItems.lore,
              'lore',
              'No lore entries or notebooks carried.'
            )}

          {(activeTab === 'ALL' || activeTab === 'GEAR') &&
            renderGridSection('Equipment', displayItems.gear, 'gear', 'No equipment carried.')}

          {(activeTab === 'ALL' || activeTab === 'CONSUMABLES') &&
            renderGridSection(
              'Consumables & Scrolls',
              displayItems.consumables,
              'consumables',
              'No consumables carried.'
            )}

          {(activeTab === 'ALL' || activeTab === 'MATERIALS') &&
            renderGridSection(
              'Materials & Quest Items',
              displayItems.materials,
              'materials',
              'No crafting materials or quest items carried.'
            )}
        </div>

        {/* Non-Destructive Item Stats Inspector */}
        {selected && selectedDef && (
          <div
            data-testid="inventory-inspector"
            className="px-4 sm:px-5 py-3.5 border-t border-white/12 bg-[#16191e] shrink-0"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-12 h-12 rounded-xl bg-[#0b0d0e] border border-white/10 flex items-center justify-center shrink-0">
                  <img
                    src={assetService.getItemUrl(selectedDef.icon)}
                    alt={selectedDef.name}
                    className="w-9 h-9 object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <span className="text-sm font-serif font-semibold text-[#f3efe7]">
                      {selectedDef.name}
                    </span>
                    <span
                      className={`text-[11px] font-mono capitalize ${
                        RARITY_COLOR[selectedDef.rarity] || 'text-stone-400'
                      }`}
                    >
                      {selectedDef.rarity} ·{' '}
                      {selectedDef.equipSlot ? `Slot: ${selectedDef.equipSlot}` : selectedDef.type} ·{' '}
                      {selectedDef.value}g
                    </span>
                  </div>
                  <p className="text-xs text-stone-300 mt-0.5 leading-snug">
                    {selectedDef.description}
                  </p>
                  {selectedStatLines.length > 0 && (
                    <div className="mt-1 text-[11px] font-mono text-[#d9b664] tabular-nums">
                      {selectedStatLines.join(' · ')}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 justify-end">
                {isLoreItemDef(selectedDef) && (
                  <button
                    type="button"
                    data-testid="inventory-read-lore-btn"
                    onClick={() => {
                      audioService.playUiSound('click');
                      setActiveLoreItem(selectedDef);
                    }}
                    className="px-4 py-2 rounded-lg text-xs font-semibold uppercase tracking-wider bg-[#d9b664] hover:bg-[#e5c67a] text-[#0b0d0e] transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5"
                  >
                    <BookOpen size={14} /> Open & Read
                  </button>
                )}

                {selected.category === 'gear' && (
                  <button
                    type="button"
                    data-testid="inventory-action-btn"
                    onClick={() => {
                      if (selected.isEquipped && selected.slot) {
                        onUnequip?.(selected.slot);
                      } else {
                        onEquip?.(selected.itemId);
                      }
                    }}
                    className={`px-4 py-2 rounded-lg text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
                      selected.isEquipped
                        ? 'bg-rose-950/60 hover:bg-rose-900/80 text-rose-100 border border-rose-500/40'
                        : 'bg-[#d9b664] hover:bg-[#e5c67a] text-[#0b0d0e]'
                    }`}
                  >
                    {selected.isEquipped ? 'Unequip' : 'Equip'}
                  </button>
                )}

                {selected.category === 'consumables' && (
                  <button
                    type="button"
                    data-testid="inventory-action-btn"
                    onClick={() => onUse?.(selected.itemId)}
                    className="px-4 py-2 rounded-lg text-xs font-semibold uppercase tracking-wider bg-[#d9b664] hover:bg-[#e5c67a] text-[#0b0d0e] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {selectedDef.teachesSpellId ? 'Learn Spell' : 'Use'}
                  </button>
                )}

                {selected.category === 'materials' && !isLoreItemDef(selectedDef) && (
                  <span className="text-[11px] font-mono text-stone-400 px-2.5 py-1.5 rounded-lg bg-[#0b0d0e] border border-white/10 whitespace-nowrap">
                    Crafting / Quest
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="px-5 py-3 border-t border-white/10 flex justify-between items-center bg-[#111316] shrink-0">
          <span className="text-xs text-stone-400">
            Gold{' '}
            <span className="font-mono font-semibold tabular-nums text-[#d9b664] text-sm ml-1">
              {agent.gold}
            </span>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-[#0b0d0e] hover:bg-[#1e2229] border border-white/10 rounded-lg text-xs font-medium text-stone-200 transition-colors cursor-pointer whitespace-nowrap"
          >
            Close Bag
          </button>
        </div>
      </div>

      {/* Lore / Notebook Module */}
      <LoreModal item={activeLoreItem} onClose={() => setActiveLoreItem(null)} />
    </div>
  );
};

const X = ({ size }: { size: number }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <line x1="18" y1="6" x2="6" y2="18"></line>
    <line x1="6" y1="6" x2="18" y2="18"></line>
  </svg>
);
