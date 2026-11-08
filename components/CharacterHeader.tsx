
import React, { useMemo } from 'react';
import { Agent } from '../types';
import { StatBar } from './StatBar';
import { AttributeBox } from './AttributeBox';
import { assetService } from '../services/assetService';
import { statService } from '../services/statService';

interface CharacterHeaderProps {
  agent: Agent;
  onReset: () => void;
}

export const CharacterHeader: React.FC<CharacterHeaderProps> = ({ agent, onReset }) => {
  const { stats } = agent;
  const baseStats = useMemo(() => statService.getBaseStats(agent), [agent]);

  return (
    <div className="w-full bg-rpg-slate/95 backdrop-blur-md border-b border-gray-700 p-3 md:p-5 relative z-50 shadow-xl shrink-0">
      <div className="flex items-center gap-4 md:gap-6 mb-2 md:mb-4">
        
        {/* Avatar - Scaled up on MD */}
        <div className="relative shrink-0">
          <div className="w-14 h-14 md:w-24 md:h-24 rounded-full border-2 md:border-4 border-rpg-gold overflow-hidden bg-gray-900 shadow-lg hover:scale-105 transition-transform">
            <img src={assetService.getAvatarUrl(agent.icon)} className="w-full h-full object-cover" />
          </div>
          <div className="absolute -bottom-1 -right-1 bg-rpg-gold text-black text-[10px] md:text-sm font-bold w-5 h-5 md:w-8 md:h-8 flex items-center justify-center rounded-full border border-black shadow-sm">
            {agent.level}
          </div>
        </div>

        <div className="flex-1 min-w-0 flex flex-col justify-center">
          <div className="flex justify-between items-end mb-2">
             <div>
                 <h1 className="text-base md:text-2xl font-serif font-bold text-white tracking-wide truncate drop-shadow-md">{agent.name}</h1>
                 <span className="hidden md:inline-block text-xs text-gray-400 font-bold uppercase tracking-wider">{agent.role}</span>
             </div>
             <div className="text-right">
                 <span className="text-[10px] md:text-base text-rpg-gold font-bold bg-black/30 px-2 py-1 rounded border border-yellow-900/30">{agent.gold} GP</span>
             </div>
          </div>
          
          <div className="grid grid-cols-3 gap-x-2 md:gap-x-4">
            <div className="flex flex-col">
                <StatBar current={stats.hp} max={stats.maxHp} color="bg-rpg-red" label="HP" compact={false} />
            </div>
            <div className="flex flex-col">
                <StatBar current={stats.mana} max={stats.maxMana} color="bg-rpg-blue" label="MP" compact={false} />
            </div>
            <div className="flex flex-col">
                <StatBar current={stats.stamina} max={stats.maxStamina} color="bg-yellow-500" label="STM" compact={false} />
            </div>
          </div>
        </div>
      </div>

      {/* Attributes - Flexible Grid */}
      <div className="grid grid-cols-6 gap-1 md:gap-3 justify-items-center">
          <AttributeBox label="STR" value={stats.str} baseValue={baseStats.str} compact={false} />
          <AttributeBox label="DEX" value={stats.dex} baseValue={baseStats.dex} compact={false} />
          <AttributeBox label="CON" value={stats.con} baseValue={baseStats.con} compact={false} />
          <AttributeBox label="INT" value={stats.int} baseValue={baseStats.int} compact={false} />
          <AttributeBox label="WIS" value={stats.wis} baseValue={baseStats.wis} compact={false} />
          <AttributeBox label="CHA" value={stats.cha} baseValue={baseStats.cha} compact={false} />
      </div>
    </div>
  );
};
