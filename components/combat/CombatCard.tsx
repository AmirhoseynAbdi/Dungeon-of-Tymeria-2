
import React from 'react';
import { motion, AnimatePresence, Variants } from 'framer-motion';
import { Agent } from '../../types';
import { assetService } from '../../services/assetService';
import { statService } from '../../services/statService';
import { ResourceBar, MiniStat, ThinkingBubble } from './CombatUI';

interface CombatCardProps {
    agent: Agent;
    isEnemy: boolean;
    isActive: boolean;
    animState: string;
    onSelect?: () => void;
    targetIntent?: 'harm' | 'help';
    isTargeted?: boolean;
    isThinking?: boolean;
}

export const CombatCard: React.FC<CombatCardProps> = ({ 
    agent, isEnemy, isActive, animState, onSelect, targetIntent, isTargeted, isThinking 
}) => {
    const spriteVariants: Variants = {
        idle: { y: [0, -2, 0], transition: { duration: 3, repeat: Infinity, ease: "easeInOut" } },
        attack: { y: isEnemy ? 20 : -20, scale: 1.05, zIndex: 50, transition: { type: "spring", stiffness: 300 } },
        hit: { x: [-3, 3, -3, 3, 0], filter: ["brightness(1)", "brightness(2)", "brightness(1)"], transition: { duration: 0.3 } }
    };
    const currentAnim = animState === (isEnemy ? 'enemy_hit' : 'player_hit') ? 'hit' 
                      : animState === (isEnemy ? 'enemy_attack' : 'player_attack') ? 'attack' 
                      : 'idle';

    const baseStats = statService.getBaseStats(agent);

    let ringClass = isActive ? 'border-rpg-gold' : 'border-stone-800';
    if (onSelect) {
        if (targetIntent === 'help') ringClass = 'ring-4 ring-green-500 border-green-400 z-50 scale-[1.02]';
        else ringClass = 'ring-4 ring-red-500 border-red-400 z-50 scale-[1.02]';
    } else if (isTargeted) {
        ringClass = targetIntent === 'help' ? 'ring-2 ring-green-500 scale-105 z-50' : 'ring-2 ring-red-500 scale-105 z-50';
    }

    return (
        <motion.div 
            variants={spriteVariants} animate={currentAnim} onClick={onSelect}
            className={`relative w-full h-full rounded-lg overflow-hidden shadow-2xl border-2 transition-all duration-300 bg-stone-950 flex flex-col 
                ${ringClass}
            `}
        >
            <div className="flex-1 relative bg-stone-900 overflow-hidden">
                <img src={assetService.getAvatarUrl(agent.icon)} className="w-full h-full object-cover" />
                <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black via-black/90 to-transparent pointer-events-none" />
                
                <div className="absolute top-1 right-1 flex gap-0.5">
                    {Array.from({ length: agent.stats.maxConcentration }).map((_, i) => (
                        <div key={i} className={`w-1.5 h-1.5 rounded-full border border-black shadow-sm ${i < agent.stats.concentration ? 'bg-purple-400' : 'bg-stone-800'}`} />
                    ))}
                </div>

                <AnimatePresence>
                    {isThinking && (
                        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/20">
                            <ThinkingBubble />
                        </div>
                    )}
                </AnimatePresence>
            </div>
            
            <div className="relative z-10 bg-black/95 p-1.5 space-y-1 border-t border-stone-800">
                <div className="flex justify-between items-center">
                    <span className={`text-[10px] font-bold uppercase truncate ${isEnemy ? 'text-red-300' : 'text-blue-300'}`}>{agent.name}</span>
                    <span className="text-[8px] text-stone-500 font-bold">L{agent.level}</span>
                </div>
                
                <div className="space-y-0.5">
                    <ResourceBar current={agent.stats.hp} max={agent.stats.maxHp} color="bg-red-600" height="h-1.5" />
                    <div className="flex gap-0.5">
                        <ResourceBar current={agent.stats.mana} max={agent.stats.maxMana} color="bg-blue-600" height="h-1" />
                        <ResourceBar current={agent.stats.stamina} max={agent.stats.maxStamina} color="bg-yellow-600" height="h-1" />
                    </div>
                </div>

                <div className="grid grid-cols-7 gap-px">
                    <MiniStat label="STR" val={agent.stats.str} baseVal={baseStats.str} />
                    <MiniStat label="DEX" val={agent.stats.dex} baseVal={baseStats.dex} />
                    <MiniStat label="CON" val={agent.stats.con} baseVal={baseStats.con} />
                    <MiniStat label="INT" val={agent.stats.int} baseVal={baseStats.int} />
                    <MiniStat label="WIS" val={agent.stats.wis} baseVal={baseStats.wis} />
                    <MiniStat label="CHA" val={agent.stats.cha} baseVal={baseStats.cha} />
                    <MiniStat label="AC" val={agent.stats.ac} baseVal={baseStats.ac} />
                </div>
            </div>
        </motion.div>
    );
};
