
import React from 'react';
import { CombatState } from '../../types';
import { assetService } from '../../services/assetService';
import { ITEM_DEFINITIONS } from '../../static/itemData';

interface LootScreenProps {
    lootData: NonNullable<CombatState['victoryData']>;
    onClose: () => void;
}

export const LootScreen: React.FC<LootScreenProps> = ({ lootData, onClose }) => {
    return (
        <div className="absolute inset-0 z-[250] flex items-center justify-center bg-black/95 backdrop-blur-md animate-in fade-in duration-300 p-4">
            <div className="bg-stone-900 border-2 border-rpg-gold rounded-2xl p-6 md:p-8 max-w-md w-full shadow-2xl flex flex-col items-center relative overflow-hidden">
                <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-rpg-gold to-transparent opacity-50"></div>
                
                <h2 className="text-3xl md:text-4xl font-serif font-bold text-rpg-gold uppercase tracking-widest mb-6 drop-shadow-md">Victory!</h2>
                
                <div className="flex gap-8 mb-8 w-full justify-center">
                    <div className="flex flex-col items-center bg-black/30 p-3 rounded-lg border border-stone-800 min-w-[80px]">
                        <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider mb-1">XP</span>
                        <span className="text-2xl font-bold text-purple-400">+{lootData.xp}</span>
                    </div>
                    <div className="flex flex-col items-center bg-black/30 p-3 rounded-lg border border-stone-800 min-w-[80px]">
                        <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider mb-1">Gold</span>
                        <span className="text-2xl font-bold text-yellow-400">+{lootData.gold}</span>
                    </div>
                </div>

                <div className="w-full bg-black/40 rounded-xl border border-stone-800 mb-8 flex-1 overflow-hidden flex flex-col max-h-[40vh]">
                    <div className="bg-stone-800/50 p-2 text-center border-b border-stone-800">
                        <h3 className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">Spoils of War</h3>
                    </div>
                    <div className="p-4 overflow-y-auto custom-scrollbar space-y-2">
                        {lootData.items.length === 0 ? (
                            <div className="text-center text-stone-600 text-xs italic py-4">No artifacts were found.</div>
                        ) : (
                            lootData.items.map((item, idx) => {
                                const def = ITEM_DEFINITIONS[item.itemId];
                                return (
                                    <div key={idx} className="flex items-center justify-between bg-stone-800/40 p-2 rounded-lg border border-stone-700/30">
                                        <div className="flex items-center gap-3">
                                            {def && <img src={assetService.getItemUrl(def.icon)} className="w-8 h-8 object-contain" />}
                                            <span className={`text-xs font-bold ${def?.rarity === 'legendary' ? 'text-orange-400' : def?.rarity === 'epic' ? 'text-purple-400' : 'text-stone-300'}`}>
                                                {def?.name || item.itemId}
                                            </span>
                                        </div>
                                        <span className="text-xs font-mono text-stone-500">x{item.quantity}</span>
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>

                <button 
                    onClick={onClose}
                    className="w-full py-4 bg-rpg-gold text-black font-bold uppercase tracking-[0.2em] rounded-xl border-b-4 border-yellow-700 hover:bg-white hover:border-stone-400 transition-all shadow-xl active:translate-y-1 active:border-b-0 active:mt-1"
                >
                    Collect Rewards
                </button>
            </div>
        </div>
    );
};
