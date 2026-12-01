import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Dices,
  Flame,
  Heart,
  Lock,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  Shield,
  Sparkles,
  Sword,
  User,
  Zap,
} from 'lucide-react';
import {
  adjustAttributeAllocation,
  ATTRIBUTE_LIST,
  ATTRIBUTE_META,
  buildCustomPlayerAgent,
  CharacterDraft,
  createDefaultCharacterDraft,
  createEmptyAllocation,
  generateRandomHeroName,
  getClassBaseWithOrigin,
  getClassPreset,
  getClassPrimaryAttributes,
  getOriginPreset,
  getRemainingAttributePoints,
  getTotalAttributes,
  HeroClassId,
  HeroClassPreset,
  HeroOriginId,
  validateCharacterDraft,
  validateHeroName,
} from '../services/characterCreatorService';
import { modService } from '../services/modService';
import { SaveProfileId, SAVE_PROFILE_LABELS } from '../services/storageService';
import { assetService } from '../services/assetService';
import { audioService } from '../services/audioService';

interface CharacterCreatorProps {
  profileId: SaveProfileId;
  onConfirm: (draft: CharacterDraft) => void;
  onBack: () => void;
}

type CreatorStep = 1 | 2 | 3 | 4;

const STEP_META: Array<{ id: CreatorStep; code: string; label: string; hint: string }> = [
  { id: 1, code: '01', label: 'Name', hint: 'Hero Identity' },
  { id: 2, code: '02', label: 'Class', hint: 'Archetype & Origin' },
  { id: 3, code: '03', label: 'Stats', hint: 'Bonus Points' },
  { id: 4, code: '04', label: 'Confirm', hint: 'Final Review' },
];

const formatModifier = (score: number): string => {
  const mod = Math.floor((score - 10) / 2);
  return mod >= 0 ? `+${mod}` : `${mod}`;
};

const QUICK_NAME_PRESETS = ['Valerius', 'Seraphina', 'Garrick', 'Vesper', 'Aurelius', 'Rowan'];

export const CharacterCreator: React.FC<CharacterCreatorProps> = ({
  profileId,
  onConfirm,
  onBack,
}) => {
  // Always load live editor-customized classes, origins, stat rules, items, and abilities
  const creatorData = useMemo(() => {
    const mods = modService.loadMods();
    modService.syncRuntimeRegistries(mods);
    return {
      classes: modService.getMergedHeroClasses(mods),
      origins: modService.getMergedHeroOrigins(mods),
      config: modService.getCharacterCreatorConfig(mods),
      items: modService.getMergedItems(mods),
      abilities: modService.getMergedAbilities(mods),
    };
  }, []);

  const { classes, origins, config, items, abilities } = creatorData;

  const [step, setStep] = useState<CreatorStep>(1);
  const [draft, setDraft] = useState<CharacterDraft>(() =>
    createDefaultCharacterDraft(classes[0]?.id, classes, origins, config)
  );
  const [error, setError] = useState<string | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollContainerRef.current?.scrollTo({ top: 0 });
  }, [step]);

  const selectedClass = useMemo(
    () => getClassPreset(draft.classId, classes),
    [draft.classId, classes]
  );
  const selectedOrigin = useMemo(
    () => getOriginPreset(draft.originId, origins),
    [draft.originId, origins]
  );
  const baseWithOrigin = useMemo(
    () => getClassBaseWithOrigin(draft, classes, origins, config),
    [draft, classes, origins, config]
  );
  const totalAttributes = useMemo(
    () => getTotalAttributes(draft, classes, origins, config),
    [draft, classes, origins, config]
  );
  const remainingPoints = useMemo(
    () => getRemainingAttributePoints(draft, config),
    [draft, config]
  );
  const previewAgent = useMemo(
    () => buildCustomPlayerAgent(draft, classes, origins, config),
    [draft, classes, origins, config]
  );

  // Precompute derived vitals preview per class card so players see real mechanical differences
  const classPreviews = useMemo(() => {
    const map = new Map<
      string,
      { hp: number; mp: number; st: number; ac: number; primary: string[] }
    >();
    classes.forEach((cls: HeroClassPreset) => {
      const sampleDraft: CharacterDraft = {
        name: draft.name || config.defaultName,
        classId: cls.id,
        originId: draft.originId,
        portraitId: cls.defaultPortrait,
        bonusAllocation: createEmptyAllocation(),
      };
      const agent = buildCustomPlayerAgent(sampleDraft, classes, origins, config);
      map.set(cls.id, {
        hp: agent.stats.maxHp,
        mp: agent.stats.maxMana,
        st: agent.stats.maxStamina,
        ac: agent.stats.ac,
        primary: getClassPrimaryAttributes(cls),
      });
    });
    return map;
  }, [classes, origins, config, draft.originId, draft.name]);

  const handleSelectClass = (classId: HeroClassId) => {
    audioService.playUiSound('click');
    const cls = getClassPreset(classId, classes);
    setDraft((prev) => ({
      ...prev,
      classId: cls.id,
      portraitId: cls.defaultPortrait,
      bonusAllocation: createEmptyAllocation(),
    }));
  };

  const handleSelectOrigin = (originId: HeroOriginId) => {
    audioService.playUiSound('click');
    setDraft((prev) => ({
      ...prev,
      originId,
      bonusAllocation: createEmptyAllocation(),
    }));
  };

  const handleRandomName = () => {
    audioService.playUiSound('click');
    setError(null);
    setDraft((prev) => ({
      ...prev,
      name: generateRandomHeroName(prev.classId, prev.name),
    }));
  };

  const goToStep = (target: CreatorStep) => {
    if (target > 1) {
      const nameCheck = validateHeroName(draft.name);
      if (!nameCheck.ok) {
        setError(nameCheck.error || 'Please enter a valid hero name first.');
        setStep(1);
        return;
      }
    }
    audioService.playUiSound('click');
    setError(null);
    setStep(target);
  };

  const handleNextStep = () => {
    if (step === 1) goToStep(2);
    else if (step === 2) goToStep(3);
    else if (step === 3) goToStep(4);
  };

  const handlePrevStep = () => {
    if (step === 2) goToStep(1);
    else if (step === 3) goToStep(2);
    else if (step === 4) goToStep(3);
  };

  const handleSubmit = () => {
    const check = validateCharacterDraft(draft, config);
    if (!check.ok) {
      setError(check.error || 'Please review your character details.');
      const nameCheck = validateHeroName(draft.name);
      if (!nameCheck.ok) setStep(1);
      return;
    }
    audioService.playUiSound('click');
    onConfirm({
      ...draft,
      portraitId: selectedClass.defaultPortrait,
      name: draft.name.trim(),
    });
  };

  const mainHandName = previewAgent.equipment.mainHand
    ? items[previewAgent.equipment.mainHand]?.name || previewAgent.equipment.mainHand
    : 'Unarmed';
  const bodyName = previewAgent.equipment.body
    ? items[previewAgent.equipment.body]?.name || previewAgent.equipment.body
    : 'Traveler Tunic';
  const offHandName = previewAgent.equipment.offHand
    ? items[previewAgent.equipment.offHand]?.name || previewAgent.equipment.offHand
    : null;

  const primaryAttrs = useMemo(() => getClassPrimaryAttributes(selectedClass), [selectedClass]);

  return (
    <div
      data-testid="character-creator"
      className="h-full w-full bg-[#120f0c] flex flex-col overflow-hidden relative"
    >
      {/* Subtle Warm Pixel Map Backdrop */}
      <div
        className="fixed inset-0 bg-cover bg-center opacity-14 sepia-[30%] pointer-events-none"
        style={{ backgroundImage: `url("${assetService.getWorldMapUrl()}")` }}
      />
      <div className="fixed inset-0 bg-gradient-to-b from-[#120f0c]/92 via-[#120f0c]/88 to-[#120f0c] pointer-events-none" />

      {/* Top Header Bar */}
      <header className="relative z-10 px-4 sm:px-8 py-3 border-b-2 border-[#4d3c28] bg-[#1b1612]/98 flex items-center justify-between gap-4 shrink-0">
        <button
          type="button"
          data-testid="creator-back-btn"
          onClick={() => {
            audioService.playUiSound('click');
            onBack();
          }}
          className="inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 bg-[#241d17] hover:bg-[#2d251d] border-2 border-[#5c4830] text-xs font-medium text-[#f4ead5] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <ArrowLeft size={14} />
          <span>Menu</span>
        </button>

        <div className="text-center min-w-0">
          <h1 className="text-sm sm:text-base font-serif font-semibold text-[#f4ead5] truncate tracking-wide">
            Create Your Hero
          </h1>
          <div className="text-[11px] text-[#b6a68d] font-mono truncate">
            {SAVE_PROFILE_LABELS[profileId]} · Step {step} of 4
          </div>
        </div>

        <div className="text-[11px] font-mono text-[#dfb563] hidden sm:flex items-center gap-1.5 shrink-0">
          <span>{STEP_META[step - 1].code}</span>
          <span className="text-[#70624f]">/</span>
          <span className="text-[#ddd0b8]">{STEP_META[step - 1].label}</span>
        </div>
      </header>

      {/* 4-Step Sequential Progress Bar */}
      <nav
        aria-label="Character creation steps"
        className="relative z-10 px-4 sm:px-8 py-2.5 bg-[#16120e]/98 border-b-2 border-[#3c2f20] shrink-0"
      >
        <div className="max-w-4xl mx-auto grid grid-cols-4 gap-1.5 sm:gap-3">
          {STEP_META.map((item) => {
            const isActive = step === item.id;
            const isCompleted = step > item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`creator-step-${item.id}`}
                aria-current={isActive ? 'step' : undefined}
                onClick={() => goToStep(item.id)}
                className={`min-h-[44px] px-2 sm:px-3 py-2 border-2 text-left transition-colors cursor-pointer flex items-center gap-2 ${
                  isActive
                    ? 'bg-[#2a2117] border-[#dfb563] text-[#f4ead5]'
                    : isCompleted
                      ? 'bg-[#1d1813] border-[#59a976]/65 text-[#e4dac5] hover:border-[#dfb563]/70'
                      : 'bg-[#14100d] border-[#3d3021] text-[#9d8e77] hover:border-[#665138] hover:text-[#ddd0b8]'
                }`}
              >
                <span
                  className={`w-6 h-6 flex items-center justify-center text-[11px] font-mono font-bold border shrink-0 ${
                    isActive
                      ? 'bg-[#dfb563] text-[#120f0c] border-[#f4d793]'
                      : isCompleted
                        ? 'bg-[#213a2b] text-[#7ad69b] border-[#59a976]'
                        : 'bg-[#1b1612] text-[#9d8e77] border-[#4d3c28]'
                  }`}
                >
                  {isCompleted ? <Check size={13} /> : item.code}
                </span>
                <div className="min-w-0">
                  <div className="text-[11px] sm:text-xs font-serif font-semibold leading-tight truncate">
                    {item.label}
                  </div>
                  <div className="text-[10px] text-[#9d8e77] hidden md:block truncate">
                    {item.hint}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Main Centered Single-Focus Step Workspace */}
      <div
        ref={scrollContainerRef}
        className="relative z-10 flex-1 overflow-y-auto px-4 sm:px-8 py-4 sm:py-5"
      >
        <div className={`mx-auto ${step === 2 || step === 4 ? 'max-w-4xl' : 'max-w-2xl'}`}>
          <AnimatePresence mode="wait">
            {/* STEP 1: NAME THE CHARACTER */}
            {step === 1 && (
              <motion.section
                key="step-name"
                data-testid="creator-step-panel-1"
                initial={{ opacity: 0.85, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0.85, x: 8 }}
                transition={{ duration: 0.16 }}
                className="bg-[#1b1612]/98 border-2 border-[#5c4830] p-5 sm:p-7 space-y-6"
              >
                <div className="flex items-start justify-between gap-3 border-b border-[#4d3c28] pb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-[#241d17] border-2 border-[#dfb563]/60 flex items-center justify-center text-[#dfb563] shrink-0">
                      <User size={18} />
                    </div>
                    <div>
                      <h2 className="text-base font-serif font-semibold text-[#f4ead5]">
                        Step 1: Name Your Hero
                      </h2>
                      <p className="text-xs text-[#b6a68d] mt-0.5">
                        Choose the name sung in taverns and inscribed in realm chronicles.
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-mono text-[#9d8e77] tabular-nums shrink-0 pt-1">
                    {draft.name.trim().length}/28
                  </span>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleNextStep();
                  }}
                  className="space-y-5"
                >
                  <label className="block space-y-2">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-[#dfb563]">
                      Hero Name
                    </span>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        data-testid="creator-name-input"
                        aria-label="Hero Name"
                        autoFocus
                        value={draft.name}
                        maxLength={28}
                        onChange={(e) => {
                          setError(null);
                          setDraft((prev) => ({ ...prev, name: e.target.value }));
                        }}
                        placeholder="Enter hero name..."
                        className="flex-1 min-h-[48px] px-4 py-2.5 bg-[#120f0c] border-2 border-[#5c4830] focus:border-[#dfb563] focus:outline-none text-base font-serif text-[#f4ead5] placeholder:text-[#70624f] transition-colors"
                      />
                      <button
                        type="button"
                        data-testid="creator-random-name-btn"
                        onClick={handleRandomName}
                        className="min-h-[48px] px-4 py-2.5 bg-[#241d17] hover:bg-[#2d251d] border-2 border-[#5c4830] hover:border-[#dfb563]/70 text-xs font-medium text-[#f4ead5] inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Dices size={15} className="text-[#dfb563]" />
                        <span>Random</span>
                      </button>
                    </div>
                  </label>

                  {error && (
                    <p
                      data-testid="creator-error"
                      role="alert"
                      className="text-xs text-rose-300 bg-rose-950/50 border border-rose-500/40 px-3 py-2"
                    >
                      {error}
                    </p>
                  )}

                  {/* Quick Classic Name Suggestions */}
                  <div className="space-y-2">
                    <div className="text-[11px] font-mono uppercase tracking-wider text-[#9d8e77]">
                      Chronicle Suggestions
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                      {QUICK_NAME_PRESETS.map((presetName) => {
                        const isCurrent =
                          draft.name.trim().toLowerCase() === presetName.toLowerCase();
                        return (
                          <button
                            key={presetName}
                            type="button"
                            onClick={() => {
                              audioService.playUiSound('click');
                              setError(null);
                              setDraft((prev) => ({ ...prev, name: presetName }));
                            }}
                            className={`min-h-[38px] px-2 py-1.5 text-xs font-medium border transition-colors cursor-pointer truncate ${
                              isCurrent
                                ? 'bg-[#2a2117] border-[#dfb563] text-[#dfb563]'
                                : 'bg-[#14100d] border-[#3d3021] text-[#ddd0b8] hover:border-[#6e573b]'
                            }`}
                          >
                            {presetName}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Step 1 Footer Navigation */}
                  <div className="pt-4 border-t border-[#4d3c28] flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        audioService.playUiSound('click');
                        onBack();
                      }}
                      className="min-h-[44px] px-4 py-2 bg-[#241d17] hover:bg-[#2d251d] border-2 border-[#5c4830] text-xs font-medium text-[#ddd0b8] inline-flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <ArrowLeft size={14} />
                      <span>Cancel</span>
                    </button>

                    <button
                      type="submit"
                      data-testid="creator-next-btn"
                      className="min-h-[44px] px-5 py-2.5 bg-[#dfb563] hover:bg-[#ecc981] border-2 border-[#f4d793] text-[#120f0c] text-xs font-serif font-bold uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <span>Next: Choose Class</span>
                      <ArrowRight size={14} />
                    </button>
                  </div>
                </form>
              </motion.section>
            )}

            {/* STEP 2: CHOOSE CLASS & ORIGIN */}
            {step === 2 && (
              <motion.section
                key="step-class"
                data-testid="creator-step-panel-2"
                initial={{ opacity: 0.85, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0.85, x: 8 }}
                transition={{ duration: 0.16 }}
                className="space-y-4"
              >
                {/* Class Selection Panel */}
                <div className="bg-[#1b1612]/98 border-2 border-[#5c4830] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#4d3c28] pb-3.5">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-[#241d17] border-2 border-[#dfb563]/60 flex items-center justify-center text-[#dfb563] shrink-0">
                        <Sword size={18} />
                      </div>
                      <div>
                        <h2 className="text-base font-serif font-semibold text-[#f4ead5]">
                          Step 2: Choose Your Class
                        </h2>
                        <p className="text-xs text-[#b6a68d] mt-0.5">
                          Each class locks its own pixel portrait, fixed base attributes, starting gear, and spells.
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="text-[11px] font-mono text-[#dfb563] hidden sm:inline-flex items-center gap-1">
                        <Lock size={11} />
                        <span>Fixed Stats</span>
                      </span>
                      <button
                        type="button"
                        data-testid="creator-next-top-btn"
                        onClick={handleNextStep}
                        className="min-h-[38px] px-3.5 py-1.5 bg-[#dfb563] hover:bg-[#ecc981] border-2 border-[#f4d793] text-[#120f0c] text-xs font-serif font-bold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                      >
                        <span>Next: Stats</span>
                        <ArrowRight size={13} />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3">
                    {classes.map((cls) => {
                      const selected = draft.classId === cls.id;
                      const preview = classPreviews.get(cls.id);
                      const topStats = preview?.primary || getClassPrimaryAttributes(cls);
                      return (
                        <button
                          key={cls.id}
                          type="button"
                          data-testid={`creator-class-${cls.id}`}
                          onClick={() => handleSelectClass(cls.id)}
                          className={`p-3.5 border-2 text-left transition-colors cursor-pointer flex flex-col sm:flex-row gap-3.5 ${
                            selected
                              ? 'bg-[#282017] border-[#dfb563]'
                              : 'bg-[#14100d] border-[#3d3021] hover:border-[#6e573b] hover:bg-[#1a1510]'
                          }`}
                        >
                          {/* Class Pixel Portrait Thumbnail */}
                          <div className="flex sm:flex-col items-center gap-3 sm:gap-1.5 shrink-0">
                            <div
                              className={`w-16 h-16 sm:w-20 sm:h-20 bg-[#120f0c] border-2 overflow-hidden shrink-0 ${
                                selected ? 'border-[#dfb563]' : 'border-[#4d3c28]'
                              }`}
                            >
                              <img
                                src={assetService.getAvatarUrl(cls.defaultPortrait)}
                                alt={cls.name}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover object-top"
                              />
                            </div>
                            <div className="sm:hidden min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-sm font-serif font-semibold text-[#f4ead5]">
                                  {cls.name}
                                </span>
                                <span className="text-xs font-mono text-[#dfb563] tabular-nums">
                                  {cls.startingGold}g
                                </span>
                              </div>
                              <div className="text-[11px] text-[#b6a68d]">{cls.tagline}</div>
                            </div>
                          </div>

                          {/* Class Identity + Fixed 6-Attribute Matrix */}
                          <div className="min-w-0 flex-1 space-y-2.5">
                            <div className="hidden sm:flex items-baseline justify-between gap-2">
                              <div className="min-w-0">
                                <span className="text-sm font-serif font-semibold text-[#f4ead5]">
                                  {cls.name}
                                </span>
                                <span className="text-[11px] text-[#b6a68d] ml-2">
                                  — {cls.tagline}
                                </span>
                              </div>
                              <span className="text-xs font-mono text-[#dfb563] tabular-nums shrink-0">
                                {cls.startingGold}g
                              </span>
                            </div>

                            <p className="text-xs text-[#c7b9a1] leading-snug">{cls.summary}</p>

                            {/* Fixed 6 Base Attributes Grid */}
                            <div className="grid grid-cols-6 gap-1.5 pt-0.5">
                              {ATTRIBUTE_LIST.map((attr) => {
                                const val = cls.baseAttributes[attr] ?? 10;
                                const isPrimary = topStats.includes(attr);
                                return (
                                  <div
                                    key={attr}
                                    className={`px-1.5 py-1 text-center border font-mono tabular-nums ${
                                      isPrimary
                                        ? 'bg-[#2f2416] border-[#dfb563]/75'
                                        : 'bg-[#120f0c] border-[#382c1e]'
                                    }`}
                                  >
                                    <div
                                      className={`text-[9px] uppercase ${
                                        isPrimary ? 'text-[#dfb563] font-bold' : 'text-[#8e7f69]'
                                      }`}
                                    >
                                      {ATTRIBUTE_META[attr].short}
                                    </div>
                                    <div
                                      className={`text-xs font-bold leading-tight ${
                                        isPrimary ? 'text-[#f8eedb]' : 'text-[#c9bba3]'
                                      }`}
                                    >
                                      {val}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>

                            {/* Vitals & Kit Summary Line */}
                            {preview && (
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-[#a89880]">
                                <span className="inline-flex items-center gap-1 text-[#d97068]">
                                  <Heart size={11} />
                                  <span>HP {preview.hp}</span>
                                </span>
                                <span className="inline-flex items-center gap-1 text-[#7ba7ef]">
                                  <Flame size={11} />
                                  <span>MP {preview.mp}</span>
                                </span>
                                <span className="inline-flex items-center gap-1 text-[#dfb563]">
                                  <Zap size={11} />
                                  <span>ST {preview.st}</span>
                                </span>
                                <span className="inline-flex items-center gap-1 text-[#ddd0b8]">
                                  <Shield size={11} />
                                  <span>AC {preview.ac}</span>
                                </span>
                                <span className="text-[#8d7e69] truncate">
                                  · {cls.knownSpells.length} spells, {cls.knownAbilities.length} skills
                                </span>
                              </div>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Background Origin Selector */}
                <div className="bg-[#1b1612]/98 border-2 border-[#5c4830] p-5 space-y-3.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-sm font-serif font-semibold text-[#f4ead5]">
                      Background Origin
                    </h3>
                    <span className="text-[11px] text-[#b6a68d]">
                      Adds origin stat bonuses &amp; faction standing
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {origins.map((origin) => {
                      const selected = draft.originId === origin.id;
                      return (
                        <button
                          key={origin.id}
                          type="button"
                          data-testid={`creator-origin-${origin.id}`}
                          onClick={() => handleSelectOrigin(origin.id)}
                          className={`p-3 border-2 text-left transition-colors cursor-pointer space-y-1 ${
                            selected
                              ? 'bg-[#282017] border-[#dfb563]'
                              : 'bg-[#14100d] border-[#3d3021] hover:border-[#6e573b]'
                          }`}
                        >
                          <div className="text-xs font-serif font-semibold text-[#f4ead5]">
                            {origin.name}
                          </div>
                          <div className="text-[11px] font-mono text-[#dfb563]">
                            {origin.tagline}
                          </div>
                          <p className="text-[11px] text-[#b6a68d] leading-snug">
                            {origin.summary}
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  {/* Step 2 Footer Navigation */}
                  <div className="pt-3 border-t border-[#4d3c28] flex items-center justify-between gap-3">
                    <button
                      type="button"
                      data-testid="creator-prev-btn"
                      onClick={handlePrevStep}
                      className="min-h-[44px] px-4 py-2 bg-[#241d17] hover:bg-[#2d251d] border-2 border-[#5c4830] text-xs font-medium text-[#f4ead5] inline-flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <ArrowLeft size={14} />
                      <span>Back: Name</span>
                    </button>

                    <button
                      type="button"
                      data-testid="creator-next-btn"
                      onClick={handleNextStep}
                      className="min-h-[44px] px-5 py-2.5 bg-[#dfb563] hover:bg-[#ecc981] border-2 border-[#f4d793] text-[#120f0c] text-xs font-serif font-bold uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <span>Next: Allocate Stats</span>
                      <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              </motion.section>
            )}

            {/* STEP 3: ALLOCATE BONUS STATS ABOVE FIXED CLASS BASE */}
            {step === 3 && (
              <motion.section
                key="step-stats"
                data-testid="creator-step-panel-3"
                initial={{ opacity: 0.85, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0.85, x: 8 }}
                transition={{ duration: 0.16 }}
                className="bg-[#1b1612]/98 border-2 border-[#5c4830] p-4 sm:p-5 space-y-3.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#4d3c28] pb-3">
                  <div>
                    <h2 className="text-base font-serif font-semibold text-[#f4ead5]">
                      Step 3: Allocate Bonus Stats
                    </h2>
                    <p className="text-xs text-[#b6a68d] mt-0.5">
                      Built on <span className="text-[#dfb563] font-medium">{selectedClass.name}</span> fixed base stats + <span className="text-[#f4ead5]">{selectedOrigin.name}</span>. Cap {config.maxAttribute}.
                    </p>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <span
                      data-testid="creator-remaining-points"
                      className={`px-3 py-1.5 border-2 text-xs font-mono font-bold tabular-nums ${
                        remainingPoints > 0
                          ? 'bg-[#2a2117] border-[#dfb563] text-[#dfb563]'
                          : 'bg-[#192b21] border-[#59a976] text-[#7ad69b]'
                      }`}
                    >
                      {remainingPoints} / {config.bonusAttributePoints} pts left
                    </span>
                    <button
                      type="button"
                      data-testid="creator-reset-stats-btn"
                      onClick={() => {
                        audioService.playUiSound('click');
                        setDraft((prev) => ({
                          ...prev,
                          bonusAllocation: createEmptyAllocation(),
                        }));
                      }}
                      className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 bg-[#241d17] hover:bg-[#2d251d] border-2 border-[#5c4830] text-xs text-[#ddd0b8] cursor-pointer transition-colors"
                    >
                      <RotateCcw size={12} />
                      <span>Reset</span>
                    </button>
                  </div>
                </div>

                {/* Compact Live Derived Vitals Strip (no portrait clutter) */}
                <div className="grid grid-cols-4 gap-2 text-center font-mono tabular-nums">
                  <div className="bg-[#14100d] border border-[#3d3021] py-1.5">
                    <div className="text-[10px] text-[#9d8e77]">HP</div>
                    <div
                      data-testid="creator-stats-hp"
                      className="text-sm font-bold text-[#cf564e]"
                    >
                      {previewAgent.stats.maxHp}
                    </div>
                  </div>
                  <div className="bg-[#14100d] border border-[#3d3021] py-1.5">
                    <div className="text-[10px] text-[#9d8e77]">Mana</div>
                    <div
                      data-testid="creator-stats-mp"
                      className="text-sm font-bold text-[#6c9be8]"
                    >
                      {previewAgent.stats.maxMana}
                    </div>
                  </div>
                  <div className="bg-[#14100d] border border-[#3d3021] py-1.5">
                    <div className="text-[10px] text-[#9d8e77]">Stamina</div>
                    <div
                      data-testid="creator-stats-st"
                      className="text-sm font-bold text-[#dfb563]"
                    >
                      {previewAgent.stats.maxStamina}
                    </div>
                  </div>
                  <div className="bg-[#14100d] border border-[#3d3021] py-1.5">
                    <div className="text-[10px] text-[#9d8e77]">AC</div>
                    <div
                      data-testid="creator-stats-ac"
                      className="text-sm font-bold text-[#f4ead5]"
                    >
                      {previewAgent.stats.ac}
                    </div>
                  </div>
                </div>

                <div className="divide-y divide-[#3d3021]">
                  {ATTRIBUTE_LIST.map((attr) => {
                    const meta = ATTRIBUTE_META[attr];
                    const classBase = selectedClass.baseAttributes[attr] ?? 10;
                    const originBonus = selectedOrigin.attributeBonuses[attr] || 0;
                    const fixedBase = baseWithOrigin[attr];
                    const total = totalAttributes[attr];
                    const added = draft.bonusAllocation[attr] || 0;
                    const isPrimary = primaryAttrs.includes(attr);
                    const canDec = added > 0;
                    const canInc = remainingPoints > 0 && total < config.maxAttribute;
                    const fixedPct = Math.min(
                      100,
                      Math.round((fixedBase / config.maxAttribute) * 100)
                    );
                    const bonusPct = Math.min(
                      100 - fixedPct,
                      Math.round((added / config.maxAttribute) * 100)
                    );

                    return (
                      <div
                        key={attr}
                        data-testid={`creator-attr-row-${attr}`}
                        className="py-2 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span
                              className={`text-xs font-mono font-bold w-8 ${
                                isPrimary ? 'text-[#dfb563]' : 'text-[#b6a68d]'
                              }`}
                            >
                              {meta.short}
                            </span>
                            <span className="text-xs font-serif font-semibold text-[#f4ead5]">
                              {meta.label}
                            </span>
                            <span className="text-[11px] font-mono text-[#9d8e77] tabular-nums">
                              Class {classBase}
                              {originBonus !== 0
                                ? ` ${originBonus > 0 ? '+' : ''}${originBonus} Origin`
                                : ''}
                            </span>
                            {added > 0 && (
                              <span className="text-[11px] font-mono font-bold text-[#7ad69b] tabular-nums">
                                +{added} Bonus
                              </span>
                            )}
                          </div>

                          {/* Segmented Pixel Stat Bar */}
                          <div className="h-2.5 w-full bg-[#120f0c] border border-[#4d3c28] flex overflow-hidden">
                            <div
                              className={isPrimary ? 'bg-[#dfb563] h-full' : 'bg-[#8d7653] h-full'}
                              style={{ width: `${fixedPct}%` }}
                            />
                            {bonusPct > 0 && (
                              <div
                                className="bg-[#59a976] h-full border-l border-[#120f0c]"
                                style={{ width: `${bonusPct}%` }}
                              />
                            )}
                          </div>

                          <p className="text-[11px] text-[#9d8e77] truncate">{meta.role}</p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                          <button
                            type="button"
                            data-testid={`creator-attr-dec-${attr}`}
                            aria-label={`Decrease ${meta.label}`}
                            disabled={!canDec}
                            onClick={() => {
                              audioService.playUiSound('click');
                              setDraft((prev) =>
                                adjustAttributeAllocation(prev, attr, -1, classes, origins, config)
                              );
                            }}
                            className="w-10 h-10 bg-[#241d17] hover:bg-[#2d251d] disabled:opacity-35 disabled:cursor-not-allowed border-2 border-[#5c4830] flex items-center justify-center text-[#f4ead5] cursor-pointer transition-colors"
                          >
                            <Minus size={14} />
                          </button>

                          <div className="w-16 text-center font-mono tabular-nums">
                            <div
                              data-testid={`creator-attr-val-${attr}`}
                              className="text-base font-bold text-[#f4ead5] leading-none"
                            >
                              {total}
                            </div>
                            <div className="text-[10px] text-[#b6a68d] mt-0.5">
                              ({formatModifier(total)})
                            </div>
                          </div>

                          <button
                            type="button"
                            data-testid={`creator-attr-inc-${attr}`}
                            aria-label={`Increase ${meta.label}`}
                            disabled={!canInc}
                            onClick={() => {
                              audioService.playUiSound('click');
                              setDraft((prev) =>
                                adjustAttributeAllocation(prev, attr, 1, classes, origins, config)
                              );
                            }}
                            className="w-10 h-10 bg-[#241d17] hover:bg-[#2d251d] disabled:opacity-35 disabled:cursor-not-allowed border-2 border-[#5c4830] flex items-center justify-center text-[#f4ead5] cursor-pointer transition-colors"
                          >
                            <Plus size={14} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Step 3 Footer Navigation */}
                <div className="pt-4 border-t border-[#4d3c28] flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    data-testid="creator-prev-btn"
                    onClick={handlePrevStep}
                    className="min-h-[46px] px-4 py-2 bg-[#241d17] hover:bg-[#2d251d] border-2 border-[#5c4830] text-xs font-medium text-[#f4ead5] inline-flex items-center gap-2 cursor-pointer transition-colors"
                  >
                    <ArrowLeft size={14} />
                    <span>Back: Class</span>
                  </button>

                  <button
                    type="button"
                    data-testid="creator-next-btn"
                    onClick={handleNextStep}
                    className="min-h-[46px] px-5 py-2.5 bg-[#dfb563] hover:bg-[#ecc981] border-2 border-[#f4d793] text-[#120f0c] font-serif font-bold text-xs uppercase tracking-wider inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>Review &amp; Confirm</span>
                    <ArrowRight size={14} />
                  </button>
                </div>
              </motion.section>
            )}

            {/* STEP 4: HERO PORTRAIT & FINAL CONFIRMATION */}
            {step === 4 && (
              <motion.section
                key="step-confirm"
                data-testid="creator-step-panel-4"
                initial={{ opacity: 0.85, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0.85, y: -8 }}
                transition={{ duration: 0.18 }}
                className="space-y-4"
              >
                <div
                  data-testid="creator-hero-preview"
                  className="bg-[#1b1612]/98 border-2 border-[#dfb563]/80 overflow-hidden shadow-2xl"
                >
                  <div className="grid grid-cols-1 md:grid-cols-12">
                    {/* Left: Bound Class Pixel Portrait Showcase */}
                    <div className="md:col-span-5 relative bg-[#120f0c] border-b-2 md:border-b-0 md:border-r-2 border-[#4d3c28] min-h-[280px] sm:min-h-[340px] flex flex-col">
                      <div className="relative flex-1 overflow-hidden">
                        <img
                          src={assetService.getAvatarUrl(selectedClass.defaultPortrait)}
                          alt={draft.name || selectedClass.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-top"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#120f0c] via-[#120f0c]/25 to-transparent" />
                        <div className="absolute top-3 left-3 px-2.5 py-1 bg-[#120f0c]/90 border border-[#dfb563]/70 text-[10px] font-mono uppercase tracking-wider text-[#dfb563]">
                          {selectedClass.name}
                        </div>
                        <div className="absolute bottom-4 left-4 right-4">
                          <div className="text-xs text-[#dfb563] font-medium truncate">
                            {selectedClass.name} · {selectedOrigin.name}
                          </div>
                          <div className="flex items-baseline justify-between gap-2 mt-0.5">
                            <h2
                              data-testid="creator-preview-name"
                              className="text-2xl font-serif font-semibold text-[#f4ead5] truncate"
                            >
                              {draft.name.trim() || 'Unnamed Hero'}
                            </h2>
                            <span className="text-xs font-mono text-[#ddd0b8] tabular-nums shrink-0">
                              Lv.1 · {previewAgent.gold}g
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Right: Complete Final Sheet & Confirmation */}
                    <div className="md:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-5">
                      <div className="space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#4d3c28] pb-3">
                          <div>
                            <h3 className="text-sm font-serif font-semibold text-[#f4ead5]">
                              Confirm Your Hero
                            </h3>
                            <p className="text-xs text-[#b6a68d] mt-0.5">
                              Review your identity, class loadout, and final stats before entering {SAVE_PROFILE_LABELS[profileId]}.
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5">
                            {(
                              [
                                { s: 1 as CreatorStep, label: 'Name' },
                                { s: 2 as CreatorStep, label: 'Class' },
                                { s: 3 as CreatorStep, label: 'Stats' },
                              ]
                            ).map((jump) => (
                              <button
                                key={jump.s}
                                type="button"
                                onClick={() => goToStep(jump.s)}
                                className="px-2 py-1 bg-[#241d17] hover:bg-[#2d251d] border border-[#5c4830] text-[10px] font-mono text-[#ddd0b8] inline-flex items-center gap-1 cursor-pointer transition-colors"
                              >
                                <Pencil size={10} className="text-[#dfb563]" />
                                <span>{jump.label}</span>
                              </button>
                            ))}
                          </div>
                        </div>

                        {error && (
                          <p
                            data-testid="creator-error"
                            role="alert"
                            className="text-xs text-rose-300 bg-rose-950/50 border border-rose-500/40 px-3 py-2"
                          >
                            {error}
                          </p>
                        )}

                        {/* Derived Vitals */}
                        <div className="grid grid-cols-4 gap-2 text-center font-mono tabular-nums">
                          <div className="bg-[#14100d] border border-[#3d3021] py-2.5">
                            <div className="text-[10px] text-[#9d8e77]">HP</div>
                            <div
                              data-testid="creator-preview-hp"
                              className="text-base font-bold text-[#cf564e] mt-0.5"
                            >
                              {previewAgent.stats.maxHp}
                            </div>
                          </div>
                          <div className="bg-[#14100d] border border-[#3d3021] py-2.5">
                            <div className="text-[10px] text-[#9d8e77]">Mana</div>
                            <div
                              data-testid="creator-preview-mp"
                              className="text-base font-bold text-[#6c9be8] mt-0.5"
                            >
                              {previewAgent.stats.maxMana}
                            </div>
                          </div>
                          <div className="bg-[#14100d] border border-[#3d3021] py-2.5">
                            <div className="text-[10px] text-[#9d8e77]">Stamina</div>
                            <div
                              data-testid="creator-preview-st"
                              className="text-base font-bold text-[#dfb563] mt-0.5"
                            >
                              {previewAgent.stats.maxStamina}
                            </div>
                          </div>
                          <div className="bg-[#14100d] border border-[#3d3021] py-2.5">
                            <div className="text-[10px] text-[#9d8e77]">AC</div>
                            <div
                              data-testid="creator-preview-ac"
                              className="text-base font-bold text-[#f4ead5] mt-0.5"
                            >
                              {previewAgent.stats.ac}
                            </div>
                          </div>
                        </div>

                        {/* Final 6 Attributes */}
                        <div className="grid grid-cols-6 gap-1.5 font-mono tabular-nums">
                          {ATTRIBUTE_LIST.map((attr) => {
                            const total = totalAttributes[attr];
                            const added = draft.bonusAllocation[attr] || 0;
                            const isPrimary = primaryAttrs.includes(attr);
                            return (
                              <div
                                key={attr}
                                className={`py-2 px-1 text-center border ${
                                  added > 0
                                    ? 'bg-[#192b21] border-[#59a976]/80'
                                    : isPrimary
                                      ? 'bg-[#2a2117] border-[#dfb563]/60'
                                      : 'bg-[#14100d] border-[#382c1e]'
                                }`}
                              >
                                <div className="text-[9px] text-[#9d8e77]">
                                  {ATTRIBUTE_META[attr].short}
                                </div>
                                <div className="text-sm font-bold text-[#f4ead5] leading-tight mt-0.5">
                                  {total}
                                </div>
                                <div className="text-[9px] text-[#b6a68d]">
                                  {formatModifier(total)}
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* Loadout Summary */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-xs">
                          <div className="p-3 bg-[#14100d] border border-[#382c1e] space-y-1">
                            <div className="text-[10px] font-mono uppercase tracking-wider text-[#9d8e77]">
                              Starting Gear
                            </div>
                            <div className="text-[#f4ead5] leading-relaxed">
                              {mainHandName}
                              {offHandName ? ` · ${offHandName}` : ''}
                              {` · ${bodyName}`}
                            </div>
                          </div>

                          <div className="p-3 bg-[#14100d] border border-[#382c1e] space-y-1">
                            <div className="text-[10px] font-mono uppercase tracking-wider text-[#9d8e77]">
                              Spells &amp; Combat Skills
                            </div>
                            <div className="text-[#ddd0b8] leading-relaxed">
                              {[
                                ...previewAgent.knownSpells.map((s) => s.name),
                                ...previewAgent.knownAbilities.map(
                                  (id) => abilities[id]?.name || id
                                ),
                              ].join(' · ') || 'None'}
                            </div>
                          </div>
                        </div>

                        {remainingPoints > 0 && (
                          <div className="px-3 py-2 bg-[#2a2117] border border-[#dfb563]/50 text-[11px] text-[#dfb563] flex items-center justify-between gap-2">
                            <span>
                              You still have {remainingPoints} unspent bonus stat point
                              {remainingPoints === 1 ? '' : 's'}.
                            </span>
                            <button
                              type="button"
                              onClick={() => goToStep(3)}
                              className="underline font-semibold cursor-pointer shrink-0"
                            >
                              Spend Points
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Final Confirmation Footer */}
                      <div className="pt-4 border-t border-[#4d3c28] flex flex-wrap items-center justify-between gap-3">
                        <button
                          type="button"
                          data-testid="creator-prev-btn"
                          onClick={handlePrevStep}
                          className="min-h-[46px] px-4 py-2 bg-[#241d17] hover:bg-[#2d251d] border-2 border-[#5c4830] text-xs font-medium text-[#f4ead5] inline-flex items-center gap-2 cursor-pointer transition-colors"
                        >
                          <ArrowLeft size={14} />
                          <span>Back: Stats</span>
                        </button>

                        <button
                          type="button"
                          data-testid="creator-begin-btn"
                          onClick={handleSubmit}
                          className="min-h-[48px] px-6 py-2.5 bg-[#dfb563] hover:bg-[#ecc981] border-2 border-[#f4d793] text-[#120f0c] font-serif font-bold text-xs uppercase tracking-wider inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Sparkles size={15} />
                          <span>Begin Adventure</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.section>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};
