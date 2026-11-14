import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import { storageService } from '../services/storageService';
import { audioService } from '../services/audioService';
import { assetService } from '../services/assetService';

interface MainMenuProps {
  onNewGame: () => void;
  onContinue: () => void;
  onMods: () => void;
  onTools: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  onNewGame,
  onContinue,
  onTools,
}) => {
  const hasSave = storageService.hasSave();

  const handleAction = (action: () => void) => {
    audioService.playUiSound('click');
    action();
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleAction(hasSave ? onContinue : onNewGame);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hasSave, onContinue, onNewGame]);

  return (
    <div className="h-full w-full bg-[#0b0d0e] flex flex-col items-center justify-center relative overflow-hidden px-6">
      {/* Subtle Monochromatic Realm Backdrop */}
      <div
        className="absolute inset-0 bg-cover bg-center opacity-15 grayscale-[45%]"
        style={{ backgroundImage: `url("${assetService.getWorldMapUrl()}")` }}
      />
      <div className="absolute inset-0 bg-radial from-transparent via-[#0b0d0e]/85 to-[#0b0d0e]" />
      <div className="absolute inset-0 bg-gradient-to-b from-[#0b0d0e]/80 via-transparent to-[#0b0d0e]" />

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="z-10 flex flex-col items-center w-full max-w-[340px]"
      >
        {/* Minimal Geometric Crest */}
        <svg
          width="36"
          height="36"
          viewBox="0 0 36 36"
          fill="none"
          aria-hidden="true"
          className="mb-5 text-[#d9b664]"
        >
          <path
            d="M18 3L31 18L18 33L5 18L18 3Z"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <circle cx="18" cy="18" r="3.5" fill="currentColor" />
        </svg>

        {/* Clean Title Lockup */}
        <div className="text-center mb-10">
          <h1
            className="text-4xl sm:text-5xl font-serif font-semibold tracking-tight text-stone-100 leading-none"
            style={{ textWrap: 'balance' }}
          >
            Dungeon Agent
          </h1>
          <p className="mt-3 text-xs font-medium tracking-wide text-stone-400">
            Turn-based realm &amp; encounter RPG
          </p>
        </div>

        {/* Clean Minimal Action Stack */}
        <div className="w-full space-y-2.5">
          {hasSave && (
            <button
              type="button"
              data-start="true"
              onClick={() => handleAction(onContinue)}
              className="w-full py-3.5 px-5 rounded-xl bg-[#d9b664] hover:bg-[#e5c67a] text-[#0b0d0e] font-semibold text-sm tracking-wide transition-colors cursor-pointer active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9b664]"
            >
              Continue Journey
            </button>
          )}

          <button
            type="button"
            data-start={!hasSave ? 'true' : undefined}
            onClick={() => handleAction(onNewGame)}
            className={`w-full py-3.5 px-5 rounded-xl font-semibold text-sm tracking-wide transition-colors cursor-pointer active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9b664] ${
              !hasSave
                ? 'bg-[#d9b664] hover:bg-[#e5c67a] text-[#0b0d0e]'
                : 'bg-[#15181c] hover:bg-[#1c2026] text-stone-200 border border-white/10'
            }`}
          >
            New Game
          </button>

          <div className="pt-2">
            <button
              type="button"
              onClick={() => handleAction(onTools)}
              className="w-full py-2.5 px-3 rounded-xl bg-[#15181c] hover:bg-[#1c2026] text-stone-300 hover:text-white border border-white/10 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              Editor &amp; Mods
            </button>
          </div>
        </div>

        {/* Minimal Control Hint */}
        <p className="mt-10 text-[11px] text-stone-500 text-center">
          Press Enter to begin · Arrow keys or swipe to decide
        </p>
      </motion.div>
    </div>
  );
};
