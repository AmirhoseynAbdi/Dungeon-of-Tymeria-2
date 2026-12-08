import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
  canAdvanceIntroStage,
  createInitialIntroSessionState,
  resolveIntroDrillTurn,
  resolveIntroSkillCheck,
} from '../services/introSequenceService';
import { assetService } from '../services/assetService';
import { audioService } from '../services/audioService';
import { modService } from '../services/modService';
import { ITEM_DEFINITIONS } from '../static/itemData';
import { CharacterCutoutImg } from './CharacterCutoutImg';
import { StatBar } from './StatBar';
import { D20Roller } from './D20Roller';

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

const stageCardVariants = {
  enter: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? 28 : -28,
    scale: 0.985,
  }),
  center: {
    opacity: 1,
    x: 0,
    scale: 1,
    transition: { duration: 0.26, ease: SMOOTH_EASE },
  },
  exit: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? -24 : 24,
    scale: 0.985,
    transition: { duration: 0.16, ease: SMOOTH_EASE },
  }),
};

function renderGearIcon(iconKey: IntroGearIconKey, size = 16) {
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

function getToneStyle(tone: IntroSignalReaction['tone']) {
  switch (tone) {
    case 'ALLY':
      return {
        dot: 'bg-[#59a976]',
        text: 'text-[#89c99f]',
        border: 'border-[#59a976]/35',
        label: 'ALLY',
      };
    case 'MYSTERY':
      return {
        dot: 'bg-[#6c9be8]',
        text: 'text-[#9cc0f4]',
        border: 'border-[#6c9be8]/35',
        label: 'SIGNAL',
      };
    case 'CHAOS':
      return {
        dot: 'bg-[#cf564e]',
        text: 'text-[#e8918b]',
        border: 'border-[#cf564e]/40',
        label: 'THREAT',
      };
    case 'ALERT':
    default:
      return {
        dot: 'bg-[#dfb563]',
        text: 'text-[#dfb563]',
        border: 'border-[#dfb563]/35',
        label: 'ALERT',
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
  const [isD20Open, setIsD20Open] = useState(false);
  const [typewriterChars, setTypewriterChars] = useState(0);
  const [cardCommitNudge, setCardCommitNudge] = useState(0);
  const [signalPulseActive, setSignalPulseActive] = useState(false);
  const [spotlightRect, setSpotlightRect] = useState<SpotlightRect | null>(null);
  const [sandboxStatDelta, setSandboxStatDelta] = useState({
    ac: 0,
    maxHp: 0,
    maxMana: 0,
    maxStamina: 0,
  });
  const [recentClaimedRelicId, setRecentClaimedRelicId] = useState<string | null>(null);
  const [drillHitTick, setDrillHitTick] = useState(0);
  const [floatingHitDamage, setFloatingHitDamage] = useState<{
    id: number;
    amount: number;
  } | null>(null);

  // Live drag physics matching CardTransition
  const cardDragX = useMotionValue(0);
  const cardDragRotate = useTransform(cardDragX, [-170, 0, 170], [-11, 0, 11]);
  const rightStampOpacity = useTransform(cardDragX, [24, 92], [0, 1]);
  const leftStampOpacity = useTransform(cardDragX, [-92, -24], [1, 0]);

  const itemRegistry = useMemo<Record<string, ItemDefinition>>(() => {
    try {
      return modService.getMergedItems(modService.loadMods());
    } catch {
      return ITEM_DEFINITIONS;
    }
  }, [isOpen]);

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
      setIsD20Open(false);
      setCardCommitNudge(0);
      setSignalPulseActive(false);
      setSandboxStatDelta({ ac: 0, maxHp: 0, maxMana: 0, maxStamina: 0 });
      setRecentClaimedRelicId(null);
      setDrillHitTick(0);
      setFloatingHitDamage(null);
      cardDragX.set(0);
    }
  }, [isOpen, config, cardDragX]);

  // Typewriter dialogue for Stage 1 Encounter Card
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
    }, 16);

    return () => window.clearInterval(interval);
  }, [isOpen, session.stageIndex, config.stages.discoveryCard.cardDialogue]);

  // Live HUD spotlight measurement (reveals real CharacterHeader HUD/Menu)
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
      width: Math.min(
        vw - Math.max(4, Math.round(matched.left - pad)) - 4,
        Math.round(matched.width + pad * 2)
      ),
      height: Math.min(
        vh - Math.max(4, Math.round(matched.top - pad)) - 4,
        Math.round(matched.height + pad * 2)
      ),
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
      hp: 38,
      maxHp: 38,
      mana: 34,
      maxMana: 34,
      stamina: 10,
      maxStamina: 10,
      concentration: 1,
      maxConcentration: 1,
      ac: 12,
      str: 11,
      dex: 10,
      con: 11,
      int: 11,
      wis: 10,
      cha: 9,
      xp: 0,
      maxXp: 250,
      level: 1,
      name: 'Wayfarer',
      class: 'Adventurer',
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
    [
      mode,
      session.claimedGearIds,
      session.claimedConsumables,
      config.stages.signalClimax.chronicleEntry,
    ]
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
      setSession((prev) => ({
        ...prev,
        stageIndex: Math.min(totalSteps - 1, prev.stageIndex + 1),
      }));
    }
  }, [canAdvance, isLast, onComplete, buildPayload, totalSteps]);

  const handleBack = useCallback(() => {
    if (isFirst) return;
    audioService.playUiSound('click');
    setSlideDirection(-1);
    setShowTip(false);
    setSession((prev) => ({ ...prev, stageIndex: Math.max(0, prev.stageIndex - 1) }));
  }, [isFirst]);

  // Stage 1: Encounter Card Choice
  const handleSelectDiscoveryChoice = useCallback((choice: IntroCardChoice) => {
    audioService.playUiSound('success');
    setCardCommitNudge(choice.direction === 'LEFT' ? -18 : choice.direction === 'RIGHT' ? 18 : 0);
    setSession((prev) => ({ ...prev, chosenCardOptionId: choice.id }));
    window.setTimeout(() => setCardCommitNudge(0), 240);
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

  // Stage 2: Launch the REAL tabletop D20Roller
  const handleLaunchSkillCheck = useCallback(() => {
    if (isD20Open || session.skillCheckResult) return;
    audioService.playUiSound('click');
    setIsD20Open(true);
  }, [isD20Open, session.skillCheckResult]);

  const handleD20Complete = useCallback(
    (roll: number) => {
      const attrKey = config.stages.skillCheckGear.attribute;
      const attrVal = effectiveStats[attrKey] ?? 10;
      const dc = config.stages.skillCheckGear.dc;
      const resolved = resolveIntroSkillCheck(roll, attrVal, dc);
      setIsD20Open(false);
      setSession((prev) => ({ ...prev, skillCheckResult: resolved }));
    },
    [config.stages.skillCheckGear, effectiveStats]
  );

  // Stages 2, 3, 4: Claim & Equip Relic onto Live Player
  const handleClaimRelic = useCallback(
    (gear: IntroGearGrant, bonusConsumables?: IntroConsumableGrant[]) => {
      if (session.claimedGearIds.includes(gear.itemId)) return;
      audioService.playUiSound('equip');
      setRecentClaimedRelicId(gear.itemId);

      if (mode === 'NEW_GAME' && onClaimGear) {
        onClaimGear(gear, bonusConsumables);
      } else {
        const itemDef = itemRegistry[gear.itemId] || ITEM_DEFINITIONS[gear.itemId];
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
      }, 1000);
    },
    [session.claimedGearIds, mode, onClaimGear, itemRegistry]
  );

  // Stage 4: Combat Drill Turn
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

  // Stage 5: Signal Climax Trigger
  const handleIgniteSignal = useCallback(() => {
    if (session.signalIgnited) return;
    audioService.playUiSound('success');
    setSignalPulseActive(true);
    setSession((prev) => ({ ...prev, signalIgnited: true }));
    window.setTimeout(() => setSignalPulseActive(false), 1200);
  }, [session.signalIgnited]);

  // Keyboard shortcuts (WASD + Arrows for Stage 1 card, Esc to skip when D20 isn't open)
  useEffect(() => {
    if (!isOpen || isD20Open) return;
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
          arrowleft: 'LEFT',
          d: 'RIGHT',
          arrowright: 'RIGHT',
          w: 'UP',
          arrowup: 'UP',
          s: 'DOWN',
          arrowdown: 'DOWN',
        };
        if (dirMap[k]) {
          const match = config.stages.discoveryCard.choices.find(
            (c) => c.direction === dirMap[k]
          );
          if (match) {
            e.preventDefault();
            handleSelectDiscoveryChoice(match);
          }
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isOpen,
    isD20Open,
    session.stageIndex,
    config.stages.discoveryCard.choices,
    handleSkip,
    handleSelectDiscoveryChoice,
  ]);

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

  const stage2GearClaimed = session.claimedGearIds.includes(
    config.stages.skillCheckGear.gear.itemId
  );
  const stage3GearClaimed = session.claimedGearIds.includes(config.stages.hudAndGear.gear.itemId);
  const stage4GearClaimed = session.claimedGearIds.includes(
    config.stages.suitAndCombatDrill.gear.itemId
  );

  const skillAttrKey = config.stages.skillCheckGear.attribute;
  const skillAttrMod = Math.floor(((effectiveStats[skillAttrKey] ?? 10) - 10) / 2);

  const guidePortraitUrl = assetService.getAvatarUrl(
    currentStageBase.guidePortrait || 'elder.png',
    currentStageBase.guideName
  );
  const stageCardPortraitUrl =
    session.stageIndex === 0
      ? assetService.getAvatarUrl(
          config.stages.discoveryCard.cardPortrait,
          config.stages.discoveryCard.cardName
        )
      : session.stageIndex === 3
        ? assetService.getAvatarUrl(
            config.stages.suitAndCombatDrill.drillEnemyPortrait,
            config.stages.suitAndCombatDrill.drillEnemyName
          )
        : guidePortraitUrl;

  const backdropUrl =
    currentStageBase.backdropUrl ||
    assetService.getBackgroundUrl('crossroads', config.packTitle);

  return (
    <>
      <div
        data-testid="intro-sequence-modal"
        data-intro-stage={stageMeta.key}
        data-intro-mode={mode}
        role="dialog"
        aria-modal="true"
        aria-label={`${config.packTitle} Interactive Prologue`}
        className="fixed inset-0 z-[120] flex flex-col justify-between p-3 sm:p-5 pointer-events-none select-none"
      >
        {/* Seamless Stage Scrim / Live HUD Cutout Spotlight (keeps live game & Hero HUD visible) */}
        {spotlightRect ? (
          <>
            <div
              className="fixed left-0 right-0 top-0 bg-[#0b0907]/62 pointer-events-auto transition-all duration-200"
              style={{ height: `${spotlightRect.top}px` }}
            />
            <div
              className="fixed left-0 right-0 bottom-0 bg-[#0b0907]/62 pointer-events-auto transition-all duration-200"
              style={{ top: `${spotlightRect.top + spotlightRect.height}px` }}
            />
            <div
              className="fixed left-0 bg-[#0b0907]/62 pointer-events-auto transition-all duration-200"
              style={{
                top: `${spotlightRect.top}px`,
                width: `${spotlightRect.left}px`,
                height: `${spotlightRect.height}px`,
              }}
            />
            <div
              className="fixed right-0 bg-[#0b0907]/62 pointer-events-auto transition-all duration-200"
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
              transition={{ duration: 0.25, ease: SMOOTH_EASE }}
              style={{
                boxShadow:
                  '0 0 0 1px rgba(223,181,99,0.55), 0 0 28px rgba(223,181,99,0.35)',
              }}
              className="fixed z-[121] rounded-2xl border-2 border-[#dfb563] pointer-events-none"
            >
              <div
                className={`absolute whitespace-nowrap px-2.5 py-0.5 rounded-md bg-[#18130f] border border-[#dfb563]/60 text-[10px] font-semibold text-[#dfb563] shadow-lg ${
                  spotlightRect.top < 36 ? '-bottom-7' : '-top-7'
                } ${spotlightRect.left > 480 ? 'right-0' : 'left-0'}`}
              >
                {currentStageBase.spotlightLabel}
              </div>
            </motion.div>
          </>
        ) : (
          <div className="fixed inset-0 bg-[#0b0907]/58 backdrop-blur-[2px] pointer-events-auto" />
        )}

        {/* TOP-CENTER FLOATING PROLOGUE RIBBON (Clears Top-Left Hero HUD & Top-Right Menu) */}
        <div className="relative z-[126] w-full max-w-2xl mx-auto mt-14 sm:mt-16 pointer-events-auto">
          <div className="bg-[#1b1612]/96 border border-[#e8ce9e]/20 rounded-xl shadow-[0_14px_38px_rgba(0,0,0,0.68)] overflow-hidden">
            <div className="h-1 w-full bg-[#e8ce9e]/10 overflow-hidden">
              <motion.div
                className="h-full bg-[#dfb563]"
                initial={false}
                animate={{ width: `${progressPct}%` }}
                transition={{ type: 'spring', stiffness: 220, damping: 28 }}
              />
            </div>

            <div className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Compass size={14} className="text-[#dfb563] shrink-0" />
                <span className="text-xs font-serif font-semibold text-[#f4ead5] truncate">
                  {currentStageBase.eyebrow}
                </span>
                <span className="hidden sm:inline text-[#70624f]">·</span>
                <span className="hidden sm:inline font-mono text-[11px] text-[#b6a68d] truncate">
                  {stageMeta.mechanicBadge}
                </span>
                {mode !== 'NEW_GAME' && (
                  <span
                    data-testid="intro-sandbox-badge"
                    className="px-1.5 py-0.5 rounded bg-[#241d17] border border-[#dfb563]/35 text-[10px] font-mono text-[#dfb563] uppercase shrink-0"
                  >
                    {mode === 'EDITOR_PREVIEW' ? 'Preview' : 'Replay'}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  data-testid="intro-tip-toggle-btn"
                  aria-expanded={showTip}
                  onClick={() => {
                    audioService.playUiSound('click');
                    setShowTip((v) => !v);
                  }}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium flex items-center gap-1 transition-colors cursor-pointer ${
                    showTip
                      ? 'bg-[#dfb563] text-[#120f0c] border-transparent font-semibold'
                      : 'bg-[#241d17] hover:bg-[#2f261e] border-[#e8ce9e]/16 text-[#ddd0b8]'
                  }`}
                >
                  <AlertCircle size={12} />
                  <span className="hidden sm:inline">How It Works</span>
                </button>

                <span
                  data-testid="intro-step-counter"
                  className="font-mono text-[11px] text-[#b6a68d] tabular-nums px-1.5"
                >
                  {session.stageIndex + 1} / {totalSteps}
                </span>

                <button
                  type="button"
                  data-testid="intro-skip-btn"
                  onClick={handleSkip}
                  className="px-2.5 py-1 rounded-lg bg-[#241d17] hover:bg-[#2f261e] border border-[#e8ce9e]/16 text-[11px] font-medium text-[#ddd0b8] hover:text-white flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Skip Intro</span>
                  <X size={12} />
                </button>
              </div>
            </div>

            <AnimatePresence initial={false}>
              {showTip && (
                <motion.div
                  data-testid="intro-tip-panel"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.18, ease: SMOOTH_EASE }}
                  className="px-3.5 py-2 border-t border-[#e8ce9e]/14 bg-[#14100d] text-xs text-[#ddd0b8] flex items-start gap-2 overflow-hidden"
                >
                  <Info size={14} className="text-[#dfb563] shrink-0 mt-0.5" />
                  <p className="leading-relaxed">{currentStageBase.tipText}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* CENTER STAGE: NATIVE MAIN-GAME ENCOUNTER CARD + COMPANION BRIEFING */}
        <div className="relative z-[125] flex-1 min-h-0 flex items-center justify-center py-3 overflow-y-auto pointer-events-auto">
          <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
            {/* LEFT / CENTER (7 COLS): MAIN-GAME ENCOUNTER CARD */}
            <div className="lg:col-span-7 flex flex-col items-center">
              <AnimatePresence mode="wait" custom={slideDirection}>
                <motion.div
                  key={stageMeta.key}
                  custom={slideDirection}
                  variants={stageCardVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  className="w-full max-w-[460px] flex flex-col gap-3"
                >
                  {/* STAGE 1: SWIPEABLE MAIN-GAME ENCOUNTER CARD */}
                  {session.stageIndex === 0 && (
                    <div data-testid="intro-stage-discovery" className="space-y-3">
                      <motion.div
                        drag="x"
                        dragConstraints={{ left: 0, right: 0 }}
                        dragElastic={0.34}
                        style={{ x: cardDragX, rotate: cardDragRotate }}
                        onDragEnd={handleCardDragEnd}
                        animate={{ x: cardCommitNudge }}
                        transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                        className="relative rounded-2xl border border-[#e8ce9e]/28 bg-[#18130f] shadow-[0_22px_54px_rgba(0,0,0,0.82)] overflow-hidden cursor-grab active:cursor-grabbing"
                      >
                        <div
                          className="h-56 sm:h-64 w-full bg-cover bg-center relative flex items-end justify-center overflow-hidden"
                          style={{ backgroundImage: `url(${backdropUrl})` }}
                        >
                          <div className="absolute inset-0 bg-gradient-to-t from-[#18130f] via-[#120f0c]/25 to-transparent" />

                          {rightChoice && (
                            <motion.div
                              style={{ opacity: rightStampOpacity }}
                              className="absolute top-12 left-4 z-30 px-2.5 py-1 rounded-lg border-2 border-[#dfb563] bg-[#120f0c]/92 text-[11px] font-mono font-bold text-[#dfb563] uppercase -rotate-6 pointer-events-none"
                            >
                              → {rightChoice.label}
                            </motion.div>
                          )}
                          {leftChoice && (
                            <motion.div
                              style={{ opacity: leftStampOpacity }}
                              className="absolute top-12 right-4 z-30 px-2.5 py-1 rounded-lg border-2 border-[#e8ce9e] bg-[#120f0c]/92 text-[11px] font-mono font-bold text-[#f4ead5] uppercase rotate-6 pointer-events-none"
                            >
                              ← {leftChoice.label}
                            </motion.div>
                          )}

                          <div className="absolute top-3 left-3 z-20 px-2.5 py-1 rounded-lg bg-[#120f0c]/88 border border-[#e8ce9e]/20 text-[11px] font-serif font-semibold text-[#f4ead5]">
                            {config.stages.discoveryCard.cardName}
                          </div>
                          <div className="absolute top-3 right-3 z-20 px-2 py-0.5 rounded-md bg-[#120f0c]/82 border border-[#e8ce9e]/14 text-[10px] font-mono text-[#b6a68d]">
                            SWIPE · WASD
                          </div>

                          <CharacterCutoutImg
                            src={stageCardPortraitUrl}
                            alt={config.stages.discoveryCard.cardName}
                            className="relative z-10 h-44 sm:h-52 object-contain pointer-events-none"
                          />
                        </div>

                        <div className="p-4 bg-[#18130f] border-t border-[#e8ce9e]/14 space-y-2.5">
                          <h2
                            data-testid="intro-slide-title"
                            className="text-base sm:text-lg font-serif font-semibold text-[#f4ead5] leading-snug"
                          >
                            {currentStageBase.title}
                          </h2>
                          <p
                            data-testid="intro-card-dialogue"
                            className="text-xs sm:text-[13px] text-[#ddd0b8] leading-relaxed min-h-[2.8rem]"
                          >
                            “{config.stages.discoveryCard.cardDialogue.slice(0, typewriterChars)}
                            {typewriterChars < config.stages.discoveryCard.cardDialogue.length ? (
                              <span className="inline-block w-1.5 h-3.5 bg-[#dfb563] ml-0.5 animate-pulse align-middle" />
                            ) : (
                              '”'
                            )}
                          </p>

                          {chosenDiscoveryChoice && (
                            <div
                              data-testid="intro-discovery-response"
                              className="mt-2 p-3 rounded-xl bg-[#241d17] border border-[#dfb563]/40 space-y-1"
                            >
                              <div className="flex items-center justify-between gap-2 text-[11px]">
                                <span className="font-semibold text-[#dfb563]">
                                  {chosenDiscoveryChoice.responseSpeaker} ·{' '}
                                  {chosenDiscoveryChoice.responseTitle}
                                </span>
                                <span className="inline-flex items-center gap-1 text-[#59a976] font-medium">
                                  <CheckCircle2 size={12} />
                                  <span>Resolved</span>
                                </span>
                              </div>
                              <p className="text-xs text-[#e8dec9] leading-relaxed">
                                {chosenDiscoveryChoice.responseText}
                              </p>
                            </div>
                          )}
                        </div>
                      </motion.div>

                      {/* Native Directional Action Bar */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {config.stages.discoveryCard.choices.map((choice) => {
                          const isChosen = session.chosenCardOptionId === choice.id;
                          return (
                            <button
                              key={choice.id}
                              type="button"
                              data-testid={`intro-discovery-choice-${choice.direction.toLowerCase()}`}
                              onClick={() => handleSelectDiscoveryChoice(choice)}
                              className={`min-h-[44px] px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer flex items-center gap-2.5 ${
                                isChosen
                                  ? 'bg-[#dfb563] border-[#dfb563] text-[#120f0c] font-semibold'
                                  : 'bg-[#1b1612]/95 hover:bg-[#241d17] border-[#e8ce9e]/20 text-[#f4ead5]'
                              }`}
                            >
                              <span
                                className={`w-6 h-6 rounded-md flex items-center justify-center font-mono text-xs font-bold shrink-0 ${
                                  isChosen
                                    ? 'bg-[#120f0c]/20 text-[#120f0c]'
                                    : 'bg-[#120f0c] text-[#dfb563] border border-[#e8ce9e]/16'
                                }`}
                              >
                                {getDirectionArrow(choice.direction)}
                              </span>
                              <span className="text-xs leading-snug">{choice.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* STAGE 2: REAL TABLETOP D20 CHECK + RELIC #1 */}
                  {session.stageIndex === 1 && (
                    <div
                      data-testid="intro-stage-skillcheck"
                      className="rounded-2xl border border-[#e8ce9e]/28 bg-[#18130f] shadow-[0_22px_54px_rgba(0,0,0,0.82)] overflow-hidden"
                    >
                      <div
                        className="h-44 sm:h-48 w-full bg-cover bg-center relative flex items-end justify-center overflow-hidden"
                        style={{ backgroundImage: `url(${backdropUrl})` }}
                      >
                        <div className="absolute inset-0 bg-gradient-to-t from-[#18130f] via-[#120f0c]/30 to-transparent" />
                        <div className="absolute top-3 left-3 z-20 px-2.5 py-1 rounded-lg bg-[#120f0c]/88 border border-[#e8ce9e]/20 text-[11px] font-serif font-semibold text-[#f4ead5]">
                          {currentStageBase.guideName}
                        </div>
                        <div className="absolute top-3 right-3 z-20 px-2.5 py-1 rounded-lg bg-[#120f0c]/88 border border-[#dfb563]/40 text-[11px] font-mono font-bold text-[#dfb563] tabular-nums">
                          {skillAttrKey.toUpperCase()} {skillAttrMod >= 0 ? `+${skillAttrMod}` : skillAttrMod}{' '}
                          · DC {config.stages.skillCheckGear.dc}
                        </div>
                        <CharacterCutoutImg
                          src={guidePortraitUrl}
                          alt={currentStageBase.guideName}
                          className="relative z-10 h-40 object-contain pointer-events-none"
                        />
                      </div>

                      <div className="p-4 space-y-3.5 border-t border-[#e8ce9e]/14">
                        <div>
                          <h2
                            data-testid="intro-slide-title"
                            className="text-base sm:text-lg font-serif font-semibold text-[#f4ead5]"
                          >
                            {currentStageBase.title}
                          </h2>
                          <p className="text-xs text-[#b6a68d] mt-0.5">
                            {config.stages.skillCheckGear.checkTitle}
                          </p>
                        </div>

                        {!session.skillCheckResult ? (
                          <button
                            type="button"
                            data-testid="intro-roll-d20-btn"
                            onClick={handleLaunchSkillCheck}
                            className="w-full py-3 px-4 rounded-xl bg-[#dfb563] hover:bg-[#ecc981] text-[#120f0c] font-semibold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer"
                          >
                            <Dices size={15} />
                            <span>Roll D20 Check</span>
                          </button>
                        ) : (
                          <div className="space-y-3">
                            <div
                              data-testid="intro-d20-readout"
                              className={`p-3 rounded-xl border text-xs space-y-1 ${
                                session.skillCheckResult.passed
                                  ? 'bg-[#1b241d] border-[#59a976]/45 text-[#d7f0df]'
                                  : 'bg-[#251d15] border-[#dfb563]/45 text-[#f0dec0]'
                              }`}
                            >
                              <div className="flex items-center justify-between font-mono font-bold tabular-nums">
                                <span>
                                  D20 Roll {session.skillCheckResult.roll}{' '}
                                  {session.skillCheckResult.modifier >= 0
                                    ? `+ ${session.skillCheckResult.modifier}`
                                    : `- ${Math.abs(session.skillCheckResult.modifier)}`}{' '}
                                  = {session.skillCheckResult.total} (DC{' '}
                                  {session.skillCheckResult.dc})
                                </span>
                                <span
                                  className={
                                    session.skillCheckResult.passed
                                      ? 'text-[#59a976]'
                                      : 'text-[#dfb563]'
                                  }
                                >
                                  {session.skillCheckResult.passed ? 'PASSED' : 'FAIL-FORWARD'}
                                </span>
                              </div>
                              <p className="leading-relaxed">
                                {session.skillCheckResult.passed
                                  ? config.stages.skillCheckGear.successText
                                  : config.stages.skillCheckGear.overrideText}
                              </p>
                            </div>

                            <button
                              type="button"
                              data-testid="intro-claim-gear-1-btn"
                              disabled={stage2GearClaimed}
                              onClick={() => handleClaimRelic(config.stages.skillCheckGear.gear)}
                              className={`w-full py-2.5 px-4 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 transition-colors ${
                                stage2GearClaimed
                                  ? 'bg-[#1b241d] border-[#59a976]/45 text-[#89c99f] cursor-default'
                                  : 'bg-[#dfb563] hover:bg-[#ecc981] border-transparent text-[#120f0c] cursor-pointer'
                              }`}
                            >
                              <span className="flex items-center gap-2">
                                {renderGearIcon(config.stages.skillCheckGear.gear.iconKey, 15)}
                                <span>
                                  {stage2GearClaimed
                                    ? `Equipped: ${config.stages.skillCheckGear.gear.displayName}`
                                    : config.stages.skillCheckGear.gear.claimButtonLabel ||
                                      `Equip ${config.stages.skillCheckGear.gear.displayName}`}
                                </span>
                              </span>
                              <span className="font-mono text-[11px] opacity-85">
                                {config.stages.skillCheckGear.gear.subtitle}
                              </span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* STAGE 3: LIVE HERO HUD SPOTLIGHT + RELIC #2 */}
                  {session.stageIndex === 2 && (
                    <div
                      data-testid="intro-stage-hud"
                      className="rounded-2xl border border-[#e8ce9e]/28 bg-[#18130f] shadow-[0_22px_54px_rgba(0,0,0,0.82)] overflow-hidden"
                    >
                      <div
                        className="h-40 w-full bg-cover bg-center relative flex items-end justify-center overflow-hidden"
                        style={{ backgroundImage: `url(${backdropUrl})` }}
                      >
                        <div className="absolute inset-0 bg-gradient-to-t from-[#18130f] via-[#120f0c]/30 to-transparent" />
                        <div className="absolute top-3 left-3 z-20 px-2.5 py-1 rounded-lg bg-[#120f0c]/88 border border-[#dfb563]/40 text-[11px] font-semibold text-[#dfb563]">
                          Live Hero HUD Spotlight
                        </div>
                        <CharacterCutoutImg
                          src={guidePortraitUrl}
                          alt={currentStageBase.guideName}
                          className="relative z-10 h-36 object-contain pointer-events-none"
                        />
                      </div>

                      <div className="p-4 space-y-3.5 border-t border-[#e8ce9e]/14">
                        <h2
                          data-testid="intro-slide-title"
                          className="text-base sm:text-lg font-serif font-semibold text-[#f4ead5]"
                        >
                          {currentStageBase.title}
                        </h2>

                        <div className="grid grid-cols-3 gap-2">
                          {config.stages.hudAndGear.hudCallouts.map((callout, idx) => (
                            <div
                              key={idx}
                              className="p-2.5 rounded-xl bg-[#241d17] border border-[#e8ce9e]/14"
                            >
                              <div className="text-[11px] font-semibold text-[#dfb563]">
                                {callout.label}
                              </div>
                              <div className="text-[11px] text-[#b6a68d] mt-0.5 leading-snug">
                                {callout.detail}
                              </div>
                            </div>
                          ))}
                        </div>

                        <button
                          type="button"
                          data-testid="intro-claim-gear-2-btn"
                          disabled={stage3GearClaimed}
                          onClick={() =>
                            handleClaimRelic(
                              config.stages.hudAndGear.gear,
                              config.stages.hudAndGear.bonusConsumables
                            )
                          }
                          className={`w-full py-3 px-4 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 transition-colors ${
                            stage3GearClaimed
                              ? 'bg-[#1b241d] border-[#59a976]/45 text-[#89c99f] cursor-default'
                              : 'bg-[#dfb563] hover:bg-[#ecc981] border-transparent text-[#120f0c] cursor-pointer'
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            {renderGearIcon(config.stages.hudAndGear.gear.iconKey, 15)}
                            <span>
                              {stage3GearClaimed
                                ? `Equipped: ${config.stages.hudAndGear.gear.displayName} + Supplies`
                                : config.stages.hudAndGear.gear.claimButtonLabel ||
                                  `Equip ${config.stages.hudAndGear.gear.displayName} & Supplies`}
                            </span>
                          </span>
                          <span className="font-mono text-[11px] opacity-85">
                            {config.stages.hudAndGear.gear.subtitle}
                          </span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* STAGE 4: RELIC #3 + NATIVE COMBAT DRILL CARD */}
                  {session.stageIndex === 3 && (
                    <div
                      data-testid="intro-stage-combat"
                      className="rounded-2xl border border-[#e8ce9e]/28 bg-[#18130f] shadow-[0_22px_54px_rgba(0,0,0,0.82)] overflow-hidden"
                    >
                      <div
                        className="h-48 sm:h-52 w-full bg-cover bg-center relative flex items-end justify-center overflow-hidden"
                        style={{ backgroundImage: `url(${backdropUrl})` }}
                      >
                        <div className="absolute inset-0 bg-gradient-to-t from-[#18130f] via-[#120f0c]/30 to-transparent" />
                        <div className="absolute top-3 left-3 right-3 z-20 flex items-center justify-between gap-2">
                          <div className="px-2.5 py-1 rounded-lg bg-[#120f0c]/90 border border-[#e8ce9e]/20 max-w-[54%]">
                            <div className="text-xs font-serif font-semibold text-[#f4ead5] truncate">
                              {config.stages.suitAndCombatDrill.drillEnemyName}
                            </div>
                            <div className="text-[10px] text-[#b6a68d] truncate">
                              {config.stages.suitAndCombatDrill.drillEnemyTelegraph}
                            </div>
                          </div>
                          <div
                            data-testid="intro-drill-enemy-hp"
                            className="w-36 px-2.5 py-1.5 rounded-lg bg-[#120f0c]/90 border border-[#cf564e]/35 shrink-0"
                          >
                            <StatBar
                              current={session.drillState.enemyHp}
                              max={session.drillState.enemyMaxHp}
                              color="bg-[#cf564e]"
                              label="ENEMY HP"
                            />
                          </div>
                        </div>

                        <motion.div
                          key={drillHitTick}
                          animate={
                            drillHitTick > 0
                              ? { x: [0, -8, 8, -4, 0] }
                              : { x: 0 }
                          }
                          transition={{ duration: 0.28 }}
                          className="relative z-10 flex items-end justify-center"
                        >
                          <CharacterCutoutImg
                            src={stageCardPortraitUrl}
                            alt={config.stages.suitAndCombatDrill.drillEnemyName}
                            className={`h-40 sm:h-44 object-contain pointer-events-none transition-opacity ${
                              session.drillState.completed ? 'opacity-45 grayscale' : ''
                            }`}
                          />
                          <AnimatePresence>
                            {floatingHitDamage && floatingHitDamage.amount > 0 && (
                              <motion.div
                                key={floatingHitDamage.id}
                                initial={{ opacity: 0, y: 0, scale: 0.8 }}
                                animate={{ opacity: 1, y: -36, scale: 1.1 }}
                                exit={{ opacity: 0, y: -54 }}
                                className="absolute top-6 font-mono font-bold text-xl text-[#dfb563] drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)] pointer-events-none"
                              >
                                -{floatingHitDamage.amount}
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </motion.div>
                      </div>

                      <div className="p-4 space-y-3 border-t border-[#e8ce9e]/14">
                        <div className="flex items-center justify-between gap-2">
                          <h2
                            data-testid="intro-slide-title"
                            className="text-base sm:text-lg font-serif font-semibold text-[#f4ead5]"
                          >
                            {currentStageBase.title}
                          </h2>
                          <span className="text-[11px] font-mono text-[#dfb563] tabular-nums">
                            {session.drillState.completed
                              ? 'CLEARED'
                              : `Turn ${session.drillState.turnsTaken + 1}`}
                          </span>
                        </div>

                        <button
                          type="button"
                          data-testid="intro-claim-gear-3-btn"
                          disabled={stage4GearClaimed}
                          onClick={() => handleClaimRelic(config.stages.suitAndCombatDrill.gear)}
                          className={`w-full py-2.5 px-3.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 transition-colors ${
                            stage4GearClaimed
                              ? 'bg-[#1b241d] border-[#59a976]/45 text-[#89c99f] cursor-default'
                              : 'bg-[#dfb563] hover:bg-[#ecc981] border-transparent text-[#120f0c] cursor-pointer'
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            {renderGearIcon(config.stages.suitAndCombatDrill.gear.iconKey, 15)}
                            <span>
                              {stage4GearClaimed
                                ? `Equipped: ${config.stages.suitAndCombatDrill.gear.displayName}`
                                : config.stages.suitAndCombatDrill.gear.claimButtonLabel ||
                                  `Equip ${config.stages.suitAndCombatDrill.gear.displayName} to Begin Drill`}
                            </span>
                          </span>
                          <span className="font-mono text-[11px] opacity-85">
                            {config.stages.suitAndCombatDrill.gear.subtitle}
                          </span>
                        </button>

                        <p className="text-xs text-[#ddd0b8] leading-relaxed bg-[#241d17] border border-[#e8ce9e]/14 rounded-xl px-3 py-2">
                          {session.drillState.completed
                            ? config.stages.suitAndCombatDrill.drillVictoryText
                            : session.drillState.lastSummary ||
                              config.stages.suitAndCombatDrill.drillEnemyTelegraph}
                        </p>

                        <div className="grid grid-cols-3 gap-2">
                          {config.stages.suitAndCombatDrill.moves.map((move) => {
                            const moveIcon =
                              move.kind === 'strike' ? (
                                <Swords size={13} />
                              ) : move.kind === 'gadget' ? (
                                <Zap size={13} />
                              ) : (
                                <Shield size={13} />
                              );
                            return (
                              <button
                                key={move.id}
                                type="button"
                                data-testid={`intro-drill-move-${move.kind}`}
                                disabled={!stage4GearClaimed || session.drillState.completed}
                                onClick={() => handleExecuteDrillMove(move)}
                                title={move.description}
                                className="py-2.5 px-2.5 rounded-xl bg-[#241d17] hover:bg-[#312820] disabled:opacity-40 disabled:cursor-not-allowed border border-[#e8ce9e]/18 text-xs font-semibold text-[#f4ead5] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                              >
                                <span className="text-[#dfb563] shrink-0">{moveIcon}</span>
                                <span className="truncate">{move.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* STAGE 5: REALM SIGNAL CLIMAX */}
                  {session.stageIndex === 4 && (
                    <div
                      data-testid="intro-stage-signal"
                      className="rounded-2xl border border-[#e8ce9e]/28 bg-[#18130f] shadow-[0_22px_54px_rgba(0,0,0,0.82)] overflow-hidden relative"
                    >
                      <div
                        className="h-44 w-full bg-cover bg-center relative flex items-end justify-center overflow-hidden"
                        style={{ backgroundImage: `url(${backdropUrl})` }}
                      >
                        <div className="absolute inset-0 bg-gradient-to-t from-[#18130f] via-[#120f0c]/30 to-transparent" />
                        {session.signalIgnited && (
                          <motion.div
                            initial={{ opacity: 0, scale: 0.7 }}
                            animate={{ opacity: signalPulseActive ? 0.65 : 0.35, scale: 1.15 }}
                            className="absolute inset-0 bg-radial from-[#dfb563]/35 via-transparent to-transparent pointer-events-none"
                          />
                        )}
                        <CharacterCutoutImg
                          src={guidePortraitUrl}
                          alt={currentStageBase.guideName}
                          className="relative z-10 h-40 object-contain pointer-events-none"
                        />
                      </div>

                      <div className="p-4 space-y-3 border-t border-[#e8ce9e]/14">
                        <h2
                          data-testid="intro-slide-title"
                          className="text-base sm:text-lg font-serif font-semibold text-[#f4ead5]"
                        >
                          {currentStageBase.title}
                        </h2>

                        {!session.signalIgnited ? (
                          <button
                            type="button"
                            data-testid="intro-ignite-signal-btn"
                            onClick={handleIgniteSignal}
                            className="w-full py-3 px-4 rounded-xl bg-[#dfb563] hover:bg-[#ecc981] text-[#120f0c] font-semibold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer"
                          >
                            <Radio size={15} />
                            <span>{config.stages.signalClimax.signalButtonLabel}</span>
                          </button>
                        ) : (
                          <div className="space-y-2">
                            <div className="text-xs font-semibold text-[#dfb563] flex items-center gap-1.5">
                              <Flame size={13} />
                              <span>{config.stages.signalClimax.signalIgnitedTitle}</span>
                            </div>
                            <p className="text-[11px] text-[#b6a68d] leading-snug">
                              {config.stages.signalClimax.signalIgnitedSubtitle}
                            </p>
                            <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                              {config.stages.signalClimax.reactions.map((rx) => {
                                const tone = getToneStyle(rx.tone);
                                return (
                                  <div
                                    key={rx.id}
                                    className={`p-2.5 rounded-xl bg-[#241d17] border ${tone.border} space-y-0.5`}
                                  >
                                    <div className="flex items-center justify-between gap-2 text-[11px]">
                                      <span className="font-semibold text-[#f4ead5] flex items-center gap-1.5">
                                        <span className={`w-1.5 h-1.5 rounded-full ${tone.dot}`} />
                                        <span>
                                          {rx.factionName} · {rx.district}
                                        </span>
                                      </span>
                                      <span className={`font-mono text-[10px] ${tone.text}`}>
                                        {tone.label}
                                      </span>
                                    </div>
                                    <div className="text-[11px] font-medium text-[#f4ead5]">
                                      {rx.headline}
                                    </div>
                                    <p className="text-[11px] text-[#ddd0b8] leading-snug">
                                      {rx.detail}
                                    </p>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* STAGE 6: CAMPAIGN LAUNCH */}
                  {session.stageIndex === 5 && (
                    <div
                      data-testid="intro-stage-launch"
                      className="rounded-2xl border border-[#e8ce9e]/28 bg-[#18130f] shadow-[0_22px_54px_rgba(0,0,0,0.82)] overflow-hidden"
                    >
                      <div
                        className="h-40 w-full bg-cover bg-center relative flex items-end justify-center overflow-hidden"
                        style={{ backgroundImage: `url(${backdropUrl})` }}
                      >
                        <div className="absolute inset-0 bg-gradient-to-t from-[#18130f] via-[#120f0c]/30 to-transparent" />
                        <div className="absolute top-3 left-3 z-20 px-2.5 py-1 rounded-lg bg-[#120f0c]/88 border border-[#dfb563]/40 text-[11px] font-semibold text-[#dfb563]">
                          {config.packTitle}
                        </div>
                        <CharacterCutoutImg
                          src={guidePortraitUrl}
                          alt={currentStageBase.guideName}
                          className="relative z-10 h-36 object-contain pointer-events-none"
                        />
                      </div>

                      <div className="p-4 space-y-3 border-t border-[#e8ce9e]/14">
                        <h2
                          data-testid="intro-slide-title"
                          className="text-base sm:text-lg font-serif font-semibold text-[#f4ead5]"
                        >
                          {currentStageBase.title}
                        </h2>
                        <ul className="space-y-1.5 text-xs text-[#ddd0b8]">
                          {config.stages.campaignLaunch.systemHighlights.map((hl, idx) => (
                            <li key={idx} className="flex items-start gap-2 leading-relaxed">
                              <span className="mt-1.5 w-1.5 h-1.5 rotate-45 bg-[#dfb563] shrink-0" />
                              <span>
                                <strong className="text-[#f4ead5] font-semibold">
                                  {hl.label}:
                                </strong>{' '}
                                {hl.detail}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>

            {/* RIGHT (5 COLS): COMPACT COMPANION BRIEFING & LIVE LOADOUT */}
            <aside className="lg:col-span-5 bg-[#1b1612]/96 border border-[#e8ce9e]/18 rounded-2xl p-4 shadow-[0_18px_48px_rgba(0,0,0,0.72)] flex flex-col gap-4">
              {/* Guide Quote */}
              <div className="flex items-start gap-3">
                <img
                  src={guidePortraitUrl}
                  alt={currentStageBase.guideName}
                  className="w-11 h-11 rounded-xl object-cover border border-[#e8ce9e]/22 bg-[#120f0c] shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#dfb563]">
                    {currentStageBase.guideName}
                  </div>
                  <p className="text-xs text-[#ddd0b8] leading-relaxed mt-0.5">
                    {currentStageBase.storyBeat}
                  </p>
                </div>
              </div>

              {/* Live Character Vitals Readout */}
              <div className="pt-3 border-t border-[#e8ce9e]/12 space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold uppercase tracking-wider text-[#b6a68d]">
                    {effectiveStats.name} · Lv {effectiveStats.level}
                  </span>
                  <span className="font-mono font-semibold text-[#dfb563] tabular-nums">
                    AC {effectiveStats.ac}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <StatBar
                    current={effectiveStats.hp}
                    max={effectiveStats.maxHp}
                    color="bg-[#cf564e]"
                    label="HP"
                  />
                  <StatBar
                    current={effectiveStats.mana}
                    max={effectiveStats.maxMana}
                    color="bg-[#5689d9]"
                    label="MP"
                  />
                  <StatBar
                    current={effectiveStats.stamina}
                    max={effectiveStats.maxStamina}
                    color="bg-[#59a976]"
                    label="STA"
                  />
                </div>
              </div>

              {/* 3-Relic Prologue Kit Checklist */}
              <div className="pt-3 border-t border-[#e8ce9e]/12 space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold uppercase tracking-wider text-[#b6a68d]">
                    Starter Kit
                  </span>
                  <span className="font-mono text-[#9d8e77] tabular-nums">
                    {session.claimedGearIds.length}/{allThreeRelics.length} equipped
                  </span>
                </div>
                <div className="space-y-1.5">
                  {allThreeRelics.map((relic) => {
                    const claimed = session.claimedGearIds.includes(relic.itemId);
                    const justClaimed = recentClaimedRelicId === relic.itemId;
                    return (
                      <div
                        key={relic.itemId}
                        className={`px-2.5 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 transition-colors ${
                          justClaimed
                            ? 'bg-[#2a2216] border-[#dfb563] text-[#f4ead5]'
                            : claimed
                              ? 'bg-[#17211a] border-[#59a976]/35 text-[#cde8d5]'
                              : 'bg-[#14100d] border-[#e8ce9e]/10 text-[#8e7f69]'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span className={claimed ? 'text-[#59a976]' : 'text-[#8e7f69]'}>
                            {claimed ? (
                              <CheckCircle2 size={13} />
                            ) : (
                              renderGearIcon(relic.iconKey, 13)
                            )}
                          </span>
                          <span className="truncate font-medium">{relic.displayName}</span>
                        </span>
                        <span className="font-mono text-[10px] shrink-0">{relic.subtitle}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Stage Navigation Controls */}
              <div className="pt-3 border-t border-[#e8ce9e]/14 flex items-center justify-between gap-2">
                <button
                  type="button"
                  data-testid="intro-back-btn"
                  disabled={isFirst}
                  onClick={handleBack}
                  className="px-3 py-2 rounded-xl bg-[#241d17] hover:bg-[#2f261e] disabled:opacity-35 disabled:cursor-not-allowed border border-[#e8ce9e]/16 text-xs font-medium text-[#f4ead5] flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <ArrowLeft size={13} />
                  <span>Back</span>
                </button>

                <button
                  type="button"
                  data-testid="intro-next-btn"
                  disabled={!canAdvance}
                  onClick={handleNext}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-[#dfb563] hover:bg-[#ecc981] disabled:opacity-40 disabled:cursor-not-allowed text-[#120f0c] font-semibold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <span>
                    {isLast ? config.stages.campaignLaunch.launchButtonLabel : 'Continue'}
                  </span>
                  <ArrowRight size={13} />
                </button>
              </div>
            </aside>
          </div>
        </div>
      </div>

      {/* REAL TABLETOP D20 ROLLER FOR STAGE 2 SKILL CHECK */}
      {isD20Open && (
        <D20Roller
          title={config.stages.skillCheckGear.checkTitle}
          subtitle={currentStageBase.guideName}
          attribute={skillAttrKey}
          modifier={skillAttrMod}
          dc={config.stages.skillCheckGear.dc}
          onComplete={(roll) => handleD20Complete(roll)}
        />
      )}
    </>
  );
};
