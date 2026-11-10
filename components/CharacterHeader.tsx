import React, { useState } from 'react';
import { Agent, WorldNode } from '../types';
import { assetService } from '../services/assetService';
import { ChevronDown, ChevronUp } from 'lucide-react';

interface CharacterHeaderProps {
  agent: Agent;
  location?: WorldNode;
  activeQuestCount?: number;
  onReset: () => void;
  onOpenHero?: () => void;
  onOpenInventory?: () => void;
  onOpenMap?: () => void;
  onOpenQuests?: () => void;
  onOpenSpells?: () => void;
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
  onOpenInventory,
  onOpenMap,
  onOpenQuests,
  onOpenSpells,
  onOpenSettings,
  onShuffleTurn,
  onSkipCard,
  canSkipCard = false,
}) => {
  const [mobileMenuExpanded, setMobileMenuExpanded] = useState(false);
  const { stats } = agent;
  const bagCount = (agent.inventory || []).reduce((sum, item) => sum + (item.quantity || 0), 0);

  const statBars = [
    {
      id: 'hp',
      label: `HP ${stats.hp}/${stats.maxHp}`,
      pct: Math.max(8, Math.min(100, Math.round((stats.hp / Math.max(1, stats.maxHp)) * 100))),
      fill: 'linear-gradient(180deg, #c94635 0%, #96291c 100%)',
    },
    {
      id: 'sta',
      label: `STA ${stats.stamina}/${stats.maxStamina}`,
      pct: Math.max(8, Math.min(100, Math.round((stats.stamina / Math.max(1, stats.maxStamina)) * 100))),
      fill: 'linear-gradient(180deg, #d48832 0%, #9e5c16 100%)',
    },
    {
      id: 'xp',
      label: `XP ${stats.xp}/${stats.maxXp}`,
      pct: Math.max(15, Math.min(100, Math.round((stats.xp / Math.max(1, stats.maxXp)) * 100) || 45)),
      fill: 'linear-gradient(180deg, #d1b236 0%, #9c8119 100%)',
    },
    {
      id: 'def',
      label: `AC ${stats.ac} · CON ${stats.con}`,
      pct: Math.max(20, Math.min(100, Math.round((stats.ac / 20) * 100))),
      fill: 'linear-gradient(180deg, #5ca146 0%, #3b6e2a 100%)',
    },
    {
      id: 'mp',
      label: `MANA ${stats.mana}/${stats.maxMana}`,
      pct: Math.max(10, Math.min(100, Math.round((stats.mana / Math.max(1, stats.maxMana)) * 100))),
      fill: 'linear-gradient(180deg, #478ab3 0%, #2a5b7a 100%)',
    },
    {
      id: 'pwr',
      label: `PWR ${agent.power} · STR ${stats.str}`,
      pct: Math.max(18, Math.min(100, Math.round((agent.power / 40) * 100))),
      fill: 'linear-gradient(180deg, #875094 0%, #5b2f66 100%)',
    },
  ];

  const runMenuAction = (fn?: () => void) => {
    setMobileMenuExpanded(false);
    fn?.();
  };

  return (
    <>
      {/* =====================================================================
          TOP-LEFT: CHISELED STONE PLAYER PORTRAIT & 6 COLORED STAT BARS PANEL
      ===================================================================== */}
      <div className="fixed top-2 left-2 sm:top-3.5 sm:left-3.5 z-40 pointer-events-auto select-none">
        <div
          onClick={onOpenHero}
          title="Click to inspect Hero Character Sheet & Equipment"
          className="relative cursor-pointer group flex items-stretch gap-1.5 sm:gap-2.5 p-1.5 sm:p-2.5 rounded-[4px] bg-[#2e2c29] border-[2px] sm:border-[3px] border-[#6b655b] shadow-[0_10px_28px_rgba(0,0,0,0.92),inset_0_0_0_2px_#1c1a18] hover:border-[#bba063] transition-colors"
        >
          {/* Circular Top-Left Corner Crest Medallion */}
          <div className="absolute -top-2 -left-2 sm:-top-2.5 sm:-left-2.5 w-6 h-6 sm:w-9 sm:h-9 rounded-full bg-gradient-to-b from-[#6e675c] to-[#36322d] border-2 border-[#1c1a17] shadow-lg flex items-center justify-center z-20">
            <div className="w-5 h-5 sm:w-7 sm:h-7 rounded-full bg-[#24211d] border border-[#8c8273] flex items-center justify-center text-[9px] sm:text-[11px] font-serif font-bold text-[#e8cf8c]">
              L{agent.level}
            </div>
          </div>

          {/* Left Column: Framed Portrait + Bottom Nameplate */}
          <div className="flex flex-col w-14 sm:w-24 shrink-0">
            <div className="relative w-14 h-14 sm:w-24 sm:h-24 rounded-[2px] border sm:border-2 border-[#756953] bg-[#1a1815] overflow-hidden shadow-inner">
              <img
                src={assetService.getAvatarUrl(agent.icon)}
                alt={agent.name}
                className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
              />
              <div className="absolute inset-0 ring-1 ring-inset ring-black/60 pointer-events-none" />
            </div>
            {/* Stone Plaque Under Portrait */}
            <div className="mt-1 sm:mt-1.5 px-1 sm:px-1.5 py-0.5 sm:py-1 bg-[#252320] border border-[#575148] text-center shadow-inner">
              <div className="font-serif font-bold text-[9px] sm:text-xs text-[#dfd3bc] leading-tight truncate">
                {agent.name}
              </div>
              <div className="font-serif text-[8px] sm:text-[10px] text-[#c9ad68] leading-tight">
                {agent.gold}g
              </div>
            </div>
          </div>

          {/* Right Column: 6 Stacked Recessed Colored Stat Bars */}
          <div className="flex flex-col justify-between py-0.5 w-16 sm:w-32">
            {statBars.map((bar) => (
              <div
                key={bar.id}
                title={bar.label}
                className="relative w-full h-2 sm:h-3.5 bg-[#1b1a18] border border-[#59534a] rounded-[1px] p-[1px] shadow-inner flex items-center"
              >
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${bar.pct}%`,
                    background: bar.fill,
                  }}
                />
                <span className="hidden sm:flex absolute inset-0 items-center justify-end pr-1 text-[9px] font-mono text-[#e8dfd1]/85 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] pointer-events-none">
                  {bar.label.split(' ')[1]}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* =====================================================================
          TOP-RIGHT: CHISELED STONE & AGED PARCHMENT VERTICAL "MENU" TABLET
          (Always expanded on Desktop; Compact quick-bar + expandable drawer on Mobile)
      ===================================================================== */}
      <div className="fixed top-2 right-2 sm:top-3.5 sm:right-3.5 z-40 pointer-events-auto select-none">
        <div className="w-32 sm:w-44 rounded-[4px] bg-[#454039] border-[2px] sm:border-[3px] border-[#6e685e] p-1 sm:p-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.95),inset_0_0_0_2px_#211f1c]">
          {/* Dark Stone Header Band with Gold "MENU" Title */}
          <button
            type="button"
            data-testid="mobile-menu-toggle"
            onClick={() => setMobileMenuExpanded((prev) => !prev)}
            className="w-full bg-gradient-to-b from-[#4d4840] to-[#302d28] border border-[#24211d] border-b-2 border-b-[#a88943] py-1 sm:py-1.5 px-2 flex items-center justify-center gap-1 shadow-inner sm:cursor-default"
          >
            <span className="font-serif font-bold text-xs sm:text-base tracking-[0.18em] text-[#e0bc6b] uppercase drop-shadow-[0_2px_2px_rgba(0,0,0,0.9)]">
              MENU
            </span>
            <span className="sm:hidden text-[#e0bc6b]">
              {mobileMenuExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            </span>
          </button>

          {/* Compact Mobile Quick Row (visible on mobile when menu drawer is collapsed) */}
          {!mobileMenuExpanded && (
            <div
              className="sm:hidden grid grid-cols-3 divide-x divide-[#6e614c]/55 border border-[#29241d] text-[10px] font-serif font-bold text-[#1a1612] text-center shadow-inner"
              style={{
                background: 'linear-gradient(180deg, #cfc1a6 0%, #9e8f74 100%)',
              }}
            >
              <button
                type="button"
                onClick={onOpenInventory}
                className="py-1 active:bg-[#3b3328]/25"
              >
                bag ({bagCount})
              </button>
              <button
                type="button"
                onClick={onOpenMap}
                className="py-1 active:bg-[#3b3328]/25"
              >
                map
              </button>
              <button
                type="button"
                onClick={onOpenQuests}
                className="py-1 active:bg-[#3b3328]/25 relative"
              >
                quests
                {activeQuestCount > 0 && (
                  <span className="ml-0.5 px-1 rounded-full bg-[#8c2d19] text-white text-[8px]">
                    {activeQuestCount}
                  </span>
                )}
              </button>
            </div>
          )}

          {/* Full Aged Parchment Vertical Menu List (Always shown on sm+, or when expanded on mobile) */}
          <div
            className={`${
              mobileMenuExpanded ? 'flex' : 'hidden sm:flex'
            } flex-col divide-y divide-[#6e614c]/55 border border-[#29241d] px-2 sm:px-2.5 py-0.5 sm:py-1 shadow-inner`}
            style={{
              background:
                'linear-gradient(180deg, #cfc1a6 0%, #bdad91 55%, #9e8f74 100%)',
            }}
          >
            <button
              type="button"
              onClick={() => runMenuAction(onOpenInventory)}
              className="py-1 sm:py-1.5 text-left font-serif font-semibold text-xs sm:text-sm text-[#1a1612] hover:text-[#6e2614] flex items-center justify-between transition-colors cursor-pointer"
            >
              <span>inventory</span>
              <span className="text-[10px] font-mono font-bold px-1.5 py-0.2 rounded bg-[#3b3328]/20 text-[#2b241b]">
                {bagCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => runMenuAction(onOpenMap)}
              className="py-1 sm:py-1.5 text-left font-serif font-semibold text-xs sm:text-sm text-[#1a1612] hover:text-[#6e2614] flex items-center justify-between transition-colors cursor-pointer"
              title={location ? `Current Location: ${location.name}` : 'Open World Map'}
            >
              <span>map</span>
              {location && (
                <span className="text-[9px] font-serif italic text-[#3d3427] truncate max-w-[65px]">
                  {location.name}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => runMenuAction(onOpenQuests)}
              className="py-1 sm:py-1.5 text-left font-serif font-semibold text-xs sm:text-sm text-[#1a1612] hover:text-[#6e2614] flex items-center justify-between transition-colors cursor-pointer"
            >
              <span>quests</span>
              {activeQuestCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-[#8c2d19] text-[#fff5e1] text-[10px] font-bold">
                  {activeQuestCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => runMenuAction(onOpenHero)}
              className="py-1 sm:py-1.5 text-left font-serif font-semibold text-xs sm:text-sm text-[#1a1612] hover:text-[#6e2614] flex items-center justify-between transition-colors cursor-pointer"
            >
              <span>hero & stats</span>
            </button>

            <button
              type="button"
              onClick={() => runMenuAction(onOpenSpells)}
              className="py-1 sm:py-1.5 text-left font-serif font-semibold text-xs sm:text-sm text-[#1a1612] hover:text-[#6e2614] flex items-center justify-between transition-colors cursor-pointer"
            >
              <span>magic</span>
            </button>

            <div className="py-1 sm:py-1.5 flex items-center justify-between gap-1">
              <button
                type="button"
                onClick={() => runMenuAction(onShuffleTurn)}
                className="font-serif font-semibold text-xs sm:text-sm text-[#1a1612] hover:text-[#6e2614] transition-colors cursor-pointer"
                title="Pass Turn & Reshuffle Location Deck"
              >
                next turn
              </button>
              {canSkipCard && onSkipCard && (
                <button
                  type="button"
                  onClick={() => runMenuAction(onSkipCard)}
                  className="text-[10px] font-serif font-bold px-1.5 py-0.5 rounded bg-[#3b3328]/20 hover:bg-[#3b3328]/35 text-[#241e16] transition-colors cursor-pointer"
                  title="Skip current encounter card"
                >
                  skip
                </button>
              )}
            </div>

            <div className="py-1 sm:py-1.5 flex items-center justify-between gap-1">
              <button
                type="button"
                onClick={() => runMenuAction(onOpenSettings)}
                className="font-serif font-semibold text-xs sm:text-sm text-[#1a1612] hover:text-[#6e2614] transition-colors cursor-pointer"
              >
                settings
              </button>
              <button
                type="button"
                onClick={() => runMenuAction(onReset)}
                className="text-[10px] font-serif font-bold px-1.5 py-0.5 rounded bg-[#3b3328]/20 hover:bg-[#8c2d19] hover:text-white text-[#241e16] transition-colors cursor-pointer"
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
