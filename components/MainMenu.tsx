
import React from 'react';
import { motion } from 'framer-motion';
import { storageService } from '../services/storageService';
import { audioService } from '../services/audioService';
import { assetService } from '../services/assetService';

interface MainMenuProps {
  onNewGame: () => void;
  onContinue: () => void;
  onMods: () => void;
  onTools: () => void;
  onSimulation: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({ onNewGame, onContinue, onMods, onTools, onSimulation }) => {
  const hasSave = storageService.hasSave();

  const handleAction = (action: () => void) => {
    audioService.playUiSound('click');
    action();
  };

  return (
    <div className="h-full w-full bg-rpg-dark flex flex-col items-center justify-center relative overflow-hidden">
      {/* Background Ambience */}
      <div
        className="absolute inset-0 bg-cover bg-center opacity-25 scale-105"
        style={{ backgroundImage: `url("${assetService.getWorldMapUrl()}")` }}
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black via-black/60 to-black" />

      <div className="z-10 flex flex-col items-center gap-8 w-full max-w-xs px-4">
        
        {/* Title */}
        <motion.div 
          initial={{ y: -50, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 1 }}
          className="text-center"
        >
          <h1 className="text-5xl font-serif font-bold text-rpg-gold drop-shadow-[0_0_15px_rgba(219,188,127,0.5)] mb-2">
            DUNGEON<br/>AGENT
          </h1>
          <p className="text-xs text-stone-300 uppercase tracking-[0.25em]">Card-Swiping World RPG</p>
        </motion.div>

        {/* Menu Buttons */}
        <div className="w-full space-y-3">
          {hasSave && (
            <motion.button
              initial={{ x: -20, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ delay: 0.2 }}
              onClick={() => handleAction(onContinue)}
              className="w-full py-4 bg-rpg-gold text-black font-bold uppercase tracking-widest text-sm rounded border-2 border-yellow-600 hover:bg-white hover:scale-105 transition-all shadow-xl"
            >
              Continue Journey
            </motion.button>
          )}

          <motion.button
            initial={{ x: -20, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ delay: 0.3 }}
            onClick={() => handleAction(onNewGame)}
            className={`w-full py-4 bg-stone-900 text-stone-200 font-bold uppercase tracking-widest text-sm rounded border border-stone-700 hover:bg-stone-800 hover:border-rpg-gold transition-all shadow-lg ${!hasSave ? 'bg-rpg-gold/10 border-rpg-gold/50' : ''}`}
          >
            New Game
          </motion.button>

          {/* SIMULATION BUTTON (NEW) */}
          <motion.button
            initial={{ x: -20, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ delay: 0.35 }}
            onClick={() => handleAction(onSimulation)}
            className="w-full py-3 bg-purple-900/40 text-purple-200 font-bold uppercase tracking-widest text-xs rounded border border-purple-800 hover:bg-purple-900/60 hover:text-white transition-all shadow-lg flex items-center justify-center gap-2"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="2" width="20" height="8" rx="2" ry="2"></rect><rect x="2" y="14" width="20" height="8" rx="2" ry="2"></rect><line x1="6" y1="6" x2="6.01" y2="6"></line><line x1="6" y1="18" x2="6.01" y2="18"></line></svg>
            Battle Simulation
          </motion.button>

          <motion.button
            initial={{ x: -20, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ delay: 0.4 }}
            onClick={() => handleAction(onTools)}
            className="w-full py-3 bg-stone-950 text-stone-300 font-bold uppercase tracking-widest text-xs rounded border border-stone-700 hover:text-rpg-gold hover:border-rpg-gold transition-all shadow-lg"
          >
            Editor & Mods
          </motion.button>
        </div>

        {/* Footer Info */}
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1 }}
          className="text-[10px] text-stone-600 text-center mt-8"
        >
          v0.2.1 • RL Supported
        </motion.div>
      </div>
    </div>
  );
};
