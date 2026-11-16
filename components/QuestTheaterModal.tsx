import React from 'react';
import { motion, AnimatePresence, useMotionValue, useTransform } from 'framer-motion';
import {
  ActiveQuestProgress,
  QuestDefinition,
  QuestStepOption,
} from '../types';
import { assetService, BiomeType } from '../services/assetService';
import { PopupBiomeStage } from './PopupBiomeStage';
import {
  Compass,
  User,
  MapPin,
  ScrollText,
  Sparkles,
  CheckCircle2,
  PauseCircle,
  Trophy,
  Coins,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Dices,
} from 'lucide-react';

interface QuestTheaterModalProps {
  quest: QuestDefinition | null;
  progress: ActiveQuestProgress | null;
  isCombatOpen: boolean;
  onSelectOption: (questId: string, option: QuestStepOption) => void;
  onPauseTheater: () => void;
}

const MotionDiv = motion.div as any;

export const QuestTheaterModal: React.FC<QuestTheaterModalProps> = ({
  quest,
  progress,
  isCombatOpen,
  onSelectOption,
  onPauseTheater,
}) => {
  const x = useMotionValue(0);
  const y = useMotionValue(0);

  // 3D Perspective & Parallax Transforms for the Quest Stage
  const bgX = useTransform(x, [-300, 300], [30, -30]);
  const bgY = useTransform(y, [-220, 220], [18, -18]);
  const bgRotateY = useTransform(x, [-300, 300], [-6, 6]);
  const charRotateZ = useTransform(x, [-260, 260], [-8, 8]);
  const charRotateY = useTransform(x, [-260, 260], [14, -14]);

  if (!quest || !progress || isCombatOpen) return null;

  const totalSteps = quest.steps.length;
  const isCompleted = Boolean(progress.isCompleted);
  const stepIndex = Math.min(Math.max(0, progress.currentStepIndex), Math.max(0, totalSteps - 1));
  const currentStep = quest.steps[stepIndex];

  if (!currentStep) return null;

  // Quest Encounters support 1 to 4 options:
  // If 1 option (storytelling encounter): any swipe direction triggers option[0]
  // If 2 to 4 options: 0 = Left, 1 = Right, 2 = Up, 3 = Down
  const isSingleStoryOption = currentStep.options.length === 1;
  const optLeft = currentStep.options[0];
  const optRight = currentStep.options[1];
  const optUp = currentStep.options[2];
  const optDown = currentStep.options[3];

  const getQuestRollHint = (opt?: QuestStepOption): string | null => {
    if (!opt?.isCheck || !opt.checkAttribute || !opt.difficultyClass) return null;
    return `1-20 · ${opt.checkAttribute.toUpperCase()} DC ${opt.difficultyClass}`;
  };

  const handleChoose = (opt?: QuestStepOption) => {
    if (!opt || isCompleted) return;
    x.set(0);
    y.set(0);
    onSelectOption(quest.id, opt);
  };

  const handleDragEnd = (_: any, info: { offset: { x: number; y: number } }) => {
    if (isCompleted) return;
    const dx = info.offset.x;
    const dy = info.offset.y;
    const threshold = 55;

    if (Math.max(Math.abs(dx), Math.abs(dy)) < threshold) {
      x.set(0);
      y.set(0);
      return;
    }

    // Storytelling 1-option encounter: any swipe advances the story
    if (isSingleStoryOption && optLeft) {
      handleChoose(optLeft);
      return;
    }

    if (Math.abs(dx) >= Math.abs(dy)) {
      if (dx < 0 && optLeft) {
        handleChoose(optLeft);
        return;
      }
      if (dx > 0 && (optRight || optLeft)) {
        handleChoose(optRight || optLeft);
        return;
      }
    } else {
      if (dy < 0 && optUp) {
        handleChoose(optUp);
        return;
      }
      if (dy > 0 && optDown) {
        handleChoose(optDown);
        return;
      }
      if (dx < 0 && optLeft) {
        handleChoose(optLeft);
        return;
      }
      if (dx >= 0 && (optRight || optLeft)) {
        handleChoose(optRight || optLeft);
        return;
      }
    }
    x.set(0);
    y.set(0);
  };

  // Pick one of the 8 biomes (forest, desert, mountain, dungeon, swamp, tundra, city, town) based on the quest step's setting
  const stepBiome: BiomeType = (() => {
    const text = `${currentStep.title} ${currentStep.targetName} ${currentStep.description}`.toLowerCase();
    if (text.includes('estate') || text.includes('manor') || text.includes('courtyard') || text.includes('lord')) {
      return 'city';
    }
    if (text.includes('homestead') || text.includes('wagon') || text.includes('cart') || text.includes('market')) {
      return 'town';
    }
    if (text.includes('ford') || text.includes('river') || text.includes('mire') || text.includes('reeds')) {
      return 'swamp';
    }
    if (text.includes('cellar') || text.includes('cages') || text.includes('warden') || text.includes('vault')) {
      return 'dungeon';
    }
    if (text.includes('dunes') || text.includes('oasis') || text.includes('desert')) {
      return 'desert';
    }
    if (text.includes('bridge') || text.includes('bluff') || text.includes('ridge')) {
      return 'mountain';
    }
    return 'forest';
  })();

  // Extract a spoken quote for the Speech Bubble if present, or use the step objective
  const speechQuote = (() => {
    const sgl = currentStep.description.match(/'([^']{8,110})'/);
    if (sgl) return sgl[1];
    const dbl = currentStep.description.match(/"([^"]{8,110})"/);
    if (dbl) return dbl[1];
    return currentStep.objective;
  })();

  return (
    <div
      className="fixed inset-0 z-50 bg-[#060908] overflow-hidden flex flex-col justify-between select-none"
      style={{ perspective: '1200px' }}
    >
      {/* Engine Scene Stage Backdrop */}
      <PopupBiomeStage
        biome={stepBiome}
        backgroundImage={currentStep.backgroundImage || `bg_${stepBiome}.jpg`}
        locationName={currentStep.targetName}
        dragX={x}
        dragY={y}
      />

      {/* Top Campaign Progress Bar & Objective Header */}
      <div className="relative z-30 w-full max-w-3xl mx-auto px-4 pt-3">
        <div className="bg-[#111316]/90 backdrop-blur-md border border-white/12 rounded-xl px-4 py-2.5 shadow-xl">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-[#16191e] border border-white/10 flex items-center justify-center text-[#d9b664] shrink-0">
                <ScrollText size={15} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-semibold uppercase tracking-widest text-[#d9b664]">
                    Quest
                  </span>
                  <span className="text-[10px] font-mono tabular-nums px-2 py-0.5 rounded bg-[#0b0d0e] border border-white/10 text-stone-300">
                    {isCompleted ? 'Completed' : `Step ${stepIndex + 1}/${totalSteps}`}
                  </span>
                </div>
                <h2 className="text-sm sm:text-base font-serif font-semibold text-[#f3efe7] truncate">
                  {quest.title} — {currentStep.title}
                </h2>
              </div>
            </div>

            <button
              type="button"
              onClick={onPauseTheater}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#16191e] hover:bg-[#1e2229] text-stone-200 border border-white/10 text-xs font-medium transition-colors shrink-0"
            >
              <PauseCircle size={14} />
              <span>{isCompleted ? 'Close' : 'Pause'}</span>
            </button>
          </div>

          {/* Step Pips */}
          <div className="mt-2.5 flex items-center gap-1">
            {quest.steps.map((s, idx) => {
              const done = isCompleted || idx < stepIndex;
              const active = !isCompleted && idx === stepIndex;
              return (
                <div
                  key={s.id || idx}
                  className={`h-1 flex-1 rounded-full transition-all ${
                    done
                      ? 'bg-[#46b978]'
                      : active
                      ? 'bg-[#d9b664]'
                      : 'bg-white/10'
                  }`}
                />
              );
            })}
          </div>

          {/* Step Objective Banner */}
          {!isCompleted && (
            <div className="mt-2 pt-2 border-t border-white/8 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5 text-stone-200">
                <Compass size={13} className="text-[#d9b664] shrink-0" />
                <span className="text-stone-400">Objective:</span>
                <span>{currentStep.objective}</span>
              </div>
              <span className="flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded bg-[#0b0d0e] border border-white/10 text-stone-300">
                {currentStep.interactionType === 'NPC' ? <User size={11} /> : <MapPin size={11} />}
                {currentStep.targetName}
              </span>
            </div>
          )}
        </div>

        {/* Previous Step Outcome Log */}
        {progress.lastOutcomeLog && !isCompleted && (
          <div className="mt-1.5 px-3.5 py-2 rounded-lg bg-[#111316]/90 border border-white/10 text-xs text-stone-200 flex items-start gap-2 shadow-lg">
            <Sparkles size={13} className="text-[#d9b664] shrink-0 mt-0.5" />
            <span className="leading-snug">{progress.lastOutcomeLog}</span>
          </div>
        )}
      </div>

      {/* Center Stage: Swipable Character/Location Figure or Completion Trophy */}
      <AnimatePresence mode="wait">
        {!isCompleted ? (
          <React.Fragment key={`quest_stage_${quest.id}_${stepIndex}`}>
            {/* Minimalist Left & Right Directional Controls (Desktop / Tablet; Mobile uses bottom card options + swipe) */}
            {optLeft && (
              <div className="hidden sm:block absolute left-10 md:left-16 top-[44%] -translate-y-1/2 z-30 pointer-events-auto">
                <button
                  type="button"
                  onClick={() => handleChoose(optLeft)}
                  className="group flex items-center gap-2 px-3 py-2 rounded-xl bg-[#111316]/85 backdrop-blur-md border border-white/12 hover:border-[#d9b664]/60 text-stone-200 hover:text-[#f3efe7] active:scale-95 transition-all shadow-lg max-w-[240px]"
                >
                  <ChevronLeft size={16} className="text-[#d9b664] shrink-0 group-hover:-translate-x-0.5 transition-transform" />
                  <div className="text-left leading-tight">
                    <span className="text-xs font-medium line-clamp-2">{optLeft.label}</span>
                    {getQuestRollHint(optLeft) && (
                      <span className="block font-mono text-[10px] text-[#d9b664] mt-0.5">
                        [{getQuestRollHint(optLeft)}]
                      </span>
                    )}
                  </div>
                </button>
              </div>
            )}

            {(optRight || isSingleStoryOption) && (() => {
              const targetOpt = optRight || optLeft;
              const hint = getQuestRollHint(targetOpt);
              return (
                <div className="hidden sm:block absolute right-10 md:right-16 top-[44%] -translate-y-1/2 z-30 pointer-events-auto">
                  <button
                    type="button"
                    onClick={() => handleChoose(targetOpt)}
                    className="group flex items-center gap-2 px-3 py-2 rounded-xl bg-[#111316]/85 backdrop-blur-md border border-white/12 hover:border-[#d9b664]/60 text-stone-200 hover:text-[#f3efe7] active:scale-95 transition-all shadow-lg max-w-[240px]"
                  >
                    <div className="text-right leading-tight">
                      <span className="text-xs font-medium line-clamp-2">{targetOpt.label}</span>
                      {hint && (
                        <span className="block font-mono text-[10px] text-[#d9b664] mt-0.5">
                          [{hint}]
                        </span>
                      )}
                    </div>
                    <ChevronRight size={16} className="text-[#d9b664] shrink-0 group-hover:translate-x-0.5 transition-transform" />
                  </button>
                </div>
              );
            })()}

            {/* Draggable Center Subject + Dialogue Caption + Optional UP/DOWN Controls */}
            <MotionDiv
              drag
              dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }}
              dragElastic={0.8}
              onDragEnd={handleDragEnd}
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              style={{ x, y, rotateZ: charRotateZ, rotateY: charRotateY }}
              className="relative z-20 flex-1 min-h-0 flex flex-col items-center justify-center cursor-grab active:cursor-grabbing px-4 pb-44 sm:pb-24"
            >
              {/* UP CONTROL (Option #3) */}
              {optUp && (
                <button
                  type="button"
                  onClick={() => handleChoose(optUp)}
                  className="hidden sm:flex mb-2 items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#111316]/85 backdrop-blur-md border border-white/12 hover:border-[#d9b664]/60 text-stone-200 text-xs font-medium shadow-lg active:scale-95 transition-all"
                >
                  <ChevronUp size={15} className="text-[#d9b664] shrink-0" />
                  <span>{optUp.label}</span>
                  {getQuestRollHint(optUp) && (
                    <span className="font-mono text-[10px] text-[#d9b664] ml-0.5">
                      [{getQuestRollHint(optUp)}]
                    </span>
                  )}
                </button>
              )}

              <div className="relative flex flex-col items-center">
                {/* Clean Dialogue Caption */}
                <div className="hidden md:block absolute -top-5 left-[78%] w-64 z-30 pointer-events-none">
                  <div className="px-3.5 py-2 rounded-xl bg-[#111316]/90 backdrop-blur-md border border-white/12 shadow-xl">
                    <p className="text-xs text-[#f3efe7] leading-snug line-clamp-3">
                      {speechQuote}
                    </p>
                  </div>
                </div>

                <div
                  className="relative w-44 h-44 sm:w-52 sm:h-52 flex items-center justify-center"
                  style={{
                    WebkitMaskImage:
                      'radial-gradient(ellipse 48% 48% at 50% 47%, rgba(0,0,0,1) 64%, rgba(0,0,0,0.78) 82%, rgba(0,0,0,0) 100%)',
                    maskImage:
                      'radial-gradient(ellipse 48% 48% at 50% 47%, rgba(0,0,0,1) 64%, rgba(0,0,0,0.78) 82%, rgba(0,0,0,0) 100%)',
                  }}
                >
                  <img
                    src={assetService.getAvatarUrl(currentStep.icon)}
                    alt={currentStep.targetName}
                    draggable={false}
                    className="w-full h-full object-cover object-[50%_18%] pointer-events-none"
                  />
                </div>
              </div>

              {/* DOWN CONTROL (Option #4) */}
              {optDown && (
                <button
                  type="button"
                  onClick={() => handleChoose(optDown)}
                  className="hidden sm:flex mt-1 items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#111316]/85 backdrop-blur-md border border-white/12 hover:border-[#d9b664]/60 text-stone-200 text-xs font-medium shadow-lg active:scale-95 transition-all"
                >
                  <ChevronDown size={15} className="text-[#d9b664] shrink-0" />
                  <span>{optDown.label}</span>
                  {getQuestRollHint(optDown) && (
                    <span className="font-mono text-[10px] text-[#d9b664] ml-0.5">
                      [{getQuestRollHint(optDown)}]
                    </span>
                  )}
                </button>
              )}
            </MotionDiv>

            {/* Bottom-Left Minimalist Encounter Card for Quest Step */}
            <div className="absolute bottom-3 left-3 right-3 sm:right-auto sm:left-4 sm:bottom-4 z-30 sm:w-[400px] md:w-[440px] pointer-events-auto">
              <div className="rounded-xl bg-[#111316]/90 backdrop-blur-md border border-white/12 p-3.5 sm:p-4 shadow-2xl">
                <div className="flex items-center justify-between border-b border-white/8 pb-2 mb-2">
                  <span className="font-serif font-semibold text-sm text-[#f3efe7] truncate">
                    {currentStep.targetName}
                  </span>
                  <span className="font-mono text-[10px] text-stone-400 tabular-nums shrink-0 ml-2">
                    Step {stepIndex + 1}/{totalSteps}
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
                  {currentStep.description}
                </p>

                <div className="mt-3 pt-2.5 border-t border-white/8 flex flex-wrap items-center gap-1.5">
                  {currentStep.options.slice(0, 4).map((opt, idx) => {
                    const arrow =
                      isSingleStoryOption
                        ? '→'
                        : idx === 0
                        ? '←'
                        : idx === 1
                        ? '→'
                        : idx === 2
                        ? '↑'
                        : '↓';
                    const hint = getQuestRollHint(opt);
                    return (
                      <button
                        key={opt.id || idx}
                        type="button"
                        onClick={() => handleChoose(opt)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#16191e] hover:bg-[#1e2229] text-stone-200 hover:text-[#d9b664] border border-white/10 hover:border-[#d9b664]/50 text-[11px] font-medium transition-colors cursor-pointer active:scale-95"
                      >
                        <span className="text-[#d9b664]">{arrow}</span>
                        <span>{opt.label}</span>
                        {hint && (
                          <span className="inline-flex items-center gap-0.5 font-mono text-[10px] text-[#d9b664] ml-0.5">
                            <Dices size={10} />
                            [{hint}]
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </React.Fragment>
        ) : (
          <div className="relative z-30 flex-1 flex items-center justify-center p-4">
            <div className="w-full max-w-md bg-[#111316] border border-white/12 rounded-2xl p-6 text-center shadow-2xl flex flex-col items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-[#16191e] border border-[#d9b664]/40 flex items-center justify-center text-[#d9b664]">
                <Trophy size={26} />
              </div>

              <div>
                <span className="text-[10px] font-semibold uppercase tracking-widest text-[#46b978]">
                  Quest Completed · {totalSteps} Steps
                </span>
                <h3 className="text-xl sm:text-2xl font-serif font-semibold text-[#f3efe7] mt-1">
                  {quest.title}
                </h3>
                <p className="text-xs sm:text-sm text-stone-400 mt-2 leading-relaxed">
                  {progress.lastOutcomeLog || quest.summary}
                </p>
              </div>

              <div className="w-full bg-[#16191e] border border-white/8 rounded-xl p-3.5 flex items-center justify-around">
                <div className="flex items-center gap-2">
                  <Coins size={16} className="text-[#d9b664]" />
                  <div className="text-left">
                    <div className="text-[10px] uppercase text-stone-500">Gold</div>
                    <div className="text-sm font-mono font-semibold tabular-nums text-[#d9b664]">+{quest.rewards.gold}g</div>
                  </div>
                </div>
                <div className="h-8 w-px bg-white/10" />
                <div className="flex items-center gap-2">
                  <Sparkles size={16} className="text-[#46b978]" />
                  <div className="text-left">
                    <div className="text-[10px] uppercase text-stone-500">Experience</div>
                    <div className="text-sm font-mono font-semibold tabular-nums text-[#46b978]">+{quest.rewards.xp} XP</div>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={onPauseTheater}
                className="w-full py-3 px-5 rounded-xl bg-[#d9b664] hover:bg-[#e5c77e] text-[#0b0d0e] font-semibold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-colors"
              >
                <CheckCircle2 size={16} />
                <span>Return to Realm</span>
              </button>
            </div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
