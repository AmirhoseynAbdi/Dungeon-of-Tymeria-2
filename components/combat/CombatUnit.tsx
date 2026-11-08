
import React, { useMemo, useEffect, useState } from 'react';
import { motion, Variants, AnimatePresence } from 'framer-motion';
import { Shield, Zap, Heart, Activity, Skull, Flame, Crosshair, Sword, Brain, Footprints, Eye, Crown, HelpCircle, AlertTriangle, Sparkles } from 'lucide-react';
import { Agent, StatusEffectType, FloatingText } from '../../types';
import { assetService } from '../../services/assetService';
import { statService } from '../../services/statService';
import { ThinkingBubble } from './CombatUI';
import { useGame } from '../../context/GameContext';

interface CombatUnitProps {
    agent: Agent;
    isEnemy: boolean;
    isActive: boolean;
    animState: string;
    onSelect?: () => void;
    isTargeted?: boolean;
    targetIntent?: 'harm' | 'help' | null;
    isThinking?: boolean;
    isSelected?: boolean;
    style?: React.CSSProperties;
    dimensions?: { width: number; height: number };
}

// Cast to any to bypass strict typing issues with framer-motion props
const MotionDiv = motion.div as any;

// Floating Stat Pill Component with Buff/Debuff Coloring
const AttributePill = ({ icon: Icon, val, baseVal, color, positionClass }: { icon: any, val: number, baseVal?: number, color: string, positionClass: string }) => {
    let valColor = "text-white";
    let bgClass = "bg-black/60";
    let borderClass = "border-white/10";

    if (baseVal !== undefined) {
        if (val > baseVal) {
            valColor = "text-green-400";
            borderClass = "border-green-500/50";
            bgClass = "bg-green-900/60";
        } else if (val < baseVal) {
            valColor = "text-red-400";
            borderClass = "border-red-500/50";
            bgClass = "bg-red-900/60";
        }
    }

    return (
        <div className={`absolute ${positionClass} flex items-center gap-0.5 ${bgClass} backdrop-blur-[2px] rounded-md px-1.5 py-0.5 border ${borderClass} shadow-sm z-20 transition-colors duration-300`}>
            <Icon size={10} className={color} />
            <span className={`text-[9px] font-bold leading-none ${valColor}`}>{val}</span>
        </div>
    );
};

const StatusIcon: React.FC<{ status: StatusEffectType }> = ({ status }) => {
    switch (status) {
        case 'stun': return <div className="bg-yellow-500 text-black p-0.5 rounded-full"><Zap size={8} /></div>;
        case 'poison': return <div className="bg-green-500 text-black p-0.5 rounded-full"><Skull size={8} /></div>;
        case 'burn': return <div className="bg-red-500 text-black p-0.5 rounded-full"><Flame size={8} /></div>;
        case 'blind': return <div className="bg-gray-500 text-black p-0.5 rounded-full"><Eye size={8} /></div>;
        case 'root': return <div className="bg-amber-700 text-white p-0.5 rounded-full"><Footprints size={8} /></div>;
        default: return <div className="bg-blue-500 text-white p-0.5 rounded-full text-[6px] w-3 h-3 flex items-center justify-center">?</div>;
    }
};

export const CombatUnit: React.FC<CombatUnitProps> = ({ 
    agent, isEnemy, isActive, animState, onSelect, isTargeted, targetIntent, isThinking, style, isSelected, dimensions 
}) => {
    const { state } = useGame();
    
    // Check AI Targeting Status
    const aiIntention = state.combatState.aiIntention;
    const isTargetedByAi = aiIntention?.targetIds.includes(agent.id);
    const aiIntentType = aiIntention?.type;

    // FCT Management
    const [visibleTexts, setVisibleTexts] = useState<FloatingText[]>([]);
    
    useEffect(() => {
        const texts = state.combatState.floatingTexts[agent.id];
        if (texts && texts.length > 0) {
            setVisibleTexts(prev => {
                // Merge new texts, avoiding dupes by ID
                const newItems = texts.filter(t => !prev.find(p => p.id === t.id));
                return [...prev, ...newItems];
            });
        }
    }, [state.combatState.floatingTexts, agent.id]);

    // Cleanup expired texts
    const removeText = (id: string) => {
        setVisibleTexts(prev => prev.filter(t => t.id !== id));
    };

    const spriteVariants: Variants = {
        idle: { y: [0, -2, 0], transition: { duration: 4, repeat: Infinity, ease: "easeInOut", delay: Math.random() } },
        attack: { 
            scale: 1.1, 
            zIndex: 100,
            transition: { type: "spring", stiffness: 300, damping: 20 } 
        },
        hit: { 
            filter: ["brightness(1)", "brightness(2)", "brightness(1)"], 
            x: [-2, 2, -2, 2, 0],
            transition: { duration: 0.2 } 
        }
    };

    const currentAnim = animState === (isEnemy ? 'enemy_hit' : 'player_hit') ? 'hit' 
                      : animState === (isEnemy ? 'enemy_attack' : 'player_attack') ? 'attack' 
                      : 'idle';

    const baseStats = useMemo(() => statService.getBaseStats(agent), [agent]);

    // Border Logic
    let borderClass = isEnemy ? 'border-red-900/60' : 'border-blue-900/60';
    if (isSelected) borderClass = 'border-white shadow-[0_0_15px_white] z-50';
    else if (isTargeted) borderClass = targetIntent === 'help' ? 'border-green-400 ring-2 ring-green-400 z-40' : 'border-red-500 ring-2 ring-red-500 z-40';
    else if (isActive) borderClass = 'border-rpg-gold ring-1 ring-rpg-gold z-30';

    // AI TARGETING VISUALS (Red/Green Crosshairs)
    let aiTargetClass = "";
    if (isTargetedByAi) {
        if (aiIntentType === 'harm') aiTargetClass = "ring-4 ring-red-600 border-red-500 shadow-[0_0_20px_red] z-50";
        else aiTargetClass = "ring-4 ring-green-500 border-green-400 shadow-[0_0_20px_green] z-50";
        borderClass = aiTargetClass; // Override standard border
    }

    // Target Icon Overlay (Player Selection)
    let IndicatorIcon = null;
    let indicatorColor = '';
    if (isTargeted || isSelected) {
        if (targetIntent === 'help') {
            IndicatorIcon = isEnemy ? HelpCircle : Heart;
            indicatorColor = 'text-green-400';
        } else {
            IndicatorIcon = isEnemy ? Sword : AlertTriangle;
            indicatorColor = isEnemy ? 'text-red-500' : 'text-orange-500';
        }
    }

    // AC Comparison Logic
    let acColor = "text-white";
    let acShieldColor = "text-stone-300";
    if (agent.stats.ac > baseStats.ac) {
        acColor = "text-green-400";
        acShieldColor = "text-stone-300 drop-shadow-[0_0_5px_rgba(74,222,128,0.5)]";
    } else if (agent.stats.ac < baseStats.ac) {
        acColor = "text-red-400";
        acShieldColor = "text-stone-300 drop-shadow-[0_0_5px_rgba(248,113,113,0.5)]";
    }

    return (
        <div 
            style={style} 
            onClick={(e) => { e.stopPropagation(); onSelect?.(); }}
            className="pointer-events-auto flex flex-col relative group touch-manipulation"
        >
            {/* FLOATING TARGET INDICATOR (Player Hover) */}
            <AnimatePresence>
                {(isTargeted || isSelected) && IndicatorIcon && (
                    <MotionDiv 
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        className={`absolute -top-4 left-1/2 -translate-x-1/2 z-[60] drop-shadow-md bg-black/90 rounded-full p-1 border border-stone-600 ${indicatorColor}`}
                    >
                        <IndicatorIcon size={14} className={isSelected ? 'animate-pulse' : ''} />
                    </MotionDiv>
                )}
            </AnimatePresence>

            {/* AI TARGETING RETICLE OVERLAY + INTENT ICON */}
            <AnimatePresence>
                {isTargetedByAi && (
                    <MotionDiv
                        initial={{ opacity: 0, scale: 1.5 }}
                        animate={{ opacity: 1, scale: 1, rotate: 90 }}
                        exit={{ opacity: 0, scale: 0.5 }}
                        className={`absolute inset-0 z-[55] pointer-events-none flex items-center justify-center`}
                    >
                        <div className={`w-[80%] h-[80%] border-2 rounded-full opacity-80 ${aiIntentType === 'harm' ? 'border-red-500' : 'border-green-500'}`}></div>
                        <Crosshair size={48} className={`${aiIntentType === 'harm' ? 'text-red-500' : 'text-green-500'} animate-pulse`} />
                        
                        {/* Status/Intent Icon Floating Above */}
                        <div className={`absolute -top-10 left-1/2 -translate-x-1/2 animate-bounce drop-shadow-lg p-2 rounded-full bg-black/80 border ${aiIntentType === 'harm' ? 'border-red-500 text-red-400' : 'border-green-500 text-green-400'}`}>
                            {aiIntentType === 'harm' ? <Sword size={20} /> : <Sparkles size={20} />}
                        </div>
                    </MotionDiv>
                )}
            </AnimatePresence>

            {/* FLOATING COMBAT TEXT (FCT) LAYER */}
            <AnimatePresence>
                {visibleTexts.map((ft) => (
                    <MotionDiv
                        key={ft.id}
                        initial={{ opacity: 0, y: 0, scale: 0.5 }}
                        animate={{ opacity: 1, y: -40, scale: ft.isCrit ? 1.5 : 1 }}
                        exit={{ opacity: 0, y: -50 }}
                        transition={{ duration: 1.5, ease: "easeOut" }}
                        onAnimationComplete={() => removeText(ft.id)}
                        // Corrected position to start exactly at center (top-1/2) and float slightly up
                        className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[200] pointer-events-none font-black text-xl stroke-black drop-shadow-[0_2px_2px_rgba(0,0,0,0.8)] ${ft.color}`}
                        style={{ textShadow: '0px 0px 3px black' }}
                    >
                        {ft.text}
                    </MotionDiv>
                ))}
            </AnimatePresence>

            {/* MAIN CARD CONTAINER */}
            <MotionDiv
                variants={spriteVariants}
                animate={currentAnim}
                className={`
                    relative w-full h-full bg-stone-900 rounded-xl border-2 shadow-2xl overflow-hidden
                    ${borderClass} transition-all duration-200
                `}
            >
                {/* 1. FULL BACKGROUND AVATAR */}
                <div className="absolute inset-0 bg-stone-800">
                    <img 
                        src={assetService.getAvatarUrl(agent.icon)} 
                        className="w-full h-full object-cover opacity-90 group-hover:opacity-100 transition-opacity" 
                        draggable={false} 
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-black/40 pointer-events-none"></div>
                </div>

                {/* 2. STATS "EQUIPMENT" LAYOUT */}
                
                {/* Head (Top) */}
                <AttributePill icon={Brain} val={agent.stats.int} baseVal={baseStats.int} color="text-blue-400" positionClass="top-1 left-1" />
                <AttributePill icon={Eye} val={agent.stats.wis} baseVal={baseStats.wis} color="text-cyan-400" positionClass="top-1 right-1" />

                {/* Body (Center) - LARGE AC */}
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 flex flex-col items-center">
                    <div className="relative">
                        <Shield size={24} className={`${acShieldColor} fill-black/50 transition-all`} />
                        <span className={`absolute inset-0 flex items-center justify-center text-[10px] font-black ${acColor}`}>{agent.stats.ac}</span>
                    </div>
                </div>

                {/* Hands (Middle Sides) */}
                <AttributePill icon={Sword} val={agent.stats.str} baseVal={baseStats.str} color="text-red-400" positionClass="top-1/3 left-1" />
                <AttributePill icon={Heart} val={agent.stats.con} baseVal={baseStats.con} color="text-orange-400" positionClass="top-1/3 right-1" />

                {/* Feet (Bottom Area above bars) */}
                <AttributePill icon={Footprints} val={agent.stats.dex} baseVal={baseStats.dex} color="text-green-400" positionClass="bottom-10 left-1" />
                <AttributePill icon={Crown} val={agent.stats.cha} baseVal={baseStats.cha} color="text-purple-400" positionClass="bottom-10 right-1" />

                {/* 3. ACTION POINTS (Floating Top Center) */}
                <div className="absolute top-1 left-1/2 -translate-x-1/2 flex gap-0.5 z-20">
                    {Array.from({ length: agent.stats.maxConcentration }).map((_, i) => (
                        <div key={i} className={`w-1.5 h-1.5 rounded-full border border-black shadow-sm ${i < agent.stats.concentration ? 'bg-rpg-gold' : 'bg-stone-700'}`} />
                    ))}
                </div>

                {/* 4. STATUS ICONS (Top Right Cluster) */}
                <div className="absolute top-6 right-1 flex flex-col gap-0.5 z-20">
                    {agent.activeBuffs.map((buff, i) => (
                        buff.status?.map(s => <StatusIcon key={`${i}-${s}`} status={s} />)
                    ))}
                </div>

                {/* 5. THINKING BUBBLE */}
                {isThinking && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/40 z-30">
                        <ThinkingBubble compact />
                    </div>
                )}

                {/* 6. RESOURCE BARS (Bottom Anchor) */}
                <div className="absolute bottom-0 left-0 right-0 z-20 flex flex-col bg-black/60 backdrop-blur-md border-t border-white/10">
                    {/* Row 1: Health (Full) */}
                    <div className="h-2 w-full bg-red-950 relative border-b border-black/50">
                        <motion.div 
                            initial={{ width: 0 }}
                            animate={{ width: `${Math.max(0, Math.min(100, (agent.stats.hp / agent.stats.maxHp) * 100))}%` }}
                            className="h-full bg-red-600"
                        />
                        {/* HP Text Overlay */}
                        <div className="absolute inset-0 flex items-center justify-center text-[6px] font-bold text-white drop-shadow-md">
                            {agent.stats.hp} / {agent.stats.maxHp}
                        </div>
                    </div>
                    
                    {/* Row 2: Mana / Stamina (Split) */}
                    <div className="h-1.5 flex w-full">
                        {/* Mana */}
                        <div className="flex-1 bg-blue-950 relative border-r border-black/50">
                            <motion.div 
                                initial={{ width: 0 }}
                                animate={{ width: `${Math.max(0, Math.min(100, (agent.stats.mana / agent.stats.maxMana) * 100))}%` }}
                                className="h-full bg-blue-500"
                            />
                        </div>
                        {/* Stamina */}
                        <div className="flex-1 bg-yellow-950 relative">
                            <motion.div 
                                initial={{ width: 0 }}
                                animate={{ width: `${Math.max(0, Math.min(100, (agent.stats.stamina / agent.stats.maxStamina) * 100))}%` }}
                                className="h-full bg-yellow-500"
                            />
                        </div>
                    </div>
                </div>

            </MotionDiv>

            {/* NAME TAG (External Bottom) */}
            <div className={`
                absolute -bottom-2.5 left-1/2 -translate-x-1/2 z-40
                px-2 py-0.5 rounded-[4px] text-[7px] font-black uppercase tracking-wide text-center truncate max-w-[140%] shadow-[0_2px_4px_black] border
                ${isEnemy ? 'bg-red-950 text-red-100 border-red-900' : 'bg-blue-950 text-blue-100 border-blue-900'}
            `}>
                {agent.name}
            </div>
        </div>
    );
};
