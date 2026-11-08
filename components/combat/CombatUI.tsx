
import React from 'react';
import { motion } from 'framer-motion';

// --- INTERFACES ---

export interface ResourceBarProps {
    current: number;
    max: number;
    color: string;
    icon?: any;
    height?: string;
}

export interface MiniStatProps {
    label: string;
    val: number;
    baseVal?: number;
}

// --- COMPONENTS ---

export const ThinkingBubble = ({ compact = false }: { compact?: boolean }) => (
    <motion.div 
        initial={{ opacity: 0, scale: 0, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0 }}
        className={`absolute z-[100] flex flex-col items-center drop-shadow-2xl ${compact ? '-top-2 right-0' : '-top-12 right-0 md:-right-8'}`}
    >
        <div className={`
            bg-white text-black rounded-2xl rounded-bl-none border-2 border-stone-800 flex items-center justify-center relative
            ${compact ? 'px-2 py-1 gap-1 min-w-[40px]' : 'px-4 py-3 gap-1.5 min-w-[70px] shadow-[0_0_15px_rgba(255,255,255,0.4)]'}
        `}>
            <div className={`${compact ? 'w-1 h-1' : 'w-2 h-2'} bg-black rounded-full animate-bounce [animation-delay:-0.3s]`}></div>
            <div className={`${compact ? 'w-1 h-1' : 'w-2 h-2'} bg-black rounded-full animate-bounce [animation-delay:-0.15s]`}></div>
            <div className={`${compact ? 'w-1 h-1' : 'w-2 h-2'} bg-black rounded-full animate-bounce`}></div>
        </div>
        {/* Tail */}
        {!compact && (
            <div className="w-0 h-0 border-l-[10px] border-l-transparent border-t-[10px] border-t-stone-800 border-r-[0px] border-r-transparent -mt-[2px] self-start ml-2 relative">
                 <div className="absolute -top-[12px] -left-[8px] w-0 h-0 border-l-[8px] border-l-transparent border-t-[8px] border-t-white border-r-[0px] border-r-transparent"></div>
            </div>
        )}
    </motion.div>
);

export const ResourceBar: React.FC<ResourceBarProps> = ({ current, max, color, icon: Icon, height = "h-1.5" }) => {
    return (
        <div className={`w-full relative ${height} bg-stone-950/80 rounded-full overflow-hidden border border-stone-700/50 backdrop-blur-sm`}>
            <motion.div 
                initial={false}
                animate={{ width: `${Math.max(0, Math.min(100, (current / max) * 100))}%` }} 
                className={`h-full ${color}`} 
            />
            {Icon && <div className="absolute top-0 left-0.5 h-full flex items-center"><Icon size={8} className="text-white drop-shadow-md" /></div>}
        </div>
    );
};

export const MiniStat: React.FC<MiniStatProps> = ({ label, val, baseVal }) => {
    let colorClass = "text-stone-200";
    if (baseVal !== undefined) {
        if (val > baseVal) colorClass = "text-green-400";
        else if (val < baseVal) colorClass = "text-red-400";
    }

    return (
        <div className="flex flex-col items-center bg-black/50 rounded-[2px] border border-stone-800/40 px-0.5 py-0.5 min-w-[20px]">
            <span className="text-[4px] text-stone-500 uppercase leading-none font-bold mb-0.5">{label}</span>
            <span className={`text-[8px] font-bold leading-none ${colorClass}`}>{val}</span>
        </div>
    );
};
