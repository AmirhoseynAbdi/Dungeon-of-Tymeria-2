
import React from 'react';

interface StatBarProps {
  current: number;
  max: number;
  color: string;
  label?: string;
  baseMax?: number;
  compact?: boolean;
}

export const StatBar: React.FC<StatBarProps> = ({ current, max, color, label, baseMax, compact }) => {
  const percentage = Math.max(0, Math.min(100, (current / max) * 100));

  return (
    <div className="w-full">
      {!compact && label && (
        <div className="flex justify-between text-[10px] mb-0.5 font-bold uppercase tracking-wider">
          <span className="text-gray-400">{label}</span>
          <span className="text-white">{current}/{max}</span>
        </div>
      )}
      <div className={`${compact ? 'h-1.5' : 'h-2.5'} w-full bg-gray-800 rounded-full overflow-hidden border border-gray-800 relative`}>
        <div
          className={`h-full transition-all duration-500 ease-out ${color}`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
};
