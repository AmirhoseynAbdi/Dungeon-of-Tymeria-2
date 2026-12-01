import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { motion, useMotionValue, useTransform, animate, AnimationPlaybackControls } from 'framer-motion';
import { Agent, EventOption, GameEvent, WorldNode } from '../types';
import { assetService, BiomeType } from '../services/assetService';
import { isResourceNpc, normalizeResourceConfig, canGatherFromResourceNpc } from '../services/resourceService';
import { evaluateCardSwipe, SwipeDirection, TAP_MAX_DISTANCE_PX } from '../services/cardSwipeRules';
import { getAttributeMod } from '../services/statRules';
import {
  normalizeAgentVariables,
  getRelationTier,
  getCustomNpcVariables,
} from '../services/variableEngine';
import { ITEM_DEFINITIONS } from '../static/itemData';
import { ABILITIES } from '../static/abilityData';
import { hapticService } from '../services/hapticService';
import { audioService } from '../services/audioService';
import { buildVisibleCardActionItems } from '../services/hubNavigationService';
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
  RotateCw,
  Swords,
  Sparkles,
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
  if (Array.isArray(event.storyDialogue) && event.storyDialogue.length > 0) {
    const storyLines = event.storyDialogue.map((d) => String(d).trim()).filter(Boolean);
    if (storyLines.length > 0) return storyLines;
  }
  if (Array.isArray(agent.dialogues)) {
    const customLines = agent.dialogues.map((d) => String(d).trim()).filter(Boolean);
    if (customLines.length > 0) return customLines;
  }

  const dblMatch = event.description.match(/"([^"]{8,95})"/);
  const sglMatch = event.description.match(/'([^']{8,95})'/);
  const extractedQuote = dblMatch ? dblMatch[1] : sglMatch ? sglMatch[1] : null;

  if (agent.type === 'MONSTER' || agent.role === 'BOSS') {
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
      'Supply routes shift with every decree; inspect my goods.',
    ];
  }
  if (agent.role === 'ALCHEMIST') {
    return [
      extractedQuote || 'Potions, elixirs, and rare reagents—what do you seek?',
      'Bring wild herbs or monster essence and we can brew potent tonics.',
    ];
  }
  if (agent.role === 'GUARD') {
    return [
      extractedQuote || 'Halt, traveler! State your business.',
      'The watch is on high alert with frontier raiders reported nearby.',
    ];
  }
  if (agent.role === 'LEADER') {
    return [
      extractedQuote || 'Step forward and speak your purpose.',
      'Every decision we make shapes the fate of this stronghold.',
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
  ];
}

const formatSignedMod = (score: number): string => {
  const mod = getAttributeMod(score);
  return mod >= 0 ? `+${mod}` : `${mod}`;
};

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
  remainingCards = 0,
}) => {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const revealOpacityMV = useMotionValue(0);

  // Tactile card physics tied strictly to live drag position
  const cardRotateZ = useTransform(x, [-260, 260], [-14, 14]);
  const cardScale = useTransform(x, [-260, 0, 260], [1.02, 1, 1.02]);
  const nextCardScale = useTransform(x, [-200, 0, 200], [0.985, 0.95, 0.985]);
  const nextCardY = useTransform(x, [-200, 0, 200], [4, 10, 4]);
  const overlaySlideY = useTransform(revealOpacityMV, [0, 1], [-10, 0]);
  const indicatorScale = useTransform(revealOpacityMV, [0, 1], [0.88, 1.04]);

  const [isExiting, setIsExiting] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isFlipped, setIsFlipped] = useState(false);
  const [activeDragDir, setActiveDragDir] = useState<SwipeDirection | null>(null);
  const [isCommitReady, setIsCommitReady] = useState(false);
  const [revealOpacity, setRevealOpacity] = useState(0);
  const [selectedLabel, setSelectedLabel] = useState<string | null>(null);
  const [dialogueIndex, setDialogueIndex] = useState(0);

  const pointerDownRef = useRef<{ x: number; y: number } | null>(null);
  const didDragRef = useRef(false);
  const prevCommitReadyRef = useRef(false);
  const exitTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const animXRef = useRef<AnimationPlaybackControls | null>(null);
  const animYRef = useRef<AnimationPlaybackControls | null>(null);
  const animRevealRef = useRef<AnimationPlaybackControls | null>(null);

  const stopAllAnimations = useCallback(() => {
    animXRef.current?.stop();
    animYRef.current?.stop();
    animRevealRef.current?.stop();
    animXRef.current = null;
    animYRef.current = null;
    animRevealRef.current = null;
  }, []);

  const optLeft = event.options[0];
  const optRight = event.options[1] || event.options[0];
  const optUp = event.options[2];
  const optDown = event.options[3];

  const availableDirs = useMemo(
    () => ({
      LEFT: Boolean(optLeft),
      RIGHT: Boolean(optRight),
      UP: Boolean(optUp),
      DOWN: Boolean(optDown),
    }),
    [optLeft, optRight, optUp, optDown]
  );

  const getOptionByDir = useCallback(
    (dir: SwipeDirection | null): EventOption | undefined => {
      if (dir === 'LEFT') return optLeft;
      if (dir === 'RIGHT') return optRight;
      if (dir === 'UP') return optUp;
      if (dir === 'DOWN') return optDown;
      return undefined;
    },
    [optLeft, optRight, optUp, optDown]
  );

  const biome = assetService.resolveBiome(
    `${location.backgroundImage || ''} ${location.name || ''} ${location.type || ''}`
  );
  const dialogueLines = useMemo(
    () => getDialogueLines(event, agent, biome),
    [event, agent, biome]
  );
  const dialogueLine = dialogueLines[dialogueIndex % dialogueLines.length] || dialogueLines[0] || '';

  useEffect(() => {
    if (exitTimeoutRef.current !== null) {
      clearTimeout(exitTimeoutRef.current);
      exitTimeoutRef.current = null;
    }
    stopAllAnimations();
    x.set(0);
    y.set(0);
    revealOpacityMV.set(0);
    setIsExiting(false);
    setIsDragging(false);
    setIsFlipped(false);
    setActiveDragDir(null);
    setIsCommitReady(false);
    setRevealOpacity(0);
    setSelectedLabel(null);
    setDialogueIndex(0);
    prevCommitReadyRef.current = false;

    return () => {
      if (exitTimeoutRef.current !== null) {
        clearTimeout(exitTimeoutRef.current);
        exitTimeoutRef.current = null;
      }
      stopAllAnimations();
    };
  }, [event.id, agent.id, x, y, revealOpacityMV, stopAllAnimations]);

  // Self-heal card position whenever an overlay opens or closes so no card is ever stranded mid-drag or off-screen
  useEffect(() => {
    if (isOverlayBlocked) {
      stopAllAnimations();
      x.set(0);
      y.set(0);
      revealOpacityMV.set(0);
      setIsDragging(false);
      setActiveDragDir(null);
      setIsCommitReady(false);
      setRevealOpacity(0);
      prevCommitReadyRef.current = false;
    } else if (!isExiting) {
      stopAllAnimations();
      x.set(0);
      y.set(0);
    }
  }, [isOverlayBlocked, isExiting, x, y, revealOpacityMV, stopAllAnimations]);

  const handleNextDialogue = useCallback(
    (e?: React.MouseEvent) => {
      if (e) e.stopPropagation();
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
    stopAllAnimations();
    setIsDragging(false);
    setActiveDragDir(null);
    setIsCommitReady(false);
    setRevealOpacity(0);
    prevCommitReadyRef.current = false;
    animRevealRef.current = animate(revealOpacityMV, 0, { duration: 0.16, ease: 'easeOut' });
    animXRef.current = animate(x, 0, { type: 'spring', stiffness: 360, damping: 28 });
    animYRef.current = animate(y, 0, { type: 'spring', stiffness: 360, damping: 28 });
  }, [x, y, revealOpacityMV, stopAllAnimations]);

  const triggerChoice = useCallback(
    (option: EventOption | undefined, dir: SwipeDirection) => {
      if (!option || isExiting || isOverlayBlocked) return;
      const availability = getOptionAvailability(option);
      if (availability.disabled) {
        if (isResourceNpc(agent) && optRight && option.id === optLeft?.id && optRight.id !== optLeft?.id) {
          triggerChoice(optRight, dir);
          return;
        }
        audioService.playUiSound('error');
        hapticService.error();
        springBackToCenter();
        return;
      }

      stopAllAnimations();
      setIsDragging(false);
      setActiveDragDir(null);
      setIsCommitReady(false);
      setRevealOpacity(0);
      revealOpacityMV.set(0);
      prevCommitReadyRef.current = false;
      setIsExiting(true);
      setSelectedLabel(cleanArrowLabel(option));
      hapticService.impactMedium();
      audioService.playUiSound('click');

      const targetX = dir === 'LEFT' ? -460 : dir === 'RIGHT' ? 460 : 0;
      const targetY = dir === 'UP' ? -360 : dir === 'DOWN' ? 360 : 0;
      // Animation finishes strictly BEFORE the commit timeout fires, AND controls are stopped prior to resetting coordinates
      animXRef.current = animate(x, targetX, { duration: 0.18, ease: [0.22, 1, 0.36, 1] });
      animYRef.current = animate(y, targetY, { duration: 0.18, ease: [0.22, 1, 0.36, 1] });

      if (exitTimeoutRef.current !== null) {
        clearTimeout(exitTimeoutRef.current);
      }
      exitTimeoutRef.current = setTimeout(() => {
        exitTimeoutRef.current = null;
        stopAllAnimations();
        x.set(0);
        y.set(0);
        setIsExiting(false);
        setSelectedLabel(null);
        onAction(option);
      }, 205);
    },
    [
      isExiting,
      isOverlayBlocked,
      getOptionAvailability,
      agent,
      optRight,
      optLeft,
      springBackToCenter,
      onAction,
      x,
      y,
      revealOpacityMV,
      stopAllAnimations,
    ]
  );

  // Keyboard shortcuts (Arrow keys / WASD + F to flip card)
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
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        audioService.playUiSound('click');
        setIsFlipped((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isExiting, isOverlayBlocked, optLeft, optRight, optUp, optDown, triggerChoice]);

  const handleCardPointerDown = (e: React.PointerEvent) => {
    if (isExiting || isOverlayBlocked) return;
    pointerDownRef.current = { x: e.clientX, y: e.clientY };
    didDragRef.current = false;
  };

  const handleDragStart = () => {
    if (isExiting || isOverlayBlocked) return;
    stopAllAnimations();
    setIsDragging(true);
  };

  const handleDrag = (_: any, info: { offset: { x: number; y: number } }) => {
    if (isExiting || isOverlayBlocked) return;
    const evaluation = evaluateCardSwipe(info.offset.x, info.offset.y, availableDirs, true);
    if (!evaluation.isTap) {
      didDragRef.current = true;
    }
    revealOpacityMV.set(evaluation.revealOpacity);
    setRevealOpacity(evaluation.revealOpacity);
    setActiveDragDir(evaluation.previewDir);
    setIsCommitReady(evaluation.isCommitReady);
    if (evaluation.isCommitReady && !prevCommitReadyRef.current) {
      hapticService.impactLight();
    }
    prevCommitReadyRef.current = evaluation.isCommitReady;
  };

  const handleDragEnd = (_: any, info: { offset: { x: number; y: number } }) => {
    if (isExiting || isOverlayBlocked) {
      springBackToCenter();
      return;
    }
    const evaluation = evaluateCardSwipe(info.offset.x, info.offset.y, availableDirs, true);
    if (evaluation.commitDir) {
      const chosenOption = getOptionByDir(evaluation.commitDir);
      if (chosenOption) {
        triggerChoice(chosenOption, evaluation.commitDir);
        return;
      }
    }
    springBackToCenter();
  };

  const handleCardClick = (e: React.MouseEvent) => {
    if (isExiting || isOverlayBlocked) return;
    const start = pointerDownRef.current;
    const moved = start ? Math.hypot(e.clientX - start.x, e.clientY - start.y) : 0;
    pointerDownRef.current = null;
    if (didDragRef.current || moved >= TAP_MAX_DISTANCE_PX) {
      didDragRef.current = false;
      return;
    }
    didDragRef.current = false;
    audioService.playUiSound('click');
    hapticService.impactLight();
    setIsFlipped((prev) => !prev);
  };

  const isQuestStarter = agent.id.startsWith('quest_starter__');
  const isResourceStation = isResourceNpc(agent);
  const isHostile = agent.type === 'MONSTER' || agent.role === 'BOSS';
  const isFacility = isResourceStation || ['TEMPLE', 'MINE', 'FARM', 'TOWER'].includes(agent.role);
  const avatarUrl = assetService.getAvatarUrl(agent.icon);

  const cardBorderAccent = event.storyNodeTitle || isQuestStarter
    ? 'border-[#dfb563]/70 shadow-[0_24px_60px_rgba(8,6,4,0.82),0_0_24px_rgba(223,181,99,0.18)]'
    : isHostile
      ? 'border-[#cf564e]/60 shadow-[0_24px_60px_rgba(8,6,4,0.82),0_0_24px_rgba(207,86,78,0.18)]'
      : isResourceStation
        ? 'border-[#59a976]/55 shadow-[0_24px_60px_rgba(8,6,4,0.82),0_0_20px_rgba(89,169,118,0.15)]'
        : 'border-[#e8ce9e]/22 shadow-[0_24px_60px_rgba(8,6,4,0.82)]';

  const cardRoleLabel = event.storyNodeTitle
    ? 'Story Focus'
    : isQuestStarter
      ? 'Side Quest'
      : isResourceStation
        ? 'Resource Node'
        : agent.role
          ? agent.role.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase())
          : agent.type === 'MONSTER'
            ? 'Hostile'
            : 'Traveler';

  const activeSwipeOption = isDragging && activeDragDir ? getOptionByDir(activeDragDir) : undefined;
  const activeSwipeAvail = activeSwipeOption ? getOptionAvailability(activeSwipeOption) : null;
  const activeSwipeRollHint = activeSwipeOption ? getOptionRollRangeHint(activeSwipeOption) : null;

  const equippedNames = useMemo(() => {
    const names: string[] = [];
    Object.values(agent.equipment || {}).forEach((itemId) => {
      if (typeof itemId === 'string' && ITEM_DEFINITIONS[itemId]) {
        names.push(ITEM_DEFINITIONS[itemId].name);
      }
    });
    return names;
  }, [agent.equipment]);

  const abilityNames = useMemo(() => {
    const list: string[] = [];
    (agent.knownAbilities || []).forEach((id) => {
      if (ABILITIES[id]) list.push(ABILITIES[id].name);
    });
    (agent.knownSpells || []).forEach((sp) => {
      if (sp?.name) list.push(sp.name);
    });
    return list;
  }, [agent.knownAbilities, agent.knownSpells]);

  const renderDirectionArrow = (dir: SwipeDirection) => {
    if (dir === 'LEFT') return <ChevronLeft size={16} className="shrink-0" />;
    if (dir === 'RIGHT') return <ChevronRight size={16} className="shrink-0" />;
    if (dir === 'UP') return <ChevronUp size={16} className="shrink-0" />;
    return <ChevronDown size={16} className="shrink-0" />;
  };

  const edgeIndicatorPositionClass = (dir: SwipeDirection): string => {
    if (dir === 'LEFT') return 'left-4 sm:left-10 top-[42%] -translate-y-1/2';
    if (dir === 'RIGHT') return 'right-4 sm:right-56 top-[42%] -translate-y-1/2';
    if (dir === 'UP') return 'top-20 sm:top-16 left-1/2 -translate-x-1/2';
    return 'bottom-44 sm:bottom-40 left-1/2 -translate-x-1/2';
  };

  const visibleActionItems = useMemo(
    () => buildVisibleCardActionItems(event.options),
    [event.options]
  );

  return (
    <div
      className="relative w-full h-full overflow-hidden select-none flex flex-col items-center justify-center bg-[#120f0c]"
      style={{ perspective: '1400px' }}
    >
      {/* ENGINE STAGE BACKDROP */}
      <PopupBiomeStage
        biome={biome}
        environmentTheme={location.environmentTheme}
        backgroundImage={location.backgroundImage}
        locationName={location.name}
        dragX={x}
        dragY={y}
      />

      {/* Subtle Warm Vignette */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#0c0a08]/55 via-[#120f0c]/20 to-[#0c0a08]/80 pointer-events-none z-10" />

      {/* Brief Transition Feedback Banner right after releasing a swipe */}
      {selectedLabel && (
        <MotionDiv
          initial={{ opacity: 0, y: -10, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          className="absolute top-20 left-1/2 -translate-x-1/2 z-40 px-4 py-1.5 rounded-xl bg-[#1b1612]/95 border border-[#dfb563]/65 text-xs font-mono text-[#dfb563] shadow-2xl pointer-events-none"
        >
          {selectedLabel}
        </MotionDiv>
      )}

      {/* DRAG-ONLY DIRECTIONAL INDICATOR THAT SLOWLY FADES IN AS THE CARD IS DRAGGED FURTHER */}
      {isDragging && !isExiting && activeDragDir && activeSwipeOption && activeSwipeAvail && (
        <MotionDiv
          key={activeDragDir}
          data-testid="swipe-direction-indicator"
          data-direction={activeDragDir}
          data-reveal-opacity={revealOpacity.toFixed(2)}
          style={{ opacity: revealOpacityMV, scale: indicatorScale }}
          className={`fixed sm:absolute ${edgeIndicatorPositionClass(activeDragDir)} z-40 pointer-events-none transition-colors duration-200`}
        >
          <div
            className={`px-3.5 py-2 rounded-xl border shadow-2xl flex items-center gap-2 text-xs font-medium whitespace-nowrap transition-colors duration-200 ${
              activeSwipeAvail.disabled
                ? 'bg-[#251515]/95 border-[#cf564e]/55 text-[#f4c0bc]'
                : isCommitReady
                  ? 'bg-[#dfb563] border-[#f4ead5] text-[#120f0c] font-semibold'
                  : 'bg-[#1b1612]/95 border-[#dfb563]/55 text-[#f4ead5]'
            }`}
          >
            {activeDragDir !== 'RIGHT' && renderDirectionArrow(activeDragDir)}
            <span>{cleanArrowLabel(activeSwipeOption)}</span>
            {activeSwipeAvail.costBadge && (
              <span
                className={`font-mono text-[10px] ${
                  activeSwipeAvail.disabled
                    ? 'text-[#f4c0bc]'
                    : isCommitReady
                      ? 'text-[#120f0c]/80'
                      : 'text-[#dfb563]'
                }`}
              >
                {activeSwipeAvail.costBadge}
              </span>
            )}
            {activeSwipeRollHint && (
              <span
                className={`inline-flex items-center gap-1 font-mono text-[10px] ${
                  isCommitReady ? 'text-[#120f0c]/85' : 'text-[#dfb563]'
                }`}
              >
                <Dices size={11} />
                {activeSwipeRollHint}
              </span>
            )}
            {activeDragDir === 'RIGHT' && renderDirectionArrow(activeDragDir)}
          </div>
        </MotionDiv>
      )}

      {/* CENTERED STAGE: PHYSICAL NPC CARD + COMPACT VISIBLE ACTION BAR */}
      <div className="relative z-20 w-full max-w-[440px] px-3.5 pt-16 sm:pt-14 pb-3 sm:pb-4 flex flex-col items-center justify-center">
        {/* Card Stack Wrapper */}
        <div
          data-spotlight-id="card-stage"
          className="relative w-[280px] h-[388px] sm:w-[312px] sm:h-[426px] md:w-[328px] md:h-[446px] flex items-center justify-center"
        >
          {/* Underlying Deck Depth Cards (visible when more encounters remain) */}
          {remainingCards > 1 && (
            <div
              aria-hidden="true"
              className="absolute inset-0 rounded-2xl bg-[#16120e] border border-[#e8ce9e]/10 translate-y-4 scale-[0.92] opacity-55 pointer-events-none"
            />
          )}
          {remainingCards > 0 && (
            <MotionDiv
              aria-hidden="true"
              style={{ scale: nextCardScale, y: nextCardY }}
              className="absolute inset-0 rounded-2xl bg-[#1b1612] border border-[#e8ce9e]/14 opacity-75 pointer-events-none shadow-xl"
            />
          )}

          {/* DRAGGABLE TOP CARD */}
          <MotionDiv
            data-testid="npc-card"
            drag={mode !== 'button' && !isExiting && !isOverlayBlocked}
            dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }}
            dragElastic={0.82}
            onPointerDown={handleCardPointerDown}
            onDragStart={handleDragStart}
            onDrag={handleDrag}
            onDragEnd={handleDragEnd}
            onClick={handleCardClick}
            initial={{ opacity: 0, scale: 0.92, y: 18 }}
            animate={isExiting ? { opacity: 0 } : { opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: isExiting ? 0.18 : 0.24, ease: [0.16, 1, 0.3, 1] }}
            style={{
              x,
              y,
              rotateZ: cardRotateZ,
              scale: cardScale,
              perspective: 1200,
              touchAction: 'none',
            }}
            className="relative w-full h-full cursor-grab active:cursor-grabbing z-20"
          >
            {/* 3D FLIPPING INNER BODY */}
            <MotionDiv
              data-testid="npc-card-flip-inner"
              data-flipped={isFlipped ? 'true' : 'false'}
              animate={{ rotateY: isFlipped ? 180 : 0 }}
              transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
              style={{ transformStyle: 'preserve-3d' }}
              className="relative w-full h-full"
            >
              {/* ================= FRONT FACE (PORTRAIT + BRIGHT READABLE EXPLANATION ON CARD) ================= */}
              <div
                data-testid="npc-card-front"
                style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}
                className={`absolute inset-0 overflow-hidden bg-[#1e1813] border-2 ${cardBorderAccent} shadow-[inset_0_0_0_2px_rgba(244,234,213,0.08),6px_6px_0_0_#0b0907] flex flex-col`}
              >
                {/* 16-Bit Pixel Gold Corner Rivets */}
                <span aria-hidden="true" className="absolute top-1 left-1 z-30 w-1.5 h-1.5 bg-[#dfb563] shadow-[1px_1px_0_#0b0907] pointer-events-none" />
                <span aria-hidden="true" className="absolute top-1 right-1 z-30 w-1.5 h-1.5 bg-[#dfb563] shadow-[1px_1px_0_#0b0907] pointer-events-none" />
                <span aria-hidden="true" className="absolute bottom-1 left-1 z-30 w-1.5 h-1.5 bg-[#dfb563] shadow-[1px_1px_0_#0b0907] pointer-events-none" />
                <span aria-hidden="true" className="absolute bottom-1 right-1 z-30 w-1.5 h-1.5 bg-[#dfb563] shadow-[1px_1px_0_#0b0907] pointer-events-none" />

                {/* UPPER HALF: ILLUSTRATED CHARACTER PORTRAIT */}
                <div className="relative h-[51%] w-full shrink-0 overflow-hidden bg-[#14100d]">
                  <img
                    src={avatarUrl}
                    alt={agent.name}
                    draggable={false}
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover object-[50%_18%] pointer-events-none select-none"
                  />

                  {/* Crisp Top & Bottom Seam Gradients */}
                  <div className="absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-[#0c0a08]/90 via-[#120f0c]/45 to-transparent pointer-events-none" />
                  <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#1e1813] via-[#1e1813]/80 to-transparent pointer-events-none" />

                  {/* Top Unboxed Metadata Bar */}
                  <div
                    className={`relative z-10 px-4 pt-2.5 flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums transition-opacity duration-150 ${
                      isDragging && activeDragDir && revealOpacity > 0.2 ? 'opacity-0' : 'opacity-100'
                    }`}
                  >
                    <span
                      className={`font-semibold truncate ${
                        event.storyNodeTitle || isQuestStarter
                          ? 'text-[#ecc981]'
                          : isHostile
                            ? 'text-[#f2a6a0]'
                            : isResourceStation
                              ? 'text-[#89c99f]'
                              : 'text-[#e5d7be]'
                      }`}
                    >
                      {cardRoleLabel}
                    </span>
                    <span className="text-[#e5d7be] shrink-0">
                      {!isFacility ? `Lv.${agent.level}` : 'Site'}
                      {deckPositionLabel ? ` · ${deckPositionLabel}` : ''}
                    </span>
                  </div>

                  {/* PROGRESSIVELY FADING IN-CARD SWIPE ACTION OVERLAY */}
                  {isDragging && !isExiting && activeDragDir && activeSwipeOption && activeSwipeAvail && (
                    <MotionDiv
                      data-testid="card-swipe-overlay"
                      data-direction={activeDragDir}
                      data-reveal-opacity={revealOpacity.toFixed(2)}
                      style={{ opacity: revealOpacityMV, y: overlaySlideY }}
                      className={`absolute inset-x-0 top-0 z-20 px-4 pt-4 pb-5 border-b-2 transition-colors duration-200 pointer-events-none ${
                        activeSwipeAvail.disabled
                          ? 'bg-[#261515]/95 border-[#cf564e]/75'
                          : isCommitReady
                            ? 'bg-[#231b11]/96 border-[#dfb563]'
                            : 'bg-[#1b1612]/94 border-[#e8ce9e]/35'
                      }`}
                    >
                      <div className="flex items-center justify-center gap-1.5 text-center">
                        <span
                          className={
                            activeSwipeAvail.disabled
                              ? 'text-[#cf564e]'
                              : isCommitReady
                                ? 'text-[#ecc981]'
                                : 'text-[#e5d7be]'
                          }
                        >
                          {renderDirectionArrow(activeDragDir)}
                        </span>
                        <span
                          className={`font-serif font-bold text-sm sm:text-base tracking-tight ${
                            activeSwipeAvail.disabled
                              ? 'text-[#f4c0bc]'
                              : isCommitReady
                                ? 'text-[#f4ead5]'
                                : 'text-[#f4ead5]'
                          }`}
                        >
                          {cleanArrowLabel(activeSwipeOption)}
                        </span>
                      </div>

                      <div className="mt-1 flex items-center justify-center gap-2 text-[11px] font-mono text-[#e5d7be] tabular-nums">
                        {activeSwipeAvail.disabled ? (
                          <span className="text-[#f2a6a0]">{activeSwipeAvail.reason}</span>
                        ) : (
                          <>
                            {activeSwipeAvail.costBadge && (
                              <span className="text-[#dfb563]">{activeSwipeAvail.costBadge}</span>
                            )}
                            {activeSwipeRollHint && (
                              <span className="inline-flex items-center gap-1 text-[#ecc981]">
                                <Dices size={11} />
                                {activeSwipeRollHint}
                              </span>
                            )}
                            <span className={isCommitReady ? 'text-[#ecc981]' : 'text-[#b6a68d]'}>
                              {isCommitReady ? 'Release to confirm' : 'Drag further…'}
                            </span>
                          </>
                        )}
                      </div>
                    </MotionDiv>
                  )}

                  {/* Character Title Anchored on the Portrait Seam */}
                  <div className="absolute inset-x-0 bottom-1.5 z-10 px-3.5">
                    {event.storyNodeTitle && (
                      <div className="text-[11px] font-mono text-[#ecc981] truncate">
                        {event.storyNodeTitle}
                      </div>
                    )}
                    <h2 className="font-serif font-bold text-base sm:text-lg text-[#f4ead5] leading-tight truncate pixel-title-shadow">
                      {agent.name}
                    </h2>
                  </div>
                </div>

                {/* LOWER HALF: WARM CANDLELIGHT NARRATIVE PANEL */}
                <div className="relative z-10 flex-1 min-h-0 px-3.5 pt-2 pb-2.5 bg-[#1e1813] border-t-2 border-[#dfb563]/35 flex flex-col justify-between gap-1.5">
                  <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-0.5">
                    {/* Spoken Line (Warm Candlelight Gold) */}
                    {dialogueLine && (
                      <div
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={handleNextDialogue}
                        className={`text-[13px] text-[#ecc981] font-sans font-medium leading-snug ${
                          dialogueLines.length > 1 ? 'cursor-pointer hover:text-[#f6dfb0]' : ''
                        }`}
                      >
                        <p data-testid="npc-dialogue-text" className="line-clamp-2">
                          &ldquo;{dialogueLine}&rdquo;
                        </p>
                        {dialogueLines.length > 1 && (
                          <span className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-mono text-[#dfb563]">
                            <MessageSquare size={9} />
                            {dialogueIndex + 1}/{dialogueLines.length} · Next ▸
                          </span>
                        )}
                      </div>
                    )}

                    {/* High-Contrast Explanation Directly on the Card */}
                    <p
                      data-testid="card-explanation"
                      className="text-xs sm:text-[13px] text-[#f4ead5] leading-snug font-normal"
                    >
                      {event.description}
                    </p>
                  </div>

                  {/* Card Footer Micro-Cue */}
                  <div className="pt-1.5 border-t border-[#e8ce9e]/14 flex items-center justify-between text-[10px] font-mono text-[#b6a68d] shrink-0">
                    <span className="inline-flex items-center gap-1 text-[#dfb563]">
                      <RotateCw size={10} />
                      Tap card for stats
                    </span>
                    <span className="tabular-nums text-[#ddd0b8]">
                      {!isFacility ? `HP ${agent.stats.hp} · AC ${agent.stats.ac}` : 'Swipe or choose'}
                    </span>
                  </div>
                </div>
              </div>

              {/* ================= BACK FACE (NPC STATS & DOSSIER) ================= */}
              <div
                data-testid="npc-card-back"
                style={{
                  transform: 'rotateY(180deg)',
                  backfaceVisibility: 'hidden',
                  WebkitBackfaceVisibility: 'hidden',
                }}
                className={`absolute inset-0 rounded-2xl overflow-hidden bg-[#1b1612] border ${cardBorderAccent} p-4 flex flex-col justify-between text-[#f4ead5]`}
              >
                {/* PROGRESSIVELY FADING SWIPE OVERLAY ON BACK FACE IF USER SWIPES WHILE FLIPPED */}
                {isDragging && !isExiting && isFlipped && activeDragDir && activeSwipeOption && activeSwipeAvail && (
                  <MotionDiv
                    data-testid="card-swipe-overlay-back"
                    data-direction={activeDragDir}
                    data-reveal-opacity={revealOpacity.toFixed(2)}
                    style={{ opacity: revealOpacityMV, y: overlaySlideY }}
                    className={`absolute inset-x-0 top-0 z-20 px-4 pt-3.5 pb-4 border-b pointer-events-none ${
                      activeSwipeAvail.disabled
                        ? 'bg-[#221115]/95 border-rose-500/50'
                        : isCommitReady
                          ? 'bg-[#18140c]/96 border-[#d9b664]/85'
                          : 'bg-[#14181f]/94 border-white/20'
                    }`}
                  >
                    <div className="flex items-center justify-center gap-1.5 text-center">
                      <span className={activeSwipeAvail.disabled ? 'text-rose-400' : isCommitReady ? 'text-[#f0cc75]' : 'text-stone-200'}>
                        {renderDirectionArrow(activeDragDir)}
                      </span>
                      <span className="font-serif font-semibold text-base text-[#faf6ee]">
                        {cleanArrowLabel(activeSwipeOption)}
                      </span>
                    </div>
                    <div className="mt-0.5 text-center text-[11px] font-mono text-[#f0cc75]">
                      {activeSwipeAvail.disabled ? activeSwipeAvail.reason : isCommitReady ? 'Release to confirm' : 'Drag further…'}
                    </div>
                  </MotionDiv>
                )}

                {/* Back Header */}
                <div className="border-b border-white/10 pb-2.5 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[10px] font-mono text-[#d9b664] truncate">
                      {cardRoleLabel}
                      {agent.factions?.[0]
                        ? ` · ${agent.factions[0].replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}`
                        : ''}
                    </div>
                    <h3 className="font-serif font-semibold text-base text-[#f3efe7] truncate">
                      {agent.name}
                    </h3>
                  </div>
                  <span className="text-[11px] font-mono text-stone-400 tabular-nums shrink-0">
                    Lv.{agent.level}
                  </span>
                </div>

                {/* Vitals & Attributes Body */}
                <div className="flex-1 min-h-0 overflow-y-auto py-2.5 space-y-3">
                  {/* Primary Vitals Strip (Unboxed Tabular) */}
                  <div className="grid grid-cols-3 gap-2 pb-2.5 border-b border-white/8 text-center">
                    <div>
                      <div className="text-[10px] font-mono text-stone-400 flex items-center justify-center gap-1">
                        <Heart size={10} className="text-rose-400" /> HP
                      </div>
                      <div className="text-sm font-mono font-semibold text-[#f3efe7] tabular-nums">
                        {agent.stats.hp}/{agent.stats.maxHp}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-mono text-stone-400 flex items-center justify-center gap-1">
                        <Shield size={10} className="text-sky-400" /> AC
                      </div>
                      <div className="text-sm font-mono font-semibold text-[#f3efe7] tabular-nums">
                        {agent.stats.ac}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-mono text-stone-400 flex items-center justify-center gap-1">
                        <Coins size={10} className="text-[#d9b664]" /> Gold
                      </div>
                      <div className="text-sm font-mono font-semibold text-[#d9b664] tabular-nums">
                        {agent.gold}g
                      </div>
                    </div>
                  </div>

                  {/* Resource Station Info OR 6-Attribute RPG Block */}
                  {isResourceStation ? (
                    (() => {
                      const cfg = normalizeResourceConfig(agent.resourceConfig);
                      const rewardItems = cfg.yieldItems
                        .map((id) => ITEM_DEFINITIONS[id]?.name || id)
                        .join(', ');
                      return (
                        <div className="space-y-1.5 text-xs">
                          <div className="flex justify-between gap-2 font-mono">
                            <span className="text-stone-400 shrink-0">Yield</span>
                            <span className="text-emerald-300 tabular-nums text-right truncate">
                              {cfg.minAmount}–{cfg.maxAmount} {rewardItems}
                            </span>
                          </div>
                          <div className="flex justify-between font-mono">
                            <span className="text-stone-400">Scaling Stat</span>
                            <span className="text-[#d9b664]">{(cfg.scalingStat || 'str').toUpperCase()}</span>
                          </div>
                          <div className="flex justify-between font-mono">
                            <span className="text-stone-400">Cooldown</span>
                            <span className="text-stone-200 tabular-nums">
                              {cfg.cooldownTurns} turn{cfg.cooldownTurns === 1 ? '' : 's'}
                            </span>
                          </div>
                        </div>
                      );
                    })()
                  ) : (
                    <div
                      data-testid="npc-card-stats-grid"
                      className="grid grid-cols-3 gap-x-2 gap-y-2 text-center"
                    >
                      {(
                        [
                          ['STR', agent.stats.str],
                          ['DEX', agent.stats.dex],
                          ['CON', agent.stats.con],
                          ['INT', agent.stats.int],
                          ['WIS', agent.stats.wis],
                          ['CHA', agent.stats.cha],
                        ] as Array<[string, number]>
                      ).map(([label, val]) => (
                        <div
                          key={label}
                          className="py-1.5 px-1 rounded-lg bg-[#0b0d0e]/90 border border-white/8"
                        >
                          <div className="text-[9px] font-mono text-stone-500">{label}</div>
                          <div className="text-xs font-mono font-semibold text-[#f3efe7] tabular-nums">
                            {val}{' '}
                            <span className="text-[#d9b664] font-normal">
                              ({formatSignedMod(val)})
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* NPC Standing & Personal Variables */}
                  {!isResourceStation &&
                    (() => {
                      const npcVars = normalizeAgentVariables(agent);
                      const tier = getRelationTier(npcVars.relation);
                      const customVars = getCustomNpcVariables(npcVars);
                      const relationPct = Math.max(
                        0,
                        Math.min(100, ((npcVars.relation + 100) / 200) * 100)
                      );
                      const tierColorClass =
                        tier.tone === 'emerald'
                          ? 'text-emerald-300'
                          : tier.tone === 'sky'
                            ? 'text-sky-300'
                            : tier.tone === 'amber'
                              ? 'text-[#f0cc75]'
                              : tier.tone === 'rose'
                                ? 'text-rose-300'
                                : 'text-stone-300';
                      const barColorClass =
                        tier.tone === 'emerald'
                          ? 'bg-emerald-400'
                          : tier.tone === 'sky'
                            ? 'bg-sky-400'
                            : tier.tone === 'amber'
                              ? 'bg-[#d9b664]'
                              : tier.tone === 'rose'
                                ? 'bg-rose-400'
                                : 'bg-stone-400';

                      return (
                        <div
                          data-testid="npc-card-variables"
                          className="pt-2.5 border-t border-white/8 space-y-2"
                        >
                          <div className="flex items-center justify-between text-[11px] font-mono">
                            <span className="text-stone-400">Relation</span>
                            <span className={`font-semibold tabular-nums ${tierColorClass}`}>
                              {tier.label} ({npcVars.relation >= 0 ? `+${npcVars.relation}` : npcVars.relation})
                            </span>
                          </div>
                          <div className="relative h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                            <div
                              className={`h-full ${barColorClass} transition-all duration-300`}
                              style={{ width: `${relationPct}%` }}
                            />
                            <div
                              className="absolute top-0 bottom-0 left-1/2 w-px bg-white/35"
                              aria-hidden="true"
                            />
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[10px] font-mono text-stone-300 tabular-nums">
                            <span>Trust {npcVars.trust}</span>
                            <span>Fear {npcVars.fear}</span>
                            <span className="text-[#ebd08a] capitalize">
                              {String(npcVars.mood || 'calm').replace(/_/g, ' ')}
                            </span>
                          </div>
                          {(npcVars.debt !== 0 || npcVars.timesMet > 0) && (
                            <div className="flex items-center justify-between text-[10px] font-mono text-stone-400 tabular-nums">
                              {npcVars.debt !== 0 ? (
                                <span>Debt {npcVars.debt}g</span>
                              ) : (
                                <span />
                              )}
                              {npcVars.timesMet > 0 && <span>Met {npcVars.timesMet}×</span>}
                            </div>
                          )}
                          {customVars.length > 0 && (
                            <div className="pt-1.5 border-t border-white/6 space-y-1">
                              {customVars.slice(0, 5).map(([k, v]) => (
                                <div
                                  key={k}
                                  className="flex items-center justify-between gap-2 text-[10px] font-mono"
                                >
                                  <span className="text-stone-400 truncate capitalize">
                                    {k.replace(/([A-Z])/g, ' $1').replace(/_/g, ' ').trim()}
                                  </span>
                                  <span className="text-stone-100 tabular-nums shrink-0">
                                    {typeof v === 'boolean' ? (v ? 'Yes' : 'No') : String(v)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })()}

                  {/* Secondary Combat / Gear / Traits Metadata */}
                  <div className="space-y-1.5 text-[11px] leading-snug pt-1">
                    {agent.stats.maxMana > 0 || agent.stats.maxStamina > 0 ? (
                      <div className="flex items-center justify-between font-mono text-stone-400 tabular-nums">
                        <span>Mana {agent.stats.mana}/{agent.stats.maxMana}</span>
                        <span>Stamina {agent.stats.stamina}/{agent.stats.maxStamina}</span>
                      </div>
                    ) : null}

                    <div className="flex items-center justify-between font-mono text-stone-400">
                      <span>Disposition</span>
                      <span className={isHostile ? 'text-rose-300' : isQuestStarter ? 'text-[#d9b664]' : 'text-emerald-300'}>
                        {isHostile ? 'Hostile' : isQuestStarter ? 'Quest Giver' : isResourceStation ? 'Harvestable' : 'Neutral / Ally'}
                      </span>
                    </div>

                    {agent.behaviorProfile?.telegraphStyle && (
                      <div className="flex items-center gap-1.5 text-stone-300">
                        <Swords size={11} className="text-rose-400 shrink-0" />
                        <span className="text-stone-400">Combat Style:</span>
                        <span className="font-mono text-stone-100">
                          {agent.behaviorProfile.telegraphStyle.replace(/_/g, ' ')}
                        </span>
                      </div>
                    )}

                    {equippedNames.length > 0 && (
                      <div className="text-stone-300 truncate">
                        <span className="text-stone-500">Gear: </span>
                        {equippedNames.slice(0, 3).join(', ')}
                      </div>
                    )}

                    {abilityNames.length > 0 && (
                      <div className="text-stone-300 flex items-start gap-1">
                        <Sparkles size={11} className="text-[#d9b664] shrink-0 mt-0.5" />
                        <span className="line-clamp-2">{abilityNames.slice(0, 4).join(' · ')}</span>
                      </div>
                    )}

                    {(agent.resistances?.length > 0 || agent.weaknesses?.length > 0) && (
                      <div className="text-[10px] font-mono text-stone-400">
                        {agent.resistances?.length > 0 && (
                          <span className="text-sky-300 mr-2">
                            Resists: {agent.resistances.join(', ')}
                          </span>
                        )}
                        {agent.weaknesses?.length > 0 && (
                          <span className="text-rose-300">
                            Weak: {agent.weaknesses.join(', ')}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Back Footer */}
                <div className="pt-2 border-t border-white/10 flex items-center justify-between text-[10px] font-mono text-stone-400">
                  <span className="inline-flex items-center gap-1 text-[#d9b664]">
                    <RotateCw size={10} />
                    Tap to flip back
                  </span>
                  <span>Swipe card to act</span>
                </div>
              </div>
            </MotionDiv>
          </MotionDiv>
        </div>

        {/* COMPACT ALWAYS-VISIBLE CARD ACTION BAR (WORKS ALONGSIDE 4-WAY SWIPE & WASD) */}
        <MotionDiv
          data-testid="card-action-bar"
          initial={false}
          animate={isExiting ? { opacity: 0, y: 4 } : { opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="mt-3 w-full max-w-[388px] flex flex-col items-center gap-2"
        >
          <div
            className={`w-full grid gap-1.5 ${
              visibleActionItems.length === 1 ? 'grid-cols-1' : 'grid-cols-2'
            }`}
          >
            {visibleActionItems.map((item, idx) => {
              const { option: opt, direction: dir, arrow, tone } = item;
              const rollHint = getOptionRollRangeHint(opt);
              const avail = getOptionAvailability(opt);
              const isQuestShift = Boolean(opt.action?.success?.questShift);
              const isHighlighted = tone === 'quest' || tone === 'story';

              const toneClass = avail.disabled
                ? 'bg-[#17120f]/95 border-[#e8ce9e]/12 text-[#85755e] opacity-70 cursor-not-allowed'
                : isHighlighted
                  ? 'bg-[#2c2113] hover:bg-[#382917] border-[#dfb563]/75 text-[#f4ead5] hover:text-[#ecc981] shadow-[0_6px_20px_rgba(223,181,99,0.16)] cursor-pointer active:scale-[0.98]'
                  : tone === 'combat'
                    ? 'bg-[#2a1715] hover:bg-[#361d1a] border-[#cf564e]/55 text-[#f4ead5] hover:text-[#f2a6a0] cursor-pointer active:scale-[0.98]'
                    : tone === 'leave'
                      ? 'bg-[#1c1611] hover:bg-[#271f18] border-[#e8ce9e]/20 text-[#cbbca3] hover:text-[#f4ead5] cursor-pointer active:scale-[0.98]'
                      : 'bg-[#231c16] hover:bg-[#2d241c] border-[#e8ce9e]/28 text-[#f4ead5] hover:border-[#dfb563]/60 cursor-pointer active:scale-[0.98]';

              return (
                <button
                  key={opt.id || idx}
                  type="button"
                  data-testid={isQuestShift ? 'quest-shift-card-option' : `card-action-${dir.toLowerCase()}`}
                  data-action-tone={tone}
                  disabled={avail.disabled || isExiting || isOverlayBlocked}
                  title={avail.reason || cleanArrowLabel(opt)}
                  onClick={(e) => {
                    e.stopPropagation();
                    triggerChoice(opt, dir);
                  }}
                  className={`min-h-[42px] px-2.5 py-2 rounded-xl border text-xs font-medium flex items-center justify-between gap-1.5 backdrop-blur-md shadow-lg transition-colors ${
                    visibleActionItems.length === 3 && idx === 2 ? 'col-span-2' : ''
                  } ${toneClass}`}
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={`font-mono text-[11px] shrink-0 ${
                        isHighlighted
                          ? 'text-[#ecc981]'
                          : tone === 'combat'
                            ? 'text-[#cf564e]'
                            : 'text-[#dfb563]/85'
                      }`}
                    >
                      {arrow}
                    </span>
                    <span className="truncate text-left leading-tight">
                      {cleanArrowLabel(opt)}
                    </span>
                  </span>

                  {(avail.costBadge || rollHint) && (
                    <span className="flex items-center gap-1 shrink-0 font-mono text-[10px] tabular-nums">
                      {avail.costBadge && (
                        <span className={avail.disabled ? 'text-[#cf564e]' : 'text-[#dfb563]'}>
                          {avail.costBadge}
                        </span>
                      )}
                      {rollHint && (
                        <span className="inline-flex items-center gap-0.5 text-[#dfb563]">
                          <Dices size={10} />
                          <span className="hidden sm:inline">{rollHint}</span>
                          <span className="sm:hidden">
                            {opt.action?.difficultyClass ? `DC${opt.action.difficultyClass}` : 'd20'}
                          </span>
                        </span>
                      )}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="text-center text-[10px] sm:text-[11px] font-mono text-[#c5b59b] drop-shadow-[0_1px_6px_rgba(0,0,0,0.95)]">
            {mode === 'button'
              ? 'Choose an action · Tap card to inspect stats'
              : 'Swipe card or tap an action · Tap card to flip'}
          </div>
        </MotionDiv>
      </div>

      {/* ON-SCREEN HUNTER D-PAD (ONLY WHEN EXPLICITLY IN mode === 'hunter') */}
      {mode === 'hunter' && (
        <div
          data-testid="hunter-dpad"
          className="absolute right-3 bottom-48 sm:right-64 sm:bottom-4 z-30 pointer-events-auto bg-[#1b1612]/95 border border-[#e8ce9e]/18 rounded-2xl p-2 shadow-2xl"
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
                  ? 'bg-[#241d17] hover:bg-[#dfb563] hover:text-[#120f0c] border-[#e8ce9e]/20 text-[#dfb563] cursor-pointer active:scale-95'
                  : 'bg-[#120f0c] border-[#e8ce9e]/8 text-[#5c5042] cursor-not-allowed'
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
                  ? 'bg-[#241d17] hover:bg-[#dfb563] hover:text-[#120f0c] border-[#e8ce9e]/20 text-[#dfb563] cursor-pointer active:scale-95'
                  : 'bg-[#120f0c] border-[#e8ce9e]/8 text-[#5c5042] cursor-not-allowed'
              }`}
            >
              <ChevronLeft size={16} />
            </button>
            <div className="rounded-lg bg-[#120f0c] border border-[#e8ce9e]/12 flex items-center justify-center text-[9px] font-mono text-[#9d8e77]">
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
                  ? 'bg-[#241d17] hover:bg-[#dfb563] hover:text-[#120f0c] border-[#e8ce9e]/20 text-[#dfb563] cursor-pointer active:scale-95'
                  : 'bg-[#120f0c] border-[#e8ce9e]/8 text-[#5c5042] cursor-not-allowed'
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
                  ? 'bg-[#241d17] hover:bg-[#dfb563] hover:text-[#120f0c] border-[#e8ce9e]/20 text-[#dfb563] cursor-pointer active:scale-95'
                  : 'bg-[#120f0c] border-[#e8ce9e]/8 text-[#5c5042] cursor-not-allowed'
              }`}
            >
              <ChevronDown size={16} />
            </button>
            <div />
          </div>
        </div>
      )}
    </div>
  );
};
