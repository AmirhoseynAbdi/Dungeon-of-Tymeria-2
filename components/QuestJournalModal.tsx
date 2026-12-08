import React, { useEffect, useMemo, useState } from 'react';
import {
  ActiveQuestProgress,
  Agent,
  FactionDefinition,
  PlayerQuestState,
  QuestDefinition,
  RealmChronicleCategory,
  RealmChronicleEntry,
  StoryTreeNode,
  StoryTreeState,
  WorldNode,
  NarrativeScene,
} from '../types';
import {
  evaluateQuestConditions,
  getActiveQuestWorldLeads,
  resolveCurrentQuestStep,
} from '../services/questService';
import { computeRealmPulse, getFactionStandingTier } from '../services/realmService';
import { JournalHubTab } from '../services/hubNavigationService';
import { getJournalNarratives } from '../services/narrativeService';
import { assetService } from '../services/assetService';
import {
  ScrollText,
  X,
  Play,
  CheckCircle2,
  Compass,
  Coins,
  Sparkles,
  Lock,
  Link2,
  MapPin,
  Route,
  Eye,
  BookOpen,
  Shield,
  Flame,
  Swords,
  Users,
  Film,
  Feather,
  Clapperboard,
  ArrowRight,
} from 'lucide-react';

interface QuestJournalModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeTab?: JournalHubTab;
  onTabChange?: (tab: JournalHubTab) => void;
  quests: QuestDefinition[];
  questState: PlayerQuestState;
  storyNodes?: StoryTreeNode[];
  storyTreeState?: StoryTreeState;
  worldNodes: Record<string, WorldNode>;
  playerAgent?: Agent;
  currentLocation?: WorldNode;
  agentsMap: Record<string, Agent>;
  factions?: FactionDefinition[];
  factionStandings?: Record<string, number>;
  realmChronicle?: RealmChronicleEntry[];
  narratives?: NarrativeScene[];
  seenNarrativeIds?: string[];
  turnCount?: number;
  onResumeQuest: (questId: string) => void;
  onAcceptQuest: (questId: string) => void;
  onChooseStoryNode?: (nodeId: string) => void;
  onOpenLocationOnMap: (locationId: string) => void;
  onOpenNarrative?: (scene: NarrativeScene) => void;
}

type ChronicleFilter = 'ALL' | RealmChronicleCategory;

const CHRONICLE_CATEGORY_TABS: Array<{ id: ChronicleFilter; label: string }> = [
  { id: 'ALL', label: 'All' },
  { id: 'QUEST', label: 'Quests' },
  { id: 'FACTION', label: 'Factions' },
  { id: 'WORLD', label: 'World' },
  { id: 'COMBAT', label: 'Combat' },
  { id: 'STORY', label: 'Milestones' },
];

const getStandingMeta = (score: number) => {
  const tier = getFactionStandingTier(score);
  if (tier === 'Allied') return { tier, textClass: 'text-[#59a976]', barClass: 'bg-[#59a976]' };
  if (tier === 'Friendly') return { tier, textClass: 'text-[#89c99f]', barClass: 'bg-[#59a976]/85' };
  if (tier === 'Neutral') return { tier, textClass: 'text-[#d5c5ab]', barClass: 'bg-[#94836c]' };
  if (tier === 'Wary') return { tier, textClass: 'text-[#dfb563]', barClass: 'bg-[#dfb563]' };
  return { tier, textClass: 'text-[#cf564e]', barClass: 'bg-[#cf564e]' };
};

const getCategoryIcon = (category: RealmChronicleCategory) => {
  switch (category) {
    case 'STORY':
      return <Sparkles size={13} className="text-[#dfb563] shrink-0" />;
    case 'QUEST':
      return <ScrollText size={13} className="text-[#6c9be8] shrink-0" />;
    case 'FACTION':
      return <Users size={13} className="text-[#c59be8] shrink-0" />;
    case 'COMBAT':
      return <Swords size={13} className="text-[#cf564e] shrink-0" />;
    default:
      return <Compass size={13} className="text-[#59a976] shrink-0" />;
  }
};

export const QuestJournalModal: React.FC<QuestJournalModalProps> = ({
  isOpen,
  onClose,
  activeTab: controlledTab,
  onTabChange,
  quests,
  questState,
  worldNodes,
  playerAgent,
  currentLocation,
  agentsMap,
  factions = [],
  factionStandings = {},
  realmChronicle = [],
  narratives = [],
  seenNarrativeIds = [],
  turnCount = 1,
  onResumeQuest,
  onAcceptQuest,
  onOpenLocationOnMap,
  onOpenNarrative,
}) => {
  const [internalTab, setInternalTab] = useState<JournalHubTab>('objectives');
  const rawTab = controlledTab ?? internalTab;
  const activeTab: JournalHubTab = rawTab === 'story' ? 'objectives' : rawTab;

  const setActiveTab = (next: JournalHubTab) => {
    const normalized: JournalHubTab = next === 'story' ? 'objectives' : next;
    setInternalTab(normalized);
    onTabChange?.(normalized);
  };

  const [selectedQuestId, setSelectedQuestId] = useState<string | null>(null);
  const [chronicleFilter, setChronicleFilter] = useState<ChronicleFilter>('ALL');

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

  const activeProgressList = useMemo(
    () =>
      (Object.values(questState.activeQuests || {}) as ActiveQuestProgress[]).filter(
        (p) => !p.isCompleted
      ),
    [questState.activeQuests]
  );

  const completedIds = questState.completedQuestIds || [];

  const availableQuests = useMemo(
    () =>
      quests.filter((q) => {
        if (completedIds.includes(q.id)) return false;
        if (questState.activeQuests[q.id] && !questState.activeQuests[q.id].isCompleted) {
          return false;
        }
        return true;
      }),
    [quests, completedIds, questState.activeQuests]
  );

  const completedQuests = useMemo(
    () =>
      completedIds
        .map((id) => quests.find((q) => q.id === id))
        .filter((q): q is QuestDefinition => Boolean(q)),
    [completedIds, quests]
  );

  // Build connected quest chains automatically from COMPLETED_QUEST_ID prerequisites
  const questLinksById = useMemo(() => {
    const byId = new Map<string, QuestDefinition>(quests.map((q) => [q.id, q]));
    const links: Record<string, { prereqs: QuestDefinition[]; unlocks: QuestDefinition[] }> = {};
    quests.forEach((q) => {
      links[q.id] = { prereqs: [], unlocks: [] };
    });
    quests.forEach((q) => {
      (q.conditions || []).forEach((cond) => {
        if (cond.type === 'COMPLETED_QUEST_ID' && typeof cond.value === 'string') {
          const parent = byId.get(cond.value);
          if (parent) {
            links[q.id].prereqs.push(parent);
            links[parent.id].unlocks.push(q);
          }
        }
      });
    });
    return links;
  }, [quests]);

  const factionNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    factions.forEach((f) => {
      map[f.id] = f.name;
    });
    return map;
  }, [factions]);

  const pulse = useMemo(
    () => computeRealmPulse(worldNodes, factions, factionStandings),
    [worldNodes, factions, factionStandings]
  );

  const filteredChronicle = useMemo(() => {
    if (chronicleFilter === 'ALL') return realmChronicle;
    return realmChronicle.filter((entry) => entry.category === chronicleFilter);
  }, [realmChronicle, chronicleFilter]);

  const journalNarratives = useMemo(
    () => getJournalNarratives(narratives, seenNarrativeIds),
    [narratives, seenNarrativeIds]
  );

  // Pick a sensible default selection whenever modal opens or current selection disappears
  useEffect(() => {
    if (!isOpen) return;
    const isValid = Boolean(selectedQuestId && quests.some((q) => q.id === selectedQuestId));
    if (isValid) return;

    if (activeProgressList.length > 0) {
      setSelectedQuestId(activeProgressList[0].questId);
    } else if (availableQuests.length > 0) {
      setSelectedQuestId(availableQuests[0].id);
    } else if (completedQuests.length > 0) {
      setSelectedQuestId(completedQuests[0].id);
    }
  }, [isOpen, selectedQuestId, quests, activeProgressList, availableQuests, completedQuests]);

  if (!isOpen) return null;

  const selectedQuest = selectedQuestId
    ? quests.find((q) => q.id === selectedQuestId) || null
    : null;

  const describeLockReasons = (quest: QuestDefinition): string[] => {
    const reasons: string[] = [];
    (quest.conditions || []).forEach((cond) => {
      if (cond.type === 'COMPLETED_QUEST_ID' && typeof cond.value === 'string') {
        if (!completedIds.includes(cond.value)) {
          const reqQuest = quests.find((q) => q.id === cond.value);
          reasons.push(`Complete "${reqQuest?.title || cond.value}" first`);
        }
      } else if (cond.type === 'MIN_LEVEL' && typeof cond.value === 'number') {
        const level = playerAgent?.stats.level ?? 1;
        if (level < cond.value) {
          reasons.push(`Reach Level ${cond.value}`);
        }
      } else if (cond.type === 'LOCATION_ID' && typeof cond.value === 'string') {
        if (currentLocation?.id !== cond.value) {
          const locName = worldNodes[cond.value]?.name || cond.value;
          reasons.push(`Travel to ${locName}`);
        }
      } else if (cond.type === 'HAS_ITEM' && typeof cond.value === 'string') {
        const hasItem = (playerAgent?.inventory || []).some(
          (slot) => slot.itemId === cond.value && slot.quantity > 0
        );
        if (!hasItem) {
          reasons.push(`Carry required item (${cond.value})`);
        }
      }
    });
    return reasons;
  };

  const renderDetailPane = () => {
    if (!selectedQuest) {
      return (
        <div className="h-full flex items-center justify-center text-sm text-[#b6a68d]">
          Select a quest from your journal to inspect its objectives and connected story arcs.
        </div>
      );
    }

    const progress = questState.activeQuests[selectedQuest.id];
    const isCompleted =
      completedIds.includes(selectedQuest.id) || Boolean(progress?.isCompleted);
    const isActive = Boolean(progress && !isCompleted);

    const { step } = resolveCurrentQuestStep(selectedQuest, progress);
    const worldLeads = isActive ? getActiveQuestWorldLeads(selectedQuest, progress) : [];
    const isEligible =
      !isActive && !isCompleted
        ? evaluateQuestConditions(
            selectedQuest,
            playerAgent,
            currentLocation,
            agentsMap,
            questState
          )
        : false;
    const lockReasons = !isActive && !isCompleted && !isEligible
      ? describeLockReasons(selectedQuest)
      : [];
    const startLocName =
      worldNodes[selectedQuest.starterCard.locationId]?.name || 'The Realm';
    const completedObjectives = progress?.completedObjectives || [];
    const branchHistory = progress?.branchHistory || [];
    const chainLinks = questLinksById[selectedQuest.id] || { prereqs: [], unlocks: [] };
    const hasChain = chainLinks.prereqs.length > 0 || chainLinks.unlocks.length > 0;
    const impact = selectedQuest.worldImpact;
    const hasWorldImpact = Boolean(
      impact &&
        ((impact.worldChanges && impact.worldChanges.length > 0) ||
          (impact.factionDeltas && Object.keys(impact.factionDeltas).length > 0))
    );

    return (
      <div className="flex flex-col h-full justify-between gap-6">
        <div className="space-y-5">
          {/* Quest Title Header */}
          <div className="flex items-start gap-3.5">
            <img
              src={assetService.getAvatarUrl(
                (isActive ? step?.icon : null) || selectedQuest.starterCard.icon
              )}
              alt={selectedQuest.title}
              className="w-14 h-14 rounded-xl object-cover border border-[#e8ce9e]/20 shrink-0 bg-[#120f0c]"
            />
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-widest text-[#dfb563]">
                {isCompleted
                  ? 'Completed Quest'
                  : isActive
                  ? 'Active Quest'
                  : 'Available Quest'}
                {progress?.activePathLabel ? ` · ${progress.activePathLabel}` : ''}
                {!isActive && !isCompleted ? ` · ${startLocName}` : ''}
              </p>
              <h3 className="text-xl font-serif font-semibold text-[#f4ead5] mt-0.5 leading-snug">
                {selectedQuest.title}
              </h3>
              <p className="text-xs text-[#b6a68d] mt-1 font-mono tabular-nums flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1 text-[#dfb563]">
                  <Coins size={11} /> +{selectedQuest.rewards.gold} Gold
                </span>
                <span className="inline-flex items-center gap-1 text-[#59a976]">
                  <Sparkles size={11} /> +{selectedQuest.rewards.xp} XP
                </span>
                {selectedQuest.steps.length > 1 && (
                  <span className="text-[#9d8e77]">
                    {selectedQuest.steps.length} stages
                  </span>
                )}
              </p>
            </div>
          </div>

          <p className="text-sm text-[#ddd0b8] leading-relaxed">
            {isCompleted && progress?.endingSummary
              ? progress.endingSummary
              : selectedQuest.summary}
          </p>

          {/* Connected Story Chain (Follows / Unlocks) */}
          {hasChain && (
            <div className="pt-4 border-t border-[#e8ce9e]/12 space-y-2">
              <h4 className="text-[11px] font-semibold uppercase tracking-widest text-[#b6a68d] flex items-center gap-1.5">
                <Link2 size={12} className="text-[#dfb563]" />
                <span>Connected Quests</span>
              </h4>
              <div className="space-y-1.5 text-xs">
                {chainLinks.prereqs.map((prereq) => {
                  const done = completedIds.includes(prereq.id);
                  return (
                    <button
                      key={prereq.id}
                      type="button"
                      onClick={() => setSelectedQuestId(prereq.id)}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg bg-[#14100d] hover:bg-[#221c16] border border-[#e8ce9e]/12 flex items-center justify-between gap-2 transition-colors cursor-pointer"
                    >
                      <span className="text-[#b6a68d] truncate">
                        Follows:{' '}
                        <span className="text-[#f4ead5] font-medium">{prereq.title}</span>
                      </span>
                      <span
                        className={`text-[10px] font-mono shrink-0 ${
                          done ? 'text-[#59a976]' : 'text-[#dfb563]'
                        }`}
                      >
                        {done ? 'Completed' : 'Required'}
                      </span>
                    </button>
                  );
                })}
                {chainLinks.unlocks.map((nextQuest) => (
                  <button
                    key={nextQuest.id}
                    type="button"
                    onClick={() => setSelectedQuestId(nextQuest.id)}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg bg-[#14100d] hover:bg-[#221c16] border border-[#e8ce9e]/12 flex items-center justify-between gap-2 transition-colors cursor-pointer"
                  >
                    <span className="text-[#b6a68d] truncate">
                      Connects to:{' '}
                      <span className="text-[#f4ead5] font-medium">{nextQuest.title}</span>
                    </span>
                    <ArrowRight size={12} className="text-[#dfb563] shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Objectives Checklist */}
          <div className="pt-4 border-t border-[#e8ce9e]/12 space-y-3">
            <h4 className="text-[11px] font-semibold uppercase tracking-widest text-[#b6a68d]">
              Objectives
            </h4>

            <div className="space-y-2.5">
              {isActive && step && (
                <div className="flex items-start gap-2.5 text-sm">
                  <span
                    aria-hidden="true"
                    className="mt-1.5 w-2 h-2 rotate-45 bg-[#dfb563] shrink-0"
                  />
                  <div>
                    <p className="text-[#f4ead5] font-medium leading-snug">
                      {step.objective}
                    </p>
                    <p className="text-xs text-[#b6a68d] mt-0.5">{step.targetName}</p>
                  </div>
                </div>
              )}

              {!isActive && !isCompleted && selectedQuest.steps[0] && (
                <div className="flex items-start gap-2.5 text-sm">
                  <span
                    aria-hidden="true"
                    className="mt-1.5 w-2 h-2 rotate-45 border border-[#dfb563] shrink-0"
                  />
                  <div>
                    <p className="text-[#f4ead5] font-medium leading-snug">
                      {selectedQuest.steps[0].objective}
                    </p>
                    <p className="text-xs text-[#b6a68d] mt-0.5">
                      Begins at {startLocName}
                    </p>
                  </div>
                </div>
              )}

              {isCompleted && (
                <div className="flex items-start gap-2.5 text-sm">
                  <CheckCircle2 size={16} className="text-[#59a976] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-[#a5dcba] font-medium">
                      {progress?.endingTitle ||
                        selectedQuest.worldImpact?.chronicleTitle ||
                        'Quest Resolved'}
                    </p>
                    {selectedQuest.worldImpact?.chronicleSummary && (
                      <p className="text-xs text-[#b6a68d] mt-0.5">
                        {selectedQuest.worldImpact.chronicleSummary}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {completedObjectives.map((obj, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-2.5 text-xs text-[#9d8e77]"
                >
                  <CheckCircle2 size={14} className="text-[#59a976]/85 shrink-0 mt-0.5" />
                  <span className="line-through leading-relaxed">{obj}</span>
                </div>
              ))}

              {lockReasons.length > 0 && (
                <div className="pt-2 space-y-1 text-xs text-[#b6a68d]">
                  {lockReasons.map((reason, idx) => (
                    <p key={idx} className="flex items-center gap-1.5">
                      <Lock size={12} className="text-[#dfb563] shrink-0" />
                      <span>{reason}</span>
                    </p>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Realm & Faction Consequences */}
          {hasWorldImpact && impact && (
            <div className="pt-4 border-t border-[#e8ce9e]/12 space-y-2">
              <h4 className="text-[11px] font-semibold uppercase tracking-widest text-[#b6a68d]">
                Realm &amp; Faction Consequences
              </h4>
              <ul className="space-y-1 text-xs text-[#ddd0b8]">
                {(impact.worldChanges || []).map((change, idx) => (
                  <li key={idx}>· {change.summary}</li>
                ))}
                {impact.factionDeltas &&
                  Object.entries(impact.factionDeltas).map(([fid, delta]) => {
                    const num = Number(delta);
                    const factionLabel = factionNameMap[fid] || fid;
                    return (
                      <li key={fid} className="text-[#b6a68d] font-mono tabular-nums">
                        · {factionLabel} standing {num > 0 ? `+${num}` : num}
                      </li>
                    );
                  })}
              </ul>
            </div>
          )}

          {/* Nonlinear Path & World Encounter Notes */}
          {branchHistory.length > 0 && (
            <div className="pt-4 border-t border-[#e8ce9e]/12 space-y-2">
              <h4 className="text-[11px] font-semibold uppercase tracking-widest text-[#b6a68d] flex items-center gap-1.5">
                <Route size={12} className="text-[#dfb563]" />
                <span>Journal Notes</span>
              </h4>
              <ul className="space-y-2 text-xs text-[#ddd0b8]">
                {branchHistory.slice(-4).map((entry, idx) => (
                  <li key={idx} className="leading-relaxed">
                    <span className="text-[#dfb563] font-medium">{entry.source}:</span>{' '}
                    {entry.summary}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* World Card Leads */}
          {isActive && worldLeads.length > 0 && (
            <div className="pt-4 border-t border-[#e8ce9e]/12 space-y-2">
              <h4 className="text-[11px] font-semibold uppercase tracking-widest text-[#b6a68d] flex items-center gap-1.5">
                <Eye size={12} className="text-[#dfb563]" />
                <span>Leads in the Realm</span>
              </h4>
              <ul className="space-y-1.5 text-xs text-[#b6a68d] leading-relaxed">
                {worldLeads.map((hint, idx) => (
                  <li key={idx}>· {hint}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Primary Quest CTA */}
        <div className="pt-4 border-t border-[#e8ce9e]/14 flex flex-wrap items-center justify-between gap-2.5">
          {isActive ? (
            <button
              type="button"
              data-testid={`resume-quest-${selectedQuest.id}`}
              onClick={() => onResumeQuest(selectedQuest.id)}
              className="px-4 py-2 rounded-lg bg-[#dfb563] hover:bg-[#ecc981] text-[#120f0c] font-semibold text-xs uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Play size={13} />
              <span>Continue Quest</span>
            </button>
          ) : isCompleted ? (
            <span className="text-xs font-medium text-[#59a976] flex items-center gap-1.5">
              <CheckCircle2 size={14} />
              <span>Recorded in Realm Chronicle</span>
            </span>
          ) : isEligible ? (
            <button
              type="button"
              data-testid={`accept-quest-${selectedQuest.id}`}
              onClick={() => onAcceptQuest(selectedQuest.id)}
              className="px-4 py-2 rounded-lg bg-[#dfb563] hover:bg-[#ecc981] text-[#120f0c] font-semibold text-xs uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Play size={13} />
              <span>Begin Quest</span>
            </button>
          ) : (
            <span className="text-xs text-[#8e7f69] flex items-center gap-1.5">
              <Lock size={13} />
              <span>{lockReasons[0] || 'Requirements not yet met'}</span>
            </span>
          )}

          {selectedQuest.starterCard.locationId &&
            worldNodes[selectedQuest.starterCard.locationId] && (
              <button
                type="button"
                onClick={() =>
                  onOpenLocationOnMap(selectedQuest.starterCard.locationId)
                }
                className="px-3 py-2 rounded-lg bg-[#241d17] hover:bg-[#2d251d] text-[#f4ead5] border border-[#e8ce9e]/16 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <MapPin size={12} className="text-[#dfb563]" />
                <span>{startLocName}</span>
              </button>
            )}
        </div>
      </div>
    );
  };

  const renderChronicleTab = () => (
    <div
      data-testid="realm-chronicle-modal"
      className="flex-1 min-h-0 flex flex-col bg-[#120f0c] overflow-hidden"
    >
      {/* Realm Pulse Summary Strip */}
      <div className="px-4 sm:px-5 py-3 border-b border-[#e8ce9e]/12 bg-[#16120e] grid grid-cols-2 lg:grid-cols-4 gap-3 shrink-0">
        <div className="flex flex-col">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#9d8e77]">
            Average Stability
          </span>
          <div className="flex items-baseline gap-2 mt-0.5">
            <span className="text-lg font-mono font-bold text-[#59a976] tabular-nums">
              {pulse.averageStability}%
            </span>
            <span className="text-[11px] text-[#b6a68d]">
              across {Object.keys(worldNodes).length} regions
            </span>
          </div>
        </div>

        <div className="flex flex-col">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#9d8e77]">
            Contested Regions
          </span>
          <div className="flex items-baseline gap-2 mt-0.5">
            <span
              className={`text-lg font-mono font-bold tabular-nums ${
                pulse.contestedLocations.length > 0 ? 'text-[#dfb563]' : 'text-[#59a976]'
              }`}
            >
              {pulse.contestedLocations.length}
            </span>
            <span className="text-[11px] text-[#b6a68d] truncate">
              {pulse.contestedLocations.length > 0
                ? pulse.contestedLocations.map((n) => n.name).slice(0, 2).join(', ')
                : 'All borders steady'}
            </span>
          </div>
        </div>

        <div className="flex flex-col">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#9d8e77]">
            Active Sieges
          </span>
          <div className="flex items-baseline gap-2 mt-0.5">
            <span
              className={`text-lg font-mono font-bold tabular-nums ${
                pulse.besiegedLocations.length > 0 ? 'text-[#cf564e]' : 'text-[#f4ead5]'
              }`}
            >
              {pulse.besiegedLocations.length}
            </span>
            <span className="text-[11px] text-[#b6a68d] truncate">
              {pulse.besiegedLocations.length > 0
                ? pulse.besiegedLocations.map((n) => n.name).join(', ')
                : 'Borders holding'}
            </span>
          </div>
        </div>

        <div className="flex flex-col">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#9d8e77]">
            Quest Progress
          </span>
          <div className="flex items-baseline gap-2 mt-0.5 min-w-0">
            <span className="text-lg font-mono font-bold text-[#dfb563] tabular-nums">
              {completedQuests.length}/{quests.length}
            </span>
            <span className="text-[11px] text-[#b6a68d] truncate">
              {activeProgressList.length} active · Turn {turnCount}
            </span>
          </div>
        </div>
      </div>

      {/* Two-Pane Chronicle & Factions Body */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-y-auto lg:overflow-hidden">
        {/* LEFT PANE: Factions & Diplomatic Tensions */}
        <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-[#e8ce9e]/12 lg:overflow-y-auto p-4 space-y-5">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#dfb563] flex items-center gap-1.5">
                <Shield size={13} />
                <span>Realm Factions ({factions.length})</span>
              </h3>
              <span className="text-[10px] font-mono text-[#9d8e77]">Scale -100 to +100</span>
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
                    className="p-3 rounded-xl bg-[#1b1612] border border-[#e8ce9e]/12 hover:border-[#e8ce9e]/22 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: faction.accentColor || '#dfb563' }}
                        />
                        <div className="min-w-0">
                          <h4 className="font-serif font-semibold text-sm text-[#f4ead5] truncate">
                            {faction.name}
                          </h4>
                          <p className="text-[11px] text-[#b6a68d] italic truncate">
                            “{faction.motto}”
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className={`text-xs font-mono font-bold tabular-nums ${meta.textClass}`}>
                          {score > 0 ? `+${score}` : score} · {meta.tier}
                        </div>
                        <div className="text-[10px] text-[#9d8e77] font-mono tabular-nums">
                          {territoryCount} {territoryCount === 1 ? 'region' : 'regions'}
                        </div>
                      </div>
                    </div>

                    {/* Standing Meter */}
                    <div className="mt-2.5 h-1.5 w-full rounded-full bg-[#e8ce9e]/10 overflow-hidden relative">
                      <div
                        className={`h-full ${meta.barClass} transition-all duration-200`}
                        style={{ width: `${barPct}%` }}
                      />
                    </div>

                    {/* Metadata Line */}
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#b6a68d]">
                      <span className="truncate">
                        {leader ? `Envoy: ${leader.name}` : faction.description}
                      </span>
                      {homeLoc && (
                        <button
                          type="button"
                          onClick={() => onOpenLocationOnMap(homeLoc.id)}
                          className="inline-flex items-center gap-1 text-[11px] text-[#dfb563] hover:underline cursor-pointer shrink-0 whitespace-nowrap"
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
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#b6a68d] flex items-center gap-1.5 mb-2.5">
                <Flame size={13} className="text-[#dfb563]" />
                <span>Active Rivalries</span>
              </h3>
              <div className="space-y-2">
                {pulse.activeTensions.map((tension, idx) => (
                  <div
                    key={`${tension.factionA.id}_${tension.factionB.id}_${idx}`}
                    className="p-2.5 rounded-lg bg-[#1b1612]/90 border border-[#e8ce9e]/10 text-xs"
                  >
                    <div className="font-medium text-[#f4ead5] flex items-center gap-1.5">
                      <span style={{ color: tension.factionA.accentColor }}>
                        {tension.factionA.name}
                      </span>
                      <span className="text-[#8e7f69] text-[10px] uppercase">vs</span>
                      <span style={{ color: tension.factionB.accentColor }}>
                        {tension.factionB.name}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#b6a68d] mt-0.5 leading-snug">
                      {tension.reason}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* RIGHT PANE: Filterable Chronicle Ledger */}
        <div className="lg:col-span-7 flex flex-col min-h-0 overflow-hidden bg-[#15110e]">
          <div className="px-4 py-3 border-b border-[#e8ce9e]/12 bg-[#1b1612]/70 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/14 p-0.5 overflow-x-auto">
              {CHRONICLE_CATEGORY_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`chronicle-filter-${tab.id.toLowerCase()}`}
                  onClick={() => setChronicleFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    chronicleFilter === tab.id
                      ? 'bg-[#dfb563] text-[#120f0c]'
                      : 'text-[#b6a68d] hover:text-[#f4ead5]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <span className="text-[11px] font-mono text-[#9d8e77] tabular-nums">
              {filteredChronicle.length} {filteredChronicle.length === 1 ? 'entry' : 'entries'}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
            {filteredChronicle.length === 0 ? (
              <div className="p-6 rounded-xl bg-[#1b1612] border border-[#e8ce9e]/12 text-center text-xs text-[#b6a68d]">
                No chronicle records in this category yet. Complete quests or encounters to shape realm history.
              </div>
            ) : (
              filteredChronicle.map((entry) => {
                const loc = entry.locationId ? worldNodes[entry.locationId] : undefined;
                return (
                  <div
                    key={entry.id}
                    data-testid={`chronicle-entry-${entry.category.toLowerCase()}`}
                    className="p-3.5 rounded-xl bg-[#1b1612] border border-[#e8ce9e]/12 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2 min-w-0">
                        {getCategoryIcon(entry.category)}
                        <h4 className="font-serif font-semibold text-sm text-[#f4ead5] truncate">
                          {entry.title}
                        </h4>
                      </div>
                      <span className="text-[10px] font-mono text-[#9d8e77] tabular-nums shrink-0">
                        Turn {entry.turn} · {entry.category}
                      </span>
                    </div>

                    <p className="text-xs text-[#ddd0b8] leading-relaxed">{entry.summary}</p>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                      <div className="text-[#b6a68d] font-mono text-[10px]">
                        {entry.impactNotes && entry.impactNotes.length > 0
                          ? entry.impactNotes.join(' · ')
                          : null}
                      </div>
                      {loc && (
                        <button
                          type="button"
                          onClick={() => onOpenLocationOnMap(loc.id)}
                          className="inline-flex items-center gap-1 text-[11px] text-[#dfb563] hover:underline cursor-pointer shrink-0 whitespace-nowrap"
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
  );

  const renderNarrativesTab = () => {
    const unlockedCount = journalNarratives.filter((item) => item.unlocked).length;

    return (
      <div
        data-testid="journal-narratives-tab"
        className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 bg-[#120f0c] space-y-5"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[11px] font-semibold uppercase tracking-widest text-[#dfb563] flex items-center gap-1.5">
            <Film size={13} />
            <span>Staged Cutscenes</span>
          </h3>
          <span className="text-[11px] font-mono text-[#9d8e77] tabular-nums">
            {unlockedCount}/{journalNarratives.length} unlocked
          </span>
        </div>

        {journalNarratives.length === 0 ? (
          <p className="text-xs text-[#9d8e77] p-4 rounded-xl bg-[#1b1612]">
            No cutscenes authored yet. Create staged cutscenes in the Cutscene Studio.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {journalNarratives.map((item) => {
              const { scene, unlocked, seen } = item;
              const beatCount = scene.beats.length;
              const actorCount = scene.beats.reduce(
                (acc, b) => acc + (Array.isArray(b.actors) ? b.actors.length : b.portrait ? 1 : 0),
                0
              );

              return (
                <div
                  key={scene.id}
                  data-testid={`journal-narrative-card-${scene.id}`}
                  className={`p-4 rounded-xl flex flex-col justify-between gap-3.5 transition-colors ${
                    unlocked
                      ? 'bg-[#1b1612] hover:bg-[#231d17] shadow-[0_8px_24px_rgba(0,0,0,0.38)]'
                      : 'bg-[#15110e] opacity-65'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0">
                        <p className="text-[10px] font-semibold uppercase tracking-widest text-[#dfb563] flex items-center gap-1.5">
                          <Film size={11} />
                          <span>Cutscene</span>
                          {scene.eraLabel ? ` · ${scene.eraLabel}` : ''}
                        </p>
                        <h4 className="font-serif font-semibold text-base text-[#f4ead5] mt-0.5 leading-snug">
                          {scene.title}
                        </h4>
                        {scene.subtitle && (
                          <p className="text-xs text-[#b6a68d] mt-0.5">{scene.subtitle}</p>
                        )}
                      </div>
                      <span className="text-[10px] font-mono text-[#9d8e77] tabular-nums shrink-0 whitespace-nowrap">
                        {beatCount} {beatCount === 1 ? 'beat' : 'beats'}
                        {actorCount > 0 ? ` · ${actorCount} staged` : ''}
                      </span>
                    </div>

                    <p className="text-xs text-[#ddd0b8] leading-relaxed">
                      {unlocked
                        ? scene.summary
                        : 'Discover this moment in the realm to unlock it in your library.'}
                    </p>
                  </div>

                  <div className="pt-2.5 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-[#9d8e77] truncate">
                      {scene.author
                        ? `By ${scene.author}`
                        : seen
                          ? 'Viewed in Chronicle'
                          : unlocked
                            ? 'Ready to watch'
                            : 'Locked until discovered'}
                    </span>

                    {unlocked ? (
                      <button
                        type="button"
                        data-testid={`open-narrative-${scene.id}`}
                        onClick={() => onOpenNarrative?.(scene)}
                        className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#dfb563] hover:bg-[#ecc981] text-[#120f0c] font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                      >
                        <Play size={12} />
                        <span>Watch Cutscene</span>
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#8e7f69] shrink-0">
                        <Lock size={11} />
                        <span>Locked</span>
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const headerTitle =
    activeTab === 'chronicle'
      ? 'Factions & Chronicle'
      : activeTab === 'narratives'
        ? 'Cutscenes'
        : 'Quests & Storylines';

  const renderHeaderCues = () => {
    if (activeTab === 'chronicle') {
      return (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[#b6a68d] mt-0.5">
          <span className="font-mono text-[#dfb563] tabular-nums">Turn {turnCount}</span>
          <span className="inline-flex items-center gap-1">
            <Shield size={11} className="text-[#dfb563]" />
            <span>Factions</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <Flame size={11} className="text-[#dfb563]" />
            <span>Rivalries</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <BookOpen size={11} className="text-[#dfb563]" />
            <span>History</span>
          </span>
        </div>
      );
    }
    if (activeTab === 'narratives') {
      return (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[#b6a68d] mt-0.5">
          <span className="inline-flex items-center gap-1">
            <Clapperboard size={11} className="text-[#dfb563]" />
            <span>Director</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <Film size={11} className="text-[#dfb563]" />
            <span>Cinematics</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <Feather size={11} className="text-[#dfb563]" />
            <span>Chronicle</span>
          </span>
        </div>
      );
    }
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[#b6a68d] mt-0.5">
        <span className="inline-flex items-center gap-1">
          <ScrollText size={11} className="text-[#dfb563]" />
          <span>Quests</span>
        </span>
        <span className="inline-flex items-center gap-1">
          <Link2 size={11} className="text-[#dfb563]" />
          <span>Connected Arcs</span>
        </span>
        <span className="inline-flex items-center gap-1">
          <Route size={11} className="text-[#dfb563]" />
          <span>Consequences</span>
        </span>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0b0907]/85 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-4 select-none">
      <div
        data-testid="quest-journal-modal"
        className="w-full max-w-5xl h-[86vh] bg-[#1b1612] border border-[#e8ce9e]/18 rounded-2xl shadow-2xl flex flex-col overflow-hidden transition-all"
      >
        {/* Unified Journal Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-[#e8ce9e]/14 bg-[#241d17] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {activeTab === 'chronicle' ? (
              <BookOpen size={18} className="text-[#dfb563] shrink-0" />
            ) : activeTab === 'narratives' ? (
              <Film size={18} className="text-[#dfb563] shrink-0" />
            ) : (
              <ScrollText size={18} className="text-[#dfb563] shrink-0" />
            )}
            <div className="min-w-0">
              <h2 className="text-base font-serif font-semibold text-[#f4ead5] tracking-tight truncate">
                {headerTitle}
              </h2>
              {renderHeaderCues()}
            </div>
          </div>

          <div className="flex items-center gap-2 max-w-full">
            <div className="flex items-center rounded-lg bg-[#120f0c] border border-[#e8ce9e]/14 p-0.5 text-xs overflow-x-auto">
              <button
                type="button"
                data-testid="tab-objectives"
                onClick={() => setActiveTab('objectives')}
                className={`px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
                  activeTab === 'objectives'
                    ? 'bg-[#dfb563] text-[#120f0c]'
                    : 'text-[#b6a68d] hover:text-[#f4ead5]'
                }`}
              >
                <ScrollText size={13} />
                <span>Quests</span>
              </button>
              <button
                type="button"
                data-testid="tab-chronicle"
                onClick={() => setActiveTab('chronicle')}
                className={`px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
                  activeTab === 'chronicle'
                    ? 'bg-[#dfb563] text-[#120f0c]'
                    : 'text-[#b6a68d] hover:text-[#f4ead5]'
                }`}
              >
                <BookOpen size={13} />
                <span>Factions &amp; Chronicle</span>
              </button>
              <button
                type="button"
                data-testid="tab-narratives"
                onClick={() => setActiveTab('narratives')}
                className={`px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
                  activeTab === 'narratives'
                    ? 'bg-[#dfb563] text-[#120f0c]'
                    : 'text-[#b6a68d] hover:text-[#f4ead5]'
                }`}
              >
                <Film size={13} />
                <span>Cutscenes</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Journal"
              className="p-2 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/16 text-[#b6a68d] hover:text-[#f4ead5] transition-colors cursor-pointer shrink-0"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Body */}
        {activeTab === 'chronicle' ? (
          renderChronicleTab()
        ) : activeTab === 'narratives' ? (
          renderNarrativesTab()
        ) : (
          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 bg-[#120f0c] overflow-y-auto lg:overflow-hidden">
            {/* Left Index: Unified Quests (Active, Available, Completed) */}
            <aside className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-[#e8ce9e]/12 lg:overflow-y-auto p-3.5 sm:p-4 space-y-5">
              {/* Active Quests */}
              <section>
                <h3 className="text-[10px] font-semibold uppercase tracking-widest text-[#dfb563] mb-2 flex items-center gap-1.5 px-1">
                  <Compass size={12} />
                  <span>Active Quests</span>
                </h3>
                {activeProgressList.length === 0 ? (
                  <p className="text-xs text-[#8e7f69] px-2 py-1.5">
                    No active quests yet. Accept a quest starter card in the world or begin one below.
                  </p>
                ) : (
                  <div className="space-y-1">
                    {activeProgressList.map((prog) => {
                      const quest = quests.find((q) => q.id === prog.questId);
                      if (!quest) return null;
                      const { step } = resolveCurrentQuestStep(quest, prog);
                      const isSel = selectedQuestId === quest.id;
                      const links = questLinksById[quest.id];
                      const hasNext = Boolean(links && links.unlocks.length > 0);

                      return (
                        <button
                          key={quest.id}
                          type="button"
                          data-testid={`journal-active-quest-${quest.id}`}
                          onClick={() => setSelectedQuestId(quest.id)}
                          className={`w-full text-left px-3 py-2.5 rounded-xl transition-colors cursor-pointer flex items-start gap-2.5 ${
                            isSel
                              ? 'bg-[#241d17] border border-[#dfb563]/55'
                              : 'bg-[#1b1612]/80 border border-transparent hover:border-[#e8ce9e]/16'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className="mt-1.5 w-2 h-2 rotate-45 bg-[#dfb563] shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="text-sm font-serif font-semibold text-[#f4ead5] truncate">
                                {quest.title}
                              </span>
                              {hasNext && (
                                <Link2
                                  size={11}
                                  className="text-[#dfb563]/80 shrink-0"
                                  aria-label="Connects to further quests"
                                />
                              )}
                            </div>
                            <div className="text-[11px] text-[#b6a68d] truncate mt-0.5">
                              {prog.activePathLabel
                                ? `${prog.activePathLabel} · ${step?.objective || ''}`
                                : step?.objective || quest.summary}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Available Quests */}
              {availableQuests.length > 0 && (
                <section>
                  <h3 className="text-[10px] font-semibold uppercase tracking-widest text-[#9d8e77] mb-2 px-1">
                    Available Quests
                  </h3>
                  <div className="space-y-1">
                    {availableQuests.map((quest) => {
                      const isEligible = evaluateQuestConditions(
                        quest,
                        playerAgent,
                        currentLocation,
                        agentsMap,
                        questState
                      );
                      const isSel = selectedQuestId === quest.id;
                      const locName =
                        worldNodes[quest.starterCard.locationId]?.name || 'Realm';
                      const links = questLinksById[quest.id];
                      const firstPrereq = links?.prereqs.find((p) => !completedIds.includes(p.id));
                      const hasChainLink = Boolean(
                        links && (links.prereqs.length > 0 || links.unlocks.length > 0)
                      );

                      return (
                        <button
                          key={quest.id}
                          type="button"
                          data-testid={`journal-available-quest-${quest.id}`}
                          onClick={() => setSelectedQuestId(quest.id)}
                          className={`w-full text-left px-3 py-2 rounded-xl transition-colors cursor-pointer flex items-start gap-2.5 ${
                            isSel
                              ? 'bg-[#241d17] border border-[#dfb563]/55'
                              : 'border border-transparent hover:bg-[#1b1612]'
                          }`}
                        >
                          {isEligible ? (
                            <span
                              aria-hidden="true"
                              className="mt-1.5 w-2 h-2 rotate-45 border border-[#b6a68d] shrink-0"
                            />
                          ) : (
                            <Lock size={12} className="mt-1 text-[#70624f] shrink-0" />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`text-sm font-serif font-medium truncate ${
                                  isEligible ? 'text-[#e5d7be]' : 'text-[#8e7f69]'
                                }`}
                              >
                                {quest.title}
                              </span>
                              {hasChainLink && (
                                <Link2
                                  size={11}
                                  className="text-[#9d8e77] shrink-0"
                                  aria-label="Part of a connected quest arc"
                                />
                              )}
                            </div>
                            <div className="text-[11px] text-[#9d8e77] truncate mt-0.5">
                              {firstPrereq
                                ? `Follows: ${firstPrereq.title}`
                                : !isEligible
                                  ? `${locName} · Locked`
                                  : locName}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Completed Quests */}
              {completedQuests.length > 0 && (
                <section>
                  <h3 className="text-[10px] font-semibold uppercase tracking-widest text-[#59a976] mb-2 flex items-center gap-1.5 px-1">
                    <CheckCircle2 size={12} />
                    <span>Completed</span>
                  </h3>
                  <div className="space-y-1">
                    {completedQuests.map((quest) => {
                      const prog = questState.activeQuests[quest.id];
                      const isSel = selectedQuestId === quest.id;
                      return (
                        <button
                          key={quest.id}
                          type="button"
                          onClick={() => setSelectedQuestId(quest.id)}
                          className={`w-full text-left px-3 py-2 rounded-xl transition-colors cursor-pointer flex items-start gap-2.5 ${
                            isSel
                              ? 'bg-[#241d17] border border-[#59a976]/45'
                              : 'border border-transparent hover:bg-[#1b1612]'
                          }`}
                        >
                          <CheckCircle2
                            size={13}
                            className="mt-0.5 text-[#59a976] shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-sm font-serif font-medium text-[#d5c5ab] truncate">
                              {quest.title}
                            </div>
                            <div className="text-[11px] text-[#9d8e77] truncate mt-0.5">
                              {prog?.endingTitle || 'Completed'}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}
            </aside>

            {/* Right Detail Briefing */}
            <main className="lg:col-span-7 lg:overflow-y-auto p-4 sm:p-6 bg-[#18130f]">
              {renderDetailPane()}
            </main>
          </div>
        )}
      </div>
    </div>
  );
};
