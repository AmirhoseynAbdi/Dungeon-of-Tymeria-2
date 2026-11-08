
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
      <div className="flex flex-col items-center bg-black/30 rounded py-0.5 border border-gray-800/50">
        <span className="text-[7px] text-gray-500 font-bold uppercase">{label}</span>
        <span className={`text-[10px] font-bold ${valueColor}`}>{value}</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center bg-rpg-slate rounded p-1 border border-gray-700 min-w-[3.5rem] relative group">
      <span className="text-[10px] text-gray-400 font-bold uppercase">{label}</span>
      <span className={`text-base font-serif font-bold leading-none ${valueColor}`}>{value}</span>
    </div>
  );
};
