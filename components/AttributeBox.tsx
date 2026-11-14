
import React from 'react';

interface AttributeBoxProps {
  label: string;
  value: number;
  baseValue?: number;
  compact?: boolean;
}

export const AttributeBox: React.FC<AttributeBoxProps> = ({ label, value, baseValue, compact }) => {
  let valueColor = "text-white";
  if (baseValue !== undefined) {
    if (value > baseValue) valueColor = "text-rpg-green";
    else if (value < baseValue) valueColor = "text-rpg-red";
  }

  if (compact) {
    return (
      <div className="flex flex-col items-center bg-[#0b0d0e]/70 rounded-lg py-1 border border-white/8">
        <span className="text-[8px] text-stone-500 font-semibold uppercase tracking-wider">{label}</span>
        <span className={`text-[10px] font-mono font-semibold tabular-nums ${valueColor}`}>{value}</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center bg-[#111316] rounded-xl px-2 py-2 border border-white/8 min-w-[3.5rem] relative group">
      <span className="text-[10px] text-stone-500 font-semibold uppercase tracking-wider mb-0.5">{label}</span>
      <span className={`text-base font-mono font-semibold tabular-nums leading-none ${valueColor}`}>{value}</span>
    </div>
  );
};
