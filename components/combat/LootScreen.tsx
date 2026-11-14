import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import { Trophy, Sparkles, Coins } from 'lucide-react';
import { CombatState } from '../../types';
import { assetService } from '../../services/assetService';
import { ITEM_DEFINITIONS } from '../../static/itemData';

interface LootScreenProps {
  lootData: NonNullable<CombatState['victoryData']>;
  onClose: () => void;
}

export const LootScreen: React.FC<LootScreenProps> = ({ lootData, onClose }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      data-testid="combat-victory-screen"
      className="fixed inset-0 z-[260] flex items-center justify-center bg-black/80 p-4"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-md rounded-2xl bg-[#111316] border border-white/12 shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-white/[0.08] flex flex-col items-center text-center">
          <div className="w-10 h-10 rounded-xl bg-[#191d22] border border-[#d9b664]/40 flex items-center justify-center text-[#d9b664] mb-3">
            <Trophy size={20} />
          </div>
          <h2 className="text-2xl font-serif font-semibold text-stone-100">Victory</h2>
          <p className="text-xs text-stone-400 mt-1">
            Encounter resolved. Rewards ready to claim.
          </p>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 space-y-5">
          <div className="grid grid-cols-2 gap-3">
            <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#16191e] border border-white/[0.08]">
              <div className="flex items-center gap-2 text-stone-400">
                <Sparkles size={14} className="text-sky-400" />
                <span className="text-xs font-medium">XP</span>
              </div>
              <span className="text-sm font-mono font-semibold tabular-nums text-sky-300">
                +{lootData.xp}
              </span>
            </div>

            <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#16191e] border border-white/[0.08]">
              <div className="flex items-center gap-2 text-stone-400">
                <Coins size={14} className="text-[#d9b664]" />
                <span className="text-xs font-medium">Gold</span>
              </div>
              <span className="text-sm font-mono font-semibold tabular-nums text-[#d9b664]">
                +{lootData.gold}g
              </span>
            </div>
          </div>

          <div>
            <div className="text-xs font-medium text-stone-400 mb-2">
              Items Recovered ({lootData.items.length})
            </div>
            <div className="rounded-xl bg-[#0b0d0e] border border-white/[0.08] p-2 max-h-44 overflow-y-auto space-y-1.5">
              {lootData.items.length === 0 ? (
                <div className="text-center text-xs text-stone-500 py-4">
                  No additional items recovered.
                </div>
              ) : (
                lootData.items.map((item, idx) => {
                  const def = ITEM_DEFINITIONS[item.itemId];
                  return (
                    <div
                      key={`${item.itemId}-${idx}`}
                      className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#16191e] text-stone-100 border border-white/[0.06]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {def && (
                          <img
                            src={assetService.getItemUrl(def.icon)}
                            alt={def.name}
                            className="w-6 h-6 object-contain shrink-0"
                          />
                        )}
                        <span className="text-xs font-medium truncate">
                          {def?.name || item.itemId}
                        </span>
                      </div>
                      <span className="text-xs font-mono font-semibold text-[#d9b664] tabular-nums">
                        x{item.quantity}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <button
            type="button"
            data-testid="combat-collect-rewards"
            onClick={onClose}
            className="w-full py-3 rounded-xl bg-[#d9b664] hover:bg-[#e5c67a] text-[#0b0d0e] font-semibold text-xs tracking-wide transition-colors active:scale-[0.99] cursor-pointer"
          >
            Claim Rewards [Enter]
          </button>
        </div>
      </motion.div>
    </div>
  );
};
