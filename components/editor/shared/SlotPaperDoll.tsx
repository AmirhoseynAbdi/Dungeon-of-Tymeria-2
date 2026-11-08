
import React from 'react';
import { EquipmentSlot, ItemType } from '../../../types';
import { Shirt, Hexagon, Footprints, Sword, Shield, Crown, Gem, CircleDot } from 'lucide-react';

interface SlotPaperDollProps {
  itemType: ItemType;
  selectedSlot?: EquipmentSlot;
  onSelect: (slot: EquipmentSlot) => void;
}

interface SlotConfig {
  id: EquipmentSlot;
  label: string;
  icon: React.ReactNode;
  row: number;
  col: number;
}

const LAYOUT: SlotConfig[] = [
  { id: 'head', label: 'Head', icon: <Crown size={20} />, row: 1, col: 2 },
  { id: 'amulet', label: 'Amulet', icon: <Gem size={16} />, row: 1, col: 3 }, // Visual placement near neck
  
  { id: 'mainHand', label: 'Main Hand', icon: <Sword size={20} />, row: 2, col: 1 },
  { id: 'body', label: 'Body', icon: <Shirt size={24} />, row: 2, col: 2 },
  { id: 'offHand', label: 'Off Hand', icon: <Shield size={20} />, row: 2, col: 3 },
  
  { id: 'ring', label: 'Ring', icon: <CircleDot size={16} />, row: 3, col: 1 }, // Visual placement near hand
  { id: 'legs', label: 'Legs', icon: <Footprints size={24} />, row: 3, col: 2 },
];

export const SlotPaperDoll: React.FC<SlotPaperDollProps> = ({ itemType, selectedSlot, onSelect }) => {
  
  // Define valid slots per Item Type
  const getValidSlots = (): EquipmentSlot[] => {
    switch (itemType) {
      case 'WEAPON':
        return ['mainHand', 'offHand'];
      case 'ARMOR':
        return ['head', 'body', 'legs', 'offHand']; // Shield is Armor in Offhand
      case 'ACCESSORY':
        return ['ring', 'amulet']; // Explicit choice between ring or amulet
      default:
        return [];
    }
  };

  const validSlots = getValidSlots();

  return (
    <div className="flex flex-col items-center">
        <label className="block text-xs font-bold text-stone-500 uppercase mb-4">Equipment Slot</label>
        
        <div className="relative bg-stone-900/50 p-4 rounded-xl border border-stone-800 w-64 h-64 grid grid-cols-3 grid-rows-3 gap-2">
            {/* Background Silhouette Hint */}
            <div className="absolute inset-0 flex items-center justify-center opacity-5 pointer-events-none">
                <Shirt size={150} />
            </div>

            {LAYOUT.map((slot) => {
                const isValid = validSlots.includes(slot.id);
                const isSelected = selectedSlot === slot.id;

                return (
                    <button
                        key={slot.id}
                        onClick={() => isValid && onSelect(slot.id)}
                        disabled={!isValid}
                        className={`
                            relative flex flex-col items-center justify-center rounded-lg border-2 transition-all
                            ${isSelected 
                                ? 'bg-stone-700 border-rpg-gold text-white shadow-[0_0_15px_rgba(219,188,127,0.3)] z-10 scale-110' 
                                : isValid 
                                    ? 'bg-stone-800 border-stone-600 text-stone-400 hover:bg-stone-700 hover:border-stone-400' 
                                    : 'bg-stone-950/50 border-stone-900 text-stone-700 opacity-40 cursor-not-allowed grayscale'}
                        `}
                        style={{ 
                            gridRow: slot.row, 
                            gridColumn: slot.col 
                        }}
                    >
                        {slot.icon}
                        <span className="text-[8px] uppercase font-bold mt-1 tracking-wider">{slot.label}</span>
                        
                        {/* Indicator for Ring vs Amulet clarity */}
                        {itemType === 'ACCESSORY' && isValid && !isSelected && (
                            <div className="absolute inset-0 bg-blue-500/10 animate-pulse rounded-lg pointer-events-none"></div>
                        )}
                    </button>
                );
            })}
        </div>
        
        <div className="mt-2 h-4 text-center">
            {selectedSlot ? (
                <span className="text-xs text-rpg-gold font-bold uppercase tracking-widest">
                    {LAYOUT.find(l => l.id === selectedSlot)?.label} Selected
                </span>
            ) : validSlots.length > 0 ? (
                <span className="text-xs text-stone-500 italic">Select a slot above</span>
            ) : (
                <span className="text-xs text-red-900/50 italic">Not Equippable</span>
            )}
        </div>
    </div>
  );
};
