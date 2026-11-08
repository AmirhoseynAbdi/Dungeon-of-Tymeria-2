
import React from 'react';
import { audioService } from '../services/audioService';

interface FooterProps {
  onOpenMap: () => void;
  onOpenInventory: () => void;
  onOpenHero: () => void;
  onOpenSettings?: () => void;
  onOpenSpells: () => void;
}

export const Footer: React.FC<FooterProps> = ({ onOpenMap, onOpenInventory, onOpenHero, onOpenSettings, onOpenSpells }) => {
  const btnClass = "flex flex-col items-center justify-center transition-all active:scale-95 group flex-1 h-full hover:bg-white/5";
  const iconSize = "h-6 w-6 md:h-8 md:w-8 mb-1 transition-transform group-hover:-translate-y-1";
  const textClass = "text-[9px] md:text-xs font-bold uppercase tracking-widest";

  return (
    <footer className="fixed bottom-0 left-0 w-full h-16 md:h-24 bg-rpg-slate border-t border-gray-700 shadow-[0_-5px_20px_rgba(0,0,0,0.5)] z-40 flex items-center justify-around px-2 pb-[var(--safe-bottom)]">
      <button onClick={() => { audioService.playUiSound('click'); onOpenHero(); }} className={`${btnClass} text-rpg-gold`}>
        <svg xmlns="http://www.w3.org/2000/svg" className={iconSize} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
        <span className={textClass}>Hero</span>
      </button>

      <button onClick={() => { audioService.playUiSound('click'); onOpenInventory(); }} className={`${btnClass} text-gray-400 hover:text-white`}>
        <svg xmlns="http://www.w3.org/2000/svg" className={iconSize} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg>
        <span className={textClass}>Bag</span>
      </button>

      <div className="relative -top-6 md:-top-10">
          <button 
            onClick={() => { audioService.playUiSound('click'); onOpenMap(); }} 
            className="bg-rpg-gold text-black p-4 md:p-6 rounded-full border-4 md:border-8 border-rpg-slate shadow-2xl active:scale-95 hover:bg-white transition-all group"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 md:h-10 md:w-10 group-hover:rotate-12 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
          </button>
      </div>

      <button onClick={() => { audioService.playUiSound('click'); onOpenSpells(); }} className={`${btnClass} text-rpg-blue hover:text-cyan-200`}>
        <svg xmlns="http://www.w3.org/2000/svg" className={iconSize} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg>
        <span className={textClass}>Magic</span>
      </button>

      <button onClick={() => { audioService.playUiSound('click'); onOpenSettings?.(); }} className={`${btnClass} text-gray-400 hover:text-white`}>
        <svg xmlns="http://www.w3.org/2000/svg" className={iconSize} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
        <span className={textClass}>System</span>
      </button>
    </footer>
  );
};
