import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Check, Dices, Minus, Plus, RotateCcw, Sparkles } from 'lucide-react';
import {
  adjustAttributeAllocation,
  ATTRIBUTE_LIST,
  ATTRIBUTE_META,
  BONUS_ATTRIBUTE_POINTS,
  buildCustomPlayerAgent,
  CharacterDraft,
  createDefaultCharacterDraft,
  createEmptyAllocation,
  generateRandomHeroName,
  getClassPreset,
  getOriginPreset,
  getRemainingAttributePoints,
  getTotalAttributes,
  HERO_CLASSES,
  HERO_ORIGINS,
  HERO_PORTRAITS,
  HeroClassId,
  HeroOriginId,
  MAX_ATTRIBUTE,
  validateCharacterDraft,
} from '../services/characterCreatorService';
import { SaveProfileId, SAVE_PROFILE_LABELS } from '../services/storageService';
import { assetService } from '../services/assetService';
import { audioService } from '../services/audioService';
import { ITEM_DEFINITIONS } from '../static/itemData';
import { ABILITIES } from '../static/abilityData';

interface CharacterCreatorProps {
  profileId: SaveProfileId;
  onConfirm: (draft: CharacterDraft) => void;
  onBack: () => void;
}

const formatModifier = (score: number): string => {
  const mod = Math.floor((score - 10) / 2);
  return mod >= 0 ? `+${mod}` : `${mod}`;
};

export const CharacterCreator: React.FC<CharacterCreatorProps> = ({
  profileId,
  onConfirm,
  onBack,
}) => {
  const [draft, setDraft] = useState<CharacterDraft>(() =>
    createDefaultCharacterDraft('spellblade')
  );
  const [manualPortrait, setManualPortrait] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedClass = useMemo(() => getClassPreset(draft.classId), [draft.classId]);
  const selectedOrigin = useMemo(() => getOriginPreset(draft.originId), [draft.originId]);
  const totalAttributes = useMemo(() => getTotalAttributes(draft), [draft]);
  const remainingPoints = useMemo(() => getRemainingAttributePoints(draft), [draft]);
  const previewAgent = useMemo(() => buildCustomPlayerAgent(draft), [draft]);

  const handleSelectClass = (classId: HeroClassId) => {
    audioService.playUiSound('click');
    const cls = getClassPreset(classId);
    setDraft((prev) => ({
      ...prev,
      classId,
      portraitId: manualPortrait ? prev.portraitId : cls.defaultPortrait,
      bonusAllocation: createEmptyAllocation(),
    }));
  };

  const handleSelectOrigin = (originId: HeroOriginId) => {
    audioService.playUiSound('click');
    setDraft((prev) => ({
      ...prev,
      originId,
    }));
  };

  const handleSelectPortrait = (portraitId: string) => {
    audioService.playUiSound('click');
    setManualPortrait(true);
    setDraft((prev) => ({ ...prev, portraitId }));
  };

  const handleRandomName = () => {
    audioService.playUiSound('click');
    setError(null);
    setDraft((prev) => ({
      ...prev,
      name: generateRandomHeroName(prev.classId, prev.name),
    }));
  };

  const handleSubmit = () => {
    const check = validateCharacterDraft(draft);
    if (!check.ok) {
      setError(check.error || 'Please review your character details.');
      return;
    }
    audioService.playUiSound('click');
    onConfirm({
      ...draft,
      name: draft.name.trim(),
    });
  };

  const mainHandName = previewAgent.equipment.mainHand
    ? ITEM_DEFINITIONS[previewAgent.equipment.mainHand]?.name || previewAgent.equipment.mainHand
    : 'Unarmed';
  const bodyName = previewAgent.equipment.body
    ? ITEM_DEFINITIONS[previewAgent.equipment.body]?.name || previewAgent.equipment.body
    : 'Traveler Tunic';
  const offHandName = previewAgent.equipment.offHand
    ? ITEM_DEFINITIONS[previewAgent.equipment.offHand]?.name || previewAgent.equipment.offHand
    : null;

  return (
    <div
      data-testid="character-creator"
      className="h-full w-full bg-[#120f0c] flex flex-col overflow-hidden relative"
    >
      {/* Subtle Warm Backdrop */}
      <div
        className="fixed inset-0 bg-cover bg-center opacity-14 sepia-[30%] pointer-events-none"
        style={{ backgroundImage: `url("${assetService.getWorldMapUrl()}")` }}
      />
      <div className="fixed inset-0 bg-gradient-to-b from-[#120f0c]/90 via-[#120f0c]/85 to-[#120f0c] pointer-events-none" />

      {/* Top Header Bar */}
      <header className="relative z-10 px-4 sm:px-8 py-3.5 border-b border-[#e8ce9e]/14 bg-[#1b1612]/96 flex items-center justify-between gap-4 shrink-0">
        <button
          type="button"
          data-testid="creator-back-btn"
          onClick={() => {
            audioService.playUiSound('click');
            onBack();
          }}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[#241d17] hover:bg-[#2d251d] border border-[#e8ce9e]/16 text-xs font-medium text-[#f4ead5] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <ArrowLeft size={14} />
          <span>Back</span>
        </button>

        <div className="text-center min-w-0">
          <h1 className="text-base sm:text-lg font-serif font-semibold text-[#f4ead5] truncate">
            Create Your Hero
          </h1>
          <div className="text-[11px] text-[#b6a68d] font-mono truncate">
            {SAVE_PROFILE_LABELS[profileId]} · New Journey
          </div>
        </div>

        <button
          type="button"
          data-testid="creator-begin-top-btn"
          onClick={handleSubmit}
          className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-xl bg-[#dfb563] hover:bg-[#ecc981] text-[#120f0c] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <span className="sm:hidden">Begin</span>
          <span className="hidden sm:inline">Begin Adventure</span>
          <Check size={14} />
        </button>
      </header>

      {/* Main Scrollable Split Workspace */}
      <div className="relative z-10 flex-1 overflow-y-auto px-4 sm:px-8 py-5 sm:py-6">
        <motion.div
          initial={{ opacity: 0.92, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start"
        >
          {/* Left Column: Character Configuration (7 cols) */}
          <div className="lg:col-span-7 space-y-5">
            {/* Section 1: Name & Portrait */}
            <section className="rounded-2xl bg-[#1b1612]/96 border border-[#e8ce9e]/16 p-5 space-y-4">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-sm font-serif font-semibold text-[#f4ead5]">
                  01. Identity &amp; Portrait
                </h2>
                <span className="text-[11px] font-mono text-[#9d8e77] tabular-nums">
                  {draft.name.trim().length}/28
                </span>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  data-testid="creator-name-input"
                  aria-label="Hero Name"
                  value={draft.name}
                  maxLength={28}
                  onChange={(e) => {
                    setError(null);
                    setDraft((prev) => ({ ...prev, name: e.target.value }));
                  }}
                  placeholder="Enter hero name..."
                  className="flex-1 min-h-[42px] px-3.5 py-2 rounded-xl bg-[#120f0c] border border-[#e8ce9e]/16 focus:border-[#dfb563]/75 focus:outline-none text-sm text-[#f4ead5] placeholder:text-[#70624f] transition-colors"
                />
                <button
                  type="button"
                  data-testid="creator-random-name-btn"
                  onClick={handleRandomName}
                  className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#241d17] hover:bg-[#2d251d] border border-[#e8ce9e]/16 text-xs font-medium text-[#f4ead5] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Dices size={14} className="text-[#dfb563]" />
                  <span>Random</span>
                </button>
              </div>

              {error && (
                <p
                  data-testid="creator-error"
                  role="alert"
                  className="text-xs text-rose-300"
                >
                  {error}
                </p>
              )}

              {/* 5 Portrait Options */}
              <div className="grid grid-cols-5 gap-2.5 pt-1">
                {HERO_PORTRAITS.map((portrait) => {
                  const selected = draft.portraitId === portrait.id;
                  return (
                    <button
                      key={portrait.id}
                      type="button"
                      data-testid={`creator-portrait-${portrait.id}`}
                      onClick={() => handleSelectPortrait(portrait.id)}
                      className={`group rounded-xl overflow-hidden border transition-all cursor-pointer text-left bg-[#120f0c] ${
                        selected
                          ? 'border-[#dfb563] ring-1 ring-[#dfb563]/55'
                          : 'border-[#e8ce9e]/14 hover:border-[#e8ce9e]/30'
                      }`}
                    >
                      <div className="aspect-square w-full overflow-hidden bg-[#1b1612]">
                        <img
                          src={assetService.getAvatarUrl(portrait.id)}
                          alt={portrait.label}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-200"
                        />
                      </div>
                      <div className="px-1 py-1.5 text-[10px] font-medium text-center truncate text-[#ddd0b8]">
                        {portrait.shortLabel}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Section 2: Class Selection */}
            <section className="rounded-2xl bg-[#1b1612]/96 border border-[#e8ce9e]/16 p-5 space-y-3.5">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-sm font-serif font-semibold text-[#f4ead5]">
                  02. Calling &amp; Class
                </h2>
                <span className="text-xs text-[#b6a68d]">
                  Sets starting weapons, spells &amp; base stats
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {HERO_CLASSES.map((cls) => {
                  const selected = draft.classId === cls.id;
                  return (
                    <button
                      key={cls.id}
                      type="button"
                      data-testid={`creator-class-${cls.id}`}
                      onClick={() => handleSelectClass(cls.id)}
                      className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer space-y-1 ${
                        selected
                          ? 'bg-[#241d17] border-[#dfb563]/75'
                          : 'bg-[#14100d] border-[#e8ce9e]/12 hover:border-[#e8ce9e]/26'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-sm font-serif font-semibold text-[#f4ead5]">
                          {cls.name}
                        </span>
                        <span className="text-[11px] font-mono text-[#dfb563] tabular-nums shrink-0">
                          {cls.startingGold}g
                        </span>
                      </div>
                      <div className="text-[11px] font-medium text-[#b6a68d]">
                        {cls.tagline}
                      </div>
                      <p className="text-xs text-[#b6a68d]/90 leading-relaxed pt-0.5">
                        {cls.summary}
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Section 3: Origin / Background */}
            <section className="rounded-2xl bg-[#1b1612]/96 border border-[#e8ce9e]/16 p-5 space-y-3.5">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-sm font-serif font-semibold text-[#f4ead5]">
                  03. Background Origin
                </h2>
                <span className="text-xs text-[#b6a68d]">
                  Shapes starting NPC relations &amp; faction standing
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {HERO_ORIGINS.map((origin) => {
                  const selected = draft.originId === origin.id;
                  return (
                    <button
                      key={origin.id}
                      type="button"
                      data-testid={`creator-origin-${origin.id}`}
                      onClick={() => handleSelectOrigin(origin.id)}
                      className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer space-y-1 ${
                        selected
                          ? 'bg-[#241d17] border-[#dfb563]/75'
                          : 'bg-[#14100d] border-[#e8ce9e]/12 hover:border-[#e8ce9e]/26'
                      }`}
                    >
                      <div className="text-sm font-serif font-semibold text-[#f4ead5]">
                        {origin.name}
                      </div>
                      <div className="text-[11px] font-mono text-[#dfb563]">
                        {origin.tagline}
                      </div>
                      <p className="text-xs text-[#b6a68d] leading-relaxed pt-0.5">
                        {origin.summary}
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Section 4: Attribute Point-Buy */}
            <section className="rounded-2xl bg-[#1b1612]/96 border border-[#e8ce9e]/16 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-serif font-semibold text-[#f4ead5]">
                    04. Attributes
                  </h2>
                  <p className="text-xs text-[#b6a68d]">
                    Distribute up to {BONUS_ATTRIBUTE_POINTS} bonus points (cap {MAX_ATTRIBUTE})
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <span
                    data-testid="creator-remaining-points"
                    className={`text-xs font-mono font-semibold tabular-nums ${
                      remainingPoints > 0 ? 'text-[#dfb563]' : 'text-[#59a976]'
                    }`}
                  >
                    {remainingPoints} pts left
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
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#241d17] hover:bg-[#2d251d] border border-[#e8ce9e]/14 text-[11px] text-[#ddd0b8] cursor-pointer transition-colors"
                  >
                    <RotateCcw size={12} />
                    <span>Reset</span>
                  </button>
                </div>
              </div>

              <div className="divide-y divide-[#e8ce9e]/10">
                {ATTRIBUTE_LIST.map((attr) => {
                  const meta = ATTRIBUTE_META[attr];
                  const total = totalAttributes[attr];
                  const added = draft.bonusAllocation[attr] || 0;
                  const canDec = added > 0;
                  const canInc = remainingPoints > 0 && total < MAX_ATTRIBUTE;

                  return (
                    <div
                      key={attr}
                      data-testid={`creator-attr-row-${attr}`}
                      className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-baseline gap-2">
                          <span className="text-xs font-mono font-semibold text-[#dfb563] w-8">
                            {meta.short}
                          </span>
                          <span className="text-xs font-medium text-[#f4ead5]">
                            {meta.label}
                          </span>
                          {added > 0 && (
                            <span className="text-[11px] font-mono text-[#59a976] tabular-nums">
                              +{added}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#9d8e77] truncate mt-0.5">
                          {meta.role}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          data-testid={`creator-attr-dec-${attr}`}
                          aria-label={`Decrease ${meta.label}`}
                          disabled={!canDec}
                          onClick={() => {
                            audioService.playUiSound('click');
                            setDraft((prev) => adjustAttributeAllocation(prev, attr, -1));
                          }}
                          className="w-9 h-9 rounded-lg bg-[#241d17] hover:bg-[#2d251d] disabled:opacity-35 disabled:cursor-not-allowed border border-[#e8ce9e]/14 flex items-center justify-center text-[#f4ead5] cursor-pointer transition-colors"
                        >
                          <Minus size={14} />
                        </button>

                        <div className="w-16 text-center font-mono tabular-nums">
                          <div
                            data-testid={`creator-attr-val-${attr}`}
                            className="text-sm font-semibold text-[#f4ead5] leading-none"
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
                            setDraft((prev) => adjustAttributeAllocation(prev, attr, 1));
                          }}
                          className="w-9 h-9 rounded-lg bg-[#241d17] hover:bg-[#2d251d] disabled:opacity-35 disabled:cursor-not-allowed border border-[#e8ce9e]/14 flex items-center justify-center text-[#f4ead5] cursor-pointer transition-colors"
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Right Column: Sticky Live Hero Preview Card (5 cols) */}
          <aside className="lg:col-span-5 lg:sticky lg:top-0">
            <div
              data-testid="creator-hero-preview"
              className="rounded-2xl bg-[#1b1612]/96 border border-[#e8ce9e]/18 overflow-hidden shadow-2xl"
            >
              {/* Hero Portrait Banner */}
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#120f0c]">
                <img
                  src={assetService.getAvatarUrl(draft.portraitId)}
                  alt={draft.name || 'Hero Preview'}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#1b1612] via-[#1b1612]/35 to-transparent" />
                <div className="absolute bottom-4 left-5 right-5">
                  <div className="text-xs text-[#dfb563] font-medium">
                    {selectedClass.name} · {selectedOrigin.name}
                  </div>
                  <div className="flex items-baseline justify-between gap-2 mt-0.5">
                    <h2 className="text-2xl font-serif font-semibold text-[#f4ead5] truncate">
                      {draft.name.trim() || 'Unnamed Hero'}
                    </h2>
                    <span className="text-xs font-mono text-[#ddd0b8] tabular-nums shrink-0">
                      Lv.1 · {previewAgent.gold}g
                    </span>
                  </div>
                </div>
              </div>

              {/* Live Derived Stats & Loadout */}
              <div className="p-5 space-y-4">
                {/* Vitals Row */}
                <div className="grid grid-cols-4 gap-2 pb-4 border-b border-[#e8ce9e]/12 text-center font-mono tabular-nums">
                  <div>
                    <div className="text-[10px] text-[#9d8e77]">HP</div>
                    <div
                      data-testid="creator-preview-hp"
                      className="text-base font-semibold text-[#cf564e] mt-0.5"
                    >
                      {previewAgent.stats.maxHp}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#9d8e77]">Mana</div>
                    <div
                      data-testid="creator-preview-mp"
                      className="text-base font-semibold text-[#6c9be8] mt-0.5"
                    >
                      {previewAgent.stats.maxMana}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#9d8e77]">Stamina</div>
                    <div
                      data-testid="creator-preview-st"
                      className="text-base font-semibold text-[#dfb563] mt-0.5"
                    >
                      {previewAgent.stats.maxStamina}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#9d8e77]">AC</div>
                    <div
                      data-testid="creator-preview-ac"
                      className="text-base font-semibold text-[#f4ead5] mt-0.5"
                    >
                      {previewAgent.stats.ac}
                    </div>
                  </div>
                </div>

                {/* Starting Gear */}
                <div className="space-y-1.5 text-xs">
                  <div className="text-[11px] font-medium text-[#b6a68d]">Starting Gear</div>
                  <div className="text-[#f4ead5]">
                    {mainHandName}
                    {offHandName ? ` · ${offHandName}` : ''}
                    {` · ${bodyName}`}
                  </div>
                </div>

                {/* Starting Spells & Skills */}
                <div className="space-y-1.5 text-xs">
                  <div className="text-[11px] font-medium text-[#b6a68d]">
                    Spells &amp; Combat Skills
                  </div>
                  <div className="text-[#ddd0b8] leading-relaxed">
                    {[
                      ...previewAgent.knownSpells.map((s) => s.name),
                      ...previewAgent.knownAbilities.map((id) => ABILITIES[id]?.name || id),
                    ].join(' · ')}
                  </div>
                </div>

                {/* Primary Confirm Button */}
                <div className="pt-2">
                  <button
                    type="button"
                    data-testid="creator-begin-btn"
                    onClick={handleSubmit}
                    className="w-full min-h-[46px] py-3 px-4 rounded-xl bg-[#dfb563] hover:bg-[#ecc981] text-[#120f0c] font-semibold text-xs tracking-wide flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Sparkles size={15} />
                    <span>Begin Adventure in {SAVE_PROFILE_LABELS[profileId]}</span>
                  </button>
                  {remainingPoints > 0 && (
                    <p className="mt-2 text-[11px] text-[#9d8e77] text-center">
                      Tip: You still have {remainingPoints} unspent attribute point
                      {remainingPoints === 1 ? '' : 's'} left.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </aside>
        </motion.div>
      </div>
    </div>
  );
};
