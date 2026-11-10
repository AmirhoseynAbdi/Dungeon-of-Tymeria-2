
import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Agent, EquipmentSlot, DamageType } from '../types';
import { ITEM_DEFINITIONS } from '../static/itemData';
import { ABILITIES } from '../static/abilityData';
import { assetService } from '../services/assetService';
import { statService } from '../services/statService';
import { AttributeBox } from './AttributeBox';
import { getSkillIcon } from '../utils/iconUtils';
import { 
    Shirt, Footprints, Sword, Shield, Crown, Gem, CircleDot, Ban, 
    X, Heart, Zap, Activity, Flame, Skull, ShieldAlert 
} from 'lucide-react';

interface HeroModalProps {
  isOpen: boolean;
  onClose: () => void;
  agent: Agent;
  onUnequip?: (slot: EquipmentSlot) => void;
}

// Visual mapping for the Paper Doll grid
const DOLL_LAYOUT: Record<EquipmentSlot, { row: number, col: number, icon: any }> = {
  head:     { row: 1, col: 2, icon: Crown },
  amulet:   { row: 1, col: 3, icon: Gem },
  mainHand: { row: 2, col: 1, icon: Sword },
  body:     { row: 2, col: 2, icon: Shirt },
  offHand:  { row: 2, col: 3, icon: Shield },
  ring:     { row: 3, col: 1, icon: CircleDot },
  legs:     { row: 3, col: 2, icon: Footprints },
};

// --- SUB-COMPONENTS ---

const StatRow = ({ label, val, max, icon: Icon, color }: any) => (
    <div className="flex items-center gap-3 bg-stone-900/50 p-2 rounded-lg border border-stone-800">
        <div className={`p-1.5 rounded-md ${color} bg-opacity-20`}>
            <Icon size={16} className={color.replace('bg-', 'text-')} />
        </div>
        <div className="flex-1">
            <div className="flex justify-between text-xs font-bold uppercase text-stone-400 mb-1">
                <span>{label}</span>
                <span>{val} / {max}</span>
            </div>
            <div className="h-1.5 w-full bg-stone-950 rounded-full overflow-hidden">
                <div className={`h-full ${color.replace('bg-opacity-20', '')}`} style={{ width: `${Math.min(100, (val/max)*100)}%` }}></div>
            </div>
        </div>
    </div>
);

const ResistanceTag: React.FC<{ type: DamageType, isWeakness?: boolean }> = ({ type, isWeakness }) => (
    <div className={`
        flex items-center gap-1 px-2 py-1 rounded text-[10px] font-bold uppercase border
        ${isWeakness ? 'bg-red-900/20 border-red-800 text-red-400' : 'bg-green-900/20 border-green-800 text-green-400'}
    `}>
        {isWeakness ? <Skull size={10} /> : <ShieldAlert size={10} />}
        {type}
    </div>
);

export const HeroModal: React.FC<HeroModalProps> = ({ isOpen, onClose, agent, onUnequip }) => {
  const [mobileTab, setMobileTab] = useState<'OVERVIEW' | 'GEAR' | 'MAGIC'>('OVERVIEW');
  
  // Memoized Logic
  const baseStats = useMemo(() => statService.getBaseStats(agent), [agent]);
  const { stats, equipment } = agent;

  if (!isOpen) return null;

  const EquipmentSlotBox = ({ slot }: { slot: EquipmentSlot }) => {
      const config = DOLL_LAYOUT[slot];
      const itemId = equipment[slot];
      const itemDef = itemId ? ITEM_DEFINITIONS[itemId] : null;
      const isBlocked = statService.isSlotBlocked(agent, slot);
      const Icon = config.icon;

      return (
          <button
              onClick={() => !isBlocked && itemId && onUnequip?.(slot)}
              disabled={!itemId}
              className={`
                  relative aspect-square rounded-xl border-2 flex flex-col items-center justify-center transition-all group overflow-hidden
                  ${isBlocked 
                      ? 'bg-black/60 border-red-900/30 opacity-60' 
                      : itemDef 
                          ? 'bg-stone-800 border-rpg-gold shadow-[0_0_15px_rgba(219,188,127,0.2)] hover:border-white' 
                          : 'bg-stone-900/50 border-stone-800 hover:bg-stone-800'}
              `}
              style={{ gridRow: config.row, gridColumn: config.col }}
          >
              {isBlocked ? (
                  <Ban size={24} className="text-red-900" />
              ) : itemDef ? (
                  <>
                      <img src={assetService.getItemUrl(itemDef.icon)} className="w-10 h-10 object-contain drop-shadow-md z-10" />
                      {/* Hover Unequip Overlay */}
                      <div className="absolute inset-0 bg-red-900/90 text-white text-[10px] font-bold uppercase flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity z-20 backdrop-blur-sm">
                          Unequip
                      </div>
                      {/* Rarity Glow */}
                      <div className={`absolute inset-0 opacity-20 z-0 bg-gradient-to-t ${itemDef.rarity === 'legendary' ? 'from-orange-500' : itemDef.rarity === 'epic' ? 'from-purple-500' : 'from-transparent'}`}></div>
                  </>
              ) : (
                  <Icon size={20} className="text-stone-700 group-hover:text-stone-500 transition-colors" />
              )}
              
              {!itemDef && !isBlocked && (
                  <span className="absolute bottom-1 text-[8px] font-bold text-stone-600 uppercase tracking-wider">{slot.replace(/([A-Z])/g, ' $1').trim()}</span>
              )}
          </button>
      );
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/95 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-5xl bg-stone-950 rounded-2xl shadow-2xl border border-stone-800 flex flex-col h-[90vh] md:h-[85vh] overflow-hidden">
        
        {/* HEADER */}
        <div className="flex justify-between items-center p-6 border-b border-stone-800 bg-stone-900/50 backdrop-blur-md z-10">
            <div className="flex flex-col">
                <div className="flex items-baseline gap-3">
                    <h2 className="text-3xl font-serif text-rpg-gold font-bold tracking-widest uppercase drop-shadow-md">{agent.name}</h2>
                    <span className="text-xs text-stone-500 font-bold uppercase tracking-widest border border-stone-700 px-2 py-0.5 rounded">Lvl {agent.level} {agent.stats.class}</span>
                </div>
                {/* XP Bar */}
                <div className="mt-2 w-48 md:w-64 h-1.5 bg-stone-800 rounded-full overflow-hidden relative group">
                    <div className="absolute inset-0 bg-purple-900/30"></div>
                    <div className="h-full bg-purple-500 shadow-[0_0_10px_#a855f7]" style={{ width: `${(stats.xp / stats.maxXp) * 100}%` }}></div>
                    <div className="absolute -top-6 left-0 bg-black/80 px-2 py-1 rounded text-[9px] text-purple-200 opacity-0 group-hover:opacity-100 transition-opacity border border-purple-900 pointer-events-none whitespace-nowrap">
                        XP: {stats.xp} / {stats.maxXp}
                    </div>
                </div>
            </div>
            <button onClick={onClose} className="p-2 text-stone-500 hover:text-white bg-stone-800 rounded-full hover:bg-red-900 transition-colors">
                <X size={24} />
            </button>
        </div>

        {/* MOBILE TABS */}
        <div className="md:hidden flex border-b border-stone-800">
            {['OVERVIEW', 'GEAR', 'MAGIC'].map(tab => (
                <button 
                    key={tab} 
                    onClick={() => setMobileTab(tab as any)}
                    className={`flex-1 py-3 text-xs font-bold uppercase tracking-widest transition-colors ${mobileTab === tab ? 'bg-stone-800 text-rpg-gold border-b-2 border-rpg-gold' : 'text-stone-500'}`}
                >
                    {tab}
                </button>
            ))}
        </div>

        {/* CONTENT GRID */}
        <div
            className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-12 gap-8 relative bg-cover bg-center bg-fixed"
            style={{ backgroundImage: `url("${assetService.getWorldMapUrl()}")` }}
        >
            <div className="absolute inset-0 bg-stone-950/90 backdrop-blur-sm pointer-events-none"></div>

            {/* LEFT COL: STATS (Visible on Desktop or Mobile Overview) */}
            <div className={`md:col-span-3 space-y-6 relative z-10 ${mobileTab === 'OVERVIEW' ? 'block' : 'hidden md:block'}`}>
                
                {/* Vitals */}
                <div className="space-y-2">
                    <StatRow label="Health" val={stats.hp} max={stats.maxHp} icon={Heart} color="bg-red-600" />
                    <StatRow label="Mana" val={stats.mana} max={stats.maxMana} icon={Zap} color="bg-blue-600" />
                    <StatRow label="Stamina" val={stats.stamina} max={stats.maxStamina} icon={Activity} color="bg-yellow-600" />
                </div>

                {/* Attributes */}
                <div className="bg-stone-900/80 p-4 rounded-xl border border-stone-800 shadow-xl">
                    <h3 className="text-stone-500 text-xs font-bold uppercase tracking-widest mb-4 border-b border-stone-800 pb-2">Attributes</h3>
                    <div className="grid grid-cols-2 gap-3">
                        <AttributeBox label="STR" value={stats.str} baseValue={baseStats.str} />
                        <AttributeBox label="DEX" value={stats.dex} baseValue={baseStats.dex} />
                        <AttributeBox label="CON" value={stats.con} baseValue={baseStats.con} />
                        <AttributeBox label="INT" value={stats.int} baseValue={baseStats.int} />
                        <AttributeBox label="WIS" value={stats.wis} baseValue={baseStats.wis} />
                        <AttributeBox label="CHA" value={stats.cha} baseValue={baseStats.cha} />
                    </div>
                </div>

                {/* Resistances */}
                {(agent.resistances.length > 0 || agent.weaknesses.length > 0) && (
                    <div className="bg-stone-900/80 p-4 rounded-xl border border-stone-800 shadow-xl">
                        <h3 className="text-stone-500 text-xs font-bold uppercase tracking-widest mb-3 border-b border-stone-800 pb-2">Affinities</h3>
                        <div className="flex flex-wrap gap-2">
                            {agent.resistances.map(r => <ResistanceTag key={r} type={r} />)}
                            {agent.weaknesses.map(w => <ResistanceTag key={w} type={w} isWeakness />)}
                        </div>
                    </div>
                )}
            </div>

            {/* CENTER COL: PAPER DOLL (Visible on Desktop or Mobile Gear) */}
            <div className={`md:col-span-5 flex flex-col items-center justify-start pt-4 relative z-10 ${mobileTab === 'GEAR' ? 'block' : 'hidden md:flex'}`}>
                
                {/* Avatar */}
                <div className="absolute top-10 md:top-20 left-1/2 -translate-x-1/2 w-64 h-64 md:w-80 md:h-80 opacity-20 pointer-events-none rounded-full overflow-hidden filter blur-xl">
                    <img src={assetService.getAvatarUrl(agent.icon)} className="w-full h-full object-cover" />
                </div>

                <div className="relative w-full max-w-sm aspect-square">
                    {/* Character Sprite (Center) */}
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-0">
                        <div className="w-40 h-40 md:w-56 md:h-56 rounded-full border-4 border-stone-800 bg-stone-900 overflow-hidden shadow-2xl relative">
                            <img src={assetService.getAvatarUrl(agent.icon)} className="w-full h-full object-cover" />
                            <div className="absolute inset-0 ring-inset ring-4 ring-black/20 rounded-full"></div>
                        </div>
                    </div>

                    {/* Equipment Grid Overlay */}
                    <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 gap-4 p-4 z-10">
                        {/* Slots */}
                        <EquipmentSlotBox slot="head" />
                        <EquipmentSlotBox slot="amulet" />
                        <EquipmentSlotBox slot="mainHand" />
                        <EquipmentSlotBox slot="body" />
                        <EquipmentSlotBox slot="offHand" />
                        <EquipmentSlotBox slot="ring" />
                        <EquipmentSlotBox slot="legs" />
                    </div>
                </div>

                {/* Combat Stats Summary */}
                <div className="mt-8 flex gap-6">
                    <div className="flex flex-col items-center">
                        <span className="text-[10px] text-stone-500 uppercase font-bold">Armor Class</span>
                        <div className="flex items-center gap-2 text-2xl font-bold text-stone-300">
                            <Shield size={24} /> {stats.ac}
                        </div>
                    </div>
                    <div className="flex flex-col items-center">
                        <span className="text-[10px] text-stone-500 uppercase font-bold">Base Damage</span>
                        <div className="flex items-center gap-2 text-2xl font-bold text-red-400">
                            <Sword size={24} /> {stats.damage || 0}
                        </div>
                    </div>
                    <div className="flex flex-col items-center">
                        <span className="text-[10px] text-stone-500 uppercase font-bold">Concentration</span>
                        <div className="flex items-center gap-2 text-2xl font-bold text-purple-400">
                            <Activity size={24} /> {stats.maxConcentration}
                        </div>
                    </div>
                </div>
            </div>

            {/* RIGHT COL: GRIMOIRE & BUFFS (Visible on Desktop or Mobile Magic) */}
            <div className={`md:col-span-4 space-y-6 relative z-10 ${mobileTab === 'MAGIC' ? 'block' : 'hidden md:block'}`}>
                
                {/* Active Effects */}
                {agent.activeBuffs.length > 0 && (
                    <div className="bg-stone-900/80 p-4 rounded-xl border border-stone-800 shadow-xl">
                        <h3 className="text-stone-500 text-xs font-bold uppercase tracking-widest mb-3 border-b border-stone-800 pb-2 flex items-center gap-2">
                            <Flame size={14} className="text-orange-500"/> Active Effects
                        </h3>
                        <div className="space-y-2">
                            {agent.activeBuffs.map(buff => (
                                <div key={buff.id} className="flex justify-between items-center text-xs bg-stone-950 p-2 rounded border border-stone-800">
                                    <span className="text-stone-300 font-bold">{buff.name}</span>
                                    <span className="text-stone-500 font-mono">{buff.remainingTurns} trn</span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Skills List */}
                <div className="bg-stone-900/80 rounded-xl border border-stone-800 shadow-xl flex flex-col max-h-[300px]">
                    <div className="p-4 border-b border-stone-800">
                        <h3 className="text-rpg-gold text-xs font-bold uppercase tracking-widest flex items-center gap-2">
                            <Sword size={14} /> Combat Skills
                        </h3>
                    </div>
                    <div className="flex-1 overflow-y-auto p-2 space-y-1 custom-scrollbar">
                        {agent.knownAbilities.length === 0 ? (
                            <div className="text-center p-8 text-stone-600 text-xs italic">No skills learned.</div>
                        ) : (
                            agent.knownAbilities.map(abId => {
                                const ability = ABILITIES[abId];
                                if (!ability) return null;
                                const icon = getSkillIcon(ability); // Emoji
                                
                                return (
                                    <div key={ability.id} className="group flex items-center gap-3 p-2 rounded hover:bg-stone-800 transition-colors cursor-help border border-transparent hover:border-stone-700">
                                        <div className="w-8 h-8 bg-stone-950 rounded border border-stone-800 flex items-center justify-center shadow-sm shrink-0 text-lg">
                                            {icon}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="flex justify-between">
                                                <span className="text-xs font-bold text-stone-300 group-hover:text-white truncate">{ability.name}</span>
                                                <span className="text-[10px] font-mono text-yellow-500">{ability.costs.stamina} STM</span>
                                            </div>
                                            <p className="text-[10px] text-stone-500 truncate group-hover:text-stone-400">{ability.description}</p>
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>

                {/* Spell List */}
                <div className="bg-stone-900/80 rounded-xl border border-stone-800 shadow-xl flex flex-col max-h-[300px]">
                    <div className="p-4 border-b border-stone-800">
                        <h3 className="text-rpg-gold text-xs font-bold uppercase tracking-widest flex items-center gap-2">
                            <Zap size={14} /> Known Spells
                        </h3>
                    </div>
                    <div className="flex-1 overflow-y-auto p-2 space-y-1 custom-scrollbar">
                        {agent.knownSpells.length === 0 ? (
                            <div className="text-center p-8 text-stone-600 text-xs italic">No spells memorized.</div>
                        ) : (
                            agent.knownSpells.map(spell => {
                                // Direct spell icon (emoji)
                                return (
                                    <div key={spell.id} className="group flex items-center gap-3 p-2 rounded hover:bg-stone-800 transition-colors cursor-help border border-transparent hover:border-stone-700">
                                        <div className="w-8 h-8 bg-stone-950 rounded border border-stone-800 flex items-center justify-center text-lg shadow-sm group-hover:text-white transition-colors">
                                            {spell.icon}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="flex justify-between">
                                                <span className="text-xs font-bold text-stone-300 group-hover:text-white truncate">{spell.name}</span>
                                                <span className="text-[10px] font-mono text-blue-400">{spell.costs.mana} MP</span>
                                            </div>
                                            <p className="text-[10px] text-stone-500 truncate group-hover:text-stone-400">{spell.description}</p>
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>

            </div>

        </div>
      </div>
    </div>
  );
};
