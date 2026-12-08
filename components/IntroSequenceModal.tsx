import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence, PanInfo, useMotionValue, useTransform } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Compass,
  Dices,
  Flame,
  Info,
  Package,
  Radio,
  Shield,
  ShieldAlert,
  Sparkles,
  Swords,
  UserCheck,
  X,
  Zap,
} from 'lucide-react';
import { Agent, ItemDefinition } from '../types';
import {
  INTRO_STAGE_ORDER,
  IntroCardChoice,
  IntroConsumableGrant,
  IntroDrillMove,
  IntroGearGrant,
  IntroGearIconKey,
  IntroMode,
  IntroSequenceConfig,
  IntroSessionState,
  IntroSignalReaction,
  IntroThemeTone,
  canAdvanceIntroStage,
  createInitialIntroSessionState,
  resolveIntroDrillTurn,
  resolveIntroSkillCheck,
} from '../services/introSequenceService';
import { assetService } from '../services/assetService';
import { audioService } from '../services/audioService';
import { ITEM_DEFINITIONS } from '../static/itemData';

export interface IntroCompletionPayload {
  skipped: boolean;
  mode: IntroMode;
  claimedGearIds: string[];
  consumablesClaimed: boolean;
  chronicleEntry?: string;
}

interface IntroSequenceModalProps {
  isOpen: boolean;
  config: IntroSequenceConfig;
  mode?: IntroMode;
  playerAgent?: Agent;
  onClaimGear?: (gear: IntroGearGrant, bonusConsumables?: IntroConsumableGrant[]) => void;
  onComplete: (payload: IntroCompletionPayload) => void;
  onSkip: (payload: IntroCompletionPayload) => void;
}

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const SMOOTH_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const stageSlideVariants = {
  enter: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? 32 : -32,
    scale: 0.985,
  }),
  center: {
    opacity: 1,
    x: 0,
    scale: 1,
    transition: { duration: 0.28, ease: SMOOTH_EASE },
  },
  exit: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? -28 : 28,
    scale: 0.985,
    transition: { duration: 0.18, ease: SMOOTH_EASE },
  }),
};

const THEME_STYLES: Record<
  IntroThemeTone,
  {
    shellBg: string;
    panelBg: string;
    subPanelBg: string;
    border: string;
    accentText: string;
    accentBg: string;
    accentBgHover: string;
    accentBorder: string;
    hologramAccent: string;
    progressBar: string;
    glowHex: string;
  }
> = {
  NOIR_BATCAVE: {
    shellBg: 'bg-[#090d16]/98',
    panelBg: 'bg-[#101726]',
    subPanelBg: 'bg-[#141c2e]',
    border: 'border-[#26334d]',
    accentText: 'text-[#f59e0b]',
    accentBg: 'bg-[#f59e0b]',
    accentBgHover: 'hover:bg-[#fbbf24]',
    accentBorder: 'border-[#f59e0b]/45',
    hologramAccent: 'text-[#38bdf8]',
    progressBar: 'bg-[#f59e0b]',
    glowHex: 'rgba(245, 158, 11, 0.35)',
  },
  ARCANE_CHRONICLE: {
    shellBg: 'bg-[#120f0c]/98',
    panelBg: 'bg-[#1b1612]',
    subPanelBg: 'bg-[#241d17]',
    border: 'border-[#e8ce9e]/18',
    accentText: 'text-[#dfb563]',
    accentBg: 'bg-[#dfb563]',
    accentBgHover: 'hover:bg-[#ecc981]',
    accentBorder: 'border-[#dfb563]/45',
    hologramAccent: 'text-[#dfb563]',
    progressBar: 'bg-[#dfb563]',
    glowHex: 'rgba(223, 181, 99, 0.35)',
  },
  NEON_TACTICAL: {
    shellBg: 'bg-[#0b0f1a]/98',
    panelBg: 'bg-[#111827]',
    subPanelBg: 'bg-[#182235]',
    border: 'border-cyan-500/25',
    accentText: 'text-cyan-300',
    accentBg: 'bg-cyan-400',
    accentBgHover: 'hover:bg-cyan-300',
    accentBorder: 'border-cyan-400/45',
    hologramAccent: 'text-amber-300',
    progressBar: 'bg-cyan-400',
    glowHex: 'rgba(34, 211, 238, 0.35)',
  },
};

function renderGearIcon(iconKey: IntroGearIconKey, size = 18) {
  switch (iconKey) {
    case 'cowl':
      return <UserCheck size={size} />;
    case 'belt':
      return <Package size={size} />;
    case 'suit':
      return <Shield size={size} />;
    case 'weapon':
      return <Swords size={size} />;
    case 'shield':
      return <ShieldAlert size={size} />;
    case 'relic':
    default:
      return <Sparkles size={size} />;
  }
}

function getDirectionArrow(dir: IntroCardChoice['direction']): string {
  switch (dir) {
    case 'LEFT':
      return '←';
    case 'RIGHT':
      return '→';
    case 'UP':
      return '↑';
    case 'DOWN':
      return '↓';
  }
}

function getToneBadgeStyle(tone: IntroSignalReaction['tone']): {
  badge: string;
  border: string;
  dot: string;
  label: string;
} {
  switch (tone) {
    case 'ALLY':
      return {
        badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35',
        border: 'border-emerald-500/35',
        dot: 'bg-emerald-400',
        label: 'ALLY RESPONSE',
      };
    case 'MYSTERY':
      return {
        badge: 'bg-sky-500/15 text-sky-300 border-sky-400/35',
        border: 'border-sky-500/35',
        dot: 'bg-sky-400',
        label: 'SIGNAL DETECTED',
      };
    case 'CHAOS':
      return {
        badge: 'bg-rose-500/15 text-rose-300 border-rose-400/35',
        border: 'border-rose-500/40',
        dot: 'bg-rose-400',
        label: 'CITY CHAOS',
      };
    case 'ALERT':
    default:
      return {
        badge: 'bg-amber-500/15 text-amber-300 border-amber-400/35',
        border: 'border-amber-500/35',
        dot: 'bg-amber-400',
        label: 'UNDERWORLD ALERT',
      };
  }
}

export const IntroSequenceModal: React.FC<IntroSequenceModalProps> = ({
  isOpen,
  config,
  mode = 'NEW_GAME' as IntroMode,
  playerAgent,
  onClaimGear,
  onComplete,
  onSkip,
}) => {
  const [session, setSession] = useState<IntroSessionState>(() =>
    createInitialIntroSessionState(config)
  );
  const [slideDirection, setSlideDirection] = useState(1);
  const [showTip, setShowTip] = useState(false);
  const [isRollingDice, setIsRollingDice] = useState(false);
  const [rollingDisplayNumber, setRollingDisplayNumber] = useState<number>(14);
  const [typewriterChars, setTypewriterChars] = useState(0);
  const [cardCommitNudge, setCardCommitNudge] = useState(0);
  const [signalPulseActive, setSignalPulseActive] = useState(false);
  const [spotlightRect, setSpotlightRect] = useState<SpotlightRect | null>(null);
  const [sandboxStatDelta, setSandboxStatDelta] = useState({ ac: 0, maxHp: 0, maxMana: 0, maxStamina: 0 });
  const [recentClaimedRelicId, setRecentClaimedRelicId] = useState<string | null>(null);
  const [hudFlashTick, setHudFlashTick] = useState(0);
  const [drillHitTick, setDrillHitTick] = useState(0);
  const [floatingHitDamage, setFloatingHitDamage] = useState<{ id: number; amount: number } | null>(null);

  const diceTimerRef = useRef<number | null>(null);

  // Live drag physics for Stage 1 Hybrid Card
  const cardDragX = useMotionValue(0);
  const cardDragRotate = useTransform(cardDragX, [-160, 0, 160], [-12, 0, 12]);
  const rightStampOpacity = useTransform(cardDragX, [24, 95], [0, 1]);
  const leftStampOpacity = useTransform(cardDragX, [-95, -24], [1, 0]);

  const theme = THEME_STYLES[config.themeTone] || THEME_STYLES.NOIR_BATCAVE;
  const totalSteps = INTRO_STAGE_ORDER.length;
  const stageMeta = INTRO_STAGE_ORDER[session.stageIndex] || INTRO_STAGE_ORDER[0];
  const isFirst = session.stageIndex === 0;
  const isLast = session.stageIndex === totalSteps - 1;
  const progressPct = Math.round(((session.stageIndex + 1) / totalSteps) * 100);
  const canAdvance = canAdvanceIntroStage(session.stageIndex, session, config);

  const currentStageBase = useMemo(() => {
    switch (session.stageIndex) {
      case 0:
        return config.stages.discoveryCard;
      case 1:
        return config.stages.skillCheckGear;
      case 2:
        return config.stages.hudAndGear;
      case 3:
        return config.stages.suitAndCombatDrill;
      case 4:
        return config.stages.signalClimax;
      case 5:
      default:
        return config.stages.campaignLaunch;
    }
  }, [config, session.stageIndex]);

  // Reset intro session cleanly whenever opened or config changes
  useEffect(() => {
    if (isOpen) {
      setSession(createInitialIntroSessionState(config));
      setSlideDirection(1);
      setShowTip(false);
      setIsRollingDice(false);
      setCardCommitNudge(0);
      setSignalPulseActive(false);
      setSandboxStatDelta({ ac: 0, maxHp: 0, maxMana: 0, maxStamina: 0 });
      setRecentClaimedRelicId(null);
      setHudFlashTick(0);
      setDrillHitTick(0);
      setFloatingHitDamage(null);
      cardDragX.set(0);
    }
    return () => {
      if (diceTimerRef.current !== null) {
        window.clearInterval(diceTimerRef.current);
        diceTimerRef.current = null;
      }
    };
  }, [isOpen, config, cardDragX]);

  // Typewriter effect for Stage 1 hybrid card dialogue
  useEffect(() => {
    if (!isOpen || session.stageIndex !== 0) return;
    const text = config.stages.discoveryCard.cardDialogue || '';
    setTypewriterChars(0);
    if (!text) return;

    let count = 0;
    const interval = window.setInterval(() => {
      count += 2;
      if (count >= text.length) {
        setTypewriterChars(text.length);
        window.clearInterval(interval);
      } else {
        setTypewriterChars(count);
      }
    }, 18);

    return () => window.clearInterval(interval);
  }, [isOpen, session.stageIndex, config.stages.discoveryCard.cardDialogue]);

  // Spotlight measurement for HUD callout stages
  const measureSpotlight = useCallback(() => {
    if (!isOpen || typeof document === 'undefined') {
      setSpotlightRect(null);
      return;
    }
    const target = currentStageBase.spotlightTarget;
    if (!target || target === 'stage' || target === 'card-stage') {
      setSpotlightRect(null);
      return;
    }

    const candidates = Array.from(document.querySelectorAll(`[data-spotlight-id="${target}"]`));
    let matched: DOMRect | null = null;
    for (const el of candidates) {
      const r = el.getBoundingClientRect();
      if (r.width > 8 && r.height > 8) {
        matched = r;
        break;
      }
    }

    if (!matched) {
      setSpotlightRect(null);
      return;
    }

    const pad = 8;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    setSpotlightRect({
      top: Math.max(4, Math.round(matched.top - pad)),
      left: Math.max(4, Math.round(matched.left - pad)),
      width: Math.min(vw - Math.max(4, Math.round(matched.left - pad)) - 4, Math.round(matched.width + pad * 2)),
      height: Math.min(vh - Math.max(4, Math.round(matched.top - pad)) - 4, Math.round(matched.height + pad * 2)),
    });
  }, [isOpen, currentStageBase.spotlightTarget]);

  useEffect(() => {
    if (!isOpen) return;
    measureSpotlight();
    const t = window.setTimeout(measureSpotlight, 80);
    window.addEventListener('resize', measureSpotlight);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('resize', measureSpotlight);
    };
  }, [isOpen, session.stageIndex, measureSpotlight]);

  const effectiveStats = useMemo(() => {
    const base = playerAgent?.stats || {
      hp: 36,
      maxHp: 36,
      mana: 22,
      maxMana: 22,
      stamina: 20,
      maxStamina: 20,
      concentration: 3,
      maxConcentration: 3,
      ac: 11,
      str: 13,
      dex: 13,
      con: 12,
      int: 13,
      wis: 12,
      cha: 11,
      xp: 0,
      maxXp: 150,
      level: 1,
      name: 'Successor',
      class: 'Vigilante',
      gold: 120,
    };

    if (mode === 'NEW_GAME') {
      return base;
    }

    return {
      ...base,
      ac: base.ac + sandboxStatDelta.ac,
      hp: base.hp + sandboxStatDelta.maxHp,
      maxHp: base.maxHp + sandboxStatDelta.maxHp,
      mana: base.mana + sandboxStatDelta.maxMana,
      maxMana: base.maxMana + sandboxStatDelta.maxMana,
      stamina: base.stamina + sandboxStatDelta.maxStamina,
      maxStamina: base.maxStamina + sandboxStatDelta.maxStamina,
    };
  }, [playerAgent, mode, sandboxStatDelta]);

  const buildPayload = useCallback(
    (skipped: boolean): IntroCompletionPayload => ({
      skipped,
      mode,
      claimedGearIds: session.claimedGearIds,
      consumablesClaimed: session.claimedConsumables,
      chronicleEntry: config.stages.signalClimax.chronicleEntry,
    }),
    [mode, session.claimedGearIds, session.claimedConsumables, config.stages.signalClimax.chronicleEntry]
  );

  const handleSkip = useCallback(() => {
    audioService.playUiSound('click');
    onSkip(buildPayload(true));
  }, [onSkip, buildPayload]);

  const handleNext = useCallback(() => {
    if (!canAdvance) return;
    audioService.playUiSound(isLast ? 'success' : 'click');
    if (isLast) {
      onComplete(buildPayload(false));
    } else {
      setSlideDirection(1);
      setShowTip(false);
      setSession((prev) => ({ ...prev, stageIndex: Math.min(totalSteps - 1, prev.stageIndex + 1) }));
    }
  }, [canAdvance, isLast, onComplete, buildPayload, totalSteps]);

  const handleBack = useCallback(() => {
    if (isFirst) return;
    audioService.playUiSound('click');
    setSlideDirection(-1);
    setShowTip(false);
    setSession((prev) => ({ ...prev, stageIndex: Math.max(0, prev.stageIndex - 1) }));
  }, [isFirst]);

  // Stage 1: Card Choice
  const handleSelectDiscoveryChoice = useCallback((choice: IntroCardChoice) => {
    audioService.playUiSound('success');
    setCardCommitNudge(choice.direction === 'LEFT' ? -18 : choice.direction === 'RIGHT' ? 18 : 0);
    setSession((prev) => ({ ...prev, chosenCardOptionId: choice.id }));
    window.setTimeout(() => setCardCommitNudge(0), 260);
  }, []);

  const handleCardDragEnd = useCallback(
    (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
      const choices = config.stages.discoveryCard.choices;
      if (choices.length === 0) return;
      if (info.offset.x > 60) {
        const right = choices.find((c) => c.direction === 'RIGHT') || choices[0];
        handleSelectDiscoveryChoice(right);
      } else if (info.offset.x < -60) {
        const left = choices.find((c) => c.direction === 'LEFT') || choices[0];
        handleSelectDiscoveryChoice(left);
      } else if (info.offset.y < -60) {
        const up = choices.find((c) => c.direction === 'UP');
        if (up) handleSelectDiscoveryChoice(up);
      }
    },
    [config.stages.discoveryCard.choices, handleSelectDiscoveryChoice]
  );

  // Stage 2: D20 Skill Check
  const handleRunSkillCheck = useCallback(() => {
    if (isRollingDice || session.skillCheckResult) return;
    audioService.playUiSound('click');
    setIsRollingDice(true);
    let ticks = 0;
    const attrKey = config.stages.skillCheckGear.attribute;
    const attrVal = effectiveStats[attrKey] ?? 12;
    const dc = config.stages.skillCheckGear.dc;

    diceTimerRef.current = window.setInterval(() => {
      ticks += 1;
      setRollingDisplayNumber(((ticks * 7 + Math.floor(Math.random() * 20)) % 20) + 1);
      if (ticks >= 8) {
        if (diceTimerRef.current !== null) {
          window.clearInterval(diceTimerRef.current);
          diceTimerRef.current = null;
        }
        const finalRoll = Math.floor(Math.random() * 20) + 1;
        const resolved = resolveIntroSkillCheck(finalRoll, attrVal, dc);
        setRollingDisplayNumber(resolved.roll);
        setIsRollingDice(false);
        audioService.playUiSound(resolved.passed ? 'success' : 'error');
        setSession((prev) => ({ ...prev, skillCheckResult: resolved }));
      }
    }, 52);
  }, [isRollingDice, session.skillCheckResult, config.stages.skillCheckGear, effectiveStats]);

  // Stages 2, 3, 4: Claim & Equip Gear
  const handleClaimRelic = useCallback(
    (gear: IntroGearGrant, bonusConsumables?: IntroConsumableGrant[]) => {
      if (session.claimedGearIds.includes(gear.itemId)) return;
      audioService.playUiSound('equip');
      setRecentClaimedRelicId(gear.itemId);
      setHudFlashTick((t) => t + 1);

      if (mode === 'NEW_GAME' && onClaimGear) {
        onClaimGear(gear, bonusConsumables);
      } else {
        const itemDef: ItemDefinition | undefined = ITEM_DEFINITIONS[gear.itemId];
        if (itemDef?.bonuses) {
          setSandboxStatDelta((prev) => ({
            ac: prev.ac + (itemDef.bonuses?.ac || 0),
            maxHp: prev.maxHp + (itemDef.bonuses?.maxHp || 0),
            maxMana: prev.maxMana + (itemDef.bonuses?.maxMana || 0),
            maxStamina: prev.maxStamina + (itemDef.bonuses?.maxStamina || 0),
          }));
        }
      }

      setSession((prev) => ({
        ...prev,
        claimedGearIds: [...prev.claimedGearIds, gear.itemId],
        claimedConsumables:
          prev.claimedConsumables || Boolean(bonusConsumables && bonusConsumables.length > 0),
      }));

      window.setTimeout(() => {
        setRecentClaimedRelicId((curr) => (curr === gear.itemId ? null : curr));
      }, 1100);
    },
    [session.claimedGearIds, mode, onClaimGear]
  );

  // Stage 4: Tactical Drill Action
  const handleExecuteDrillMove = useCallback(
    (move: IntroDrillMove) => {
      if (!session.claimedGearIds.includes(config.stages.suitAndCombatDrill.gear.itemId)) return;
      if (session.drillState.completed) return;

      const nextDrill = resolveIntroDrillTurn(session.drillState, move, effectiveStats);
      audioService.playUiSound(nextDrill.completed ? 'success' : 'click');
      setDrillHitTick((t) => t + 1);
      const hitId = Date.now();
      setFloatingHitDamage({ id: hitId, amount: nextDrill.lastDamageDealt });
      window.setTimeout(() => {
        setFloatingHitDamage((curr) => (curr?.id === hitId ? null : curr));
      }, 650);
      setSession((prev) => ({ ...prev, drillState: nextDrill }));
    },
    [
      session.claimedGearIds,
      session.drillState,
      config.stages.suitAndCombatDrill.gear.itemId,
      effectiveStats,
    ]
  );

  // Stage 5: Ignite Bat-Signal / Climax Trigger
  const handleIgniteSignal = useCallback(() => {
    if (session.signalIgnited) return;
    audioService.playUiSound('success');
    setSignalPulseActive(true);
    setSession((prev) => ({ ...prev, signalIgnited: true }));
    window.setTimeout(() => setSignalPulseActive(false), 1200);
  }, [session.signalIgnited]);

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleSkip();
        return;
      }
      if (session.stageIndex === 0) {
        const k = e.key.toLowerCase();
        const dirMap: Record<string, IntroCardChoice['direction']> = {
          a: 'LEFT',
          d: 'RIGHT',
          w: 'UP',
          s: 'DOWN',
        };
        if (dirMap[k]) {
          const match = config.stages.discoveryCard.choices.find((c) => c.direction === dirMap[k]);
          if (match) {
            e.preventDefault();
            handleSelectDiscoveryChoice(match);
          }
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, session.stageIndex, config.stages.discoveryCard.choices, handleSkip, handleSelectDiscoveryChoice]);

  if (!isOpen) return null;

  const allThreeRelics: IntroGearGrant[] = [
    config.stages.skillCheckGear.gear,
    config.stages.hudAndGear.gear,
    config.stages.suitAndCombatDrill.gear,
  ];

  const chosenDiscoveryChoice =
    config.stages.discoveryCard.choices.find((c) => c.id === session.chosenCardOptionId) || null;
  const rightChoice =
    config.stages.discoveryCard.choices.find((c) => c.direction === 'RIGHT') ||
    config.stages.discoveryCard.choices[0];
  const leftChoice =
    config.stages.discoveryCard.choices.find((c) => c.direction === 'LEFT') ||
    config.stages.discoveryCard.choices[1];

  const stage2GearClaimed = session.claimedGearIds.includes(config.stages.skillCheckGear.gear.itemId);
  const stage3GearClaimed = session.claimedGearIds.includes(config.stages.hudAndGear.gear.itemId);
  const stage4GearClaimed = session.claimedGearIds.includes(config.stages.suitAndCombatDrill.gear.itemId);

  const guidePortraitUrl = assetService.getAvatarUrl(
    currentStageBase.guidePortrait || 'alfred.png',
    currentStageBase.guideName
  );
  const backdropUrl =
    currentStageBase.backdropUrl ||
    assetService.getBackgroundUrl('gotham_skyline.png', config.packTitle);

  return (
    <div
      data-testid="intro-sequence-modal"
      data-intro-stage={stageMeta.key}
      data-intro-mode={mode}
      role="dialog"
      aria-modal="true"
      aria-label={`${config.packTitle} Interactive Prologue`}
      className="fixed inset-0 z-[120] flex items-center justify-center p-2.5 sm:p-5"
    >
      {/* Backdrop & Dynamic HUD Spotlight Frame */}
      {spotlightRect ? (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2 }}
            className="fixed left-0 right-0 top-0 bg-[#05070d]/78 pointer-events-auto"
            style={{ height: `${spotlightRect.top}px` }}
          />
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2 }}
            className="fixed left-0 right-0 bottom-0 bg-[#05070d]/78 pointer-events-auto"
            style={{ top: `${spotlightRect.top + spotlightRect.height}px` }}
          />
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2 }}
            className="fixed left-0 bg-[#05070d]/78 pointer-events-auto"
            style={{
              top: `${spotlightRect.top}px`,
              width: `${spotlightRect.left}px`,
              height: `${spotlightRect.height}px`,
            }}
          />
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2 }}
            className="fixed right-0 bg-[#05070d]/78 pointer-events-auto"
            style={{
              top: `${spotlightRect.top}px`,
              left: `${spotlightRect.left + spotlightRect.width}px`,
              height: `${spotlightRect.height}px`,
            }}
          />
          <motion.div
            data-testid="intro-spotlight-frame"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{
              opacity: 1,
              scale: 1,
              top: spotlightRect.top,
              left: spotlightRect.left,
              width: spotlightRect.width,
              height: spotlightRect.height,
            }}
            transition={{ duration: 0.28, ease: SMOOTH_EASE }}
            style={{ boxShadow: `0 0 0 1px ${theme.glowHex}, 0 0 28px ${theme.glowHex}` }}
            className="fixed z-[121] rounded-2xl border-2 border-[#f59e0b] pointer-events-none"
          >
            <motion.div
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className={`absolute whitespace-nowrap px-2.5 py-0.5 rounded-md bg-[#090d16] border border-[#f59e0b]/60 text-[10px] font-semibold text-[#f59e0b] shadow-lg ${
                spotlightRect.top < 36 ? '-bottom-7' : '-top-7'
              } ${spotlightRect.left > 480 ? 'right-0' : 'left-0'}`}
            >
              {currentStageBase.spotlightLabel}
            </motion.div>
          </motion.div>
        </>
      ) : (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.22 }}
          className="fixed inset-0 bg-[#05070d]/85 pointer-events-auto"
        />
      )}

      {/* Main Playable Prologue Container */}
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.3, ease: SMOOTH_EASE }}
        className={`relative z-[125] w-full max-w-5xl ${theme.shellBg} border ${theme.border} rounded-2xl shadow-[0_24px_80px_rgba(0,0,0,0.78)] overflow-hidden flex flex-col max-h-[92vh] pointer-events-auto`}
      >
        {/* Animated Progress Strip with Leading Spark */}
        <div className="h-1.5 w-full bg-white/10 relative overflow-hidden">
          <motion.div
            className={`h-full ${theme.progressBar} relative`}
            initial={false}
            animate={{ width: `${progressPct}%` }}
            transition={{ type: 'spring', stiffness: 220, damping: 28 }}
          >
            <div className="absolute right-0 top-0 bottom-0 w-10 bg-gradient-to-r from-transparent to-white/60" />
          </motion.div>
        </div>

        {/* Header Bar */}
        <div
          className={`px-4 sm:px-5 py-3 border-b ${theme.border} ${theme.panelBg} flex flex-wrap items-center justify-between gap-2`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <motion.span
              key={`icon_${session.stageIndex}`}
              initial={{ rotate: -25, opacity: 0 }}
              animate={{ rotate: 0, opacity: 1 }}
              transition={{ duration: 0.24 }}
              className="shrink-0"
            >
              <Compass size={15} className={theme.accentText} />
            </motion.span>
            <AnimatePresence mode="wait">
              <motion.span
                key={`eyebrow_${session.stageIndex}`}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18 }}
                className={`text-xs font-semibold ${theme.accentText} truncate`}
              >
                {currentStageBase.eyebrow}
              </motion.span>
            </AnimatePresence>
            <span className="hidden md:inline text-slate-600" aria-hidden="true">
              ·
            </span>
            <span className="hidden md:inline font-mono text-[11px] text-slate-400 truncate">
              {stageMeta.mechanicBadge}
            </span>
            {mode !== 'NEW_GAME' && (
              <span
                data-testid="intro-sandbox-badge"
                className="px-2 py-0.5 rounded-md bg-sky-500/15 border border-sky-400/35 text-[10px] font-mono font-semibold text-sky-300 uppercase tracking-wider shrink-0"
              >
                {mode === 'EDITOR_PREVIEW' ? 'Studio Preview' : 'Replay Sandbox'}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              data-testid="intro-tip-toggle-btn"
              aria-expanded={showTip}
              aria-label="Toggle mechanic explanation"
              onClick={() => {
                audioService.playUiSound('click');
                setShowTip((v) => !v);
              }}
              className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                showTip
                  ? `${theme.accentBg} text-slate-950 border-transparent`
                  : `${theme.subPanelBg} hover:bg-white/10 ${theme.border} text-slate-200`
              }`}
            >
              <AlertCircle size={13} />
              <span className="hidden sm:inline">How It Works</span>
            </motion.button>

            <span
              data-testid="intro-step-counter"
              className="font-mono text-xs text-slate-400 tabular-nums px-1"
            >
              {session.stageIndex + 1} / {totalSteps}
            </span>

            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              data-testid="intro-skip-btn"
              onClick={handleSkip}
              className={`min-h-[34px] px-3 py-1 rounded-lg ${theme.subPanelBg} hover:bg-white/10 text-slate-200 hover:text-white border ${theme.border} text-xs font-medium flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap`}
            >
              <span>Skip Intro</span>
              <X size={13} />
            </motion.button>
          </div>
        </div>

        {/* Collapsible Compact Mechanic Tip Banner */}
        <AnimatePresence initial={false}>
          {showTip && (
            <motion.div
              data-testid="intro-tip-panel"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2, ease: SMOOTH_EASE }}
              className={`px-4 sm:px-5 py-2.5 border-b ${theme.border} bg-sky-950/45 text-xs text-sky-100 flex items-start gap-2.5 overflow-hidden`}
            >
              <Info size={15} className="text-sky-300 shrink-0 mt-0.5" />
              <p className="leading-relaxed">{currentStageBase.tipText}</p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main 2-Column Responsive Playable Stage */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
          {/* LEFT 7 COLS: Hands-On Interactive Stage */}
          <div className="lg:col-span-7 p-4 sm:p-6 border-b lg:border-b-0 lg:border-r border-white/10 flex flex-col justify-between gap-4 relative overflow-hidden">
            {/* Crossfading Ken-Burns Stage Backdrop */}
            <AnimatePresence mode="wait">
              <motion.div
                key={`bg_${backdropUrl}_${session.stageIndex}`}
                initial={{ opacity: 0, scale: 1.08 }}
                animate={{ opacity: 0.24, scale: 1.02 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.55, ease: SMOOTH_EASE }}
                className="absolute inset-0 bg-cover bg-center pointer-events-none"
                style={{ backgroundImage: `url(${backdropUrl})` }}
              />
            </AnimatePresence>
            <div className="absolute inset-0 bg-gradient-to-b from-[#090d16]/72 via-[#090d16]/78 to-[#090d16]/96 pointer-events-none" />

            {/* Subtle Ambient Drifting Embers */}
            <div className="absolute inset-0 pointer-events-none overflow-hidden opacity-45">
              {[18, 48, 76].map((leftPct, i) => (
                <motion.span
                  key={leftPct}
                  initial={{ y: 240, opacity: 0 }}
                  animate={{ y: -40, opacity: [0, 0.7, 0] }}
                  transition={{
                    duration: 5.5 + i * 1.4,
                    repeat: Infinity,
                    delay: i * 1.6,
                    ease: 'linear',
                  }}
                  style={{ left: `${leftPct}%` }}
                  className="absolute bottom-0 w-1 h-1 rounded-full bg-amber-300/70"
                />
              ))}
            </div>

            {/* Stage 5 Bat-Signal Volumetric Searchlight Sweep */}
            <AnimatePresence>
              {session.stageIndex === 4 && session.signalIgnited && (
                <>
                  <motion.div
                    initial={{ opacity: 0, scale: 0.5 }}
                    animate={{ opacity: signalPulseActive ? 0.65 : 0.3, scale: 1.15 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.55, ease: SMOOTH_EASE }}
                    className="absolute -top-16 left-1/2 -translate-x-1/2 w-96 h-96 rounded-full bg-[#f59e0b]/25 blur-3xl pointer-events-none"
                  />
                  <motion.div
                    initial={{ opacity: 0, rotate: -26, scaleY: 0.4 }}
                    animate={{ opacity: [0, 0.4, 0.22], rotate: [-24, 10, 0], scaleY: 1 }}
                    transition={{ duration: 0.9, ease: SMOOTH_EASE }}
                    className="absolute -top-12 left-1/2 -translate-x-1/2 w-48 h-[120%] origin-bottom bg-gradient-to-t from-[#f59e0b]/25 via-[#f59e0b]/10 to-transparent blur-xl pointer-events-none"
                  />
                </>
              )}
            </AnimatePresence>

            <AnimatePresence mode="wait" custom={slideDirection}>
              <motion.div
                key={stageMeta.key}
                custom={slideDirection}
                variants={stageSlideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                className="relative z-10 flex flex-col gap-4 h-full"
              >
                {/* Stage Headline */}
                <div>
                  <h2
                    data-testid="intro-slide-title"
                    className="text-xl sm:text-2xl font-serif font-bold text-slate-50 tracking-tight leading-snug"
                  >
                    {currentStageBase.title}
                  </h2>
                </div>

                {/* STAGE 1: HYBRID SWIPE CARD */}
                {session.stageIndex === 0 && (
                  <div className="space-y-3.5" data-testid="intro-stage-discovery">
                    <motion.div
                      drag="x"
                      dragConstraints={{ left: 0, right: 0 }}
                      dragElastic={0.34}
                      style={{ x: cardDragX, rotate: cardDragRotate }}
                      onDragEnd={handleCardDragEnd}
                      animate={{ x: cardCommitNudge }}
                      transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                      whileHover={{ y: -2 }}
                      className={`relative rounded-2xl border ${theme.accentBorder} overflow-hidden shadow-[0_14px_40px_rgba(0,0,0,0.6)] cursor-grab active:cursor-grabbing select-none`}
                    >
                      <div
                        className="h-48 sm:h-56 w-full bg-cover bg-center relative flex items-end justify-center overflow-hidden"
                        style={{ backgroundImage: `url(${backdropUrl})` }}
                      >
                        <div className="absolute inset-0 bg-gradient-to-t from-[#090d16] via-[#090d16]/35 to-transparent" />

                        {/* Live Drag Direction Stamps */}
                        {rightChoice && (
                          <motion.div
                            style={{ opacity: rightStampOpacity }}
                            className="absolute top-12 left-4 z-30 px-2.5 py-1 rounded-lg border-2 border-[#f59e0b] bg-[#090d16]/90 text-[11px] font-mono font-bold text-[#f59e0b] uppercase -rotate-6 pointer-events-none"
                          >
                            → {rightChoice.label}
                          </motion.div>
                        )}
                        {leftChoice && (
                          <motion.div
                            style={{ opacity: leftStampOpacity }}
                            className="absolute top-12 right-4 z-30 px-2.5 py-1 rounded-lg border-2 border-sky-400 bg-[#090d16]/90 text-[11px] font-mono font-bold text-sky-300 uppercase rotate-6 pointer-events-none"
                          >
                            ← {leftChoice.label}
                          </motion.div>
                        )}

                        <motion.img
                          src={assetService.getAvatarUrl(
                            config.stages.discoveryCard.cardPortrait,
                            config.stages.discoveryCard.cardName
                          )}
                          alt={config.stages.discoveryCard.cardName}
                          animate={{ y: [0, -4, 0] }}
                          transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
                          className="relative z-10 h-40 sm:h-48 object-contain drop-shadow-[0_12px_28px_rgba(0,0,0,0.9)] pointer-events-none"
                        />
                        <div className="absolute top-3 left-3 z-20 px-2.5 py-1 rounded-lg bg-[#090d16]/85 border border-white/15 text-[11px] font-serif font-semibold text-slate-100">
                          {config.stages.discoveryCard.cardName}
                        </div>
                        <div className="absolute top-3 right-3 z-20 px-2 py-0.5 rounded-md bg-[#090d16]/80 border border-white/10 text-[10px] font-mono text-slate-300">
                          DRAG OR CLICK
                        </div>
                      </div>

                      <div className={`p-3.5 sm:p-4 ${theme.panelBg} border-t ${theme.border}`}>
                        <p
                          data-testid="intro-card-dialogue"
                          className="font-mono text-xs sm:text-[13px] text-sky-200 leading-relaxed min-h-[3.2rem]"
                        >
                          {config.stages.discoveryCard.cardDialogue.slice(0, typewriterChars)}
                          {typewriterChars < config.stages.discoveryCard.cardDialogue.length && (
                            <span className="inline-block w-1.5 h-3.5 bg-sky-300 ml-0.5 animate-pulse align-middle" />
                          )}
                        </p>
                      </div>
                    </motion.div>

                    {/* Directional Choices */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {config.stages.discoveryCard.choices.map((choice, idx) => {
                        const isChosen = session.chosenCardOptionId === choice.id;
                        return (
                          <motion.button
                            key={choice.id}
                            type="button"
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.06 + idx * 0.05, duration: 0.22 }}
                            whileHover={{ y: -1, scale: 1.01 }}
                            whileTap={{ scale: 0.98 }}
                            data-testid={`intro-discovery-choice-${choice.direction.toLowerCase()}`}
                            onClick={() => handleSelectDiscoveryChoice(choice)}
                            className={`min-h-[46px] text-left px-3.5 py-2.5 rounded-xl border transition-colors cursor-pointer flex items-center gap-2.5 ${
                              isChosen
                                ? 'bg-[#f59e0b]/18 border-[#f59e0b] text-white shadow-[0_0_20px_rgba(245,158,11,0.18)]'
                                : `${theme.subPanelBg} hover:bg-white/10 ${theme.border} text-slate-200`
                            }`}
                          >
                            <span
                              className={`w-7 h-7 rounded-lg flex items-center justify-center font-mono text-sm font-bold shrink-0 transition-colors ${
                                isChosen
                                  ? 'bg-[#f59e0b] text-slate-950'
                                  : 'bg-[#090d16] text-slate-300 border border-white/10'
                              }`}
                            >
                              {getDirectionArrow(choice.direction)}
                            </span>
                            <span className="text-xs font-semibold leading-snug">{choice.label}</span>
                          </motion.button>
                        );
                      })}
                    </div>

                    {/* Guide Hologram Response with Materialization Wipe */}
                    <AnimatePresence mode="wait">
                      {chosenDiscoveryChoice && (
                        <motion.div
                          key={chosenDiscoveryChoice.id}
                          data-testid="intro-discovery-response"
                          initial={{ opacity: 0, y: 10, scaleY: 0.92 }}
                          animate={{ opacity: 1, y: 0, scaleY: 1 }}
                          exit={{ opacity: 0, y: -6 }}
                          transition={{ duration: 0.28, ease: SMOOTH_EASE }}
                          className="relative overflow-hidden rounded-xl p-3.5 bg-sky-950/40 border border-sky-400/45 space-y-1 shadow-[0_0_24px_rgba(56,189,248,0.14)]"
                        >
                          <motion.div
                            initial={{ x: '-100%' }}
                            animate={{ x: '200%' }}
                            transition={{ duration: 0.65, ease: 'easeOut' }}
                            className="absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-sky-300/20 to-transparent pointer-events-none"
                          />
                          <div className="flex items-center justify-between gap-2 relative z-10">
                            <span className="text-[11px] font-mono uppercase tracking-wider text-sky-300 font-semibold">
                              {chosenDiscoveryChoice.responseSpeaker} · {chosenDiscoveryChoice.responseTitle}
                            </span>
                            <motion.span
                              initial={{ scale: 0.8, opacity: 0 }}
                              animate={{ scale: 1, opacity: 1 }}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-300"
                            >
                              <CheckCircle2 size={13} />
                              <span>Signal Linked</span>
                            </motion.span>
                          </div>
                          <p className="text-xs text-slate-200 leading-relaxed relative z-10">
                            {chosenDiscoveryChoice.responseText}
                          </p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )}

                {/* STAGE 2: D20 SKILL CHECK + RELIC #1 (COWL) */}
                {session.stageIndex === 1 && (
                  <div className="space-y-4" data-testid="intro-stage-skillcheck">
                    <div className={`rounded-2xl p-4 ${theme.subPanelBg} border ${theme.border} space-y-3.5`}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                            Live Skill Check
                          </div>
                          <div className="text-sm font-serif font-semibold text-slate-100">
                            {config.stages.skillCheckGear.checkTitle}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 font-mono text-xs tabular-nums">
                          <span className="px-2.5 py-1 rounded-lg bg-[#090d16] border border-white/10 text-sky-300">
                            {config.stages.skillCheckGear.attribute.toUpperCase()}{' '}
                            {Math.floor(((effectiveStats[config.stages.skillCheckGear.attribute] ?? 12) - 10) / 2) >= 0
                              ? `+${Math.floor(((effectiveStats[config.stages.skillCheckGear.attribute] ?? 12) - 10) / 2)}`
                              : Math.floor(((effectiveStats[config.stages.skillCheckGear.attribute] ?? 12) - 10) / 2)}
                          </span>
                          <span className="px-2.5 py-1 rounded-lg bg-[#090d16] border border-amber-400/35 text-amber-300 font-bold">
                            DC {config.stages.skillCheckGear.dc}
                          </span>
                        </div>
                      </div>

                      {/* Dice Readout & Animated Tumbler */}
                      <div className="flex flex-col sm:flex-row items-center gap-4 bg-[#090d16]/85 border border-white/10 rounded-xl p-4 relative overflow-hidden">
                        <div className="relative shrink-0">
                          {session.skillCheckResult && (
                            <motion.div
                              initial={{ scale: 0.75, opacity: 0.85 }}
                              animate={{ scale: 1.55, opacity: 0 }}
                              transition={{ duration: 0.6, ease: 'easeOut' }}
                              className={`absolute inset-0 rounded-2xl border-2 pointer-events-none ${
                                session.skillCheckResult.passed ? 'border-emerald-400' : 'border-amber-400'
                              }`}
                            />
                          )}
                          <motion.div
                            data-testid="intro-d20-readout"
                            animate={
                              isRollingDice
                                ? { rotate: [0, 95, 210, 360], scale: [1, 1.12, 0.94, 1.08, 1] }
                                : session.skillCheckResult
                                  ? { rotate: 0, scale: [1.18, 0.96, 1] }
                                  : { rotate: 0, scale: 1 }
                            }
                            transition={
                              isRollingDice
                                ? { duration: 0.36, repeat: Infinity, ease: 'linear' }
                                : { duration: 0.36, ease: SMOOTH_EASE }
                            }
                            className={`w-16 h-16 rounded-2xl border-2 flex flex-col items-center justify-center font-mono tabular-nums shadow-lg ${
                              session.skillCheckResult
                                ? session.skillCheckResult.passed
                                  ? 'bg-emerald-500/18 border-emerald-400 text-emerald-200 shadow-emerald-500/20'
                                  : 'bg-amber-500/18 border-amber-400 text-amber-200 shadow-amber-500/20'
                                : 'bg-[#141c2e] border-[#f59e0b]/55 text-[#f59e0b]'
                            }`}
                          >
                            <span className="text-[9px] uppercase tracking-widest opacity-80">D20</span>
                            <span className="text-2xl font-bold leading-none">
                              {session.skillCheckResult
                                ? session.skillCheckResult.roll
                                : isRollingDice
                                  ? rollingDisplayNumber
                                  : '20'}
                            </span>
                          </motion.div>
                        </div>

                        <div className="flex-1 min-w-0 text-center sm:text-left space-y-1.5">
                          {!session.skillCheckResult ? (
                            <>
                              <p className="text-xs text-slate-300 leading-relaxed">
                                Roll the D20 to calibrate the vault optics and release the biometric seal.
                              </p>
                              <motion.button
                                type="button"
                                whileHover={{ scale: 1.02 }}
                                whileTap={{ scale: 0.97 }}
                                data-testid="intro-roll-d20-btn"
                                disabled={isRollingDice}
                                onClick={handleRunSkillCheck}
                                className={`min-h-[44px] px-4 py-2 rounded-xl ${theme.accentBg} ${theme.accentBgHover} text-slate-950 font-semibold text-xs inline-flex items-center gap-2 transition-colors cursor-pointer shadow-md`}
                              >
                                <Dices size={15} className={isRollingDice ? 'animate-spin' : ''} />
                                <span>{isRollingDice ? 'Rolling D20...' : 'Roll D20 Check'}</span>
                              </motion.button>
                            </>
                          ) : (
                            <motion.div
                              data-testid="intro-d20-outcome"
                              initial={{ opacity: 0, y: 6 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ duration: 0.25 }}
                              className="space-y-1"
                            >
                              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                                <span
                                  className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase border ${
                                    session.skillCheckResult.passed
                                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/40'
                                      : 'bg-amber-500/15 text-amber-300 border-amber-400/40'
                                  }`}
                                >
                                  {session.skillCheckResult.passed
                                    ? config.stages.skillCheckGear.successHeadline
                                    : config.stages.skillCheckGear.overrideHeadline}
                                </span>
                                <span className="font-mono text-xs text-slate-300 tabular-nums">
                                  Roll {session.skillCheckResult.roll}
                                  {session.skillCheckResult.modifier >= 0
                                    ? ` + ${session.skillCheckResult.modifier}`
                                    : ` - ${Math.abs(session.skillCheckResult.modifier)}`}{' '}
                                  = <strong className="text-white">{session.skillCheckResult.total}</strong> vs DC{' '}
                                  {session.skillCheckResult.dc}
                                </span>
                              </div>
                              <p className="text-xs text-slate-200 leading-relaxed">
                                {session.skillCheckResult.passed
                                  ? config.stages.skillCheckGear.successText
                                  : config.stages.skillCheckGear.overrideText}
                              </p>
                            </motion.div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Relic #1 Claim Card (Cowl) with Unlock Sheen */}
                    <motion.div
                      animate={
                        stage2GearClaimed
                          ? { scale: [1, 1.02, 1] }
                          : session.skillCheckResult
                            ? { y: [3, 0], opacity: 1 }
                            : { opacity: 0.65 }
                      }
                      transition={{ duration: 0.3 }}
                      className={`relative overflow-hidden rounded-2xl p-4 border transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        stage2GearClaimed
                          ? 'bg-emerald-950/35 border-emerald-500/50 shadow-[0_0_24px_rgba(16,185,129,0.16)]'
                          : session.skillCheckResult
                            ? `${theme.subPanelBg} ${theme.accentBorder}`
                            : `${theme.panelBg} ${theme.border}`
                      }`}
                    >
                      {recentClaimedRelicId === config.stages.skillCheckGear.gear.itemId && (
                        <motion.div
                          initial={{ x: '-100%' }}
                          animate={{ x: '220%' }}
                          transition={{ duration: 0.7, ease: 'easeOut' }}
                          className="absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-amber-300/25 to-transparent pointer-events-none"
                        />
                      )}
                      <div className="flex items-center gap-3 min-w-0 relative z-10">
                        <div className="w-11 h-11 rounded-xl bg-[#090d16] border border-[#f59e0b]/45 flex items-center justify-center text-[#f59e0b] shrink-0">
                          {renderGearIcon(config.stages.skillCheckGear.gear.iconKey, 20)}
                        </div>
                        <div className="min-w-0">
                          <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                            Relic #1 · {config.stages.skillCheckGear.gear.slot.toUpperCase()} SLOT
                          </div>
                          <div className="text-sm font-serif font-semibold text-white truncate">
                            {config.stages.skillCheckGear.gear.displayName}
                          </div>
                          <div className="text-xs text-slate-300 font-mono">
                            {config.stages.skillCheckGear.gear.subtitle}
                          </div>
                        </div>
                      </div>

                      <motion.button
                        type="button"
                        whileHover={session.skillCheckResult && !stage2GearClaimed ? { scale: 1.03 } : undefined}
                        whileTap={session.skillCheckResult && !stage2GearClaimed ? { scale: 0.96 } : undefined}
                        data-testid="intro-claim-gear-1-btn"
                        disabled={!session.skillCheckResult || stage2GearClaimed}
                        onClick={() => handleClaimRelic(config.stages.skillCheckGear.gear)}
                        className={`relative z-10 min-h-[44px] px-4 py-2 rounded-xl font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                          stage2GearClaimed
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/45 cursor-default'
                            : session.skillCheckResult
                              ? `${theme.accentBg} ${theme.accentBgHover} text-slate-950 cursor-pointer shadow-md`
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        <CheckCircle2 size={14} />
                        <span>
                          {stage2GearClaimed
                            ? 'Equipped · Head'
                            : config.stages.skillCheckGear.gear.claimButtonLabel}
                        </span>
                      </motion.button>
                    </motion.div>
                  </div>
                )}

                {/* STAGE 3: HERO HUD SPOTLIGHT + RELIC #2 (UTILITY BELT + GADGETS) */}
                {session.stageIndex === 2 && (
                  <div className="space-y-4" data-testid="intro-stage-hud">
                    <div className={`rounded-2xl p-4 ${theme.subPanelBg} border ${theme.border} space-y-3`}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono uppercase tracking-wider text-sky-300 font-semibold">
                          Live Cowl Telemetry · {effectiveStats.name}
                        </span>
                        <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                          LV.{effectiveStats.level} · {effectiveStats.gold ?? 120} CR
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 font-mono tabular-nums">
                        {[
                          {
                            key: 'hp',
                            label: 'Health (HP)',
                            value: `${Math.round(effectiveStats.hp)}/${Math.round(effectiveStats.maxHp)}`,
                            border: 'border-rose-500/35',
                            labelColor: 'text-rose-300',
                            valueColor: 'text-white',
                            delta: null,
                          },
                          {
                            key: 'mp',
                            label: 'Energy (MP)',
                            value: `${Math.round(effectiveStats.mana)}/${Math.round(effectiveStats.maxMana)}`,
                            border: 'border-sky-500/35',
                            labelColor: 'text-sky-300',
                            valueColor: 'text-white',
                            delta: stage3GearClaimed ? '+10 MP' : null,
                          },
                          {
                            key: 'sta',
                            label: 'Stamina (STA)',
                            value: `${Math.round(effectiveStats.stamina)}/${Math.round(effectiveStats.maxStamina)}`,
                            border: 'border-emerald-500/35',
                            labelColor: 'text-emerald-300',
                            valueColor: 'text-white',
                            delta: stage3GearClaimed ? '+10 STA' : null,
                          },
                          {
                            key: 'ac',
                            label: 'Armor (AC)',
                            value: `AC ${Math.round(effectiveStats.ac)}`,
                            border: 'border-amber-500/40',
                            labelColor: 'text-amber-300',
                            valueColor: 'text-amber-300',
                            delta: null,
                            testId: 'intro-hud-ac',
                          },
                        ].map((stat, idx) => (
                          <motion.div
                            key={`${stat.key}_${hudFlashTick}`}
                            initial={hudFlashTick > 0 ? { scale: 1.07 } : { opacity: 0, y: 6 }}
                            animate={{ scale: 1, opacity: 1, y: 0 }}
                            transition={{ delay: hudFlashTick > 0 ? 0 : idx * 0.05, type: 'spring', stiffness: 320, damping: 22 }}
                            className={`relative p-2.5 rounded-xl bg-[#090d16] border ${stat.border}`}
                          >
                            <div className={`text-[10px] ${stat.labelColor} uppercase`}>{stat.label}</div>
                            <div data-testid={stat.testId} className={`text-base font-bold ${stat.valueColor}`}>
                              {stat.value}
                            </div>
                            {stat.delta && (
                              <motion.span
                                initial={{ opacity: 0, y: 6 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="absolute -top-2 right-2 px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/50 text-[9px] font-bold text-emerald-300"
                              >
                                {stat.delta}
                              </motion.span>
                            )}
                          </motion.div>
                        ))}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {config.stages.hudAndGear.hudCallouts.map((c, idx) => (
                          <motion.div
                            key={c.label}
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.1 + idx * 0.06 }}
                            className="p-2.5 rounded-xl bg-[#090d16]/75 border border-white/10"
                          >
                            <div className="text-[11px] font-semibold text-amber-300">{c.label}</div>
                            <div className="text-xs text-slate-300 leading-relaxed mt-0.5">{c.detail}</div>
                          </motion.div>
                        ))}
                      </div>
                    </div>

                    {/* Relic #2 Claim Card (Utility Belt + Gadgets) */}
                    <motion.div
                      animate={stage3GearClaimed ? { scale: [1, 1.02, 1] } : undefined}
                      transition={{ duration: 0.28 }}
                      className={`relative overflow-hidden rounded-2xl p-4 border space-y-3 ${
                        stage3GearClaimed
                          ? 'bg-emerald-950/35 border-emerald-500/50 shadow-[0_0_24px_rgba(16,185,129,0.16)]'
                          : `${theme.subPanelBg} ${theme.accentBorder}`
                      }`}
                    >
                      {recentClaimedRelicId === config.stages.hudAndGear.gear.itemId && (
                        <motion.div
                          initial={{ x: '-100%' }}
                          animate={{ x: '220%' }}
                          transition={{ duration: 0.7, ease: 'easeOut' }}
                          className="absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-amber-300/25 to-transparent pointer-events-none"
                        />
                      )}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 relative z-10">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-11 h-11 rounded-xl bg-[#090d16] border border-[#f59e0b]/45 flex items-center justify-center text-[#f59e0b] shrink-0">
                            {renderGearIcon(config.stages.hudAndGear.gear.iconKey, 20)}
                          </div>
                          <div className="min-w-0">
                            <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                              Relic #2 · {config.stages.hudAndGear.gear.slot.toUpperCase()} SLOT
                            </div>
                            <div className="text-sm font-serif font-semibold text-white truncate">
                              {config.stages.hudAndGear.gear.displayName}
                            </div>
                            <div className="text-xs text-slate-300 font-mono">
                              {config.stages.hudAndGear.gear.subtitle}
                            </div>
                          </div>
                        </div>

                        <motion.button
                          type="button"
                          whileHover={!stage3GearClaimed ? { scale: 1.03 } : undefined}
                          whileTap={!stage3GearClaimed ? { scale: 0.96 } : undefined}
                          data-testid="intro-claim-gear-2-btn"
                          disabled={stage3GearClaimed}
                          onClick={() =>
                            handleClaimRelic(
                              config.stages.hudAndGear.gear,
                              config.stages.hudAndGear.bonusConsumables
                            )
                          }
                          className={`min-h-[44px] px-4 py-2 rounded-xl font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                            stage3GearClaimed
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/45 cursor-default'
                              : `${theme.accentBg} ${theme.accentBgHover} text-slate-950 cursor-pointer shadow-md`
                          }`}
                        >
                          <CheckCircle2 size={14} />
                          <span>
                            {stage3GearClaimed
                              ? 'Belt & Gadgets Equipped'
                              : config.stages.hudAndGear.gear.claimButtonLabel}
                          </span>
                        </motion.button>
                      </div>

                      {config.stages.hudAndGear.bonusConsumables.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10 text-[11px] font-mono text-slate-300 relative z-10">
                          <span className="text-slate-400 uppercase text-[10px]">Includes:</span>
                          {config.stages.hudAndGear.bonusConsumables.map((item, idx) => (
                            <motion.span
                              key={item.itemId}
                              initial={{ opacity: 0, scale: 0.9 }}
                              animate={{ opacity: 1, scale: 1 }}
                              transition={{ delay: 0.08 + idx * 0.06 }}
                              className={`px-2 py-0.5 rounded-md border transition-colors ${
                                stage3GearClaimed
                                  ? 'bg-emerald-950/50 border-emerald-400/40 text-emerald-200'
                                  : 'bg-[#090d16] border-white/10 text-sky-200'
                              }`}
                            >
                              {item.displayName}
                            </motion.span>
                          ))}
                        </div>
                      )}
                    </motion.div>
                  </div>
                )}

                {/* STAGE 4: RELIC #3 (BATSUIT) + LIVE COMBAT DRILL */}
                {session.stageIndex === 3 && (
                  <div className="space-y-3.5" data-testid="intro-stage-drill">
                    {/* Relic #3 Claim Card (Batsuit) */}
                    <motion.div
                      animate={stage4GearClaimed ? { scale: [1, 1.02, 1] } : undefined}
                      transition={{ duration: 0.28 }}
                      className={`relative overflow-hidden rounded-2xl p-3.5 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        stage4GearClaimed
                          ? 'bg-emerald-950/35 border-emerald-500/50 shadow-[0_0_24px_rgba(16,185,129,0.16)]'
                          : `${theme.subPanelBg} ${theme.accentBorder}`
                      }`}
                    >
                      {recentClaimedRelicId === config.stages.suitAndCombatDrill.gear.itemId && (
                        <motion.div
                          initial={{ x: '-100%' }}
                          animate={{ x: '220%' }}
                          transition={{ duration: 0.7, ease: 'easeOut' }}
                          className="absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-amber-300/25 to-transparent pointer-events-none"
                        />
                      )}
                      <div className="flex items-center gap-3 min-w-0 relative z-10">
                        <div className="w-11 h-11 rounded-xl bg-[#090d16] border border-[#f59e0b]/45 flex items-center justify-center text-[#f59e0b] shrink-0">
                          {renderGearIcon(config.stages.suitAndCombatDrill.gear.iconKey, 20)}
                        </div>
                        <div className="min-w-0">
                          <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                            Relic #3 · {config.stages.suitAndCombatDrill.gear.slot.toUpperCase()} SLOT
                          </div>
                          <div className="text-sm font-serif font-semibold text-white truncate">
                            {config.stages.suitAndCombatDrill.gear.displayName}
                          </div>
                          <div className="text-xs text-slate-300 font-mono">
                            {config.stages.suitAndCombatDrill.gear.subtitle}
                          </div>
                        </div>
                      </div>

                      <motion.button
                        type="button"
                        whileHover={!stage4GearClaimed ? { scale: 1.03 } : undefined}
                        whileTap={!stage4GearClaimed ? { scale: 0.96 } : undefined}
                        data-testid="intro-claim-gear-3-btn"
                        disabled={stage4GearClaimed}
                        onClick={() => handleClaimRelic(config.stages.suitAndCombatDrill.gear)}
                        className={`relative z-10 min-h-[44px] px-4 py-2 rounded-xl font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                          stage4GearClaimed
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/45 cursor-default'
                            : `${theme.accentBg} ${theme.accentBgHover} text-slate-950 cursor-pointer shadow-md`
                        }`}
                      >
                        <Shield size={14} />
                        <span>
                          {stage4GearClaimed
                            ? 'Batsuit Equipped'
                            : config.stages.suitAndCombatDrill.gear.claimButtonLabel}
                        </span>
                      </motion.button>
                    </motion.div>

                    {/* Holographic Combat Drill Arena with Impact Shake & Floating Damage */}
                    <motion.div
                      animate={
                        stage4GearClaimed
                          ? { opacity: 1, scale: 1 }
                          : { opacity: 0.58, scale: 0.99 }
                      }
                      transition={{ duration: 0.25 }}
                      className={`rounded-2xl p-4 ${theme.subPanelBg} border ${
                        stage4GearClaimed ? 'border-sky-400/45 shadow-[0_0_24px_rgba(56,189,248,0.12)]' : theme.border
                      } space-y-3 relative overflow-hidden`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <motion.div
                          key={`enemy_hit_${drillHitTick}`}
                          animate={
                            drillHitTick > 0
                              ? { x: [0, -10, 10, -6, 5, 0] }
                              : { x: 0 }
                          }
                          transition={{ duration: 0.3 }}
                          className="flex items-center gap-3 min-w-0 relative"
                        >
                          <div className="relative shrink-0">
                            <motion.img
                              src={assetService.getAvatarUrl(
                                config.stages.suitAndCombatDrill.drillEnemyPortrait,
                                config.stages.suitAndCombatDrill.drillEnemyName
                              )}
                              alt={config.stages.suitAndCombatDrill.drillEnemyName}
                              animate={
                                session.drillState.completed
                                  ? { opacity: 0.35, scale: 0.9, filter: 'grayscale(100%)' }
                                  : { opacity: 1, scale: 1 }
                              }
                              transition={{ duration: 0.35 }}
                              className="w-12 h-12 rounded-xl object-cover border border-sky-400/45 bg-[#090d16]"
                            />
                            <AnimatePresence>
                              {floatingHitDamage && (
                                <motion.span
                                  key={floatingHitDamage.id}
                                  initial={{ opacity: 1, y: 0, scale: 0.85 }}
                                  animate={{ opacity: 0, y: -28, scale: 1.18 }}
                                  exit={{ opacity: 0 }}
                                  transition={{ duration: 0.6, ease: 'easeOut' }}
                                  className="absolute -top-2 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-rose-500 text-white font-mono text-xs font-extrabold shadow-lg pointer-events-none whitespace-nowrap"
                                >
                                  -{floatingHitDamage.amount} DMG
                                </motion.span>
                              )}
                            </AnimatePresence>
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-serif font-semibold text-white truncate">
                              {config.stages.suitAndCombatDrill.drillEnemyName}
                            </div>
                            <div className="text-[11px] font-mono text-amber-300">
                              {session.drillState.completed
                                ? 'SIMULATION NEUTRALIZED'
                                : config.stages.suitAndCombatDrill.drillEnemyTelegraph}
                            </div>
                          </div>
                        </motion.div>

                        <div
                          data-testid="intro-drill-enemy-hp"
                          className="font-mono text-xs tabular-nums px-2.5 py-1 rounded-lg bg-[#090d16] border border-rose-500/35 text-rose-200 shrink-0"
                        >
                          HP {session.drillState.enemyHp}/{session.drillState.enemyMaxHp}
                        </div>
                      </div>

                      {/* Spring-Animated Enemy HP Bar */}
                      <div className="h-2.5 w-full rounded-full bg-[#090d16] overflow-hidden border border-white/10">
                        <motion.div
                          className="h-full bg-gradient-to-r from-rose-600 to-rose-400"
                          initial={false}
                          animate={{
                            width: `${Math.round(
                              (session.drillState.enemyHp / Math.max(1, session.drillState.enemyMaxHp)) *
                                100
                            )}%`,
                          }}
                          transition={{ type: 'spring', stiffness: 200, damping: 24 }}
                        />
                      </div>

                      {/* 3 Combat Maneuvers */}
                      {!session.drillState.completed ? (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          {config.stages.suitAndCombatDrill.moves.map((move) => (
                            <motion.button
                              key={move.id}
                              type="button"
                              whileHover={stage4GearClaimed ? { y: -2, scale: 1.02 } : undefined}
                              whileTap={stage4GearClaimed ? { scale: 0.96 } : undefined}
                              data-testid={`intro-drill-move-${move.kind}`}
                              disabled={!stage4GearClaimed}
                              onClick={() => handleExecuteDrillMove(move)}
                              className={`min-h-[54px] text-left p-2.5 rounded-xl border transition-colors ${
                                stage4GearClaimed
                                  ? 'bg-[#090d16] hover:bg-sky-950/55 border-white/15 hover:border-sky-400/60 cursor-pointer'
                                  : 'bg-[#090d16]/50 border-white/5 cursor-not-allowed'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1 text-xs font-semibold text-white">
                                <span className="truncate">{move.label}</span>
                                <Zap size={12} className="text-amber-300 shrink-0" />
                              </div>
                              <div className="text-[10px] font-mono text-sky-300 mt-0.5">
                                {move.resourceLabel}
                              </div>
                            </motion.button>
                          ))}
                        </div>
                      ) : (
                        <motion.div
                          data-testid="intro-drill-victory"
                          initial={{ opacity: 0, scale: 0.96, y: 6 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          transition={{ duration: 0.28, ease: SMOOTH_EASE }}
                          className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/45 text-xs text-emerald-100 flex items-start gap-2"
                        >
                          <CheckCircle2 size={15} className="text-emerald-300 shrink-0 mt-0.5" />
                          <span>{config.stages.suitAndCombatDrill.drillVictoryText}</span>
                        </motion.div>
                      )}

                      <AnimatePresence mode="wait">
                        {session.drillState.lastSummary && (
                          <motion.div
                            key={session.drillState.lastSummary}
                            data-testid="intro-drill-log"
                            initial={{ opacity: 0, x: -6 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.2 }}
                            className="text-[11px] font-mono text-slate-300 bg-[#090d16]/85 border border-white/10 rounded-lg px-3 py-2"
                          >
                            {session.drillState.lastSummary}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.div>
                  </div>
                )}

                {/* STAGE 5: IGNITE THE BAT-SIGNAL & CITY CHAOS */}
                {session.stageIndex === 4 && (
                  <div className="space-y-4" data-testid="intro-stage-signal">
                    <div
                      className={`relative overflow-hidden rounded-2xl p-5 border text-center space-y-3 transition-colors ${
                        session.signalIgnited
                          ? 'bg-amber-500/14 border-[#f59e0b]/70 shadow-[0_0_40px_rgba(245,158,11,0.22)]'
                          : `${theme.subPanelBg} ${theme.border}`
                      }`}
                    >
                      {/* Expanding Shockwave on Signal Ignition */}
                      {session.signalIgnited && (
                        <motion.div
                          initial={{ scale: 0.4, opacity: 0.9 }}
                          animate={{ scale: 2.6, opacity: 0 }}
                          transition={{ duration: 0.85, ease: 'easeOut' }}
                          className="absolute top-12 left-1/2 -translate-x-1/2 w-24 h-24 rounded-full border-2 border-[#f59e0b] pointer-events-none"
                        />
                      )}

                      <div className="relative w-14 h-14 mx-auto">
                        {!session.signalIgnited && (
                          <motion.div
                            animate={{ scale: [1, 1.32, 1], opacity: [0.55, 0, 0.55] }}
                            transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                            className="absolute inset-0 rounded-full border-2 border-[#f59e0b]/60 pointer-events-none"
                          />
                        )}
                        <motion.div
                          animate={session.signalIgnited ? { scale: [1, 1.16, 1] } : undefined}
                          transition={{ duration: 0.4 }}
                          className={`relative z-10 w-14 h-14 rounded-full bg-[#090d16] border-2 flex items-center justify-center ${
                            session.signalIgnited
                              ? 'border-[#f59e0b] text-[#f59e0b] shadow-[0_0_28px_rgba(245,158,11,0.55)]'
                              : 'border-[#f59e0b]/60 text-[#f59e0b]'
                          }`}
                        >
                          {session.signalIgnited ? <Flame size={26} /> : <Radio size={26} />}
                        </motion.div>
                      </div>

                      {!session.signalIgnited ? (
                        <>
                          <p className="text-xs text-slate-300 max-w-md mx-auto leading-relaxed">
                            The rooftop relay switch is armed. Throw the breaker to flood the clouds and announce your arrival to every ally and villain in the city.
                          </p>
                          <motion.button
                            type="button"
                            whileHover={{ scale: 1.03, y: -1 }}
                            whileTap={{ scale: 0.96 }}
                            data-testid="intro-ignite-signal-btn"
                            onClick={handleIgniteSignal}
                            className={`min-h-[48px] px-6 py-3 rounded-xl ${theme.accentBg} ${theme.accentBgHover} text-slate-950 font-serif font-bold text-sm tracking-wider uppercase inline-flex items-center gap-2 shadow-[0_10px_30px_rgba(245,158,11,0.35)] cursor-pointer`}
                          >
                            <Zap size={16} />
                            <span>{config.stages.signalClimax.signalButtonLabel}</span>
                          </motion.button>
                        </>
                      ) : (
                        <motion.div
                          data-testid="intro-signal-ignited-banner"
                          initial={{ opacity: 0, scale: 0.92, y: 6 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          transition={{ duration: 0.32, ease: SMOOTH_EASE }}
                          className="space-y-1 relative z-10"
                        >
                          <div className="text-sm sm:text-base font-serif font-bold text-[#f59e0b] tracking-wide">
                            {config.stages.signalClimax.signalIgnitedTitle}
                          </div>
                          <p className="text-xs text-slate-200 max-w-lg mx-auto leading-relaxed">
                            {config.stages.signalClimax.signalIgnitedSubtitle}
                          </p>
                        </motion.div>
                      )}
                    </div>

                    {/* Citywide Faction & District Chaos Feed */}
                    {session.signalIgnited && (
                      <div
                        data-testid="intro-signal-reactions"
                        className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
                      >
                        {config.stages.signalClimax.reactions.map((react, idx) => {
                          const toneStyle = getToneBadgeStyle(react.tone);
                          return (
                            <motion.div
                              key={react.id}
                              initial={{ opacity: 0, y: 12, scale: 0.97 }}
                              animate={{ opacity: 1, y: 0, scale: 1 }}
                              transition={{ delay: 0.12 + idx * 0.1, duration: 0.28, ease: SMOOTH_EASE }}
                              className={`p-3 rounded-xl bg-[#090d16]/92 border ${toneStyle.border} space-y-1`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-semibold text-white truncate flex items-center gap-1.5">
                                  <span className={`w-1.5 h-1.5 rounded-full ${toneStyle.dot} animate-pulse shrink-0`} />
                                  <span className="truncate">{react.factionName}</span>
                                </span>
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold border shrink-0 ${toneStyle.badge}`}
                                >
                                  {toneStyle.label}
                                </span>
                              </div>
                              <div className="text-[10px] font-mono text-slate-400">{react.district}</div>
                              <div className="text-xs font-semibold text-amber-200">{react.headline}</div>
                              <p className="text-[11px] text-slate-300 leading-relaxed">{react.detail}</p>
                            </motion.div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* STAGE 6: CAMPAIGN LAUNCH & SYSTEM OVERVIEW */}
                {session.stageIndex === 5 && (
                  <div className="space-y-4" data-testid="intro-stage-launch">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {allThreeRelics.map((relic, idx) => (
                        <motion.div
                          key={relic.itemId}
                          initial={{ opacity: 0, y: 10, scale: 0.96 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          transition={{ delay: 0.06 + idx * 0.09, duration: 0.28, ease: SMOOTH_EASE }}
                          className="p-3 rounded-xl bg-emerald-950/30 border border-emerald-500/40 flex items-center gap-2.5 shadow-[0_0_18px_rgba(16,185,129,0.1)]"
                        >
                          <div className="w-9 h-9 rounded-lg bg-[#090d16] border border-emerald-400/40 flex items-center justify-center text-emerald-300 shrink-0">
                            {renderGearIcon(relic.iconKey, 16)}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-white truncate">
                              {relic.displayName}
                            </div>
                            <div className="text-[10px] font-mono text-emerald-300 uppercase">
                              EQUIPPED · {relic.slot}
                            </div>
                          </div>
                        </motion.div>
                      ))}
                    </div>

                    <div className="space-y-2">
                      {config.stages.campaignLaunch.systemHighlights.map((item, idx) => (
                        <motion.div
                          key={item.label}
                          initial={{ opacity: 0, x: -8 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: 0.2 + idx * 0.08, duration: 0.24, ease: SMOOTH_EASE }}
                          className={`p-3 rounded-xl ${theme.subPanelBg} border ${theme.border} flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 sm:gap-4`}
                        >
                          <span className={`text-xs font-semibold ${theme.accentText} shrink-0`}>
                            {item.label}
                          </span>
                          <span className="text-xs text-slate-300 sm:text-right leading-relaxed">
                            {item.detail}
                          </span>
                        </motion.div>
                      ))}
                    </div>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>

          {/* RIGHT 5 COLS: Guide Speaker, Story Narrative & Step-by-Step Relic Tracker */}
          <div className={`lg:col-span-5 p-4 sm:p-6 ${theme.panelBg} flex flex-col justify-between gap-4`}>
            <AnimatePresence mode="wait">
              <motion.div
                key={`guide_${session.stageIndex}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: SMOOTH_EASE }}
                className="space-y-4"
              >
                {/* Guide Portrait & Hologram Header */}
                <div className={`p-3.5 rounded-2xl ${theme.subPanelBg} border ${theme.border} flex items-center gap-3.5`}>
                  <div className="relative w-14 h-14 rounded-xl overflow-hidden border border-sky-400/50 bg-[#090d16] shrink-0">
                    <img
                      src={guidePortraitUrl}
                      alt={currentStageBase.guideName}
                      className="w-full h-full object-cover"
                    />
                    {config.themeTone === 'NOIR_BATCAVE' && (
                      <>
                        <div
                          className="absolute inset-0 pointer-events-none opacity-25"
                          style={{
                            backgroundImage:
                              'repeating-linear-gradient(0deg, rgba(56,189,248,0.45) 0px, rgba(56,189,248,0.45) 1px, transparent 1px, transparent 4px)',
                          }}
                        />
                        <motion.div
                          animate={{ y: ['-100%', '200%'] }}
                          transition={{ duration: 3.2, repeat: Infinity, ease: 'linear' }}
                          className="absolute inset-x-0 h-4 bg-gradient-to-b from-transparent via-sky-300/30 to-transparent pointer-events-none"
                        />
                      </>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-sky-400 animate-pulse shrink-0" />
                      <div className={`text-xs font-mono uppercase tracking-wider font-semibold truncate ${theme.hologramAccent}`}>
                        {currentStageBase.guideName}
                      </div>
                    </div>
                    <div className="text-[11px] text-slate-400 truncate mt-0.5">
                      {currentStageBase.guideTitle}
                    </div>
                  </div>
                </div>

                {/* Story Beat Narrative */}
                <div className="space-y-2">
                  <div className="text-[10px] font-mono uppercase tracking-widest text-slate-400">
                    Story Briefing
                  </div>
                  <p
                    data-testid="intro-story-beat"
                    className="text-xs sm:text-[13px] text-slate-200 leading-relaxed"
                  >
                    {currentStageBase.storyBeat}
                  </p>
                </div>
              </motion.div>
            </AnimatePresence>

            {/* Persistent 3-Piece Gear Progression Tracker */}
            <div className={`p-3.5 rounded-2xl bg-[#090d16]/75 border ${theme.border} space-y-2.5`}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-mono uppercase tracking-widest text-slate-400">
                  Mantle Gear Loadout
                </span>
                <motion.span
                  key={`gear_count_${session.claimedGearIds.length}`}
                  initial={{ scale: 1.2 }}
                  animate={{ scale: 1 }}
                  data-testid="intro-gear-count"
                  className="text-[11px] font-mono tabular-nums text-amber-300 font-semibold"
                >
                  {session.claimedGearIds.length} / {allThreeRelics.length} Claimed
                </motion.span>
              </div>

              <div className="space-y-1.5">
                {allThreeRelics.map((relic, idx) => {
                  const claimed = session.claimedGearIds.includes(relic.itemId);
                  const isJustClaimed = recentClaimedRelicId === relic.itemId;
                  return (
                    <motion.div
                      key={relic.itemId}
                      data-testid={`intro-tracker-relic-${idx + 1}`}
                      animate={isJustClaimed ? { scale: [1, 1.04, 1] } : undefined}
                      transition={{ duration: 0.3 }}
                      className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-xs transition-colors ${
                        claimed
                          ? 'bg-emerald-950/35 border-emerald-500/45 text-emerald-100'
                          : 'bg-[#101726] border-white/10 text-slate-400'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={claimed ? 'text-emerald-300' : 'text-slate-500'}>
                          {renderGearIcon(relic.iconKey, 14)}
                        </span>
                        <span className="truncate font-medium">{relic.displayName}</span>
                      </div>
                      <motion.span
                        key={`${relic.itemId}_${claimed ? 'eq' : 'lk'}`}
                        initial={claimed ? { scale: 0.75, opacity: 0 } : false}
                        animate={{ scale: 1, opacity: 1 }}
                        className={`text-[10px] font-mono uppercase font-semibold shrink-0 flex items-center gap-1 ${
                          claimed ? 'text-emerald-300' : 'text-slate-500'
                        }`}
                      >
                        {claimed && <CheckCircle2 size={11} />}
                        <span>{claimed ? 'EQUIPPED' : `STAGE ${idx + 2}`}</span>
                      </motion.span>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Footer Controls */}
        <div
          className={`px-4 sm:px-5 py-3.5 border-t ${theme.border} ${theme.panelBg} flex items-center justify-between gap-3`}
        >
          <motion.button
            type="button"
            whileTap={!isFirst ? { scale: 0.96 } : undefined}
            data-testid="intro-prev-btn"
            onClick={handleBack}
            disabled={isFirst}
            className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
              isFirst
                ? 'bg-[#090d16]/50 border-white/5 text-slate-600 cursor-not-allowed'
                : `${theme.subPanelBg} hover:bg-white/10 ${theme.border} text-slate-200 cursor-pointer`
            }`}
          >
            <ArrowLeft size={14} />
            <span>Back</span>
          </motion.button>

          {/* 6-Stage Spring Progress Indicators */}
          <div className="flex items-center gap-1.5" aria-label="Prologue stages">
            {INTRO_STAGE_ORDER.map((meta) => {
              const isCurrent = meta.index === session.stageIndex;
              const isVisited = meta.index < session.stageIndex;
              return (
                <motion.div
                  key={meta.key}
                  aria-label={meta.mechanicBadge}
                  animate={{
                    width: isCurrent ? 28 : isVisited ? 12 : 10,
                    opacity: isCurrent ? 1 : isVisited ? 0.6 : 0.25,
                  }}
                  transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                  className={`h-2 rounded-sm ${
                    isCurrent || isVisited ? theme.progressBar : 'bg-white'
                  }`}
                />
              );
            })}
          </div>

          <motion.button
            type="button"
            whileHover={canAdvance ? { scale: 1.03, y: -1 } : undefined}
            whileTap={canAdvance ? { scale: 0.96 } : undefined}
            data-testid="intro-next-btn"
            disabled={!canAdvance}
            onClick={handleNext}
            className={`min-h-[40px] px-4 py-2 rounded-xl font-semibold text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
              canAdvance
                ? `${theme.accentBg} ${theme.accentBgHover} text-slate-950 cursor-pointer shadow-[0_6px_20px_rgba(245,158,11,0.28)]`
                : 'bg-slate-800 text-slate-500 border border-white/10 cursor-not-allowed'
            }`}
          >
            <span>
              {isLast
                ? config.stages.campaignLaunch.launchButtonLabel
                : canAdvance
                  ? 'Continue'
                  : 'Complete Action'}
            </span>
            <ArrowRight size={14} />
          </motion.button>
        </div>
      </motion.div>
    </div>
  );
};
