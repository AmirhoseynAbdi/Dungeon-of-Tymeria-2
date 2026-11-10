import React from 'react';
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
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 select-none">
      <div className="w-full max-w-2xl max-h-[85vh] bg-stone-950 border border-stone-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-stone-800 bg-stone-900 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ScrollText size={18} className="text-rpg-gold" />
            <div>
              <h2 className="text-base font-serif font-bold text-rpg-gold tracking-wider uppercase">
                Quest Chronicle
              </h2>
              <p className="text-[11px] text-stone-400">
                Track active narrative campaigns, resume paused steps, or inspect realm quests
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-6">
          {/* 1. Active Quests */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-widest text-rpg-gold mb-2.5 flex items-center gap-2">
              <Compass size={14} />
              <span>Active Quests ({activeProgressList.length})</span>
            </h3>

            {activeProgressList.length === 0 ? (
              <div className="p-4 rounded-xl bg-stone-900/60 border border-stone-800/80 text-xs text-stone-400">
                No active quests in progress. Accept a <span className="text-rpg-gold font-bold">Quest Starter Card</span> in the location deck or start an available quest below.
              </div>
            ) : (
              <div className="space-y-3">
                {activeProgressList.map((prog) => {
                  const quest = quests.find((q) => q.id === prog.questId);
                  if (!quest) return null;
                  const stepIdx = Math.min(prog.currentStepIndex, quest.steps.length - 1);
                  const step = quest.steps[stepIdx];

                  return (
                    <div
                      key={quest.id}
                      className="p-4 rounded-xl bg-stone-900 border border-amber-700/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <img
                          src={assetService.getAvatarUrl(step?.icon || quest.starterCard.icon)}
                          alt={quest.title}
                          className="w-12 h-12 rounded-xl object-cover border border-amber-600/60 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-amber-950 text-rpg-gold border border-amber-800/60">
                              Step {stepIdx + 1} of {quest.steps.length}
                            </span>
                            <h4 className="font-serif font-bold text-sm text-white truncate">
                              {quest.title}
                            </h4>
                          </div>
                          {step && (
                            <p className="text-xs text-stone-300 mt-1">
                              <span className="text-rpg-gold font-bold">Objective:</span>{' '}
                              {step.objective}
                            </p>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onResumeQuest(quest.id)}
                        className="px-3.5 py-2 rounded-xl bg-rpg-gold hover:bg-amber-400 text-stone-950 font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 shrink-0 shadow"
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

          {/* 2. Available / Locked Quests in Realm */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-widest text-stone-400 mb-2.5">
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
                    className="p-3.5 rounded-xl bg-stone-900/80 border border-stone-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <img
                        src={assetService.getAvatarUrl(quest.starterCard.icon)}
                        alt={quest.title}
                        className="w-11 h-11 rounded-lg object-cover border border-stone-700 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="font-serif font-bold text-sm text-stone-100">
                            {quest.title}
                          </h4>
                          <span className="text-[10px] font-mono text-stone-400">
                            {quest.steps.length} Steps
                          </span>
                          <span className="text-[10px] font-mono text-amber-400 flex items-center gap-0.5">
                            <Coins size={10} /> +{quest.rewards.gold}g
                          </span>
                          <span className="text-[10px] font-mono text-emerald-400 flex items-center gap-0.5">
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
                        className="px-3 py-1.5 rounded-lg bg-amber-600/20 hover:bg-amber-600/30 text-rpg-gold border border-rpg-gold/50 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 shrink-0"
                      >
                        <Play size={12} />
                        <span>Begin Quest</span>
                      </button>
                    ) : (
                      <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-stone-950 border border-stone-800 text-[10px] font-bold uppercase text-stone-500 shrink-0">
                        <Lock size={11} />
                        <span>Prerequisites Unmet</span>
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
              <h3 className="text-xs font-bold uppercase tracking-widest text-emerald-400 mb-2.5 flex items-center gap-1.5">
                <CheckCircle2 size={14} />
                <span>Completed Quests ({completedIds.length})</span>
              </h3>
              <div className="space-y-2">
                {completedIds.map((id) => {
                  const quest = quests.find((q) => q.id === id);
                  if (!quest) return null;
                  return (
                    <div
                      key={id}
                      className="p-3 rounded-xl bg-emerald-950/20 border border-emerald-800/40 flex items-center justify-between gap-3"
                    >
                      <div>
                        <h4 className="font-serif font-bold text-sm text-emerald-200">
                          {quest.title}
                        </h4>
                        <p className="text-xs text-stone-400">{quest.summary}</p>
                      </div>
                      <span className="text-[10px] font-bold uppercase px-2.5 py-1 rounded bg-emerald-950 text-emerald-300 border border-emerald-700/50 shrink-0">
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
