import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { motion, useMotionValue, useTransform, animate } from 'framer-motion';
import { Agent, EventOption, GameEvent, WorldNode } from '../types';
import { assetService, BiomeType } from '../services/assetService';
import { isResourceNpc, normalizeResourceConfig, canGatherFromResourceNpc } from '../services/resourceService';
import { ITEM_DEFINITIONS } from '../static/itemData';
import { hapticService } from '../services/hapticService';
import { audioService } from '../services/audioService';
import {
  Heart,
  Shield,
  Coins,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Dices,
  MessageSquare,
} from 'lucide-react';
import { PopupBiomeStage } from './PopupBiomeStage';

interface CardTransitionProps {
  event: GameEvent;
  agent: Agent;
  location: WorldNode;
  playerAgent?: Agent;
  currentTurn?: number;
  resourceNpcLastGatheredTurn?: Record<string, number>;
  isOverlayBlocked?: boolean;
  mode: 'swipe' | 'button' | 'hunter';
  onAction: (option: EventOption) => void;
  deckPositionLabel?: string;
  remainingCards?: number;
}

const MotionDiv = motion.div as any;

const BIOME_HOSTILE_QUOTES: Record<BiomeType, string> = {
  forest: 'Who dares enter our hunting grounds?',
  swamp: 'Sink and rot in the black mire.',
  mountain: 'You have climbed straight into your grave.',
  desert: 'No water for you here, intruder.',
  tundra: 'The cold will take you if I do not.',
  dungeon: 'Your bones will feed the deep dark!',
  city: 'Empty your coin pouch in the dark alley!',
  town: 'Hand over your gold before the watch arrives!',
};

function getDialogueLines(event: GameEvent, agent: Agent, biome: BiomeType): string[] {
  if (Array.isArray(agent.dialogues)) {
    const customLines = agent.dialogues.map((d) => String(d).trim()).filter(Boolean);
    if (customLines.length > 0) {
      return customLines;
    }
  }

  const dblMatch = event.description.match(/"([^"]{8,95})"/);
  const sglMatch = event.description.match(/'([^']{8,95})'/);
  const extractedQuote = dblMatch ? dblMatch[1] : sglMatch ? sglMatch[1] : null;

  if (agent.type === 'MONSTER' || agent.role === 'BOSS' || agent.role === 'BLIGHT') {
    const first = extractedQuote || BIOME_HOSTILE_QUOTES[biome] || 'Who dares enter our hunting grounds?';
    return [
      first,
      'Steel yourself—there will be no mercy in this encounter.',
      'Choose your stance before they close the distance!',
    ];
  }
  if (agent.role === 'MERCHANT') {
    return [
      extractedQuote || 'Finest wares in the realm—care to trade?',
      'Supply routes have been perilous; prices shift with the town stability.',
      'Have a look at my pack—or haggle if you trust your silver tongue.',
    ];
  }
  if (agent.role === 'ALCHEMIST') {
    return [
      extractedQuote || 'Potions, elixirs, and rare reagents—what do you seek?',
      'Bring me wild herbs or monster essence and we can brew potent tonics.',
      'Mind the fumes; the cauldron is particularly volatile today.',
    ];
  }
  if (agent.role === 'GUARD') {
    return [
      extractedQuote || 'Halt, traveler! State your business.',
      'The watch is on high alert with Blight tremors reported nearby.',
      'Keep your blade sheathed inside the walls and we will get along fine.',
    ];
  }
  if (agent.role === 'LEADER') {
    return [
      extractedQuote || 'Step forward and speak your purpose.',
      'Every decision we make shapes the fate of this stronghold.',
      'Are you prepared for the trials ahead?',
    ];
  }
  if (isResourceNpc(agent)) {
    const cfg = normalizeResourceConfig(agent.resourceConfig);
    return [
      `Gather ${cfg.minAmount}–${cfg.maxAmount} materials (${(cfg.scalingStat || 'str').toUpperCase()} boosts yield).`,
      `Rich natural deposits await harvest at ${agent.name}.`,
    ];
  }
  if (['TEMPLE', 'MINE', 'FARM', 'TOWER'].includes(agent.role)) {
    return [
      extractedQuote || `You stand before ${agent.name}.`,
      'Ancient energies and quiet industry hum within these walls.',
    ];
  }
  return [
    extractedQuote || 'Safe travels on the road, stranger.',
    'The winds carry strange rumors from the frontier lately.',
    'Watch your step once night falls over the crossroads.',
  ];
}

export const CardTransition: React.FC<CardTransitionProps> = ({
  event,
  agent,
  location,
  playerAgent,
  currentTurn = 0,
  resourceNpcLastGatheredTurn = {},
  isOverlayBlocked = false,
  mode,
  onAction,
  deckPositionLabel,
}) => {
  const x = useMotionValue(0);
  const y = useMotionValue(0);

  const charRotateZ = useTransform(x, [-280, 280], [-6, 6]);
  const charRotateY = useTransform(x, [-280, 280], [12, -12]);
  const charRotateX = useTransform(y, [-220, 220], [-8, 8]);
  const charScale = useTransform(x, [-280, 0, 280], [1.03, 1, 1.03]);
  const shadowX = useTransform(x, [-280, 280], [-140, 140]);

  const leftArrowOpacity = useTransform(x, [-180, -25, 0, 120], [1, 0.95, 0.85, 0.45]);
  const rightArrowOpacity = useTransform(x, [-120, 0, 25, 180], [0.45, 0.85, 0.95, 1]);
  const upArrowOpacity = useTransform(y, [-160, -25, 0, 100], [1, 0.95, 0.85, 0.45]);
  const downArrowOpacity = useTransform(y, [-100, 0, 25, 160], [0.45, 0.85, 0.95, 1]);

  const [isExiting, setIsExiting] = useState(false);
  const [selectedLabel, setSelectedLabel] = useState<string | null>(null);
  const [exitTarget, setExitTarget] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dialogueIndex, setDialogueIndex] = useState(0);

  const optLeft = event.options[0];
  const optRight = event.options[1] || event.options[0];
  const optUp = event.options[2];
  const optDown = event.options[3];

  const biome = assetService.resolveBiome(
    `${location.backgroundImage || ''} ${location.name || ''} ${location.type || ''}`
  );
  const dialogueLines = useMemo(
    () => getDialogueLines(event, agent, biome),
    [event, agent, biome]
  );
  const dialogueLine = dialogueLines[dialogueIndex % dialogueLines.length] || dialogueLines[0] || '';

  useEffect(() => {
    x.set(0);
    y.set(0);
    setIsExiting(false);
    setSelectedLabel(null);
    setExitTarget({ x: 0, y: 0 });
    setDialogueIndex(0);
  }, [event.id, agent.id, x, y]);

  const handleNextDialogue = useCallback(
    (e?: React.MouseEvent) => {
      if (e) {
        e.stopPropagation();
      }
      if (dialogueLines.length <= 1) return;
      audioService.playUiSound('click');
      hapticService.impactLight();
      setDialogueIndex((prev) => (prev + 1) % dialogueLines.length);
    },
    [dialogueLines.length]
  );

  const cleanArrowLabel = (opt?: EventOption) => {
    if (!opt) return '';
    return opt.label.replace(/\s*\([A-Z]{3}\)\s*/g, '').trim();
  };

  const getOptionAvailability = useCallback(
    (opt?: EventOption): { disabled: boolean; costBadge?: string; reason?: string } => {
      if (!opt?.action) return { disabled: false };
      if (typeof opt.action.reqGold === 'number' && opt.action.reqGold > 0) {
        const hasGold = (playerAgent?.gold || 0) >= opt.action.reqGold;
        if (!hasGold) {
          return {
            disabled: true,
            costBadge: `${opt.action.reqGold}g`,
            reason: `Requires ${opt.action.reqGold} GP`,
          };
        }
        return { disabled: false, costBadge: `-${opt.action.reqGold}g` };
      }
      if (opt.action.reqItemId) {
        const hasItem = Boolean(
          playerAgent?.inventory?.some((i) => i.itemId === opt.action.reqItemId && i.quantity > 0)
        );
        const itemName = ITEM_DEFINITIONS[opt.action.reqItemId]?.name || opt.action.reqItemId;
        if (!hasItem) {
          return {
            disabled: true,
            costBadge: itemName,
            reason: `Requires ${itemName}`,
          };
        }
        return { disabled: false, costBadge: itemName };
      }
      if (opt.action.type === 'GATHER_RESOURCE_NPC' && isResourceNpc(agent)) {
        const cd = canGatherFromResourceNpc(
          agent.id,
          agent.resourceConfig,
          currentTurn,
          resourceNpcLastGatheredTurn
        );
        if (!cd.allowed) {
          return {
            disabled: true,
            costBadge: `${cd.remainingTurns}t`,
            reason: `Cooldown (${cd.remainingTurns} turn${cd.remainingTurns === 1 ? '' : 's'})`,
          };
        }
      }
      return { disabled: false };
    },
    [playerAgent, agent, currentTurn, resourceNpcLastGatheredTurn]
  );

  const getOptionRollRangeHint = (opt?: EventOption): string | null => {
    if (!opt?.action) return null;
    if (opt.action.type === 'GATHER_RESOURCE_NPC') {
      const cfg = normalizeResourceConfig(agent.resourceConfig);
      return `${cfg.minAmount}-${cfg.maxAmount}`;
    }
    if (opt.action.isCheck) {
      if (opt.action.checkAttribute && opt.action.difficultyClass) {
        return `1-20 · ${opt.action.checkAttribute.toUpperCase()} DC ${opt.action.difficultyClass}`;
      }
      return '1-20';
    }
    return null;
  };

  const springBackToCenter = useCallback(() => {
    animate(x, 0, { type: 'spring', stiffness: 320, damping: 26 });
    animate(y, 0, { type: 'spring', stiffness: 320, damping: 26 });
  }, [x, y]);

  const triggerChoice = useCallback(
    (option: EventOption | undefined, dir: 'LEFT' | 'RIGHT' | 'UP' | 'DOWN') => {
      if (!option || isExiting) return;
      const availability = getOptionAvailability(option);
      if (availability.disabled) {
        // If this is a Resource NPC on cooldown and the player swiped/pressed Left, pass to next encounter via Leave
        if (isResourceNpc(agent) && optRight && option.id === optLeft?.id && optRight.id !== optLeft?.id) {
          triggerChoice(optRight, dir);
          return;
        }
        audioService.playUiSound('error');
        hapticService.error();
        springBackToCenter();
        return;
      }

      setIsExiting(true);
      setSelectedLabel(cleanArrowLabel(option));
      hapticService.impactMedium();
      audioService.playUiSound('click');

      const targetX = dir === 'LEFT' ? -320 : dir === 'RIGHT' ? 320 : 0;
      const targetY = dir === 'UP' ? -260 : dir === 'DOWN' ? 260 : 0;
      setExitTarget({ x: targetX, y: targetY });
      animate(x, targetX, { duration: 0.26, ease: 'easeOut' });
      animate(y, targetY, { duration: 0.26, ease: 'easeOut' });

      setTimeout(() => {
        onAction(option);
        setIsExiting(false);
        setSelectedLabel(null);
        x.set(0);
        y.set(0);
      }, 280);
    },
    [isExiting, getOptionAvailability, agent, optRight, optLeft, springBackToCenter, onAction, x, y]
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isExiting || isOverlayBlocked) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if ((e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') && optLeft) {
        e.preventDefault();
        triggerChoice(optLeft, 'LEFT');
      } else if ((e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') && optRight) {
        e.preventDefault();
        triggerChoice(optRight, 'RIGHT');
      } else if ((e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') && optUp) {
        e.preventDefault();
        triggerChoice(optUp, 'UP');
      } else if ((e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') && optDown) {
        e.preventDefault();
        triggerChoice(optDown, 'DOWN');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isExiting, isOverlayBlocked, optLeft, optRight, optUp, optDown, triggerChoice]);

  const handleDragEnd = (_: any, info: { offset: { x: number; y: number } }) => {
    if (isExiting) return;
    const dx = info.offset.x;
    const dy = info.offset.y;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    const threshold = 55;

    if (Math.max(absX, absY) < threshold) {
      springBackToCenter();
      return;
    }

    if (absX >= absY) {
      if (dx < 0 && optLeft) {
        triggerChoice(optLeft, 'LEFT');
        return;
      }
      if (dx > 0 && optRight) {
        triggerChoice(optRight, 'RIGHT');
        return;
      }
    } else {
      if (dy < 0 && optUp) {
        triggerChoice(optUp, 'UP');
        return;
      }
      if (dy > 0 && optDown) {
        triggerChoice(optDown, 'DOWN');
        return;
      }
      if (dx < 0 && optLeft) {
        triggerChoice(optLeft, 'LEFT');
        return;
      }
      if (dx >= 0 && optRight) {
        triggerChoice(optRight, 'RIGHT');
        return;
      }
    }

    springBackToCenter();
  };

  const isQuestStarter = agent.id.startsWith('quest_starter__');
  const isResourceStation = isResourceNpc(agent);
  const isFacility = isResourceStation || ['TEMPLE', 'MINE', 'FARM', 'TOWER'].includes(agent.role);
  const avatarUrl = assetService.getAvatarUrl(agent.icon);

  return (
    <div
      className="relative w-full h-full overflow-hidden select-none flex flex-col justify-between bg-[#0b0d0e]"
      style={{ perspective: '1200px' }}
    >
      {/* ENGINE STAGE BACKDROP (ENVIRONMENT THEME OR CUSTOM OVERRIDE) */}
      <PopupBiomeStage
        biome={biome}
        environmentTheme={location.environmentTheme}
        backgroundImage={location.backgroundImage}
        locationName={location.name}
        dragX={x}
        dragY={y}
      />

      {/* Subtle Edge Contrast Vignette */}
      <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/50 pointer-events-none z-10" />

      {/* Action Taken Transition Banner */}
      {selectedLabel && (
        <MotionDiv
          initial={{ opacity: 0, y: -12, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          className="absolute top-20 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-xl bg-[#111316]/95 border border-[#d9b664]/60 text-xs font-mono text-[#d9b664] shadow-2xl pointer-events-none"
        >
          Action: <strong className="text-[#f3efe7]">{selectedLabel}</strong>
        </MotionDiv>
      )}

      {/* CENTER ENCOUNTER SUBJECT */}
      <MotionDiv
        drag={mode !== 'button' && !isExiting}
        dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }}
        dragElastic={0.85}
        onDragEnd={handleDragEnd}
        initial={{ opacity: 0 }}
        animate={
          isExiting
            ? { opacity: 0 }
            : { opacity: 1 }
        }
        transition={{
          duration: isExiting ? 0.28 : 0.35,
          ease: 'easeOut',
        }}
        style={{
          x,
          y,
          rotateZ: charRotateZ,
          rotateY: charRotateY,
          rotateX: charRotateX,
          scale: charScale,
          zIndex: 25,
        }}
        className="relative flex-1 min-h-0 flex flex-col items-center justify-center cursor-grab active:cursor-grabbing px-3 pt-16 sm:pt-4 pb-44 sm:pb-24"
      >
        <MotionDiv
          style={{ x: shadowX }}
          className="absolute bottom-[25%] w-48 sm:w-72 h-10 rounded-full bg-black/70 blur-xl pointer-events-none"
        />

        {/* Character Standee + Minimalist Dialogue Caption */}
        <div
          data-spotlight-id="card-stage"
          className="relative flex flex-col items-center p-2 rounded-2xl"
        >
          {/* Mobile Speech Caption */}
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="sm:hidden mb-2 max-w-[270px] z-30 pointer-events-auto"
          >
            <div
              onClick={handleNextDialogue}
              className={`px-3 py-1.5 rounded-xl bg-[#111316]/92 border border-white/12 shadow-lg text-center ${
                dialogueLines.length > 1 ? 'cursor-pointer hover:border-[#d9b664]/45' : ''
              }`}
            >
              <p
                data-testid="npc-dialogue-text-mobile"
                className="font-serif text-[11px] text-stone-100 leading-snug line-clamp-2"
              >
                &ldquo;{dialogueLine}&rdquo;
              </p>
              {dialogueLines.length > 1 && (
                <div className="mt-1 pt-1 border-t border-white/[0.07] flex items-center justify-between gap-2 text-[9px] font-mono text-stone-400">
                  <span className="flex items-center gap-1">
                    <MessageSquare size={9} className="text-[#d9b664]" />
                    {dialogueIndex + 1}/{dialogueLines.length}
                  </span>
                  <button
                    type="button"
                    data-testid="skip-dialogue-btn-mobile"
                    onClick={handleNextDialogue}
                    className="text-[#d9b664] hover:text-[#f3efe7] font-semibold cursor-pointer"
                  >
                    Next ▸
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Desktop Minimalist Dialogue Floating Card */}
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="hidden sm:block absolute -top-4 left-[76%] w-64 md:w-72 z-30 pointer-events-auto"
          >
            <div
              onClick={handleNextDialogue}
              className={`px-4 py-2.5 rounded-xl bg-[#111316]/92 border border-white/12 shadow-xl transition-colors ${
                dialogueLines.length > 1 ? 'cursor-pointer hover:border-[#d9b664]/50' : ''
              }`}
            >
              <p
                data-testid="npc-dialogue-text"
                className="font-serif text-sm text-stone-100 leading-snug"
              >
                &ldquo;{dialogueLine}&rdquo;
              </p>
              {dialogueLines.length > 1 && (
                <div className="mt-2 pt-1.5 border-t border-white/[0.08] flex items-center justify-between text-[10px] font-mono text-stone-400">
                  <span className="flex items-center gap-1 tabular-nums">
                    <MessageSquare size={10} className="text-[#d9b664]" />
                    Line {dialogueIndex + 1}/{dialogueLines.length}
                  </span>
                  <button
                    type="button"
                    data-testid="skip-dialogue-btn"
                    onClick={handleNextDialogue}
                    className="px-1.5 py-0.5 rounded bg-white/[0.05] hover:bg-[#d9b664]/20 text-[#d9b664] hover:text-[#f3efe7] font-semibold transition-colors cursor-pointer"
                  >
                    Next ▸
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Feathered Standee */}
          <div
            className="relative w-40 h-40 sm:w-60 sm:h-60 md:w-68 md:h-68 flex items-center justify-center"
            style={{
              WebkitMaskImage:
                'radial-gradient(ellipse 48% 48% at 50% 47%, rgba(0,0,0,1) 64%, rgba(0,0,0,0.78) 82%, rgba(0,0,0,0) 100%)',
              maskImage:
                'radial-gradient(ellipse 48% 48% at 50% 47%, rgba(0,0,0,1) 64%, rgba(0,0,0,0.78) 82%, rgba(0,0,0,0) 100%)',
            }}
          >
            <img
              src={avatarUrl}
              alt={agent.name}
              draggable={false}
              className="w-full h-full object-cover object-[50%_15%] pointer-events-none select-none scale-105"
            />
          </div>

          {/* Minimal Vitals Strip */}
          {!isFacility && (
            <div className="-mt-2 relative z-10 flex items-center gap-2.5 bg-[#111316]/88 px-3 py-1 rounded-lg border border-white/10 text-[11px] font-mono tabular-nums shadow-md">
              <span className="flex items-center gap-1 text-rose-400" title="Hit Points">
                <Heart size={10} />
                {agent.stats.hp}
              </span>
              <span className="text-stone-600">·</span>
              <span className="flex items-center gap-1 text-sky-300" title="Armor Class">
                <Shield size={10} />
                {agent.stats.ac}
              </span>
              {agent.gold > 0 && (
                <>
                  <span className="text-stone-600">·</span>
                  <span className="flex items-center gap-1 text-[#d9b664]" title="Gold">
                    <Coins size={10} />
                    {agent.gold}
                  </span>
                </>
              )}
            </div>
          )}
        </div>
      </MotionDiv>

      {/* SLEEK UP / DOWN / LEFT / RIGHT DIRECTIONAL CONTROLS */}
      {optUp && (() => {
        const avail = getOptionAvailability(optUp);
        const hint = getOptionRollRangeHint(optUp);
        return (
          <MotionDiv
            style={{ opacity: upArrowOpacity }}
            className="hidden sm:block absolute top-16 left-1/2 -translate-x-1/2 z-30 pointer-events-auto"
          >
            <button
              type="button"
              disabled={avail.disabled}
              onClick={() => triggerChoice(optUp, 'UP')}
              title={avail.reason || `Swipe Up: ${optUp.label}`}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#111316]/90 border text-xs font-medium shadow-lg transition-colors whitespace-nowrap ${
                avail.disabled
                  ? 'border-white/8 text-stone-500 opacity-55 cursor-not-allowed'
                  : 'hover:bg-[#191d22] border-white/15 hover:border-[#d9b664]/60 text-stone-100 cursor-pointer'
              }`}
            >
              <ChevronUp size={14} className="text-[#d9b664]" />
              <span>{cleanArrowLabel(optUp)}</span>
              {avail.costBadge && (
                <span className={`font-mono text-[10px] ${avail.disabled ? 'text-rose-400' : 'text-amber-300'}`}>
                  {avail.costBadge}
                </span>
              )}
              {hint && (
                <span className="font-mono text-[10px] text-[#d9b664] ml-0.5">
                  [{hint}]
                </span>
              )}
            </button>
          </MotionDiv>
        );
      })()}

      {optDown && (() => {
        const avail = getOptionAvailability(optDown);
        const hint = getOptionRollRangeHint(optDown);
        return (
          <MotionDiv
            style={{ opacity: downArrowOpacity }}
            className="hidden sm:block absolute bottom-36 left-1/2 -translate-x-1/2 z-30 pointer-events-auto"
          >
            <button
              type="button"
              disabled={avail.disabled}
              onClick={() => triggerChoice(optDown, 'DOWN')}
              title={avail.reason || `Swipe Down: ${optDown.label}`}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#111316]/90 border text-xs font-medium shadow-lg transition-colors whitespace-nowrap ${
                avail.disabled
                  ? 'border-white/8 text-stone-500 opacity-55 cursor-not-allowed'
                  : 'hover:bg-[#191d22] border-white/15 hover:border-[#d9b664]/60 text-stone-100 cursor-pointer'
              }`}
            >
              <ChevronDown size={14} className="text-[#d9b664]" />
              <span>{cleanArrowLabel(optDown)}</span>
              {avail.costBadge && (
                <span className={`font-mono text-[10px] ${avail.disabled ? 'text-rose-400' : 'text-amber-300'}`}>
                  {avail.costBadge}
                </span>
              )}
              {hint && (
                <span className="font-mono text-[10px] text-[#d9b664] ml-0.5">
                  [{hint}]
                </span>
              )}
            </button>
          </MotionDiv>
        );
      })()}

      {optLeft && (() => {
        const avail = getOptionAvailability(optLeft);
        const hint = getOptionRollRangeHint(optLeft);
        return (
          <MotionDiv
            style={{ opacity: leftArrowOpacity }}
            className="hidden sm:block absolute left-10 md:left-16 top-[43%] -translate-y-1/2 z-30 pointer-events-auto"
          >
            <button
              type="button"
              disabled={avail.disabled}
              onClick={() => triggerChoice(optLeft, 'LEFT')}
              title={avail.reason || `Swipe Left: ${optLeft.label}`}
              className={`group flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#111316]/88 border text-xs font-medium shadow-lg transition-colors max-w-[240px] ${
                avail.disabled
                  ? 'border-white/8 text-stone-500 opacity-55 cursor-not-allowed'
                  : 'hover:bg-[#191d22] border-white/12 hover:border-[#d9b664]/60 text-stone-100 cursor-pointer'
              }`}
            >
              <ChevronLeft size={15} className="text-[#d9b664] shrink-0" />
              <span className="truncate">{cleanArrowLabel(optLeft)}</span>
              {avail.costBadge && (
                <span className={`font-mono text-[10px] shrink-0 ${avail.disabled ? 'text-rose-400' : 'text-amber-300'}`}>
                  {avail.costBadge}
                </span>
              )}
              {hint && (
                <span className="font-mono text-[10px] text-[#d9b664] shrink-0">
                  [{hint}]
                </span>
              )}
            </button>
          </MotionDiv>
        );
      })()}

      {optRight && (() => {
        const avail = getOptionAvailability(optRight);
        const hint = getOptionRollRangeHint(optRight);
        return (
          <MotionDiv
            style={{ opacity: rightArrowOpacity }}
            className="hidden sm:block absolute right-56 md:right-64 top-[43%] -translate-y-1/2 z-30 pointer-events-auto"
          >
            <button
              type="button"
              disabled={avail.disabled}
              onClick={() => triggerChoice(optRight, 'RIGHT')}
              title={avail.reason || `Swipe Right: ${optRight.label}`}
              className={`group flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#111316]/88 border text-xs font-medium shadow-lg transition-colors max-w-[240px] ${
                avail.disabled
                  ? 'border-white/8 text-stone-500 opacity-55 cursor-not-allowed'
                  : 'hover:bg-[#191d22] border-white/12 hover:border-[#d9b664]/60 text-stone-100 cursor-pointer'
              }`}
            >
              <span className="truncate">{cleanArrowLabel(optRight)}</span>
              {avail.costBadge && (
                <span className={`font-mono text-[10px] shrink-0 ${avail.disabled ? 'text-rose-400' : 'text-amber-300'}`}>
                  {avail.costBadge}
                </span>
              )}
              {hint && (
                <span className="font-mono text-[10px] text-[#d9b664] shrink-0">
                  [{hint}]
                </span>
              )}
              <ChevronRight size={15} className="text-[#d9b664] shrink-0" />
            </button>
          </MotionDiv>
        );
      })()}

      {/* ON-SCREEN HUNTER D-PAD (mode === 'hunter') */}
      {mode === 'hunter' && (
        <div
          data-testid="hunter-dpad"
          className="absolute right-3 bottom-48 sm:right-64 sm:bottom-4 z-30 pointer-events-auto bg-[#111316]/90 border border-white/12 rounded-2xl p-2 shadow-2xl"
        >
          <div className="grid grid-cols-3 gap-1 w-28 h-28">
            <div />
            <button
              type="button"
              disabled={!optUp || getOptionAvailability(optUp).disabled}
              onClick={() => triggerChoice(optUp, 'UP')}
              title={optUp ? `${cleanArrowLabel(optUp)} (W / ↑)` : 'Unavailable'}
              aria-label="Hunter D-Pad Up"
              className={`rounded-lg border flex items-center justify-center transition-colors ${
                optUp && !getOptionAvailability(optUp).disabled
                  ? 'bg-[#191d22] hover:bg-[#d9b664] hover:text-[#0b0d0e] border-white/15 text-[#d9b664] cursor-pointer active:scale-95'
                  : 'bg-[#0b0d0e] border-white/5 text-stone-700 cursor-not-allowed'
              }`}
            >
              <ChevronUp size={16} />
            </button>
            <div />

            <button
              type="button"
              disabled={!optLeft || getOptionAvailability(optLeft).disabled}
              onClick={() => triggerChoice(optLeft, 'LEFT')}
              title={optLeft ? `${cleanArrowLabel(optLeft)} (A / ←)` : 'Unavailable'}
              aria-label="Hunter D-Pad Left"
              className={`rounded-lg border flex items-center justify-center transition-colors ${
                optLeft && !getOptionAvailability(optLeft).disabled
                  ? 'bg-[#191d22] hover:bg-[#d9b664] hover:text-[#0b0d0e] border-white/15 text-[#d9b664] cursor-pointer active:scale-95'
                  : 'bg-[#0b0d0e] border-white/5 text-stone-700 cursor-not-allowed'
              }`}
            >
              <ChevronLeft size={16} />
            </button>
            <div className="rounded-lg bg-[#0b0d0e] border border-white/8 flex items-center justify-center text-[9px] font-mono text-stone-500">
              WASD
            </div>
            <button
              type="button"
              disabled={!optRight || getOptionAvailability(optRight).disabled}
              onClick={() => triggerChoice(optRight, 'RIGHT')}
              title={optRight ? `${cleanArrowLabel(optRight)} (D / →)` : 'Unavailable'}
              aria-label="Hunter D-Pad Right"
              className={`rounded-lg border flex items-center justify-center transition-colors ${
                optRight && !getOptionAvailability(optRight).disabled
                  ? 'bg-[#191d22] hover:bg-[#d9b664] hover:text-[#0b0d0e] border-white/15 text-[#d9b664] cursor-pointer active:scale-95'
                  : 'bg-[#0b0d0e] border-white/5 text-stone-700 cursor-not-allowed'
              }`}
            >
              <ChevronRight size={16} />
            </button>

            <div />
            <button
              type="button"
              disabled={!optDown || getOptionAvailability(optDown).disabled}
              onClick={() => triggerChoice(optDown, 'DOWN')}
              title={optDown ? `${cleanArrowLabel(optDown)} (S / ↓)` : 'Unavailable'}
              aria-label="Hunter D-Pad Down"
              className={`rounded-lg border flex items-center justify-center transition-colors ${
                optDown && !getOptionAvailability(optDown).disabled
                  ? 'bg-[#191d22] hover:bg-[#d9b664] hover:text-[#0b0d0e] border-white/15 text-[#d9b664] cursor-pointer active:scale-95'
                  : 'bg-[#0b0d0e] border-white/5 text-stone-700 cursor-not-allowed'
              }`}
            >
              <ChevronDown size={16} />
            </button>
            <div />
          </div>
        </div>
      )}

      {/* BOTTOM-LEFT: MINIMALIST ENCOUNTER / EXPLANATION CARD */}
      <MotionDiv
        initial={{ opacity: 0, y: 18 }}
        animate={isExiting ? { opacity: 0, y: 12 } : { opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="absolute bottom-3 left-3 right-3 sm:right-auto sm:left-4 sm:bottom-4 z-30 sm:w-[400px] md:w-[450px] pointer-events-auto"
      >
        <div className="rounded-xl border border-white/12 bg-[#111316]/92 p-3 sm:p-4 shadow-xl">
          {/* Header Row */}
          <div className="flex items-baseline justify-between gap-2 pb-1.5 mb-2 border-b border-white/[0.08]">
            <span className="font-serif font-semibold text-xs sm:text-base text-stone-100 truncate">
              {isQuestStarter ? `Quest: ${agent.name}` : agent.name}
            </span>
            <span className="font-mono text-[10px] sm:text-[11px] text-stone-400 shrink-0 tabular-nums">
              {isResourceStation ? 'Resource Station' : !isFacility ? `Lv.${agent.level}` : 'Landmark'}
              {deckPositionLabel ? ` · ${deckPositionLabel}` : ''}
            </span>
          </div>

          {/* Encounter Prose */}
          <p className="text-[11px] sm:text-sm text-stone-300 leading-relaxed line-clamp-3 sm:line-clamp-none">
            {event.description}
          </p>

          {/* Compact Option Buttons */}
          <div className="mt-2.5 pt-2 border-t border-white/[0.08] flex flex-wrap items-center gap-1.5">
            {event.options.slice(0, 4).map((opt, idx) => {
              const dir: 'LEFT' | 'RIGHT' | 'UP' | 'DOWN' =
                idx === 0 ? 'LEFT' : idx === 1 ? 'RIGHT' : idx === 2 ? 'UP' : 'DOWN';
              const arrow =
                dir === 'LEFT' ? '←' : dir === 'RIGHT' ? '→' : dir === 'UP' ? '↑' : '↓';
              const rollHint = getOptionRollRangeHint(opt);
              const avail = getOptionAvailability(opt);
              return (
                <button
                  key={opt.id || idx}
                  type="button"
                  disabled={avail.disabled}
                  title={avail.reason}
                  onClick={() => triggerChoice(opt, dir)}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap ${
                    avail.disabled
                      ? 'bg-[#111316] text-stone-500 border-white/8 opacity-55 cursor-not-allowed'
                      : 'bg-[#191d22] hover:bg-[#22272e] text-stone-200 hover:text-[#d9b664] border-white/10 cursor-pointer active:scale-95'
                  }`}
                >
                  <span>
                    {arrow} {cleanArrowLabel(opt)}
                  </span>
                  {avail.costBadge && (
                    <span className={`font-mono text-[10px] ${avail.disabled ? 'text-rose-400' : 'text-amber-300'}`}>
                      {avail.costBadge}
                    </span>
                  )}
                  {rollHint && (
                    <span className="inline-flex items-center gap-0.5 font-mono text-[10px] text-[#d9b664] ml-0.5">
                      <Dices size={10} />
                      {rollHint}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </MotionDiv>
    </div>
  );
};
