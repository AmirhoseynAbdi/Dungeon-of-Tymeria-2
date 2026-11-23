import React, { useEffect, useMemo, useState } from 'react';
import {
  Agent,
  FactionDefinition,
  RealmChronicleCategory,
  RealmChronicleEntry,
  StoryTreeNode,
  StoryTreeState,
  WorldNode,
} from '../types';
import {
  computeRealmPulse,
  getFactionStandingTier,
} from '../services/realmService';
import {
  BookOpen,
  Compass,
  Flame,
  GitBranch,
  MapPin,
  ScrollText,
  Shield,
  Swords,
  Users,
  X,
} from 'lucide-react';

interface RealmChronicleModalProps {
  isOpen: boolean;
  onClose: () => void;
  worldNodes: Record<string, WorldNode>;
  agentsMap: Record<string, Agent>;
  factions: FactionDefinition[];
  factionStandings: Record<string, number>;
  realmChronicle: RealmChronicleEntry[];
  storyNodes: StoryTreeNode[];
  storyTreeState: StoryTreeState;
  turnCount: number;
  onOpenLocationOnMap: (locationId: string) => void;
  onOpenStoryTree: () => void;
}

type ChronicleFilter = 'ALL' | RealmChronicleCategory;

const CATEGORY_TABS: Array<{ id: ChronicleFilter; label: string }> = [
  { id: 'ALL', label: 'All' },
  { id: 'STORY', label: 'Story' },
  { id: 'QUEST', label: 'Quests' },
  { id: 'FACTION', label: 'Factions' },
  { id: 'WORLD', label: 'World' },
  { id: 'COMBAT', label: 'Combat' },
];

const getStandingMeta = (score: number) => {
  const tier = getFactionStandingTier(score);
  if (tier === 'Allied') return { tier, textClass: 'text-[#46b978]', barClass: 'bg-[#46b978]' };
  if (tier === 'Friendly') return { tier, textClass: 'text-emerald-300', barClass: 'bg-emerald-400' };
  if (tier === 'Neutral') return { tier, textClass: 'text-stone-300', barClass: 'bg-stone-400' };
  if (tier === 'Wary') return { tier, textClass: 'text-amber-300', barClass: 'bg-amber-400' };
  return { tier, textClass: 'text-[#e05252]', barClass: 'bg-[#e05252]' };
};

const getCategoryIcon = (category: RealmChronicleCategory) => {
  switch (category) {
    case 'STORY':
      return <GitBranch size={13} className="text-[#d9b664] shrink-0" />;
    case 'QUEST':
      return <ScrollText size={13} className="text-sky-400 shrink-0" />;
    case 'FACTION':
      return <Users size={13} className="text-violet-300 shrink-0" />;
    case 'COMBAT':
      return <Swords size={13} className="text-rose-400 shrink-0" />;
    default:
      return <Compass size={13} className="text-emerald-400 shrink-0" />;
  }
};

export const RealmChronicleModal: React.FC<RealmChronicleModalProps> = ({
  isOpen,
  onClose,
  worldNodes,
  agentsMap,
  factions,
  factionStandings,
  realmChronicle,
  storyNodes,
  storyTreeState,
  turnCount,
  onOpenLocationOnMap,
  onOpenStoryTree,
}) => {
  const [filter, setFilter] = useState<ChronicleFilter>('ALL');

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const pulse = useMemo(
    () => computeRealmPulse(worldNodes, factions, factionStandings),
    [worldNodes, factions, factionStandings]
  );

  const filteredChronicle = useMemo(() => {
    if (filter === 'ALL') return realmChronicle;
    return realmChronicle.filter((entry) => entry.category === filter);
  }, [realmChronicle, filter]);

  const activeStoryNode = useMemo(
    () =>
      storyTreeState.activeNodeId
        ? storyNodes.find((n) => n.id === storyTreeState.activeNodeId) || null
        : null,
    [storyNodes, storyTreeState.activeNodeId]
  );

  if (!isOpen) return null;

  return (
    <div
      data-testid="realm-chronicle-modal"
      className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-3 sm:p-4 select-none"
    >
      <div className="w-full max-w-[1080px] h-[86vh] bg-[#111316] border border-white/12 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-white/10 bg-[#16191e] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <BookOpen size={18} className="text-[#d9b664]" />
            <div>
              <h2 className="text-base font-serif font-semibold text-[#f3efe7] tracking-tight">
                Realm Chronicle &amp; Factions
              </h2>
              <p className="text-[11px] text-stone-400">
                Turn {turnCount} · Live faction standings, territorial pulse, and recorded world history
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenStoryTree}
              className="px-3 py-1.5 rounded-lg bg-[#1d2229] hover:bg-[#262c35] border border-white/10 text-xs font-medium text-[#d9b664] flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            >
              <GitBranch size={13} />
              <span>Open Story Tree</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Realm Chronicle"
              className="p-1.5 rounded-lg bg-[#0b0d0e] border border-white/10 text-stone-400 hover:text-white transition-colors cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Realm Pulse Summary Strip (Unboxed Tabular Metrics) */}
        <div className="px-5 py-3 border-b border-white/8 bg-[#0e1013] grid grid-cols-2 lg:grid-cols-4 gap-3 shrink-0">
          <div className="flex flex-col">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">
              Average Stability
            </span>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span className="text-lg font-mono font-bold text-[#46b978] tabular-nums">
                {pulse.averageStability}%
              </span>
              <span className="text-[11px] text-stone-400">
                across {Object.keys(worldNodes).length} regions
              </span>
            </div>
          </div>

          <div className="flex flex-col">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">
              Contested Regions
            </span>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span
                className={`text-lg font-mono font-bold tabular-nums ${
                  pulse.contestedLocations.length > 0 ? 'text-amber-300' : 'text-[#46b978]'
                }`}
              >
                {pulse.contestedLocations.length}
              </span>
              <span className="text-[11px] text-stone-400 truncate">
                {pulse.contestedLocations.length > 0
                  ? pulse.contestedLocations.map((n) => n.name).slice(0, 2).join(', ')
                  : 'All borders steady'}
              </span>
            </div>
          </div>

          <div className="flex flex-col">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">
              Active Sieges
            </span>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span
                className={`text-lg font-mono font-bold tabular-nums ${
                  pulse.besiegedLocations.length > 0 ? 'text-[#e05252]' : 'text-stone-200'
                }`}
              >
                {pulse.besiegedLocations.length}
              </span>
              <span className="text-[11px] text-stone-400 truncate">
                {pulse.besiegedLocations.length > 0
                  ? pulse.besiegedLocations.map((n) => n.name).join(', ')
                  : 'Borders holding'}
              </span>
            </div>
          </div>

          <div className="flex flex-col">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">
              Active Story Focus
            </span>
            <div className="flex items-baseline gap-2 mt-0.5 min-w-0">
              <span className="text-sm font-serif font-semibold text-[#d9b664] truncate">
                {activeStoryNode ? activeStoryNode.title : 'None Active'}
              </span>
              <span className="text-[11px] font-mono text-stone-500 tabular-nums shrink-0">
                {storyTreeState.completedNodeIds.length}/{storyNodes.length}
              </span>
            </div>
          </div>
        </div>

        {/* Two-Pane Body */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 bg-[#0b0d0e] overflow-hidden">
          {/* LEFT PANE: Factions & Diplomatic Tensions */}
          <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-white/10 overflow-y-auto p-4 space-y-5">
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#d9b664] flex items-center gap-1.5">
                  <Shield size={13} />
                  <span>Realm Factions ({factions.length})</span>
                </h3>
                <span className="text-[10px] font-mono text-stone-500">Scale -100 to +100</span>
              </div>

              <div className="space-y-2.5">
                {factions.map((faction) => {
                  const score = factionStandings[faction.id] ?? faction.startingStanding ?? 0;
                  const meta = getStandingMeta(score);
                  const barPct = Math.round(((score + 100) / 200) * 100);
                  const territoryCount = pulse.territoryCounts[faction.id] || 0;
                  const homeLoc = faction.homeLocationId ? worldNodes[faction.homeLocationId] : undefined;
                  const leader = faction.leaderAgentId ? agentsMap[faction.leaderAgentId] : undefined;

                  return (
                    <div
                      key={faction.id}
                      data-testid={`faction-row-${faction.id}`}
                      className="p-3 rounded-xl bg-[#111316] border border-white/8 hover:border-white/15 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: faction.accentColor || '#d9b664' }}
                          />
                          <div className="min-w-0">
                            <h4 className="font-serif font-semibold text-sm text-[#f3efe7] truncate">
                              {faction.name}
                            </h4>
                            <p className="text-[11px] text-stone-400 italic truncate">
                              “{faction.motto}”
                            </p>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div className={`text-xs font-mono font-bold tabular-nums ${meta.textClass}`}>
                            {score > 0 ? `+${score}` : score} · {meta.tier}
                          </div>
                          <div className="text-[10px] text-stone-500 font-mono tabular-nums">
                            {territoryCount} {territoryCount === 1 ? 'region' : 'regions'}
                          </div>
                        </div>
                      </div>

                      {/* Standing Meter */}
                      <div className="mt-2.5 h-1.5 w-full rounded-full bg-white/8 overflow-hidden relative">
                        <div
                          className={`h-full ${meta.barClass} transition-all duration-200`}
                          style={{ width: `${barPct}%` }}
                        />
                      </div>

                      {/* Unboxed Metadata Line */}
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-400">
                        <span className="truncate">
                          {leader ? `Envoy: ${leader.name}` : faction.description}
                        </span>
                        {homeLoc && (
                          <button
                            type="button"
                            onClick={() => onOpenLocationOnMap(homeLoc.id)}
                            className="inline-flex items-center gap-1 text-[11px] text-[#d9b664] hover:underline cursor-pointer shrink-0 whitespace-nowrap"
                          >
                            <MapPin size={11} />
                            <span>{homeLoc.name}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Active Diplomatic Tensions */}
            {pulse.activeTensions.length > 0 && (
              <div>
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-stone-400 flex items-center gap-1.5 mb-2.5">
                  <Flame size={13} className="text-amber-400" />
                  <span>Active Rivalries</span>
                </h3>
                <div className="space-y-2">
                  {pulse.activeTensions.map((tension, idx) => (
                    <div
                      key={`${tension.factionA.id}_${tension.factionB.id}_${idx}`}
                      className="p-2.5 rounded-lg bg-[#111316]/80 border border-white/6 text-xs"
                    >
                      <div className="font-medium text-stone-200 flex items-center gap-1.5">
                        <span style={{ color: tension.factionA.accentColor }}>
                          {tension.factionA.name}
                        </span>
                        <span className="text-stone-500 text-[10px] uppercase">vs</span>
                        <span style={{ color: tension.factionB.accentColor }}>
                          {tension.factionB.name}
                        </span>
                      </div>
                      <p className="text-[11px] text-stone-400 mt-0.5 leading-snug">
                        {tension.reason}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* RIGHT PANE: Filterable Chronicle Ledger */}
          <div className="lg:col-span-7 flex flex-col min-h-0 overflow-hidden">
            <div className="px-4 py-3 border-b border-white/8 bg-[#111316]/70 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-1 rounded-lg bg-[#0b0d0e] border border-white/10 p-0.5 overflow-x-auto">
                {CATEGORY_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    data-testid={`chronicle-filter-${tab.id.toLowerCase()}`}
                    onClick={() => setFilter(tab.id)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      filter === tab.id
                        ? 'bg-[#d9b664] text-[#0b0d0e]'
                        : 'text-stone-400 hover:text-stone-100'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <span className="text-[11px] font-mono text-stone-500 tabular-nums">
                {filteredChronicle.length} {filteredChronicle.length === 1 ? 'entry' : 'entries'}
              </span>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {filteredChronicle.length === 0 ? (
                <div className="p-6 rounded-xl bg-[#111316] border border-white/8 text-center text-xs text-stone-400">
                  No chronicle records in this category yet. Complete Story Tree focuses, Side Quests, or tactical encounters to shape realm history.
                </div>
              ) : (
                filteredChronicle.map((entry) => {
                  const loc = entry.locationId ? worldNodes[entry.locationId] : undefined;
                  return (
                    <div
                      key={entry.id}
                      data-testid={`chronicle-entry-${entry.category.toLowerCase()}`}
                      className="p-3.5 rounded-xl bg-[#111316] border border-white/8 space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2 min-w-0">
                          {getCategoryIcon(entry.category)}
                          <h4 className="font-serif font-semibold text-sm text-[#f3efe7] truncate">
                            {entry.title}
                          </h4>
                        </div>
                        <span className="text-[10px] font-mono text-stone-500 tabular-nums shrink-0">
                          Turn {entry.turn} · {entry.category}
                        </span>
                      </div>

                      <p className="text-xs text-stone-300 leading-relaxed">{entry.summary}</p>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                        <div className="text-stone-400 font-mono text-[10px]">
                          {entry.impactNotes && entry.impactNotes.length > 0
                            ? entry.impactNotes.join(' · ')
                            : null}
                        </div>
                        {loc && (
                          <button
                            type="button"
                            onClick={() => onOpenLocationOnMap(loc.id)}
                            className="inline-flex items-center gap-1 text-[11px] text-[#d9b664] hover:underline cursor-pointer shrink-0 whitespace-nowrap"
                          >
                            <MapPin size={11} />
                            <span>View {loc.name}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
