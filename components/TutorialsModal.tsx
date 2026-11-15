import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Compass,
  FlaskConical,
  Map as MapIcon,
  Play,
  ScrollText,
  Search,
  Swords,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  ALCHEMY_RECIPE_GUIDE,
  STAT_GUIDE_ENTRIES,
  TUTORIAL_TABS,
  TutorialTab,
  getTutorialTabById,
  searchTutorialContent,
} from '../services/tutorialService';
import { audioService } from '../services/audioService';

interface TutorialsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onReplayIntro?: () => void;
  initialTab?: TutorialTab['id'];
}

const TAB_ICONS: Record<TutorialTab['id'], React.ReactNode> = {
  overview: <Compass size={14} />,
  combat: <Swords size={14} />,
  stats: <TrendingUp size={14} />,
  world: <MapIcon size={14} />,
  quests: <ScrollText size={14} />,
};

export const TutorialsModal: React.FC<TutorialsModalProps> = ({
  isOpen,
  onClose,
  onReplayIntro,
  initialTab = 'overview',
}) => {
  const [activeTabId, setActiveTabId] = useState<TutorialTab['id']>(initialTab);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (isOpen) {
      setActiveTabId(initialTab);
      setSearchQuery('');
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        audioService.playUiSound('click');
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const searchResults = useMemo(
    () => searchTutorialContent(searchQuery),
    [searchQuery]
  );

  if (!isOpen) return null;

  const activeTab = getTutorialTabById(activeTabId);
  const currentIdx = TUTORIAL_TABS.findIndex((t) => t.id === activeTab.id);
  const prevTab = currentIdx > 0 ? TUTORIAL_TABS[currentIdx - 1] : null;
  const nextTab = currentIdx < TUTORIAL_TABS.length - 1 ? TUTORIAL_TABS[currentIdx + 1] : null;
  const isSearching = searchQuery.trim().length > 0;

  return (
    <div
      data-testid="tutorials-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Game Tutorials and Manual"
      className="fixed inset-0 z-[115] flex items-center justify-center p-3 sm:p-5 bg-black/82 backdrop-blur-md"
    >
      <div className="relative w-full max-w-4xl h-[90vh] sm:h-[85vh] bg-[#111316] border border-white/12 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-white/10 bg-[#16191e] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#0b0d0e] border border-[#d9b664]/35 flex items-center justify-center text-[#d9b664] shrink-0">
              <BookOpen size={18} />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-serif font-semibold text-[#f3efe7] tracking-tight truncate">
                Tutorials &amp; Field Manual
              </h2>
              <p className="text-xs text-stone-400 truncate hidden sm:block">
                Complete guide to cards, combat, stats, map roads, gathering, alchemy, quests &amp; modding
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 ml-auto">
            {onReplayIntro && (
              <button
                type="button"
                data-testid="tutorials-replay-intro-btn"
                onClick={() => {
                  audioService.playUiSound('click');
                  onReplayIntro();
                }}
                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#0b0d0e] hover:bg-[#1e232a] border border-[#d9b664]/40 text-[#d9b664] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Play size={12} />
                <span>Replay Intro</span>
              </button>
            )}
            <button
              type="button"
              data-testid="tutorials-close-btn"
              onClick={() => {
                audioService.playUiSound('click');
                onClose();
              }}
              aria-label="Close Tutorials"
              className="p-2 text-stone-400 hover:text-white bg-[#0b0d0e] border border-white/10 rounded-xl hover:border-white/25 transition-colors cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Category Tabs + Search Filter Row */}
        <div className="border-b border-white/10 bg-[#111316] px-3 sm:px-5 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div
            role="tablist"
            aria-label="Tutorial topics"
            className="flex items-center gap-1 overflow-x-auto no-scrollbar"
          >
            {TUTORIAL_TABS.map((tab) => {
              const isActive = !isSearching && tab.id === activeTab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  data-testid={`tutorial-tab-${tab.id}`}
                  onClick={() => {
                    audioService.playUiSound('click');
                    setSearchQuery('');
                    setActiveTabId(tab.id);
                  }}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'text-[#0b0d0e] bg-[#d9b664]'
                      : 'text-stone-400 hover:text-stone-200 hover:bg-white/[0.04]'
                  }`}
                >
                  {TAB_ICONS[tab.id]}
                  <span>{tab.shortLabel}</span>
                </button>
              );
            })}
          </div>

          {/* Search Input */}
          <div className="relative w-full sm:w-56 shrink-0">
            <Search
              size={13}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-500 pointer-events-none"
            />
            <input
              type="text"
              data-testid="tutorials-search-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search rules, stats, alchemy..."
              aria-label="Search tutorials"
              className="w-full pl-8 pr-7 py-1.5 rounded-lg bg-[#0b0d0e] border border-white/10 focus:border-[#d9b664]/60 focus:outline-none text-xs text-stone-200 placeholder:text-stone-500"
            />
            {isSearching && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 hover:text-white cursor-pointer"
              >
                <X size={12} />
              </button>
            )}
          </div>
        </div>

        {/* Tab or Search Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-[#0b0d0e] space-y-6">
          {isSearching ? (
            <div data-testid="tutorials-search-results" className="space-y-3">
              <div className="flex items-center justify-between border-b border-white/8 pb-3">
                <h3 className="text-sm font-semibold text-[#f3efe7]">
                  Search Results for &ldquo;{searchQuery.trim()}&rdquo;
                </h3>
                <span className="font-mono text-xs text-stone-400 tabular-nums">
                  {searchResults.length} {searchResults.length === 1 ? 'match' : 'matches'}
                </span>
              </div>

              {searchResults.length === 0 ? (
                <div className="py-12 text-center space-y-2">
                  <p className="text-sm text-stone-300">
                    No matching tutorial entries found.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="px-3 py-1.5 rounded-lg bg-[#16191e] border border-white/10 text-xs text-[#d9b664] hover:border-[#d9b664]/40 cursor-pointer"
                  >
                    Clear Search
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {searchResults.map((res, idx) => (
                    <div
                      key={`${res.tabId}_${res.item.title}_${idx}`}
                      className="bg-[#16191e] border border-white/8 rounded-xl p-4 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] text-[#d9b664]">
                        <span>
                          {res.tabLabel} · {res.blockHeading}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setSearchQuery('');
                            setActiveTabId(res.tabId);
                          }}
                          className="text-stone-400 hover:text-white underline cursor-pointer whitespace-nowrap"
                        >
                          Open Tab
                        </button>
                      </div>
                      <div className="text-sm font-semibold text-[#f3efe7]">
                        {res.item.title}
                      </div>
                      <p className="text-xs text-stone-300 leading-relaxed">
                        {res.item.summary}
                      </p>
                      {res.item.detail && (
                        <p className="text-[11px] text-stone-400 leading-relaxed pt-0.5">
                          {res.item.detail}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="border-b border-white/8 pb-4">
                <h3 className="text-lg sm:text-xl font-serif font-semibold text-[#f3efe7]">
                  {activeTab.headline}
                </h3>
                <p className="mt-1.5 text-xs sm:text-sm text-stone-300 leading-relaxed max-w-3xl">
                  {activeTab.lead}
                </p>
              </div>

              {activeTab.id === 'stats' ? (
                <>
                  {/* Dedicated 6-Attribute Breakdown */}
                  <div className="space-y-3">
                    <h4 className="text-[11px] font-semibold uppercase tracking-widest text-stone-400">
                      Core Attributes &amp; Scaling Formulas
                    </h4>
                    <div
                      data-testid="tutorials-stats-grid"
                      className="grid grid-cols-1 md:grid-cols-2 gap-3"
                    >
                      {STAT_GUIDE_ENTRIES.map((stat) => (
                        <div
                          key={stat.key}
                          className="bg-[#16191e] border border-white/8 rounded-xl p-4 space-y-2"
                        >
                          <div className="flex items-baseline justify-between gap-2 border-b border-white/[0.06] pb-2">
                            <div className="flex items-baseline gap-2">
                              <span className="font-mono text-sm font-bold text-[#d9b664]">
                                {stat.shortLabel}
                              </span>
                              <span className="text-sm font-semibold text-[#f3efe7]">
                                {stat.name}
                              </span>
                            </div>
                            <span className="text-[11px] font-medium text-stone-400 text-right">
                              {stat.primaryRole}
                            </span>
                          </div>
                          <p className="text-xs font-medium text-stone-200 leading-relaxed">
                            {stat.effectsSummary}
                          </p>
                          <p className="text-[11px] text-stone-400 leading-relaxed">
                            {stat.mechanicsDetail}
                          </p>
                          <div className="pt-1 text-[10px] font-mono text-[#d9b664] tabular-nums">
                            {stat.formulaNote}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Remaining Stats Blocks (Leveling & Gear) */}
                  {activeTab.blocks.slice(1).map((block) => (
                    <div key={block.heading} className="space-y-3">
                      <h4 className="text-[11px] font-semibold uppercase tracking-widest text-stone-400">
                        {block.heading}
                      </h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {block.items.map((item) => (
                          <div
                            key={item.title}
                            className="bg-[#16191e] border border-white/8 rounded-xl p-4 space-y-1.5"
                          >
                            <div className="text-sm font-semibold text-[#f3efe7]">
                              {item.title}
                            </div>
                            <p className="text-xs text-stone-300 leading-relaxed">
                              {item.summary}
                            </p>
                            {item.detail && (
                              <p className="text-[11px] text-stone-400 leading-relaxed pt-0.5">
                                {item.detail}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </>
              ) : (
                <>
                  {activeTab.blocks.map((block) => (
                    <div key={block.heading} className="space-y-3">
                      <h4 className="text-[11px] font-semibold uppercase tracking-widest text-stone-400">
                        {block.heading}
                      </h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {block.items.map((item) => (
                          <div
                            key={item.title}
                            className="bg-[#16191e] border border-white/8 rounded-xl p-4 space-y-1.5"
                          >
                            <div className="text-sm font-semibold text-[#f3efe7]">
                              {item.title}
                            </div>
                            <p className="text-xs text-stone-300 leading-relaxed">
                              {item.summary}
                            </p>
                            {item.detail && (
                              <p className="text-[11px] text-stone-400 leading-relaxed pt-0.5">
                                {item.detail}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}

                  {/* Complete Alchemy Recipe Compendium on the World & Craft Tab */}
                  {activeTab.id === 'world' && (
                    <div className="space-y-3 pt-2">
                      <div className="flex items-center justify-between">
                        <h4 className="text-[11px] font-semibold uppercase tracking-widest text-stone-400 flex items-center gap-1.5">
                          <FlaskConical size={13} className="text-[#d9b664]" />
                          <span>Alchemy Recipe Reference ({ALCHEMY_RECIPE_GUIDE.length} Formulas)</span>
                        </h4>
                      </div>
                      <div
                        data-testid="tutorials-alchemy-grid"
                        className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
                      >
                        {ALCHEMY_RECIPE_GUIDE.map((rec) => (
                          <div
                            key={rec.resultId}
                            className="bg-[#16191e] border border-white/8 rounded-xl px-3.5 py-2.5 flex flex-col justify-between gap-1"
                          >
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="text-xs font-semibold text-[#f3efe7]">
                                {rec.resultName}
                              </span>
                            </div>
                            <div className="text-[11px] text-[#d9b664]">
                              {rec.ingredientNames.join(' + ')}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-white/10 bg-[#16191e] flex items-center justify-between gap-3">
          <div className="text-[11px] text-stone-400 hidden sm:block">
            Section {currentIdx + 1} of {TUTORIAL_TABS.length} · Accessible from Title Screen &amp; In-Game Menu
          </div>

          <div className="flex items-center gap-2 ml-auto">
            {prevTab && (
              <button
                type="button"
                onClick={() => {
                  audioService.playUiSound('click');
                  setSearchQuery('');
                  setActiveTabId(prevTab.id);
                }}
                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#111316] hover:bg-[#1c2026] text-stone-200 border border-white/10 text-xs font-medium flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
              >
                <ChevronLeft size={14} />
                <span>{prevTab.shortLabel}</span>
              </button>
            )}
            {nextTab ? (
              <button
                type="button"
                onClick={() => {
                  audioService.playUiSound('click');
                  setSearchQuery('');
                  setActiveTabId(nextTab.id);
                }}
                className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[#d9b664] hover:bg-[#e5c67a] text-[#0b0d0e] font-semibold text-xs flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Next: {nextTab.shortLabel}</span>
                <ChevronRight size={14} />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  audioService.playUiSound('click');
                  onClose();
                }}
                className="min-h-[36px] px-4 py-1.5 rounded-xl bg-[#d9b664] hover:bg-[#e5c67a] text-[#0b0d0e] font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
              >
                Done
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
