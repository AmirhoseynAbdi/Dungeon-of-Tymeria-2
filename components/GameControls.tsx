import React from 'react';
import { audioService } from '../services/audioService';

interface GameControlsProps {
  onReset: () => void;
}

export const GameControls: React.FC<GameControlsProps> = ({ onReset }) => {
  
  const handleResetClick = () => {
    audioService.playUiSound('reset');
    onReset();
  };

  return (
    <div className="fixed bottom-0 left-0 w-full p-4 bg-gradient-to-t from-rpg-dark via-rpg-dark to-transparent pointer-events-none flex justify-center pb-8">
      <div className="pointer-events-auto flex gap-4">
        <button
          onClick={handleResetClick}
          className="bg-red-900/80 hover:bg-red-800 text-red-100 border border-red-700 px-6 py-2 rounded-full font-serif text-sm font-bold uppercase tracking-wider shadow-lg backdrop-blur-sm transition-transform active:scale-95 flex items-center gap-2"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          Reset State
        </button>
      </div>
    </div>
  );
};
