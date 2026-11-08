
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
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/90 backdrop-blur-xl p-6">
      <MotionDiv 
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="w-full max-w-md bg-stone-900 border-2 border-red-900/50 rounded-2xl p-8 flex flex-col items-center text-center shadow-[0_0_100px_rgba(127,29,29,0.3)]"
      >
        <div className="w-24 h-24 bg-red-900/20 rounded-full flex items-center justify-center mb-6 border border-red-900/50 animate-pulse">
          <Skull size={48} className="text-red-600" />
        </div>

        <h2 className="text-4xl font-serif font-black text-white uppercase tracking-[0.2em] mb-2 drop-shadow-lg">You Have Fallen</h2>
        <p className="text-stone-400 text-sm italic mb-8 px-4">Your journey was cut short, but the soul lingers in the void...</p>
        
        <div className="w-full space-y-4">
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
            className={`w-full py-4 rounded-xl font-bold uppercase tracking-widest text-sm flex items-center justify-center gap-3 transition-all border-b-4 active:border-b-0 active:translate-y-1
                ${canAffordRevive 
                    ? 'bg-rpg-gold text-black border-yellow-700 hover:bg-white' 
                    : 'bg-stone-800 text-stone-600 border-stone-950 cursor-not-allowed'}
            `}
          >
            <RefreshCw size={18} /> Revive Full (10 Gold)
          </button>

          <button 
            onClick={() => {
                audioService.playUiSound('click');
                onNewGame();
            }}
            className="w-full py-4 bg-stone-800 text-stone-300 rounded-xl font-bold uppercase tracking-widest text-sm flex items-center justify-center gap-3 border-b-4 border-stone-950 hover:bg-stone-700 transition-all active:border-b-0 active:translate-y-1"
          >
            <LogIn size={18} /> Relinquish Soul (New Game)
          </button>
        </div>

        {!canAffordRevive && (
            <p className="mt-6 text-xs text-red-500 font-bold uppercase">Not enough gold to return to life.</p>
        )}
      </MotionDiv>
    </div>
  );
};
