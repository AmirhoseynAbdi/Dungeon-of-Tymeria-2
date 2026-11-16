import React, { useEffect } from 'react';
import {
  ActiveQuestProgress,
  Agent,
  PlayerQuestState,
  QuestDefinition,
  WorldNode,
} from '../types';
import { evaluateQuestConditions } from '../services/questService';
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
} from 'lucide-react';

interface QuestJournalModalProps {
  isOpen: boolean;
  onClose: () => void;
  quests: QuestDefinition[];
  questState: PlayerQuestState;
  playerAgent?: Agent;
  currentLocation?: WorldNode;
  agentsMap: Record<string, Agent>;
  onResumeQuest: (questId: string) => void;
  onAcceptQuest: (questId: string) => void;
}

export const QuestJournalModal: React.FC<QuestJournalModalProps> = ({
  isOpen,
  onClose,
  quests,
  questState,
  playerAgent,
  currentLocation,
  agentsMap,
  onResumeQuest,
  onAcceptQuest,
}) => {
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

  if (!isOpen) return null;

  const activeProgressList = (
    Object.values(questState.activeQuests || {}) as ActiveQuestProgress[]
  ).filter((p) => !p.isCompleted);

  const completedIds = questState.completedQuestIds || [];

  const availableQuests = quests.filter((q) => {
    if (completedIds.includes(q.id)) return false;
    if (questState.activeQuests[q.id] && !questState.activeQuests[q.id].isCompleted) return false;
    return true;
  });

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 select-none">
      <div className="w-full max-w-2xl max-h-[85vh] bg-[#111316] border border-white/12 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 bg-[#16191e] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ScrollText size={18} className="text-[#d9b664]" />
            <div>
              <h2 className="text-base font-serif font-semibold text-[#f3efe7] tracking-tight">
                Quest Journal
              </h2>
              <p className="text-[11px] text-stone-400">
                Track active campaigns, resume paused steps, or inspect realm quests
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Quests"
            className="p-1.5 rounded-lg bg-[#0b0d0e] border border-white/10 text-stone-400 hover:text-white transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-6 bg-[#0b0d0e]">
          {/* 1. Active Quests */}
          <div>
            <h3 className="text-[10px] font-semibold uppercase tracking-widest text-[#d9b664] mb-2.5 flex items-center gap-2">
              <Compass size={13} />
              <span>Active Quests ({activeProgressList.length})</span>
            </h3>

            {activeProgressList.length === 0 ? (
              <div className="p-4 rounded-xl bg-[#111316] border border-white/8 text-xs text-stone-400">
                No active quests in progress. Accept a <span className="text-[#d9b664] font-medium">Quest Starter Card</span> in the location deck or start an available quest below.
              </div>
            ) : (
              <div className="space-y-2.5">
                {activeProgressList.map((prog) => {
                  const quest = quests.find((q) => q.id === prog.questId);
                  if (!quest) return null;
                  const stepIdx = Math.min(prog.currentStepIndex, quest.steps.length - 1);
                  const step = quest.steps[stepIdx];

                  return (
                    <div
                      key={quest.id}
                      className="p-3.5 rounded-xl bg-[#111316] border border-[#d9b664]/45 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <img
                          src={assetService.getAvatarUrl(step?.icon || quest.starterCard.icon)}
                          alt={quest.title}
                          className="w-11 h-11 rounded-xl object-cover border border-white/10 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded bg-[#16191e] text-[#d9b664] border border-white/10">
                              Step {stepIdx + 1}/{quest.steps.length}
                            </span>
                            <h4 className="font-serif font-semibold text-sm text-[#f3efe7] truncate">
                              {quest.title}
                            </h4>
                          </div>
                          {step && (
                            <p className="text-xs text-stone-400 mt-1">
                              <span className="text-[#d9b664]">Objective:</span> {step.objective}
                            </p>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onResumeQuest(quest.id)}
                        className="px-3.5 py-2 rounded-lg bg-[#d9b664] hover:bg-[#e5c77e] text-[#0b0d0e] font-semibold text-xs uppercase tracking-wider flex items-center gap-1.5 shrink-0 transition-colors"
                      >
                        <Play size={13} />
                        <span>Resume Quest</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 2. Available / Locked Quests */}
          <div>
            <h3 className="text-[10px] font-semibold uppercase tracking-widest text-stone-500 mb-2.5">
              Realm Quests ({availableQuests.length})
            </h3>
            <div className="space-y-2.5">
              {availableQuests.map((quest) => {
                const isEligible = evaluateQuestConditions(
                  quest,
                  playerAgent,
                  currentLocation,
                  agentsMap,
                  questState
                );

                return (
                  <div
                    key={quest.id}
                    className="p-3.5 rounded-xl bg-[#111316] border border-white/8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <img
                        src={assetService.getAvatarUrl(quest.starterCard.icon)}
                        alt={quest.title}
                        className="w-10 h-10 rounded-lg object-cover border border-white/10 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="font-serif font-semibold text-sm text-[#f3efe7]">
                            {quest.title}
                          </h4>
                          <span className="text-[10px] font-mono text-stone-400">
                            {quest.steps.length} Steps
                          </span>
                          <span className="text-[10px] font-mono tabular-nums text-[#d9b664] flex items-center gap-0.5">
                            <Coins size={10} /> +{quest.rewards.gold}g
                          </span>
                          <span className="text-[10px] font-mono tabular-nums text-[#46b978] flex items-center gap-0.5">
                            <Sparkles size={10} /> +{quest.rewards.xp} XP
                          </span>
                        </div>
                        <p className="text-xs text-stone-400 mt-0.5 line-clamp-2">
                          {quest.summary}
                        </p>
                      </div>
                    </div>

                    {isEligible ? (
                      <button
                        type="button"
                        onClick={() => onAcceptQuest(quest.id)}
                        className="px-3 py-1.5 rounded-lg bg-[#16191e] hover:bg-[#1e2229] text-[#d9b664] border border-[#d9b664]/45 text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5 shrink-0 transition-colors"
                      >
                        <Play size={12} />
                        <span>Begin Quest</span>
                      </button>
                    ) : (
                      <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#16191e] border border-white/8 text-[10px] font-medium uppercase text-stone-500 shrink-0">
                        <Lock size={11} />
                        <span>Locked</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* 3. Completed Quests */}
          {completedIds.length > 0 && (
            <div>
              <h3 className="text-[10px] font-semibold uppercase tracking-widest text-[#46b978] mb-2.5 flex items-center gap-1.5">
                <CheckCircle2 size={13} />
                <span>Completed ({completedIds.length})</span>
              </h3>
              <div className="space-y-2">
                {completedIds.map((id) => {
                  const quest = quests.find((q) => q.id === id);
                  if (!quest) return null;
                  return (
                    <div
                      key={id}
                      className="p-3 rounded-xl bg-emerald-950/15 border border-emerald-500/20 flex items-center justify-between gap-3"
                    >
                      <div>
                        <h4 className="font-serif font-semibold text-sm text-emerald-200">
                          {quest.title}
                        </h4>
                        <p className="text-xs text-stone-400">{quest.summary}</p>
                      </div>
                      <span className="text-[10px] font-medium uppercase px-2 py-0.5 rounded bg-emerald-950/50 text-emerald-300 border border-emerald-500/30 shrink-0">
                        Completed
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
