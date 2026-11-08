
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
    <div className="fixed inset-0 z-[160] flex items-center justify-center p-3 bg-black/90 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-sm md:max-w-2xl bg-rpg-slate rounded-xl shadow-2xl border border-gray-700 flex flex-col max-h-[85vh]">
        
        <div className="flex justify-between items-center p-4 border-b border-gray-800">
          <h2 className="text-base md:text-xl font-bold text-white uppercase tracking-widest">Inventory</h2>
          <button onClick={onClose} className="p-1 text-gray-500 hover:text-white"><X size={24} /></button>
        </div>

        <div className="p-4 overflow-y-auto no-scrollbar flex-1">
          
          {/* GEAR SECTION */}
          <h3 className="text-xs font-bold text-gray-500 uppercase mb-3">Equipment</h3>
          <div className="grid grid-cols-4 md:grid-cols-6 gap-3 mb-6">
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
                  className={`flex flex-col items-center border rounded-xl p-2 active:bg-gray-700 relative aspect-square justify-center hover:bg-gray-800 transition-colors
                    ${item.isEquipped ? 'bg-yellow-900/20 border-rpg-gold/50 shadow-inner' : 'bg-gray-800/40 border-gray-800'}
                  `}
                 >
                    <div className="relative">
                      <img src={assetService.getItemUrl(def.icon)} className="w-10 h-10 md:w-16 md:h-16 mb-1 object-contain drop-shadow-md" />
                      {/* Quantity or Equipped Badge */}
                      {!item.isEquipped && item.quantity > 1 && (
                          <span className="absolute -bottom-1 -right-1 text-[10px] font-mono bg-black/80 px-1.5 rounded text-white">x{item.quantity}</span>
                      )}
                      {item.isEquipped && (
                          <span className="absolute -top-2 -right-2 text-[8px] md:text-[10px] font-bold bg-rpg-gold text-black px-1.5 rounded uppercase border border-black shadow-sm">Eqp</span>
                      )}
                    </div>
                    <span className={`text-[9px] md:text-xs font-bold truncate w-full text-center mt-1 ${item.isEquipped ? 'text-rpg-gold' : 'text-gray-400'}`}>
                        {def.name}
                    </span>
                 </button>
               );
             })}
             {displayItems.gear.length === 0 && <div className="col-span-4 text-center text-sm text-gray-600 italic py-4">No gear carried.</div>}
          </div>

          {/* CONSUMABLES SECTION */}
          <h3 className="text-xs font-bold text-gray-500 uppercase mb-3">Items</h3>
          <div className="grid grid-cols-4 md:grid-cols-6 gap-3">
             {displayItems.consumables.map((item, idx) => {
               const def = ITEM_DEFINITIONS[item.itemId];
               if (!def) return null;

               return (
                 <button 
                  key={idx} 
                  onClick={() => onUse?.(item.itemId)}
                  className="flex flex-col items-center bg-gray-800/40 border border-gray-800 rounded-xl p-2 active:bg-gray-700 aspect-square justify-center hover:bg-gray-800 hover:border-gray-600 transition-colors"
                 >
                    <div className="relative">
                      <img src={assetService.getItemUrl(def.icon)} className="w-10 h-10 md:w-16 md:h-16 mb-1 object-contain drop-shadow-md" />
                      <span className="absolute -bottom-1 -right-1 text-[10px] font-mono bg-black/80 px-1.5 rounded text-white">x{item.quantity}</span>
                    </div>
                    <span className="text-[9px] md:text-xs text-gray-400 font-bold truncate w-full text-center mt-1">{def.name}</span>
                 </button>
               );
             })}
             {displayItems.consumables.length === 0 && <div className="col-span-4 text-center text-sm text-gray-600 italic py-4">Bag is empty.</div>}
          </div>
        </div>

        <div className="p-4 border-t border-gray-800 flex justify-between items-center bg-gray-900/50">
           <span className="text-sm text-gray-400">Gold: <span className="text-rpg-gold font-bold text-lg">{agent.gold}</span></span>
           <button onClick={onClose} className="px-6 py-2 bg-gray-800 hover:bg-gray-700 rounded-full text-xs font-bold uppercase transition-colors">Close Bag</button>
        </div>
      </div>
    </div>
  );
};

const X = ({ size }: { size: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
);
