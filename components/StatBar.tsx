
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
      <div className={`${compact ? 'h-2' : 'h-3'} w-full pixel-bar-track overflow-hidden`}>
        <div
          className={`h-full pixel-bar-fill transition-all duration-300 ease-out ${color}`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
};
