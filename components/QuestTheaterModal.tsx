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
      {/* 2.5D Pop-Up Book / 2D Cartoon Multi-Plane Biome Stage */}
      <PopupBiomeStage
        biome={stepBiome}
        backgroundImage={`bg_${stepBiome}.jpg`}
        locationName={currentStep.targetName}
        dragX={x}
        dragY={y}
      />

      {/* Top Campaign Progress Bar & Objective Header */}
      <div className="relative z-30 w-full max-w-3xl mx-auto px-4 pt-3">
        <div className="bg-[#2b2824]/95 backdrop-blur-md border-[3px] border-[#6b6459] rounded-[6px] px-4 py-2.5 shadow-2xl">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded bg-amber-950/70 border border-rpg-gold/60 flex items-center justify-center text-rpg-gold shrink-0">
                <ScrollText size={16} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-rpg-gold">
                    Quest Campaign
                  </span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-stone-900 border border-stone-700 text-amber-200">
                    {isCompleted ? 'Completed' : `Step ${stepIndex + 1} of ${totalSteps}`}
                  </span>
                  {!isCompleted && (
                    <span className="text-[10px] font-serif italic text-stone-300">
                      ({currentStep.options.length}{' '}
                      {currentStep.options.length === 1 ? 'Story Option' : 'Options'})
                    </span>
                  )}
                </div>
                <h2 className="text-sm sm:text-base font-serif font-bold text-white truncate">
                  {quest.title} — {currentStep.title}
                </h2>
              </div>
            </div>

            <button
              type="button"
              onClick={onPauseTheater}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-stone-900 hover:bg-stone-800 text-stone-200 border border-stone-700 text-xs font-bold uppercase tracking-wider transition-colors shrink-0"
            >
              <PauseCircle size={14} />
              <span>{isCompleted ? 'Close' : 'Pause Quest'}</span>
            </button>
          </div>

          {/* Step Pips */}
          <div className="mt-2 flex items-center gap-1">
            {quest.steps.map((s, idx) => {
              const done = isCompleted || idx < stepIndex;
              const active = !isCompleted && idx === stepIndex;
              return (
                <div
                  key={s.id || idx}
                  className={`h-1.5 flex-1 rounded-full transition-all ${
                    done
                      ? 'bg-emerald-500'
                      : active
                      ? 'bg-rpg-gold shadow-[0_0_8px_rgba(212,175,55,0.8)]'
                      : 'bg-stone-800'
                  }`}
                />
              );
            })}
          </div>

          {/* Step Objective Banner */}
          {!isCompleted && (
            <div className="mt-2 pt-2 border-t border-stone-800/80 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5 text-amber-200">
                <Compass size={13} className="text-rpg-gold shrink-0" />
                <span className="font-bold uppercase tracking-wider text-rpg-gold">Objective:</span>
                <span className="text-stone-100">{currentStep.objective}</span>
              </div>
              <span className="flex items-center gap-1 text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-stone-900 border border-stone-700 text-amber-300">
                {currentStep.interactionType === 'NPC' ? <User size={11} /> : <MapPin size={11} />}
                {currentStep.interactionType}: {currentStep.targetName}
              </span>
            </div>
          )}
        </div>

        {/* Previous Step Outcome Log */}
        {progress.lastOutcomeLog && !isCompleted && (
          <div className="mt-1.5 px-3.5 py-1 rounded bg-black/80 border border-amber-700/50 text-xs text-amber-200 flex items-center gap-2 shadow-lg">
            <Sparkles size={13} className="text-rpg-gold shrink-0" />
            <span className="truncate">{progress.lastOutcomeLog}</span>
          </div>
        )}
      </div>

      {/* Center Stage: Swipable Character/Location Figure or Completion Trophy */}
      <AnimatePresence mode="wait">
        {!isCompleted ? (
          <React.Fragment key={`quest_stage_${quest.id}_${stepIndex}`}>
            {/* WEATHERED LEFT & RIGHT ARROWS */}
            {optLeft && (
              <div className="absolute left-1.5 sm:left-16 md:left-24 top-[44%] -translate-y-1/2 z-30 pointer-events-auto">
                <button
                  type="button"
                  onClick={() => handleChoose(optLeft)}
                  className="group flex flex-col items-start active:scale-95 transition-transform"
                >
                  <svg
                    viewBox="0 0 150 76"
                    className="w-20 sm:w-36 h-auto drop-shadow-[0_6px_14px_rgba(0,0,0,0.9)]"
                  >
                    <polygon
                      points="4,38 52,6 52,24 146,24 146,52 52,52 52,70"
                      fill="rgba(156, 145, 120, 0.9)"
                      stroke="#262119"
                      strokeWidth="3"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <span className="-mt-1 ml-0.5 sm:ml-2 px-1.5 sm:px-2.5 py-0.5 rounded bg-[#2b261f]/90 border border-[#756a56] font-serif font-bold text-[9px] sm:text-xs text-[#f2dfc1] shadow-lg group-hover:border-[#e0bc6b] max-w-[105px] sm:max-w-[200px] text-left leading-tight">
                    ← {optLeft.label}
                  </span>
                </button>
              </div>
            )}

            {(optRight || isSingleStoryOption) && (
              <div className="absolute right-1.5 sm:right-16 md:right-24 top-[44%] -translate-y-1/2 z-30 pointer-events-auto">
                <button
                  type="button"
                  onClick={() => handleChoose(optRight || optLeft)}
                  className="group flex flex-col items-end active:scale-95 transition-transform"
                >
                  <svg
                    viewBox="0 0 150 76"
                    className="w-20 sm:w-36 h-auto drop-shadow-[0_6px_14px_rgba(0,0,0,0.9)]"
                  >
                    <polygon
                      points="146,38 98,6 98,24 4,24 4,52 98,52 98,70"
                      fill="rgba(156, 145, 120, 0.9)"
                      stroke="#262119"
                      strokeWidth="3"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <span className="-mt-1 mr-0.5 sm:mr-2 px-1.5 sm:px-2.5 py-0.5 rounded bg-[#2b261f]/90 border border-[#756a56] font-serif font-bold text-[9px] sm:text-xs text-[#f2dfc1] shadow-lg group-hover:border-[#e0bc6b] max-w-[105px] sm:max-w-[200px] text-right leading-tight">
                    {(optRight || optLeft).label} →
                  </span>
                </button>
              </div>
            )}

            {/* Draggable Center Subject + Speech Bubble + Optional UP/DOWN Arrows */}
            <MotionDiv
              drag
              dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }}
              dragElastic={0.8}
              onDragEnd={handleDragEnd}
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              style={{ x, y, rotateZ: charRotateZ, rotateY: charRotateY }}
              className="relative z-20 flex-1 min-h-0 flex flex-col items-center justify-center cursor-grab active:cursor-grabbing px-4 pb-24"
            >
              {/* UP ARROW (Option #3) */}
              {optUp && (
                <button
                  type="button"
                  onClick={() => handleChoose(optUp)}
                  className="mb-2 flex flex-col items-center active:scale-95 transition-transform"
                >
                  <span className="mb-1 px-2.5 py-0.5 rounded bg-[#2b261f]/90 border border-[#756a56] font-serif font-bold text-[11px] sm:text-xs text-[#f2dfc1] shadow-lg">
                    ↑ {optUp.label}
                  </span>
                  <svg viewBox="0 0 80 95" className="w-10 h-12 drop-shadow">
                    <polygon
                      points="40,4 74,46 53,46 53,91 27,91 27,46 6,46"
                      fill="rgba(156, 145, 120, 0.9)"
                      stroke="#262119"
                      strokeWidth="3"
                    />
                  </svg>
                </button>
              )}

              <div className="relative flex flex-col items-center">
                {/* Hand-Drawn Parchment Speech Bubble ("Dialogue box") */}
                <div className="hidden md:block absolute -top-4 left-[75%] w-64 z-30 pointer-events-none">
                  <div
                    className="px-4 py-2.5 rounded-[46%_54%_48%_52%/44%_48%_52%_56%] border-[3px] border-[#1c1712] shadow-2xl text-center"
                    style={{
                      background:
                        'radial-gradient(circle at 45% 40%, #d8cbb3 0%, #bfb095 68%, #9e8e74 100%)',
                    }}
                  >
                    <p className="font-serif font-bold text-xs sm:text-sm text-[#14110d] leading-snug line-clamp-3">
                      {speechQuote}
                    </p>
                  </div>
                </div>

                <div
                  className="relative w-48 h-48 sm:w-56 sm:h-56 flex items-center justify-center"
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

              {/* DOWN ARROW (Option #4) */}
              {optDown && (
                <button
                  type="button"
                  onClick={() => handleChoose(optDown)}
                  className="mt-1 flex flex-col items-center active:scale-95 transition-transform"
                >
                  <svg viewBox="0 0 80 95" className="w-10 h-12 drop-shadow">
                    <polygon
                      points="40,91 74,49 53,49 53,4 27,4 27,49 6,49"
                      fill="rgba(156, 145, 120, 0.9)"
                      stroke="#262119"
                      strokeWidth="3"
                    />
                  </svg>
                  <span className="-mt-1 px-2.5 py-0.5 rounded bg-[#2b261f]/90 border border-[#756a56] font-serif font-bold text-[11px] sm:text-xs text-[#f2dfc1] shadow-lg">
                    ↓ {optDown.label}
                  </span>
                </button>
              )}
            </MotionDiv>

            {/* Bottom-Left Chiseled Stone "explanation box" for Quest Step */}
            <div className="absolute bottom-3 left-2.5 right-2.5 sm:right-auto sm:left-4 sm:bottom-4 z-30 sm:w-[420px] md:w-[480px] pointer-events-auto">
              <div
                className="rounded-[4px] border-[3px] sm:border-[4px] border-[#595349] p-3 sm:p-4 shadow-[0_14px_36px_rgba(0,0,0,0.95),inset_0_0_0_2px_#24211c]"
                style={{
                  background:
                    'linear-gradient(180deg, #b8aa92 0%, #9e9079 58%, #7a6e5b 100%)',
                }}
              >
                <div className="flex items-center justify-between border-b border-[#3b352c]/70 pb-1 mb-1.5 sm:mb-2">
                  <span className="font-serif font-bold text-xs sm:text-sm text-[#17130f] truncate">
                    {currentStep.targetName}
                  </span>
                  <span className="font-serif text-[10px] sm:text-[11px] text-[#2b241c] font-semibold shrink-0 ml-2">
                    Step {stepIndex + 1}/{totalSteps}
                  </span>
                </div>

                <p className="font-serif text-xs sm:text-sm text-[#120f0b] leading-snug">
                  {currentStep.description}
                </p>

                <div className="mt-2 pt-1.5 sm:pt-2 border-t border-[#3b352c]/50 flex flex-wrap items-center gap-1.5">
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
                    return (
                      <button
                        key={opt.id || idx}
                        type="button"
                        onClick={() => handleChoose(opt)}
                        className="px-2 sm:px-2.5 py-0.5 sm:py-1 rounded bg-[#2b251e]/90 hover:bg-[#1a1612] text-[#f0dec0] hover:text-[#ffd97d] border border-[#5e5243] font-serif font-bold text-[10px] sm:text-xs transition-colors cursor-pointer active:scale-95"
                      >
                        {arrow} {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </React.Fragment>
        ) : (
          <div className="relative z-30 flex-1 flex items-center justify-center p-4">
            <div className="w-full max-w-md bg-stone-950/95 border-2 border-rpg-gold rounded-2xl p-6 text-center shadow-2xl flex flex-col items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-amber-950/70 border-2 border-rpg-gold flex items-center justify-center text-rpg-gold shadow-lg">
                <Trophy size={32} />
              </div>

              <div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-400">
                  Quest Completed · All {totalSteps} Steps Fulfilled
                </span>
                <h3 className="text-xl sm:text-2xl font-serif font-bold text-white mt-1">
                  {quest.title}
                </h3>
                <p className="text-xs sm:text-sm text-stone-300 mt-2 leading-relaxed">
                  {progress.lastOutcomeLog || quest.summary}
                </p>
              </div>

              <div className="w-full bg-stone-900/90 border border-stone-800 rounded-xl p-3.5 flex items-center justify-around">
                <div className="flex items-center gap-2">
                  <Coins size={18} className="text-amber-400" />
                  <div className="text-left">
                    <div className="text-[10px] uppercase text-stone-400">Gold Reward</div>
                    <div className="text-sm font-bold text-amber-300">+{quest.rewards.gold}g</div>
                  </div>
                </div>
                <div className="h-8 w-px bg-stone-800" />
                <div className="flex items-center gap-2">
                  <Sparkles size={18} className="text-emerald-400" />
                  <div className="text-left">
                    <div className="text-[10px] uppercase text-stone-400">Experience</div>
                    <div className="text-sm font-bold text-emerald-300">+{quest.rewards.xp} XP</div>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={onPauseTheater}
                className="w-full py-3 px-5 rounded-xl bg-rpg-gold hover:bg-amber-400 text-stone-950 font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg transition-all"
              >
                <CheckCircle2 size={16} />
                <span>Return to Realm Clearing</span>
              </button>
            </div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
