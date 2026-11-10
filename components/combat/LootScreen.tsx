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
      className="fixed inset-0 z-[260] flex items-center justify-center bg-black/85 p-4"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.28, ease: 'easeOut' }}
        className="w-full max-w-md rounded-lg bg-[#1b1815] border-[3px] border-[#524739] shadow-[0_24px_60px_rgba(0,0,0,0.95)] overflow-hidden"
      >
        {/* Top Stone Header */}
        <div className="px-6 py-4 bg-[#12100e] border-b border-[#3a3128] flex flex-col items-center text-center">
          <div className="w-11 h-11 rounded-full bg-amber-950/70 border border-[#d4af37] flex items-center justify-center text-[#f5d77f] mb-2 shadow">
            <Trophy size={22} />
          </div>
          <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#f5d77f] uppercase tracking-[0.18em]">
            Victory
          </h2>
          <p className="text-xs font-serif italic text-[#9c8c74] mt-0.5">
            Your foes lie vanquished upon the field
          </p>
        </div>

        {/* Parchment Body */}
        <div className="p-5 sm:p-6 space-y-5 bg-[#c8b696] text-[#1f1913]">
          {/* XP & Gold Tally */}
          <div className="grid grid-cols-2 gap-3">
            <div className="flex items-center justify-between px-3.5 py-2.5 rounded bg-[#b5a17e] border border-[#857254]">
              <div className="flex items-center gap-2">
                <Sparkles size={16} className="text-[#4c1d95]" />
                <span className="text-xs font-serif font-bold uppercase tracking-wider">
                  Experience
                </span>
              </div>
              <span className="text-base font-mono font-black tabular-nums text-[#3b0764]">
                +{lootData.xp} XP
              </span>
            </div>

            <div className="flex items-center justify-between px-3.5 py-2.5 rounded bg-[#b5a17e] border border-[#857254]">
              <div className="flex items-center gap-2">
                <Coins size={16} className="text-[#78350f]" />
                <span className="text-xs font-serif font-bold uppercase tracking-wider">
                  Gold
                </span>
              </div>
              <span className="text-base font-mono font-black tabular-nums text-[#78350f]">
                +{lootData.gold}g
              </span>
            </div>
          </div>

          {/* Spoils of War List */}
          <div>
            <div className="text-[11px] font-serif font-bold uppercase tracking-widest text-[#4a3b2a] mb-2">
              Spoils of War ({lootData.items.length})
            </div>
            <div className="rounded bg-[#b5a17e]/75 border border-[#857254] p-2.5 max-h-44 overflow-y-auto space-y-1.5">
              {lootData.items.length === 0 ? (
                <div className="text-center text-xs font-serif italic text-[#5c4b37] py-3">
                  No additional artifacts recovered from the fallen.
                </div>
              ) : (
                lootData.items.map((item, idx) => {
                  const def = ITEM_DEFINITIONS[item.itemId];
                  return (
                    <div
                      key={`${item.itemId}-${idx}`}
                      className="flex items-center justify-between px-2.5 py-1.5 rounded bg-[#1b1815] text-[#f2e6d0] border border-[#3a3128]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {def && (
                          <img
                            src={assetService.getItemUrl(def.icon)}
                            alt={def.name}
                            className="w-7 h-7 object-contain shrink-0"
                          />
                        )}
                        <span className="text-xs font-serif font-bold truncate">
                          {def?.name || item.itemId}
                        </span>
                      </div>
                      <span className="text-xs font-mono font-bold text-[#f5d77f] tabular-nums">
                        x{item.quantity}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Claim Button */}
          <button
            type="button"
            data-testid="combat-collect-rewards"
            onClick={onClose}
            className="w-full py-3 rounded bg-[#231d17] hover:bg-[#312820] text-[#f5d77f] border-2 border-[#4d4032] font-serif font-bold text-sm uppercase tracking-[0.18em] transition-all active:scale-[0.99] shadow-lg cursor-pointer"
          >
            Claim Spoils & Continue [Enter]
          </button>
        </div>
      </motion.div>
    </div>
  );
};
