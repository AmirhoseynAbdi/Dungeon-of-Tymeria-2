import React, { useState } from 'react';
import { Agent, WorldNode } from '../types';
import { assetService } from '../services/assetService';
import { splitPortraitIndicators } from '../services/statusEffectService';
import { ChevronDown, ChevronUp, ArrowUpCircle } from 'lucide-react';

interface CharacterHeaderProps {
  agent: Agent;
  location?: WorldNode;
  activeQuestCount?: number;
  onReset: () => void;
  onOpenHero?: () => void;
  onOpenLevelUp?: () => void;
  onOpenInventory?: () => void;
  onOpenMap?: () => void;
  onOpenQuests?: () => void;
  onOpenSpells?: () => void;
  onOpenTutorials?: () => void;
  onOpenSettings?: () => void;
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
  onOpenInventory,
  onOpenMap,
  onOpenQuests,
  onOpenSpells,
  onOpenTutorials,
  onOpenSettings,
  onShuffleTurn,
  onSkipCard,
  canSkipCard = false,
}) => {
  const [mobileMenuExpanded, setMobileMenuExpanded] = useState(false);
  const { stats } = agent;
  const unspentStatPoints = stats.unspentStatPoints || 0;
  const bagCount = (agent.inventory || []).reduce((sum, item) => sum + (item.quantity || 0), 0);
  const { all: activeConditions } = splitPortraitIndicators(agent);

  const hpPct = Math.max(0, Math.min(100, Math.round((stats.hp / Math.max(1, stats.maxHp)) * 100)));
  const mpPct = Math.max(0, Math.min(100, Math.round((stats.mana / Math.max(1, stats.maxMana)) * 100)));
  const staPct = Math.max(
    0,
    Math.min(100, Math.round((stats.stamina / Math.max(1, stats.maxStamina)) * 100))
  );

  const runMenuAction = (fn?: () => void) => {
    setMobileMenuExpanded(false);
    fn?.();
  };

  return (
    <>
      {/* TOP-LEFT: MINIMALIST HERO SUMMARY */}
      <div
        data-spotlight-id="hero-hud"
        className="fixed top-2.5 left-2.5 sm:top-4 sm:left-4 z-40 pointer-events-auto select-none"
      >
        <button
          type="button"
          onClick={onOpenHero}
          title="Inspect Hero Character Sheet & Equipment"
          aria-label="Inspect Hero Character Sheet and Equipment"
          className="text-left cursor-pointer group flex items-center gap-2.5 sm:gap-3 p-2 sm:p-2.5 rounded-xl bg-[#111316]/88 hover:bg-[#16191e]/95 border border-white/10 hover:border-[#d9b664]/50 shadow-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9b664]"
        >
          {/* Portrait */}
          <div className="relative w-11 h-11 sm:w-14 sm:h-14 rounded-lg border border-white/15 bg-[#0b0d0e] overflow-hidden shrink-0">
            <img
              src={assetService.getAvatarUrl(agent.icon)}
              alt={agent.name}
              className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-200"
            />
          </div>

          {/* Identity + 3 Clean Meters */}
          <div className="flex flex-col min-w-[110px] sm:w-36 gap-1">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-serif font-semibold text-xs sm:text-sm text-stone-100 truncate">
                {agent.name}
              </span>
              <span className="font-mono text-[10px] text-[#d9b664] shrink-0 tabular-nums">
                Lv.{agent.level}
              </span>
            </div>

            {/* HP / MP / STA Slim Bars */}
            <div className="space-y-1">
              <div className="flex items-center gap-1.5">
                <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-[#e05252] transition-all duration-200"
                    style={{ width: `${hpPct}%` }}
                  />
                </div>
                <span className="hidden sm:inline font-mono text-[9px] text-stone-300 w-10 text-right tabular-nums">
                  {stats.hp}/{stats.maxHp}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <div className="flex-1 h-1 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-[#5b95f9] transition-all duration-200"
                    style={{ width: `${mpPct}%` }}
                  />
                </div>
                <span className="hidden sm:inline font-mono text-[9px] text-stone-400 w-10 text-right tabular-nums">
                  {stats.mana}mp
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <div className="flex-1 h-1 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-[#d99b38] transition-all duration-200"
                    style={{ width: `${staPct}%` }}
                  />
                </div>
                <span className="hidden sm:inline font-mono text-[9px] text-stone-400 w-10 text-right tabular-nums">
                  {stats.stamina}st
                </span>
              </div>
            </div>

            {/* Unboxed Metadata Line */}
            <div className="flex items-center justify-between text-[10px] font-mono text-stone-400 tabular-nums pt-0.5">
              <span>AC {stats.ac}</span>
              <span className="text-[#d9b664]">{agent.gold}g</span>
              {activeConditions.length > 0 && (
                <span className="text-amber-300">· {activeConditions.length}fx</span>
              )}
            </div>
          </div>
        </button>

        {unspentStatPoints > 0 && (
          <button
            type="button"
            data-testid="header-levelup-btn"
            onClick={() => (onOpenLevelUp ? onOpenLevelUp() : onOpenHero?.())}
            className="mt-2 w-full px-2.5 py-1.5 rounded-lg bg-[#d9b664] hover:bg-[#e5c67a] text-[#0b0d0e] font-semibold text-[11px] flex items-center justify-between gap-2 shadow-lg cursor-pointer transition-colors"
          >
            <span className="flex items-center gap-1.5">
              <ArrowUpCircle size={13} />
              Level Up
            </span>
            <span className="font-mono font-bold">+{unspentStatPoints} pts</span>
          </button>
        )}
      </div>

      {/* TOP-RIGHT: MINIMALIST GAME MENU */}
      <div
        data-spotlight-id="game-menu"
        className="fixed top-2.5 right-2.5 sm:top-4 sm:right-4 z-40 pointer-events-auto select-none"
      >
        <div className="w-40 sm:w-52 rounded-xl bg-[#111316]/88 border border-white/10 shadow-lg overflow-hidden">
          {/* Header Row */}
          <button
            type="button"
            data-testid="mobile-menu-toggle"
            onClick={() => setMobileMenuExpanded((prev) => !prev)}
            className="w-full px-3 py-2 flex items-center justify-between border-b border-white/[0.08] text-stone-200 sm:cursor-default"
          >
            <span className="text-[11px] font-semibold tracking-wider uppercase text-stone-400">
              Menu
            </span>
            <span className="sm:hidden text-stone-400">
              {mobileMenuExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            </span>
          </button>

          {/* Compact Mobile Quick Row */}
          {!mobileMenuExpanded && (
            <div className="sm:hidden grid grid-cols-3 divide-x divide-white/[0.08] text-[11px] font-medium text-stone-200 text-center">
              <button
                type="button"
                onClick={onOpenInventory}
                className="py-1.5 hover:bg-white/[0.05] active:bg-white/10"
              >
                Bag ({bagCount})
              </button>
              <button
                type="button"
                onClick={onOpenMap}
                className="py-1.5 hover:bg-white/[0.05] active:bg-white/10"
              >
                Map
              </button>
              <button
                type="button"
                onClick={onOpenQuests}
                className="py-1.5 hover:bg-white/[0.05] active:bg-white/10"
              >
                Quests{activeQuestCount > 0 ? ` (${activeQuestCount})` : ''}
              </button>
            </div>
          )}

          {/* Menu List */}
          <div
            className={`${
              mobileMenuExpanded ? 'flex' : 'hidden sm:flex'
            } flex-col divide-y divide-white/[0.06] text-xs font-medium text-stone-200`}
          >
            <button
              type="button"
              onClick={() => runMenuAction(onOpenInventory)}
              className="px-3 py-2 text-left hover:bg-white/[0.05] hover:text-white flex items-center justify-between transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>inventory</span>
              <span className="text-[11px] font-mono text-stone-400 tabular-nums">{bagCount}</span>
            </button>

            <button
              type="button"
              onClick={() => runMenuAction(onOpenMap)}
              className="px-3 py-2 text-left hover:bg-white/[0.05] hover:text-white flex items-center justify-between gap-2 transition-colors cursor-pointer whitespace-nowrap"
              title={location ? `Current Location: ${location.name}` : 'Open World Map'}
            >
              <span>map</span>
              {location && (
                <span className="text-[11px] text-stone-400 truncate max-w-[120px]">
                  {location.name}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => runMenuAction(onOpenQuests)}
              className="px-3 py-2 text-left hover:bg-white/[0.05] hover:text-white flex items-center justify-between transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>quests</span>
              {activeQuestCount > 0 && (
                <span className="text-[11px] font-mono font-semibold text-[#d9b664] tabular-nums">
                  {activeQuestCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => runMenuAction(onOpenHero)}
              className="px-3 py-2 text-left hover:bg-white/[0.05] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              hero &amp; stats
            </button>

            <button
              type="button"
              onClick={() => runMenuAction(onOpenSpells)}
              className="px-3 py-2 text-left hover:bg-white/[0.05] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              magic
            </button>

            <button
              type="button"
              data-testid="menu-tutorials-btn"
              onClick={() => runMenuAction(onOpenTutorials)}
              className="px-3 py-2 text-left hover:bg-white/[0.05] hover:text-[#d9b664] transition-colors cursor-pointer whitespace-nowrap"
            >
              tutorials
            </button>

            <div className="px-3 py-2 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => runMenuAction(onShuffleTurn)}
                className="hover:text-[#d9b664] transition-colors cursor-pointer whitespace-nowrap"
                title="Pass Turn & Reshuffle Location Deck"
              >
                next turn
              </button>
              {canSkipCard && onSkipCard && (
                <button
                  type="button"
                  onClick={() => runMenuAction(onSkipCard)}
                  className="text-[11px] text-stone-400 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                  title="Skip current encounter card"
                >
                  skip
                </button>
              )}
            </div>

            <div className="px-3 py-2 flex items-center justify-between gap-2 text-stone-400">
              <button
                type="button"
                onClick={() => runMenuAction(onOpenSettings)}
                className="hover:text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                settings
              </button>
              <button
                type="button"
                onClick={() => runMenuAction(onReset)}
                className="text-[11px] hover:text-rose-300 transition-colors cursor-pointer whitespace-nowrap"
                title="Return to Title Screen"
              >
                title
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
