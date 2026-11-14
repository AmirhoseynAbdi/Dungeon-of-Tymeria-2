
import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Skull, RefreshCw, LogIn } from 'lucide-react';
import { Agent } from '../types';
import { audioService } from '../services/audioService';

interface GameOverModalProps {
  player?: Agent;
  onRevive: () => void;
  onNewGame: () => void;
}

const MotionDiv = motion.div as any;

export const GameOverModal: React.FC<GameOverModalProps> = ({ player, onRevive, onNewGame }) => {
  if (!player || player.stats.hp > 0) return null;

  const canAffordRevive = player.gold >= 10;

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/85 backdrop-blur-md p-6">
      <MotionDiv
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="w-full max-w-md bg-[#111316] border border-white/12 rounded-2xl p-8 flex flex-col items-center text-center shadow-2xl"
      >
        <div className="w-16 h-16 bg-rose-950/35 rounded-2xl flex items-center justify-center mb-5 border border-rose-500/30">
          <Skull size={30} className="text-rose-400" />
        </div>

        <h2 className="text-3xl font-serif font-semibold text-[#f3efe7] tracking-tight mb-2">
          You Have Fallen
        </h2>
        <p className="text-stone-400 text-xs sm:text-sm mb-7 leading-relaxed">
          Your journey was cut short, yet your ember still lingers.
        </p>

        <div className="w-full space-y-2.5">
          <button
            onClick={() => {
              if (canAffordRevive) {
                audioService.playUiSound('success');
                onRevive();
              } else {
                audioService.playUiSound('error');
              }
            }}
            disabled={!canAffordRevive}
            className={`w-full py-3.5 rounded-xl font-semibold uppercase tracking-wider text-xs flex items-center justify-center gap-2.5 transition-colors ${
              canAffordRevive
                ? 'bg-[#d9b664] text-[#0b0d0e] hover:bg-[#e5c77e]'
                : 'bg-[#16191e] text-stone-600 border border-white/8 cursor-not-allowed'
            }`}
          >
            <RefreshCw size={15} /> Revive Full (10 Gold)
          </button>

          <button
            onClick={() => {
              audioService.playUiSound('click');
              onNewGame();
            }}
            className="w-full py-3.5 bg-[#16191e] hover:bg-[#1e2229] text-stone-200 rounded-xl font-medium uppercase tracking-wider text-xs flex items-center justify-center gap-2.5 border border-white/10 transition-colors"
          >
            <LogIn size={15} /> Relinquish Soul
          </button>
        </div>

        {!canAffordRevive && (
          <p className="mt-5 text-[11px] text-rose-400 font-medium">
            Not enough gold to revive.
          </p>
        )}
      </MotionDiv>
    </div>
  );
};
