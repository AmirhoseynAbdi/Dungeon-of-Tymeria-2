
import React, { useState } from 'react';
import { DamageType } from '../../../types';
import { Flame, Snowflake, Zap, Skull, Droplets, Moon, Sun, Wind, Brain, Sword } from 'lucide-react';

interface ElementSelectorProps {
  value?: DamageType;
  onChange: (type: DamageType) => void;
}

const ELEMENTS: { id: DamageType; label: string; icon: React.ReactNode; color: string }[] = [
  { id: 'fire', label: 'Fire', icon: <Flame size={18} />, color: 'text-orange-500 border-orange-500/50 bg-orange-900/20' },
  { id: 'ice', label: 'Ice', icon: <Snowflake size={18} />, color: 'text-cyan-400 border-cyan-400/50 bg-cyan-900/20' },
  { id: 'lightning', label: 'Volt', icon: <Zap size={18} />, color: 'text-yellow-400 border-yellow-400/50 bg-yellow-900/20' },
  { id: 'poison', label: 'Toxin', icon: <Skull size={18} />, color: 'text-green-500 border-green-500/50 bg-green-900/20' },
  { id: 'blood', label: 'Blood', icon: <Droplets size={18} />, color: 'text-red-600 border-red-600/50 bg-red-950/40' },
  { id: 'necrotic', label: 'Death', icon: <Moon size={18} />, color: 'text-purple-500 border-purple-500/50 bg-purple-900/20' },
  { id: 'radiant', label: 'Holy', icon: <Sun size={18} />, color: 'text-yellow-100 border-yellow-100/50 bg-yellow-500/10' },
  { id: 'force', label: 'Force', icon: <Wind size={18} />, color: 'text-slate-300 border-slate-400/50 bg-slate-800/50' },
  { id: 'psychic', label: 'Mind', icon: <Brain size={18} />, color: 'text-pink-400 border-pink-400/50 bg-pink-900/20' },
  { id: 'physical', label: 'Phys', icon: <Sword size={18} />, color: 'text-stone-400 border-stone-400/50 bg-stone-800' },
];

export const ElementSelector: React.FC<ElementSelectorProps> = ({ value, onChange }) => {
  return (
    <div className="grid grid-cols-5 gap-2">
      {ELEMENTS.map((el) => {
        const isSelected = value === el.id;
        return (
          <button
            key={el.id}
            onClick={() => onChange(el.id)}
            className={`
              flex flex-col items-center justify-center p-2 rounded-lg border transition-all aspect-square
              ${isSelected 
                ? `${el.color} shadow-[0_0_10px_currentColor] scale-105 border-opacity-100` 
                : 'bg-stone-900 border-stone-800 text-stone-600 hover:bg-stone-800 hover:border-stone-600'}
            `}
            title={el.label}
          >
            <div className={isSelected ? 'animate-pulse' : ''}>{el.icon}</div>
            {isSelected && <span className="text-[9px] font-bold uppercase mt-1">{el.label}</span>}
          </button>
        );
      })}
    </div>
  );
};
