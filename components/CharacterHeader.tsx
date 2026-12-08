import React, { useEffect, useRef, useState } from 'react';
import { Agent, WorldNode } from '../types';
import { assetService } from '../services/assetService';
import { splitPortraitIndicators } from '../services/statusEffectService';
import {
  ArrowUpCircle,
  BookOpen,
  Compass,
  FastForward,
  HelpCircle,
  LogOut,
  Map as MapIcon,
  MoreHorizontal,
  RotateCcw,
  ScrollText,
  Settings,
  Shuffle,
  User,
} from 'lucide-react';

interface CharacterHeaderProps {
  agent: Agent;
  location?: WorldNode;
  activeQuestCount?: number;
  chronicleCount?: number;
  onReset: () => void;
  onOpenHero?: () => void;
  onOpenLevelUp?: () => void;
  onOpenInventory?: () => void;
  onOpenMap?: () => void;
  onOpenQuests?: () => void;
  onOpenChronicle?: () => void;
  onOpenSpells?: () => void;
  onOpenTutorials?: () => void;
  onReplayIntro?: () => void;
  onOpenSettings?: () => void;
  onToggleLog?: () => void;
  onShuffleTurn?: () => void;
  onSkipCard?: () => void;
  canSkipCard?: boolean;
}

export const CharacterHeader: React.FC<CharacterHeaderProps> = ({
  agent,
  location,
  activeQuestCount = 0,
  onReset,
  onOpenHero,
  onOpenLevelUp,
  onOpenMap,
  onOpenQuests,
  onOpenTutorials,
  onReplayIntro,
  onOpenSettings,
  onToggleLog,
  onShuffleTurn,
  onSkipCard,
  canSkipCard = false,
}) => {
  const [moreOpen, setMoreOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  const { stats } = agent;
  const unspentStatPoints = stats.unspentStatPoints || 0;
  const { all: activeConditions } = splitPortraitIndicators(agent);

  const hpPct = Math.max(0, Math.min(100, Math.round((stats.hp / Math.max(1, stats.maxHp)) * 100)));
  const mpPct = Math.max(0, Math.min(100, Math.round((stats.mana / Math.max(1, stats.maxMana)) * 100)));
  const staPct = Math.max(
    0,
    Math.min(100, Math.round((stats.stamina / Math.max(1, stats.maxStamina)) * 100))
  );

  useEffect(() => {
    if (!moreOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false);
    };
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [moreOpen]);

  const runAction = (fn?: () => void) => {
    setMoreOpen(false);
    fn?.();
  };

  return (
    <>
      {/* TOP-LEFT: COMPACT CANDLELIGHT HERO PLAQUE */}
      <div
        data-spotlight-id="hero-hud"
        className="fixed top-2.5 left-2.5 sm:top-4 sm:left-4 z-40 pointer-events-auto select-none"
      >
        <button
          type="button"
          data-testid="hud-hero-plaque"
          onClick={onOpenHero}
          title="Open Character Hub (Stats, Inventory & Grimoire)"
          aria-label="Open Character Hub"
          className="text-left cursor-pointer group flex items-center gap-2.5 p-2 sm:p-2.5 bg-[#16120e]/88 hover:bg-[#221c16]/95 shadow-lg transition-colors"
        >
          <div className="relative w-11 h-11 sm:w-12 sm:h-12 rpg-portrait-frame bg-[#120f0c] overflow-hidden shrink-0">
            <img
              src={assetService.getAvatarUrl(agent.icon)}
              alt={agent.name}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-top"
            />
          </div>

          <div className="flex flex-col min-w-[100px] sm:w-40 gap-1">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-serif font-bold text-[11px] sm:text-xs text-[#f4ead5] truncate max-w-[90px] sm:max-w-none">
                {agent.name}
              </span>
              <span className="font-mono text-[10px] font-bold text-[#dfb563] shrink-0 tabular-nums">
                Lv.{agent.level}
              </span>
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-1.5">
                <div className="flex-1 h-2.5 pixel-bar-track overflow-hidden">
                  <div
                    className="h-full bg-[#cf564e] pixel-bar-fill transition-all duration-200"
                    style={{ width: `${hpPct}%` }}
                  />
                </div>
                <span className="hidden sm:inline font-mono text-[10px] text-[#f4ead5] w-11 text-right tabular-nums">
                  {stats.hp}/{stats.maxHp}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <div className="flex-1 h-2 pixel-bar-track overflow-hidden">
                  <div
                    className="h-full bg-[#6c9be8] pixel-bar-fill transition-all duration-200"
                    style={{ width: `${mpPct}%` }}
                  />
                </div>
                <span className="hidden sm:inline font-mono text-[10px] text-[#b6a68d] w-11 text-right tabular-nums">
                  {stats.mana}mp
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <div className="flex-1 h-2 pixel-bar-track overflow-hidden">
                  <div
                    className="h-full bg-[#dfb563] pixel-bar-fill transition-all duration-200"
                    style={{ width: `${staPct}%` }}
                  />
                </div>
                <span className="hidden sm:inline font-mono text-[10px] text-[#b6a68d] w-11 text-right tabular-nums">
                  {stats.stamina}st
                </span>
              </div>
            </div>

            <div className="hidden sm:flex items-center justify-between text-[10px] font-mono text-[#b6a68d] tabular-nums pt-0.5">
              <span>AC {stats.ac}</span>
              <span className="text-[#dfb563]">{agent.gold}g</span>
              {activeConditions.length > 0 && (
                <span className="text-[#dfb563]">· {activeConditions.length}fx</span>
              )}
            </div>
          </div>
        </button>

        {unspentStatPoints > 0 && (
          <button
            type="button"
            data-testid="header-levelup-btn"
            onClick={() => (onOpenLevelUp ? onOpenLevelUp() : onOpenHero?.())}
            className="mt-1.5 w-full px-2.5 py-1.5 rounded-lg bg-[#dfb563] hover:bg-[#ecc981] text-[#120f0c] font-semibold text-[11px] flex items-center justify-between gap-2 shadow-lg cursor-pointer transition-colors"
          >
            <span className="flex items-center gap-1.5">
              <ArrowUpCircle size={13} />
              Level Up
            </span>
            <span className="font-mono font-bold tabular-nums">+{unspentStatPoints}</span>
          </button>
        )}
      </div>

      {/* TOP-RIGHT: UNIFIED 3-HUB DOCK + COMPACT MORE POPOVER */}
      <div
        ref={popoverRef}
        data-spotlight-id="game-menu"
        className="fixed top-2.5 right-2.5 sm:top-4 sm:right-4 z-40 pointer-events-auto select-none flex flex-col items-end gap-2"
      >
        <nav
          aria-label="Primary Game Hubs"
          className="flex items-center gap-1 p-1 bg-[#16120e]/88 shadow-lg"
        >
          <button
            type="button"
            data-testid="hud-character-btn"
            onClick={() => runAction(onOpenHero)}
            className="min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-lg hover:bg-[#241d17] text-[#f4ead5] hover:text-[#dfb563] text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <User size={14} className="text-[#dfb563] shrink-0" />
            <span className="hidden sm:inline">Character</span>
          </button>

          <button
            type="button"
            data-testid="menu-story-quests-btn"
            onClick={() => runAction(onOpenQuests)}
            className="min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-lg hover:bg-[#241d17] text-[#f4ead5] hover:text-[#dfb563] text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <BookOpen size={14} className="text-[#dfb563] shrink-0" />
            <span className="hidden sm:inline">Journal</span>
            {activeQuestCount > 0 && (
              <span className="font-mono text-[11px] font-semibold text-[#dfb563] tabular-nums">
                {activeQuestCount}
              </span>
            )}
          </button>

          <button
            type="button"
            data-testid="hud-map-btn"
            onClick={() => runAction(onOpenMap)}
            title={location ? `Current Location: ${location.name}` : 'Open World Map'}
            className="min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-lg hover:bg-[#241d17] text-[#f4ead5] hover:text-[#dfb563] text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <MapIcon size={14} className="text-[#dfb563] shrink-0" />
            <span className="hidden sm:inline">Map</span>
            {location && (
              <span className="hidden lg:inline text-[11px] text-[#b6a68d] truncate max-w-[110px]">
                · {location.name}
              </span>
            )}
          </button>

          <div className="w-px h-5 bg-[#e8ce9e]/14 mx-0.5" aria-hidden="true" />

          {canSkipCard && onSkipCard && (
            <button
              type="button"
              data-testid="hud-skip-card-btn"
              onClick={() => runAction(onSkipCard)}
              title="Skip current encounter card"
              className="min-h-[40px] px-2.5 py-1.5 rounded-lg hover:bg-[#241d17] text-[#b6a68d] hover:text-[#f4ead5] text-xs font-medium inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
            >
              <FastForward size={13} />
              <span className="hidden md:inline">Skip</span>
            </button>
          )}

          <button
            type="button"
            data-testid="hud-more-btn"
            aria-label="More Actions"
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen((v) => !v)}
            className={`min-h-[40px] min-w-[40px] px-2 rounded-lg inline-flex items-center justify-center transition-colors cursor-pointer ${
              moreOpen
                ? 'bg-[#241d17] text-[#dfb563]'
                : 'text-[#b6a68d] hover:bg-[#241d17] hover:text-[#f4ead5]'
            }`}
          >
            <MoreHorizontal size={16} />
          </button>
        </nav>

        {/* Compact Utility Popover */}
        {moreOpen && (
          <div
            data-testid="hud-more-menu"
            className="w-52 bg-[#16120e]/96 shadow-2xl overflow-hidden divide-y divide-[#e8ce9e]/8 text-xs text-[#f4ead5]"
          >
            <div className="p-1.5 space-y-0.5">
              {onShuffleTurn && (
                <button
                  type="button"
                  data-testid="hud-next-turn-btn"
                  onClick={() => runAction(onShuffleTurn)}
                  className="w-full px-3 py-2 rounded-lg hover:bg-[#241d17] text-left flex items-center gap-2.5 transition-colors cursor-pointer"
                >
                  <Shuffle size={14} className="text-[#dfb563]" />
                  <span>Next Turn</span>
                </button>
              )}
              {canSkipCard && onSkipCard && (
                <button
                  type="button"
                  onClick={() => runAction(onSkipCard)}
                  className="w-full px-3 py-2 rounded-lg hover:bg-[#241d17] text-left flex items-center gap-2.5 transition-colors cursor-pointer md:hidden"
                >
                  <FastForward size={14} className="text-[#b6a68d]" />
                  <span>Skip Card</span>
                </button>
              )}
              {onToggleLog && (
                <button
                  type="button"
                  data-testid="hud-log-btn"
                  onClick={() => runAction(onToggleLog)}
                  className="w-full px-3 py-2 rounded-lg hover:bg-[#241d17] text-left flex items-center gap-2.5 transition-colors cursor-pointer"
                >
                  <ScrollText size={14} className="text-[#b6a68d]" />
                  <span>Activity Log</span>
                </button>
              )}
            </div>

            <div className="p-1.5 space-y-0.5">
              {onOpenTutorials && (
                <button
                  type="button"
                  data-testid="menu-tutorials-btn"
                  onClick={() => runAction(onOpenTutorials)}
                  className="w-full px-3 py-2 rounded-lg hover:bg-[#241d17] text-left flex items-center gap-2.5 transition-colors cursor-pointer"
                >
                  <HelpCircle size={14} className="text-[#dfb563]" />
                  <span>Tutorials</span>
                </button>
              )}
              {onReplayIntro && (
                <button
                  type="button"
                  data-testid="menu-replay-intro-btn"
                  onClick={() => runAction(onReplayIntro)}
                  className="w-full px-3 py-2 rounded-lg hover:bg-[#241d17] text-left flex items-center gap-2.5 transition-colors cursor-pointer"
                >
                  <RotateCcw size={14} className="text-[#dfb563]" />
                  <span>Replay Intro</span>
                </button>
              )}
              {onOpenSettings && (
                <button
                  type="button"
                  data-testid="hud-settings-btn"
                  onClick={() => runAction(onOpenSettings)}
                  className="w-full px-3 py-2 rounded-lg hover:bg-[#241d17] text-left flex items-center gap-2.5 transition-colors cursor-pointer"
                >
                  <Settings size={14} className="text-[#b6a68d]" />
                  <span>Settings</span>
                </button>
              )}
              <button
                type="button"
                data-testid="hud-title-btn"
                onClick={() => runAction(onReset)}
                className="w-full px-3 py-2 rounded-lg hover:bg-[#2a1917] text-left text-[#e09d97] flex items-center gap-2.5 transition-colors cursor-pointer"
              >
                <LogOut size={14} />
                <span>Title Screen</span>
              </button>
            </div>

            {location && (
              <div className="px-3.5 py-2 text-[11px] text-[#8f806b] flex items-center gap-1.5 bg-[#120f0c]/60">
                <Compass size={12} className="text-[#dfb563] shrink-0" />
                <span className="truncate">{location.name}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
};
