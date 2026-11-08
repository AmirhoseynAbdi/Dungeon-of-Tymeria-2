
import React from 'react';
import { Minus, Plus } from 'lucide-react';

interface StatStepperProps {
  label: string;
  value: number;
  onChange: (val: number) => void;
  min?: number;
  max?: number;
}

export const StatStepper: React.FC<StatStepperProps> = ({ label, value, onChange, min = 0, max = 30 }) => {
  const handleDec = () => onChange(Math.max(min, value - 1));
  const handleInc = () => onChange(Math.min(max, value + 1));

  return (
    <div className="flex flex-col items-center gap-1 w-full">
      <label className="text-[10px] uppercase font-bold text-stone-500 tracking-wider">{label}</label>
      <div className="flex items-center justify-between w-full max-w-[140px] bg-stone-900 border border-stone-700 rounded-lg p-1 shadow-inner">
        <button 
          onClick={handleDec}
          className="w-8 h-8 flex items-center justify-center bg-stone-800 rounded hover:bg-stone-700 text-stone-400 active:scale-95 transition-all touch-manipulation"
        >
          <Minus size={16} />
        </button>
        <div className="flex-1 text-center font-mono font-bold text-stone-200 text-lg leading-none">
          {value}
        </div>
        <button 
          onClick={handleInc}
          className="w-8 h-8 flex items-center justify-center bg-stone-800 rounded hover:bg-stone-700 text-stone-400 active:scale-95 transition-all touch-manipulation"
        >
          <Plus size={16} />
        </button>
      </div>
    </div>
  );
};
