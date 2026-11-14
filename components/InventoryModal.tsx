
import React, { useMemo } from 'react';
import { Agent, ItemRarity, EquipmentSlot } from '../types';
import { ITEM_DEFINITIONS } from '../static/itemData';
import { assetService } from '../services/assetService';
import { audioService } from '../services/audioService';
import { economyService } from '../services/economyService';

interface InventoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  agent: Agent;
  onEquip?: (itemId: string, slot?: EquipmentSlot) => void;
  onUnequip?: (slot: EquipmentSlot) => void;
  onUse?: (itemId: string) => void;
}

export const InventoryModal: React.FC<InventoryModalProps> = ({ isOpen, onClose, agent, onEquip, onUnequip, onUse }) => {
  const displayItems = useMemo(() => {
    return economyService.categorizeInventory(agent);
  }, [agent.inventory, agent.equipment]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[160] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md">
      <div className="relative w-full max-w-sm md:max-w-2xl bg-[#111316] rounded-2xl shadow-2xl border border-white/12 flex flex-col max-h-[85vh] overflow-hidden">

        <div className="flex justify-between items-center px-5 py-4 border-b border-white/10 bg-[#16191e]">
          <h2 className="text-base md:text-lg font-serif font-semibold text-[#f3efe7] tracking-tight">Inventory</h2>
          <button
            onClick={onClose}
            aria-label="Close Inventory"
            className="p-1.5 text-stone-400 hover:text-white bg-[#0b0d0e] border border-white/10 rounded-lg transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto no-scrollbar flex-1 bg-[#0b0d0e]">

          {/* GEAR SECTION */}
          <h3 className="text-[10px] font-semibold text-stone-500 uppercase tracking-widest mb-3">Equipment</h3>
          <div className="grid grid-cols-4 md:grid-cols-6 gap-2.5 mb-6">
            {displayItems.gear.map((item, idx) => {
              const def = ITEM_DEFINITIONS[item.itemId];
              if (!def) return null;

              return (
                <button
                  key={idx}
                  onClick={() => {
                    if (item.isEquipped && item.slot) onUnequip?.(item.slot);
                    else onEquip?.(item.itemId);
                  }}
                  className={`flex flex-col items-center border rounded-xl p-2 relative aspect-square justify-center transition-colors ${
                    item.isEquipped
                      ? 'bg-[#16191e] border-[#d9b664]/60'
                      : 'bg-[#111316] border-white/8 hover:border-white/25 hover:bg-[#16191e]'
                  }`}
                >
                  <div className="relative">
                    <img src={assetService.getItemUrl(def.icon)} className="w-10 h-10 md:w-14 md:h-14 mb-1 object-contain" />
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
                  </div>
                  <span className={`text-[10px] font-medium truncate w-full text-center mt-1 ${item.isEquipped ? 'text-[#d9b664]' : 'text-stone-300'}`}>
                    {def.name}
                  </span>
                </button>
              );
            })}
            {displayItems.gear.length === 0 && (
              <div className="col-span-4 md:col-span-6 text-center text-xs text-stone-500 py-5">No gear carried.</div>
            )}
          </div>

          {/* CONSUMABLES SECTION */}
          <h3 className="text-[10px] font-semibold text-stone-500 uppercase tracking-widest mb-3">Items</h3>
          <div className="grid grid-cols-4 md:grid-cols-6 gap-2.5">
            {displayItems.consumables.map((item, idx) => {
              const def = ITEM_DEFINITIONS[item.itemId];
              if (!def) return null;

              return (
                <button
                  key={idx}
                  onClick={() => onUse?.(item.itemId)}
                  className="flex flex-col items-center bg-[#111316] border border-white/8 rounded-xl p-2 aspect-square justify-center hover:bg-[#16191e] hover:border-white/25 transition-colors"
                >
                  <div className="relative">
                    <img src={assetService.getItemUrl(def.icon)} className="w-10 h-10 md:w-14 md:h-14 mb-1 object-contain" />
                    <span className="absolute -bottom-1 -right-1 text-[10px] font-mono tabular-nums bg-[#0b0d0e] border border-white/10 px-1.5 rounded text-stone-200">
                      x{item.quantity}
                    </span>
                  </div>
                  <span className="text-[10px] text-stone-300 font-medium truncate w-full text-center mt-1">{def.name}</span>
                </button>
              );
            })}
            {displayItems.consumables.length === 0 && (
              <div className="col-span-4 md:col-span-6 text-center text-xs text-stone-500 py-5">Bag is empty.</div>
            )}
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-white/10 flex justify-between items-center bg-[#16191e]">
          <span className="text-xs text-stone-400">
            Gold <span className="font-mono font-semibold tabular-nums text-[#d9b664] text-sm ml-1">{agent.gold}</span>
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-[#0b0d0e] hover:bg-[#1e2229] border border-white/10 rounded-lg text-xs font-medium text-stone-200 transition-colors"
          >
            Close Bag
          </button>
        </div>
      </div>
    </div>
  );
};

const X = ({ size }: { size: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
);
