import React from 'react';
import { audioService } from '../services/audioService';
import { User, Backpack, Compass, BookOpen, Settings, ScrollText } from 'lucide-react';

interface FooterProps {
  onOpenMap: () => void;
  onOpenInventory: () => void;
  onOpenHero: () => void;
  onOpenSettings?: () => void;
  onOpenSpells: () => void;
  onOpenQuests?: () => void;
  activeQuestCount?: number;
}

export const Footer: React.FC<FooterProps> = ({
  onOpenMap,
  onOpenInventory,
  onOpenHero,
  onOpenSettings,
  onOpenSpells,
  onOpenQuests,
  activeQuestCount = 0,
}) => {
  const items = [
    { label: 'Hero', icon: User, onClick: onOpenHero, accent: 'text-stone-300 hover:text-rpg-gold' },
    { label: 'Bag', icon: Backpack, onClick: onOpenInventory, accent: 'text-stone-300 hover:text-white' },
    {
      label: 'Quests',
      icon: ScrollText,
      onClick: () => onOpenQuests?.(),
      accent: 'text-amber-300 hover:text-rpg-gold',
      badge: activeQuestCount > 0 ? activeQuestCount : undefined,
    },
    { label: 'Map', icon: Compass, onClick: onOpenMap, accent: 'text-rpg-gold hover:text-amber-300', primary: true },
    { label: 'Magic', icon: BookOpen, onClick: onOpenSpells, accent: 'text-sky-300 hover:text-sky-200' },
    { label: 'System', icon: Settings, onClick: () => onOpenSettings?.(), accent: 'text-stone-400 hover:text-white' }
  ];

  return (
    <footer className="w-full bg-stone-950/90 backdrop-blur-md border-t border-stone-800/80 py-1.5 px-3 z-40 shrink-0">
      <div className="max-w-lg mx-auto flex items-center justify-around gap-1">
        {items.map(item => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => {
                audioService.playUiSound('click');
                item.onClick();
              }}
              className={`relative flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg transition-all active:scale-95 ${
                item.primary
                  ? 'bg-rpg-gold/15 border border-rpg-gold/50 text-rpg-gold hover:bg-rpg-gold hover:text-black font-bold'
                  : `${item.accent} hover:bg-stone-900`
              }`}
            >
              <Icon size={15} />
              <span className="text-[11px] font-medium tracking-wide">{item.label}</span>
              {item.badge !== undefined && (
                <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-rpg-gold text-stone-950 text-[9px] font-bold">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </footer>
  );
};

