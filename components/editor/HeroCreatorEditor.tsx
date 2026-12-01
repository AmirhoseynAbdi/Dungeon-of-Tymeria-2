import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Crown,
  Flame,
  Heart,
  Minus,
  Plus,
  RotateCcw,
  Save,
  Search,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Sword,
  Trash2,
  Upload,
  Users,
  Zap,
} from 'lucide-react';
import { Attribute, FactionDefinition, ItemDefinition, Spell, Ability, Agent } from '../../types';
import {
  ATTRIBUTE_LIST,
  ATTRIBUTE_META,
  buildCustomPlayerAgent,
  CharacterCreatorConfig,
  createEmptyAllocation,
  getClassPrimaryAttributes,
  HERO_PORTRAITS,
  HeroClassPreset,
  HeroOriginPreset,
} from '../../services/characterCreatorService';
import { modService } from '../../services/modService';
import { assetService } from '../../services/assetService';
import { useGame } from '../../context/GameContext';

interface HeroCreatorEditorProps {
  initialSelectedId?: string | null;
  onBack: () => void;
}

type EditorTab = 'classes' | 'origins' | 'rules';

const formatMod = (val: number): string => {
  const m = Math.floor((val - 10) / 2);
  return m >= 0 ? `+${m}` : `${m}`;
};

const createBlankClass = (): HeroClassPreset => ({
  id: `class_${Date.now().toString().slice(-4)}`,
  name: 'New Hero Class',
  tagline: 'Custom Archetype',
  summary: 'Define this class’s fighting style, lore role, and fixed starting attributes.',
  defaultPortrait: 'valerius.png',
  baseAttributes: { str: 12, dex: 12, con: 12, int: 12, wis: 12, cha: 12 },
  startingGold: 120,
  equipment: {
    mainHand: 'rusty_sword',
    body: 'leather_armor',
  },
  bonusInventory: [{ itemId: 'potion_heal_minor', quantity: 2 }],
  knownSpells: [],
  knownAbilities: ['quick_slash'],
  factions: ['ADVENTURERS'],
});

const createBlankOrigin = (): HeroOriginPreset => ({
  id: `origin_${Date.now().toString().slice(-4)}`,
  name: 'New Origin',
  tagline: '+1 STR · +20 Gold',
  summary: 'Describe where this hero came from and who remembers them.',
  attributeBonuses: { str: 1 },
  bonusGold: 20,
  bonusInventory: [],
  factionStandingDeltas: {},
  npcRelationDeltas: {},
  originTag: `origin_${Date.now().toString().slice(-4)}`,
});

export const HeroCreatorEditor: React.FC<HeroCreatorEditorProps> = ({
  initialSelectedId,
  onBack,
}) => {
  const { actions } = useGame();
  const [activeTab, setActiveTab] = useState<EditorTab>('classes');
  const [classes, setClasses] = useState<HeroClassPreset[]>([]);
  const [origins, setOrigins] = useState<HeroOriginPreset[]>([]);
  const [config, setConfig] = useState<CharacterCreatorConfig>(() =>
    modService.getCharacterCreatorConfig()
  );

  // Reference registries
  const [itemsMap, setItemsMap] = useState<Record<string, ItemDefinition>>({});
  const [spellsMap, setSpellsMap] = useState<Record<string, Spell>>({});
  const [abilitiesMap, setAbilitiesMap] = useState<Record<string, Ability>>({});
  const [factions, setFactions] = useState<FactionDefinition[]>([]);
  const [npcs, setNpcs] = useState<Agent[]>([]);

  // Active form state
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [classForm, setClassForm] = useState<HeroClassPreset>(() => createBlankClass());
  const [selectedOriginId, setSelectedOriginId] = useState<string>('');
  const [originForm, setOriginForm] = useState<HeroOriginPreset>(() => createBlankOrigin());
  const [search, setSearch] = useState('');

  // Inline confirmations & feedback
  const [toast, setToast] = useState<string | null>(null);
  const [confirmDeleteClass, setConfirmDeleteClass] = useState(false);
  const [confirmDeleteOrigin, setConfirmDeleteOrigin] = useState(false);
  const [confirmRestoreDefaults, setConfirmRestoreDefaults] = useState(false);

  // Delta pickers for Origins
  const [newFactionDeltaId, setNewFactionDeltaId] = useState<string>('');
  const [newFactionDeltaVal, setNewFactionDeltaVal] = useState<number>(8);
  const [newNpcDeltaId, setNewNpcDeltaId] = useState<string>('');
  const [newNpcDeltaVal, setNewNpcDeltaVal] = useState<number>(8);

  const portraitUploadRef = useRef<HTMLInputElement | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const loadAll = (targetClassId?: string | null, targetOriginId?: string | null) => {
    const mods = modService.loadMods();
    const mergedClasses = modService.getMergedHeroClasses(mods);
    const mergedOrigins = modService.getMergedHeroOrigins(mods);
    const mergedConfig = modService.getCharacterCreatorConfig(mods);
    const mergedItems = modService.getMergedItems(mods);
    const mergedSpells = modService.getMergedSpells(mods);
    const mergedAbilities = modService.getMergedAbilities(mods);
    const mergedFactions = modService.getMergedFactions(mods);
    const mergedAgents = Object.values(modService.getMergedAgents(mods)).filter(
      (a) => a.id !== 'player' && a.type === 'NPC'
    );

    setClasses(mergedClasses);
    setOrigins(mergedOrigins);
    setConfig(mergedConfig);
    setItemsMap(mergedItems);
    setSpellsMap(mergedSpells);
    setAbilitiesMap(mergedAbilities);
    setFactions(mergedFactions);
    setNpcs(mergedAgents);

    if (mergedFactions[0] && !newFactionDeltaId) {
      setNewFactionDeltaId(mergedFactions[0].id);
    }
    if (mergedAgents[0] && !newNpcDeltaId) {
      setNewNpcDeltaId(mergedAgents[0].id);
    }

    const chosenClass =
      mergedClasses.find((c) => c.id === (targetClassId || selectedClassId)) || mergedClasses[0];
    if (chosenClass) {
      setSelectedClassId(chosenClass.id);
      setClassForm(JSON.parse(JSON.stringify(chosenClass)));
    }

    const chosenOrigin =
      mergedOrigins.find((o) => o.id === (targetOriginId || selectedOriginId)) || mergedOrigins[0];
    if (chosenOrigin) {
      setSelectedOriginId(chosenOrigin.id);
      setOriginForm(JSON.parse(JSON.stringify(chosenOrigin)));
    }

    setConfirmDeleteClass(false);
    setConfirmDeleteOrigin(false);
    setConfirmRestoreDefaults(false);
  };

  useEffect(() => {
    loadAll(initialSelectedId);
  }, [initialSelectedId]);

  const itemLists = useMemo(() => {
    const all = Object.values(itemsMap) as ItemDefinition[];
    return {
      weapons: all.filter((i) => i.type === 'WEAPON'),
      shields: all.filter(
        (i) => i.equipSlot === 'offHand' || i.type === 'ARMOR' || i.type === 'WEAPON'
      ),
      armors: all.filter((i) => i.type === 'ARMOR' && i.equipSlot !== 'offHand'),
    };
  }, [itemsMap]);

  const allSpells = useMemo(() => {
    const map = new Map<string, Spell>();
    (Object.values(spellsMap) as Spell[]).forEach((s) => map.set(s.id, s));
    return Array.from(map.values());
  }, [spellsMap]);

  const allAbilities = useMemo(() => Object.values(abilitiesMap) as Ability[], [abilitiesMap]);

  // Live preview of class vitals from currently edited attributes & gear
  const liveClassPreview = useMemo(() => {
    const neutralOrigin: HeroOriginPreset = {
      id: '__preview__',
      name: 'Preview',
      tagline: '',
      summary: '',
      attributeBonuses: {},
      bonusGold: 0,
      bonusInventory: [],
      factionStandingDeltas: {},
      npcRelationDeltas: {},
      originTag: 'preview',
    };
    const agent = buildCustomPlayerAgent(
      {
        name: config.defaultName,
        classId: classForm.id,
        originId: neutralOrigin.id,
        portraitId: classForm.defaultPortrait,
        bonusAllocation: createEmptyAllocation(),
      },
      [classForm],
      [neutralOrigin],
      config
    );
    return {
      hp: agent.stats.maxHp,
      mp: agent.stats.maxMana,
      st: agent.stats.maxStamina,
      ac: agent.stats.ac,
      primary: getClassPrimaryAttributes(classForm),
    };
  }, [classForm, config]);

  const filteredClasses = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return classes;
    return classes.filter(
      (c) => c.name.toLowerCase().includes(q) || c.id.toLowerCase().includes(q)
    );
  }, [classes, search]);

  const filteredOrigins = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return origins;
    return origins.filter(
      (o) => o.name.toLowerCase().includes(q) || o.id.toLowerCase().includes(q)
    );
  }, [origins, search]);

  const handleUploadPortrait = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setClassForm((prev) => ({ ...prev, defaultPortrait: reader.result as string }));
        showToast('Custom class portrait loaded — click Save Class to persist.');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSaveClass = () => {
    const cleanId = classForm.id
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '_');
    if (!cleanId || !classForm.name.trim()) {
      showToast('Class ID and Name are required.');
      return;
    }
    const clampedAttrs = { ...classForm.baseAttributes };
    ATTRIBUTE_LIST.forEach((attr) => {
      const raw = Number(clampedAttrs[attr]) || 10;
      clampedAttrs[attr] = Math.max(config.minAttribute, Math.min(config.maxAttribute, Math.round(raw)));
    });
    const toSave: HeroClassPreset = {
      ...classForm,
      id: cleanId,
      name: classForm.name.trim(),
      tagline: classForm.tagline.trim() || 'Hero Archetype',
      summary: classForm.summary.trim(),
      startingGold: Math.max(0, Math.round(Number(classForm.startingGold) || 0)),
      baseAttributes: clampedAttrs,
    };
    modService.upsertHeroClass(toSave);
    actions.reloadMods();
    loadAll(toSave.id, selectedOriginId);
    showToast(`Saved class "${toSave.name}" — now live in Character Creator.`);
  };

  const handleDeleteClass = () => {
    if (classes.length <= 1) {
      showToast('At least one hero class must remain.');
      return;
    }
    if (!confirmDeleteClass) {
      setConfirmDeleteClass(true);
      return;
    }
    const ok = modService.deleteHeroClass(selectedClassId);
    if (ok) {
      actions.reloadMods();
      loadAll(null, selectedOriginId);
      showToast('Deleted hero class.');
    }
  };

  const handleSaveOrigin = () => {
    const cleanId = originForm.id
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '_');
    if (!cleanId || !originForm.name.trim()) {
      showToast('Origin ID and Name are required.');
      return;
    }
    const toSave: HeroOriginPreset = {
      ...originForm,
      id: cleanId,
      originTag: cleanId,
      name: originForm.name.trim(),
      tagline: originForm.tagline.trim() || 'Background Origin',
      summary: originForm.summary.trim(),
      bonusGold: Math.max(0, Math.round(Number(originForm.bonusGold) || 0)),
    };
    modService.upsertHeroOrigin(toSave);
    actions.reloadMods();
    loadAll(selectedClassId, toSave.id);
    showToast(`Saved origin "${toSave.name}".`);
  };

  const handleDeleteOrigin = () => {
    if (origins.length <= 1) {
      showToast('At least one background origin must remain.');
      return;
    }
    if (!confirmDeleteOrigin) {
      setConfirmDeleteOrigin(true);
      return;
    }
    const ok = modService.deleteHeroOrigin(selectedOriginId);
    if (ok) {
      actions.reloadMods();
      loadAll(selectedClassId, null);
      showToast('Deleted origin.');
    }
  };

  const handleSaveRules = () => {
    const saved = modService.saveCharacterCreatorConfig(config);
    setConfig(saved);
    actions.reloadMods();
    showToast(
      `Saved stat rules (${saved.bonusAttributePoints} bonus pts · cap ${saved.maxAttribute}).`
    );
  };

  const handleRestoreDefaults = () => {
    if (!confirmRestoreDefaults) {
      setConfirmRestoreDefaults(true);
      return;
    }
    modService.resetHeroCreatorDefaults();
    actions.reloadMods();
    loadAll(null, null);
    showToast('Restored default Hero Classes, Origins, and Stat Rules.');
  };

  const toggleSpell = (spell: Spell) => {
    setClassForm((prev) => {
      const exists = prev.knownSpells.some((s) => s.id === spell.id);
      return {
        ...prev,
        knownSpells: exists
          ? prev.knownSpells.filter((s) => s.id !== spell.id)
          : [...prev.knownSpells, { ...spell }],
      };
    });
  };

  const toggleAbility = (abilityId: string) => {
    setClassForm((prev) => {
      const exists = prev.knownAbilities.includes(abilityId);
      return {
        ...prev,
        knownAbilities: exists
          ? prev.knownAbilities.filter((id) => id !== abilityId)
          : [...prev.knownAbilities, abilityId],
      };
    });
  };

  const toggleFaction = (factionId: string) => {
    setClassForm((prev) => {
      const exists = prev.factions.includes(factionId);
      return {
        ...prev,
        factions: exists
          ? prev.factions.filter((id) => id !== factionId)
          : [...prev.factions, factionId],
      };
    });
  };

  return (
    <div
      data-testid="hero-creator-editor"
      className="h-full bg-[#120f0c] flex flex-col overflow-hidden"
    >
      {/* Top Header */}
      <header className="px-4 py-3.5 md:px-6 border-b-2 border-[#4d3c28] bg-[#1b1612] flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            data-testid="hero-editor-back-btn"
            onClick={onBack}
            className="min-h-[38px] inline-flex items-center gap-2 px-3 py-1.5 bg-[#241d17] hover:bg-[#2d251d] border-2 border-[#5c4830] text-xs text-[#f4ead5] cursor-pointer transition-colors shrink-0"
          >
            <ArrowLeft size={14} />
            <span>Studio</span>
          </button>
          <div className="min-w-0">
            <h1 className="text-base md:text-lg font-serif font-semibold text-[#f4ead5] truncate">
              Hero Classes &amp; Creator Rules
            </h1>
            <div className="text-[11px] font-mono text-[#b6a68d] truncate">
              {classes.length} Classes · {origins.length} Origins · {config.bonusAttributePoints} Bonus Pts
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Mode Tabs */}
          <div className="flex bg-[#120f0c] border-2 border-[#4d3c28] p-0.5">
            {(
              [
                { id: 'classes', label: 'Classes', icon: <Sword size={13} /> },
                { id: 'origins', label: 'Origins', icon: <Crown size={13} /> },
                { id: 'rules', label: 'Stat Rules', icon: <SlidersHorizontal size={13} /> },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                data-testid={`hero-editor-tab-${tab.id}`}
                onClick={() => {
                  setActiveTab(tab.id);
                  setConfirmRestoreDefaults(false);
                }}
                className={`min-h-[34px] px-3 py-1 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  activeTab === tab.id
                    ? 'bg-[#dfb563] text-[#120f0c] font-bold'
                    : 'text-[#b6a68d] hover:text-[#f4ead5]'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            data-testid="hero-editor-restore-btn"
            onClick={handleRestoreDefaults}
            className={`min-h-[38px] px-3 py-1.5 border-2 text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              confirmRestoreDefaults
                ? 'bg-rose-900/70 border-rose-400 text-rose-100'
                : 'bg-[#241d17] hover:bg-[#2d251d] border-[#5c4830] text-[#ddd0b8]'
            }`}
          >
            <RotateCcw size={13} />
            <span>{confirmRestoreDefaults ? 'Click Again to Reset' : 'Defaults'}</span>
          </button>
        </div>
      </header>

      {/* Toast Feedback Banner */}
      {toast && (
        <div
          data-testid="hero-editor-toast"
          className="px-4 py-2 bg-[#1c3326] border-b border-[#59a976] text-[#bdf5d0] text-xs flex items-center gap-2 shrink-0"
        >
          <CheckCircle2 size={14} className="shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* TAB 1: HERO CLASSES EDITOR */}
      {activeTab === 'classes' && (
        <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
          {/* Sidebar */}
          <aside className="w-full md:w-72 border-b-2 md:border-b-0 md:border-r-2 border-[#3d3021] bg-[#16120e] flex flex-col shrink-0 max-h-56 md:max-h-none">
            <div className="p-3 border-b border-[#3d3021] space-y-2">
              <button
                type="button"
                data-testid="hero-editor-new-class"
                onClick={() => {
                  const fresh = createBlankClass();
                  setSelectedClassId(fresh.id);
                  setClassForm(fresh);
                  setConfirmDeleteClass(false);
                  showToast('New class draft ready — configure stats and click Save Class.');
                }}
                className="w-full min-h-[38px] bg-[#dfb563] hover:bg-[#ecc981] text-[#120f0c] font-serif font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Plus size={14} />
                <span>New Hero Class</span>
              </button>
              <div className="relative">
                <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#8d7e69]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter classes..."
                  className="w-full pl-8 pr-3 py-1.5 bg-[#120f0c] border border-[#4d3c28] text-xs text-[#f4ead5] placeholder:text-[#70624f] focus:border-[#dfb563] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
              {filteredClasses.map((cls) => {
                const isSelected = cls.id === selectedClassId;
                const primary = getClassPrimaryAttributes(cls);
                return (
                  <button
                    key={cls.id}
                    type="button"
                    data-testid={`hero-editor-class-item-${cls.id}`}
                    onClick={() => {
                      setSelectedClassId(cls.id);
                      setClassForm(JSON.parse(JSON.stringify(cls)));
                      setConfirmDeleteClass(false);
                    }}
                    className={`w-full p-2.5 border-2 text-left flex items-center gap-2.5 cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[#282017] border-[#dfb563]'
                        : 'bg-[#120f0c] border-[#382c1e] hover:border-[#5c4830]'
                    }`}
                  >
                    <div className="w-11 h-11 bg-[#1b1612] border border-[#4d3c28] overflow-hidden shrink-0">
                      <img
                        src={assetService.getAvatarUrl(cls.defaultPortrait)}
                        alt={cls.name}
                        className="w-full h-full object-cover object-top"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-serif font-semibold text-[#f4ead5] truncate">
                        {cls.name}
                      </div>
                      <div className="text-[10px] font-mono text-[#dfb563] mt-0.5 truncate">
                        {primary
                          .map((a) => `${ATTRIBUTE_META[a].short} ${cls.baseAttributes[a]}`)
                          .join(' · ')}{' '}
                        · {cls.startingGold}g
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Class Editor Main Form */}
          <main className="flex-1 overflow-y-auto p-4 md:p-6">
            <div className="max-w-4xl mx-auto space-y-5">
              {/* Live Vitals Preview Strip */}
              <div className="bg-[#1b1612] border-2 border-[#5c4830] p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-16 h-16 bg-[#120f0c] border-2 border-[#dfb563] overflow-hidden shrink-0">
                    <img
                      src={assetService.getAvatarUrl(classForm.defaultPortrait)}
                      alt={classForm.name}
                      className="w-full h-full object-cover object-top"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-base font-serif font-semibold text-[#f4ead5] truncate">
                      {classForm.name || 'Unnamed Class'}
                    </div>
                    <div className="text-xs text-[#b6a68d] truncate">{classForm.tagline}</div>
                    <div className="flex flex-wrap items-center gap-3 mt-1 text-xs font-mono">
                      <span className="inline-flex items-center gap-1 text-[#d97068]">
                        <Heart size={12} /> HP {liveClassPreview.hp}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[#7ba7ef]">
                        <Flame size={12} /> MP {liveClassPreview.mp}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[#dfb563]">
                        <Zap size={12} /> ST {liveClassPreview.st}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[#f4ead5]">
                        <Shield size={12} /> AC {liveClassPreview.ac}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    data-testid="hero-editor-save-class"
                    onClick={handleSaveClass}
                    className="min-h-[40px] px-4 py-2 bg-[#dfb563] hover:bg-[#ecc981] text-[#120f0c] font-serif font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Save size={14} />
                    <span>Save Class</span>
                  </button>
                  <button
                    type="button"
                    data-testid="hero-editor-delete-class"
                    disabled={classes.length <= 1}
                    onClick={handleDeleteClass}
                    className={`min-h-[40px] px-3 py-2 border-2 text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                      confirmDeleteClass
                        ? 'bg-rose-900 border-rose-400 text-rose-100'
                        : 'bg-[#241d17] hover:bg-[#2d251d] border-[#5c4830] text-rose-300'
                    }`}
                  >
                    <Trash2 size={14} />
                    <span>{confirmDeleteClass ? 'Confirm' : 'Delete'}</span>
                  </button>
                </div>
              </div>

              {/* Core Identity Fields */}
              <section className="bg-[#1b1612] border-2 border-[#4d3c28] p-4 sm:p-5 space-y-4">
                <h2 className="text-xs font-mono uppercase tracking-wider text-[#dfb563]">
                  Class Identity &amp; Portrait
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="space-y-1">
                    <span className="text-[11px] text-[#b6a68d]">Class Name</span>
                    <input
                      type="text"
                      data-testid="hero-editor-class-name"
                      value={classForm.name}
                      onChange={(e) => setClassForm((prev) => ({ ...prev, name: e.target.value }))}
                      className="w-full px-3 py-2 bg-[#120f0c] border border-[#5c4830] text-xs text-[#f4ead5] focus:border-[#dfb563] focus:outline-none"
                    />
                  </label>

                  <label className="space-y-1">
                    <span className="text-[11px] text-[#b6a68d]">Class ID</span>
                    <input
                      type="text"
                      data-testid="hero-editor-class-id"
                      value={classForm.id}
                      onChange={(e) => setClassForm((prev) => ({ ...prev, id: e.target.value }))}
                      className="w-full px-3 py-2 bg-[#120f0c] border border-[#5c4830] text-xs font-mono text-[#f4ead5] focus:border-[#dfb563] focus:outline-none"
                    />
                  </label>

                  <label className="space-y-1">
                    <span className="text-[11px] text-[#b6a68d]">Starting Gold</span>
                    <input
                      type="number"
                      min={0}
                      max={9999}
                      data-testid="hero-editor-class-gold"
                      value={classForm.startingGold}
                      onChange={(e) =>
                        setClassForm((prev) => ({
                          ...prev,
                          startingGold: Math.max(0, Number(e.target.value) || 0),
                        }))
                      }
                      className="w-full px-3 py-2 bg-[#120f0c] border border-[#5c4830] text-xs font-mono text-[#f4ead5] focus:border-[#dfb563] focus:outline-none"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1">
                    <span className="text-[11px] text-[#b6a68d]">Tagline</span>
                    <input
                      type="text"
                      value={classForm.tagline}
                      onChange={(e) =>
                        setClassForm((prev) => ({ ...prev, tagline: e.target.value }))
                      }
                      className="w-full px-3 py-2 bg-[#120f0c] border border-[#5c4830] text-xs text-[#f4ead5] focus:border-[#dfb563] focus:outline-none"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] text-[#b6a68d]">Summary</span>
                    <input
                      type="text"
                      value={classForm.summary}
                      onChange={(e) =>
                        setClassForm((prev) => ({ ...prev, summary: e.target.value }))
                      }
                      className="w-full px-3 py-2 bg-[#120f0c] border border-[#5c4830] text-xs text-[#f4ead5] focus:border-[#dfb563] focus:outline-none"
                    />
                  </label>
                </div>

                {/* Bound Pixel Portrait Selector */}
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-[#b6a68d]">
                      Bound Class Portrait (locks to this class in Character Creator)
                    </span>
                    <button
                      type="button"
                      onClick={() => portraitUploadRef.current?.click()}
                      className="px-2.5 py-1 bg-[#241d17] hover:bg-[#2d251d] border border-[#5c4830] text-[11px] text-[#dfb563] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Upload size={12} />
                      <span>Upload Custom</span>
                    </button>
                    <input
                      ref={portraitUploadRef}
                      type="file"
                      accept="image/*"
                      onChange={handleUploadPortrait}
                      className="hidden"
                    />
                  </div>
                  <div className="grid grid-cols-5 gap-2">
                    {HERO_PORTRAITS.map((p) => {
                      const active = classForm.defaultPortrait === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() =>
                            setClassForm((prev) => ({ ...prev, defaultPortrait: p.id }))
                          }
                          className={`border-2 bg-[#120f0c] cursor-pointer overflow-hidden text-center ${
                            active ? 'border-[#dfb563]' : 'border-[#3d3021] hover:border-[#6e573b]'
                          }`}
                        >
                          <div className="aspect-square w-full overflow-hidden">
                            <img
                              src={assetService.getAvatarUrl(p.id)}
                              alt={p.label}
                              className="w-full h-full object-cover object-top"
                            />
                          </div>
                          <div className="text-[10px] py-1 text-[#ddd0b8] truncate px-1">
                            {p.shortLabel}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </section>

              {/* Fixed Base Attributes Editor */}
              <section className="bg-[#1b1612] border-2 border-[#4d3c28] p-4 sm:p-5 space-y-3.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-xs font-mono uppercase tracking-wider text-[#dfb563]">
                    Fixed Base Attributes (Range {config.minAttribute}–{config.maxAttribute})
                  </h2>
                  <span className="text-[11px] font-mono text-[#b6a68d]">
                    Total Base Sum:{' '}
                    {ATTRIBUTE_LIST.reduce(
                      (sum, a) => sum + (classForm.baseAttributes[a] || 10),
                      0
                    )}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {ATTRIBUTE_LIST.map((attr) => {
                    const meta = ATTRIBUTE_META[attr];
                    const val = classForm.baseAttributes[attr] ?? 10;
                    const isPrimary = liveClassPreview.primary.includes(attr);
                    const updateVal = (next: number) => {
                      const clamped = Math.max(
                        config.minAttribute,
                        Math.min(config.maxAttribute, Math.round(next))
                      );
                      setClassForm((prev) => ({
                        ...prev,
                        baseAttributes: {
                          ...prev.baseAttributes,
                          [attr]: clamped,
                        },
                      }));
                    };

                    return (
                      <div
                        key={attr}
                        className={`p-3 border-2 space-y-2 ${
                          isPrimary
                            ? 'bg-[#282017] border-[#dfb563]/75'
                            : 'bg-[#14100d] border-[#3d3021]'
                        }`}
                      >
                        <div className="flex items-baseline justify-between">
                          <span className="text-xs font-mono font-bold text-[#dfb563]">
                            {meta.short}
                          </span>
                          <span className="text-[10px] font-mono text-[#b6a68d]">
                            {meta.label} ({formatMod(val)})
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            aria-label={`Decrease base ${meta.label}`}
                            onClick={() => updateVal(val - 1)}
                            className="w-8 h-8 bg-[#241d17] hover:bg-[#2d251d] border border-[#5c4830] flex items-center justify-center text-[#f4ead5] cursor-pointer"
                          >
                            <Minus size={12} />
                          </button>
                          <input
                            type="number"
                            data-testid={`hero-editor-attr-${attr}`}
                            min={config.minAttribute}
                            max={config.maxAttribute}
                            value={val}
                            onChange={(e) => updateVal(Number(e.target.value) || config.minAttribute)}
                            className="flex-1 min-w-0 text-center py-1 bg-[#120f0c] border border-[#5c4830] text-sm font-mono font-bold text-[#f4ead5] focus:border-[#dfb563] focus:outline-none"
                          />
                          <button
                            type="button"
                            aria-label={`Increase base ${meta.label}`}
                            onClick={() => updateVal(val + 1)}
                            className="w-8 h-8 bg-[#241d17] hover:bg-[#2d251d] border border-[#5c4830] flex items-center justify-center text-[#f4ead5] cursor-pointer"
                          >
                            <Plus size={12} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Starting Equipment */}
              <section className="bg-[#1b1612] border-2 border-[#4d3c28] p-4 sm:p-5 space-y-3.5">
                <h2 className="text-xs font-mono uppercase tracking-wider text-[#dfb563]">
                  Starting Equipment
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="space-y-1">
                    <span className="text-[11px] text-[#b6a68d]">Main Hand</span>
                    <select
                      value={classForm.equipment.mainHand || ''}
                      onChange={(e) =>
                        setClassForm((prev) => ({
                          ...prev,
                          equipment: {
                            ...prev.equipment,
                            mainHand: e.target.value || undefined,
                          },
                        }))
                      }
                      className="w-full px-3 py-2 bg-[#120f0c] border border-[#5c4830] text-xs text-[#f4ead5]"
                    >
                      <option value="">None (Unarmed)</option>
                      {itemLists.weapons.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="text-[11px] text-[#b6a68d]">Off Hand</span>
                    <select
                      value={classForm.equipment.offHand || ''}
                      onChange={(e) =>
                        setClassForm((prev) => ({
                          ...prev,
                          equipment: {
                            ...prev.equipment,
                            offHand: e.target.value || undefined,
                          },
                        }))
                      }
                      className="w-full px-3 py-2 bg-[#120f0c] border border-[#5c4830] text-xs text-[#f4ead5]"
                    >
                      <option value="">None</option>
                      {itemLists.shields.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="text-[11px] text-[#b6a68d]">Body Armor</span>
                    <select
                      value={classForm.equipment.body || ''}
                      onChange={(e) =>
                        setClassForm((prev) => ({
                          ...prev,
                          equipment: {
                            ...prev.equipment,
                            body: e.target.value || undefined,
                          },
                        }))
                      }
                      className="w-full px-3 py-2 bg-[#120f0c] border border-[#5c4830] text-xs text-[#f4ead5]"
                    >
                      <option value="">None</option>
                      {itemLists.armors.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </section>

              {/* Known Spells, Combat Skills & Factions */}
              <section className="bg-[#1b1612] border-2 border-[#4d3c28] p-4 sm:p-5 space-y-4">
                <div className="space-y-2">
                  <div className="text-xs font-mono uppercase tracking-wider text-[#dfb563]">
                    Starting Spells ({classForm.knownSpells.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {allSpells.map((spell) => {
                      const active = classForm.knownSpells.some((s) => s.id === spell.id);
                      return (
                        <button
                          key={spell.id}
                          type="button"
                          onClick={() => toggleSpell(spell)}
                          className={`px-2.5 py-1.5 text-xs border cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#23324a] border-[#6c9be8] text-[#dceaff]'
                              : 'bg-[#120f0c] border-[#3d3021] text-[#9d8e77] hover:text-[#f4ead5]'
                          }`}
                        >
                          {spell.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2 pt-2 border-t border-[#3d3021]">
                  <div className="text-xs font-mono uppercase tracking-wider text-[#dfb563]">
                    Starting Combat Skills ({classForm.knownAbilities.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {allAbilities.map((ab) => {
                      const active = classForm.knownAbilities.includes(ab.id);
                      return (
                        <button
                          key={ab.id}
                          type="button"
                          onClick={() => toggleAbility(ab.id)}
                          className={`px-2.5 py-1.5 text-xs border cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#362616] border-[#dfb563] text-[#f4ead5]'
                              : 'bg-[#120f0c] border-[#3d3021] text-[#9d8e77] hover:text-[#f4ead5]'
                          }`}
                        >
                          {ab.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2 pt-2 border-t border-[#3d3021]">
                  <div className="text-xs font-mono uppercase tracking-wider text-[#dfb563]">
                    Starting Factions ({classForm.factions.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {factions.map((fac) => {
                      const active = classForm.factions.includes(fac.id);
                      return (
                        <button
                          key={fac.id}
                          type="button"
                          onClick={() => toggleFaction(fac.id)}
                          className={`px-2.5 py-1.5 text-xs border cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#1c3326] border-[#59a976] text-[#bdf5d0]'
                              : 'bg-[#120f0c] border-[#3d3021] text-[#9d8e77] hover:text-[#f4ead5]'
                          }`}
                        >
                          {fac.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </section>
            </div>
          </main>
        </div>
      )}

      {/* TAB 2: HERO ORIGINS EDITOR */}
      {activeTab === 'origins' && (
        <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
          <aside className="w-full md:w-72 border-b-2 md:border-b-0 md:border-r-2 border-[#3d3021] bg-[#16120e] flex flex-col shrink-0 max-h-56 md:max-h-none">
            <div className="p-3 border-b border-[#3d3021] space-y-2">
              <button
                type="button"
                data-testid="hero-editor-new-origin"
                onClick={() => {
                  const fresh = createBlankOrigin();
                  setSelectedOriginId(fresh.id);
                  setOriginForm(fresh);
                  setConfirmDeleteOrigin(false);
                  showToast('New origin draft ready — click Save Origin when done.');
                }}
                className="w-full min-h-[38px] bg-[#dfb563] hover:bg-[#ecc981] text-[#120f0c] font-serif font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Plus size={14} />
                <span>New Origin</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
              {filteredOrigins.map((origin) => {
                const isSelected = origin.id === selectedOriginId;
                return (
                  <button
                    key={origin.id}
                    type="button"
                    data-testid={`hero-editor-origin-item-${origin.id}`}
                    onClick={() => {
                      setSelectedOriginId(origin.id);
                      setOriginForm(JSON.parse(JSON.stringify(origin)));
                      setConfirmDeleteOrigin(false);
                    }}
                    className={`w-full p-3 border-2 text-left cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[#282017] border-[#dfb563]'
                        : 'bg-[#120f0c] border-[#382c1e] hover:border-[#5c4830]'
                    }`}
                  >
                    <div className="text-xs font-serif font-semibold text-[#f4ead5] truncate">
                      {origin.name}
                    </div>
                    <div className="text-[10px] font-mono text-[#dfb563] mt-0.5 truncate">
                      {origin.tagline}
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          <main className="flex-1 overflow-y-auto p-4 md:p-6">
            <div className="max-w-4xl mx-auto space-y-5">
              <div className="bg-[#1b1612] border-2 border-[#5c4830] p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-serif font-semibold text-[#f4ead5]">
                    {originForm.name || 'Unnamed Origin'}
                  </h2>
                  <p className="text-xs text-[#b6a68d]">{originForm.tagline}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-testid="hero-editor-save-origin"
                    onClick={handleSaveOrigin}
                    className="min-h-[40px] px-4 py-2 bg-[#dfb563] hover:bg-[#ecc981] text-[#120f0c] font-serif font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Save size={14} />
                    <span>Save Origin</span>
                  </button>
                  <button
                    type="button"
                    disabled={origins.length <= 1}
                    onClick={handleDeleteOrigin}
                    className={`min-h-[40px] px-3 py-2 border-2 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 ${
                      confirmDeleteOrigin
                        ? 'bg-rose-900 border-rose-400 text-rose-100'
                        : 'bg-[#241d17] border-[#5c4830] text-rose-300'
                    }`}
                  >
                    <Trash2 size={14} />
                    <span>{confirmDeleteOrigin ? 'Confirm' : 'Delete'}</span>
                  </button>
                </div>
              </div>

              <section className="bg-[#1b1612] border-2 border-[#4d3c28] p-4 sm:p-5 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="space-y-1">
                    <span className="text-[11px] text-[#b6a68d]">Origin Name</span>
                    <input
                      type="text"
                      value={originForm.name}
                      onChange={(e) =>
                        setOriginForm((prev) => ({ ...prev, name: e.target.value }))
                      }
                      className="w-full px-3 py-2 bg-[#120f0c] border border-[#5c4830] text-xs text-[#f4ead5]"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] text-[#b6a68d]">Origin ID</span>
                    <input
                      type="text"
                      value={originForm.id}
                      onChange={(e) =>
                        setOriginForm((prev) => ({ ...prev, id: e.target.value }))
                      }
                      className="w-full px-3 py-2 bg-[#120f0c] border border-[#5c4830] text-xs font-mono text-[#f4ead5]"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] text-[#b6a68d]">Bonus Gold</span>
                    <input
                      type="number"
                      min={0}
                      max={9999}
                      value={originForm.bonusGold}
                      onChange={(e) =>
                        setOriginForm((prev) => ({
                          ...prev,
                          bonusGold: Math.max(0, Number(e.target.value) || 0),
                        }))
                      }
                      className="w-full px-3 py-2 bg-[#120f0c] border border-[#5c4830] text-xs font-mono text-[#f4ead5]"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1">
                    <span className="text-[11px] text-[#b6a68d]">Bonus Summary Line</span>
                    <input
                      type="text"
                      value={originForm.tagline}
                      onChange={(e) =>
                        setOriginForm((prev) => ({ ...prev, tagline: e.target.value }))
                      }
                      className="w-full px-3 py-2 bg-[#120f0c] border border-[#5c4830] text-xs text-[#f4ead5]"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] text-[#b6a68d]">Description</span>
                    <input
                      type="text"
                      value={originForm.summary}
                      onChange={(e) =>
                        setOriginForm((prev) => ({ ...prev, summary: e.target.value }))
                      }
                      className="w-full px-3 py-2 bg-[#120f0c] border border-[#5c4830] text-xs text-[#f4ead5]"
                    />
                  </label>
                </div>
              </section>

              {/* Origin Attribute Bonuses */}
              <section className="bg-[#1b1612] border-2 border-[#4d3c28] p-4 sm:p-5 space-y-3">
                <h3 className="text-xs font-mono uppercase tracking-wider text-[#dfb563]">
                  Origin Stat Bonuses (-3 to +6)
                </h3>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                  {ATTRIBUTE_LIST.map((attr) => {
                    const val = originForm.attributeBonuses[attr] || 0;
                    return (
                      <label
                        key={attr}
                        className="p-2.5 bg-[#120f0c] border border-[#3d3021] text-center space-y-1.5"
                      >
                        <div className="text-[11px] font-mono font-bold text-[#dfb563]">
                          {ATTRIBUTE_META[attr].short}
                        </div>
                        <input
                          type="number"
                          min={-3}
                          max={6}
                          value={val}
                          onChange={(e) => {
                            const next = Math.max(-3, Math.min(6, Math.round(Number(e.target.value) || 0)));
                            setOriginForm((prev) => {
                              const nextBonuses = { ...prev.attributeBonuses };
                              if (next === 0) delete nextBonuses[attr];
                              else nextBonuses[attr] = next;
                              return { ...prev, attributeBonuses: nextBonuses };
                            });
                          }}
                          className="w-full text-center py-1 bg-[#1b1612] border border-[#5c4830] text-xs font-mono text-[#f4ead5]"
                        />
                      </label>
                    );
                  })}
                </div>
              </section>

              {/* Faction & NPC Starting Standing Deltas */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <section className="bg-[#1b1612] border-2 border-[#4d3c28] p-4 space-y-3">
                  <div className="text-xs font-mono uppercase tracking-wider text-[#dfb563] flex items-center gap-1.5">
                    <Shield size={13} />
                    <span>Faction Standing Deltas</span>
                  </div>
                  <div className="flex gap-1.5">
                    <select
                      value={newFactionDeltaId}
                      onChange={(e) => setNewFactionDeltaId(e.target.value)}
                      className="flex-1 min-w-0 px-2 py-1.5 bg-[#120f0c] border border-[#5c4830] text-xs text-[#f4ead5]"
                    >
                      {factions.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={-50}
                      max={50}
                      value={newFactionDeltaVal}
                      onChange={(e) => setNewFactionDeltaVal(Number(e.target.value) || 0)}
                      className="w-16 px-2 py-1.5 bg-[#120f0c] border border-[#5c4830] text-xs font-mono text-[#f4ead5]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newFactionDeltaId) return;
                        setOriginForm((prev) => ({
                          ...prev,
                          factionStandingDeltas: {
                            ...prev.factionStandingDeltas,
                            [newFactionDeltaId]: newFactionDeltaVal,
                          },
                        }));
                      }}
                      className="px-2.5 py-1.5 bg-[#dfb563] text-[#120f0c] text-xs font-bold cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {(Object.entries(originForm.factionStandingDeltas || {}) as Array<[string, number]>).map(([fId, delta]) => (
                      <div
                        key={fId}
                        className="flex items-center justify-between px-2.5 py-1.5 bg-[#120f0c] border border-[#3d3021] text-xs"
                      >
                        <span className="text-[#f4ead5] truncate">
                          {factions.find((f) => f.id === fId)?.name || fId}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[#dfb563]">
                            {delta >= 0 ? `+${delta}` : delta}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setOriginForm((prev) => {
                                const next = { ...prev.factionStandingDeltas };
                                delete next[fId];
                                return { ...prev, factionStandingDeltas: next };
                              })
                            }
                            className="text-rose-300 hover:text-rose-200 cursor-pointer"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="bg-[#1b1612] border-2 border-[#4d3c28] p-4 space-y-3">
                  <div className="text-xs font-mono uppercase tracking-wider text-[#dfb563] flex items-center gap-1.5">
                    <Users size={13} />
                    <span>NPC Relation Deltas</span>
                  </div>
                  <div className="flex gap-1.5">
                    <select
                      value={newNpcDeltaId}
                      onChange={(e) => setNewNpcDeltaId(e.target.value)}
                      className="flex-1 min-w-0 px-2 py-1.5 bg-[#120f0c] border border-[#5c4830] text-xs text-[#f4ead5]"
                    >
                      {npcs.map((n) => (
                        <option key={n.id} value={n.id}>
                          {n.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={-50}
                      max={50}
                      value={newNpcDeltaVal}
                      onChange={(e) => setNewNpcDeltaVal(Number(e.target.value) || 0)}
                      className="w-16 px-2 py-1.5 bg-[#120f0c] border border-[#5c4830] text-xs font-mono text-[#f4ead5]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newNpcDeltaId) return;
                        setOriginForm((prev) => ({
                          ...prev,
                          npcRelationDeltas: {
                            ...prev.npcRelationDeltas,
                            [newNpcDeltaId]: newNpcDeltaVal,
                          },
                        }));
                      }}
                      className="px-2.5 py-1.5 bg-[#dfb563] text-[#120f0c] text-xs font-bold cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {(Object.entries(originForm.npcRelationDeltas || {}) as Array<[string, number]>).map(([npcId, delta]) => (
                      <div
                        key={npcId}
                        className="flex items-center justify-between px-2.5 py-1.5 bg-[#120f0c] border border-[#3d3021] text-xs"
                      >
                        <span className="text-[#f4ead5] truncate">
                          {npcs.find((n) => n.id === npcId)?.name || npcId}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[#dfb563]">
                            {delta >= 0 ? `+${delta}` : delta}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setOriginForm((prev) => {
                                const next = { ...prev.npcRelationDeltas };
                                delete next[npcId];
                                return { ...prev, npcRelationDeltas: next };
                              })
                            }
                            className="text-rose-300 hover:text-rose-200 cursor-pointer"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            </div>
          </main>
        </div>
      )}

      {/* TAB 3: STAT ALLOCATION RULES */}
      {activeTab === 'rules' && (
        <main className="flex-1 overflow-y-auto p-4 md:p-8">
          <div className="max-w-2xl mx-auto bg-[#1b1612] border-2 border-[#5c4830] p-5 sm:p-6 space-y-5">
            <div className="flex items-center gap-3 border-b border-[#4d3c28] pb-4">
              <div className="w-10 h-10 bg-[#241d17] border-2 border-[#dfb563]/60 flex items-center justify-center text-[#dfb563]">
                <Sparkles size={18} />
              </div>
              <div>
                <h2 className="text-base font-serif font-semibold text-[#f4ead5]">
                  Character Creator Stat Rules
                </h2>
                <p className="text-xs text-[#b6a68d]">
                  Control bonus stat point budget, attribute caps, and default hero name.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="space-y-1.5 p-3.5 bg-[#14100d] border border-[#3d3021]">
                <span className="text-xs font-serif font-semibold text-[#f4ead5] block">
                  Bonus Attribute Points
                </span>
                <span className="text-[11px] text-[#9d8e77] block">
                  Points players can spend on Step 3 (0–30)
                </span>
                <input
                  type="number"
                  data-testid="hero-editor-bonus-points"
                  min={0}
                  max={30}
                  value={config.bonusAttributePoints}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      bonusAttributePoints: Math.max(0, Math.min(30, Number(e.target.value) || 0)),
                    }))
                  }
                  className="w-full px-3 py-2 bg-[#120f0c] border-2 border-[#5c4830] text-sm font-mono font-bold text-[#dfb563] focus:border-[#dfb563] focus:outline-none"
                />
              </label>

              <label className="space-y-1.5 p-3.5 bg-[#14100d] border border-[#3d3021]">
                <span className="text-xs font-serif font-semibold text-[#f4ead5] block">
                  Maximum Attribute Cap
                </span>
                <span className="text-[11px] text-[#9d8e77] block">
                  Highest score allowed at character creation (10–30)
                </span>
                <input
                  type="number"
                  data-testid="hero-editor-max-attr"
                  min={10}
                  max={30}
                  value={config.maxAttribute}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      maxAttribute: Math.max(10, Math.min(30, Number(e.target.value) || 18)),
                    }))
                  }
                  className="w-full px-3 py-2 bg-[#120f0c] border-2 border-[#5c4830] text-sm font-mono font-bold text-[#f4ead5] focus:border-[#dfb563] focus:outline-none"
                />
              </label>

              <label className="space-y-1.5 p-3.5 bg-[#14100d] border border-[#3d3021]">
                <span className="text-xs font-serif font-semibold text-[#f4ead5] block">
                  Minimum Attribute Floor
                </span>
                <span className="text-[11px] text-[#9d8e77] block">
                  Lowest allowed base stat value (3–14)
                </span>
                <input
                  type="number"
                  data-testid="hero-editor-min-attr"
                  min={3}
                  max={14}
                  value={config.minAttribute}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      minAttribute: Math.max(3, Math.min(14, Number(e.target.value) || 8)),
                    }))
                  }
                  className="w-full px-3 py-2 bg-[#120f0c] border-2 border-[#5c4830] text-sm font-mono font-bold text-[#f4ead5] focus:border-[#dfb563] focus:outline-none"
                />
              </label>

              <label className="space-y-1.5 p-3.5 bg-[#14100d] border border-[#3d3021]">
                <span className="text-xs font-serif font-semibold text-[#f4ead5] block">
                  Default Hero Name
                </span>
                <span className="text-[11px] text-[#9d8e77] block">
                  Pre-filled hero name on Step 1
                </span>
                <input
                  type="text"
                  data-testid="hero-editor-default-name"
                  maxLength={28}
                  value={config.defaultName}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, defaultName: e.target.value }))
                  }
                  className="w-full px-3 py-2 bg-[#120f0c] border-2 border-[#5c4830] text-sm font-serif text-[#f4ead5] focus:border-[#dfb563] focus:outline-none"
                />
              </label>
            </div>

            <div className="pt-3 border-t border-[#4d3c28] flex justify-end">
              <button
                type="button"
                data-testid="hero-editor-save-rules"
                onClick={handleSaveRules}
                className="min-h-[44px] px-5 py-2.5 bg-[#dfb563] hover:bg-[#ecc981] border-2 border-[#f4d793] text-[#120f0c] font-serif font-bold text-xs uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <Save size={14} />
                <span>Save Stat Rules</span>
              </button>
            </div>
          </div>
        </main>
      )}
    </div>
  );
};
