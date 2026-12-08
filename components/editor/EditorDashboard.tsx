import React, { useMemo } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowRightLeft,
  BarChart3,
  BookOpen,
  ChevronRight,
  Clapperboard,
  Compass,
  Crosshair,
  Crown,
  Dices,
  Droplets,
  Feather,
  FileArchive,
  FileJson,
  Film,
  Flag,
  Flame,
  FlaskConical,
  Gift,
  GitBranch,
  Globe,
  HeartPulse,
  Image as ImageIcon,
  Landmark,
  Layers,
  Lock,
  Map,
  MapPin,
  MessageSquareText,
  Music,
  Network,
  Package,
  Pencil,
  Route,
  Scale,
  ScrollText,
  Search,
  Shield,
  ShieldCheck,
  Shuffle,
  Skull,
  SlidersHorizontal,
  Sparkles,
  Sword,
  Swords,
  Trash2,
  User,
  Users,
  Video,
  Wand2,
  Zap,
} from 'lucide-react';
import { modService } from '../../services/modService';
import { Agent } from '../../types';

interface EditorDashboardProps {
  onSelectCategory: (category: string) => void;
  onOpenStoryPacks: (initialTab?: 'export' | 'import') => void;
  onBackToLibrary?: () => void;
  onExit: () => void;
  packRefreshKey?: number;
}

interface ModuleCue {
  icon: React.ReactNode;
  label: string;
  hint: string;
}

interface ModuleCardConfig {
  id: string;
  label: string;
  count: number;
  icon: React.ReactNode;
  summary: string;
  cues: ModuleCue[];
}

export const EditorDashboard: React.FC<EditorDashboardProps> = ({
  onSelectCategory,
  onOpenStoryPacks,
  onBackToLibrary,
  onExit,
  packRefreshKey = 0,
}) => {
  const { counts, activeStoryPack } = useMemo(() => {
    const mods = modService.loadMods();
    const storyTree = modService.getMergedStoryNodes(mods).length;
    const factions = modService.getMergedFactions(mods).length;
    const narratives = modService.getMergedNarratives(mods).length;
    const agents = (Object.values(modService.getAllAgentsAndMobs(mods)) as Agent[]).filter(
      (a) => a.id !== 'player'
    ).length;
    const items = Object.keys(modService.getMergedItems(mods)).length;
    const world = Object.keys(modService.getMergedWorldNodes(mods)).length;
    const actionsCount = Object.keys(modService.getMergedActions(mods)).length;
    const events = modService.getMergedEvents(mods).length;
    const quests = modService.getMergedQuests(mods).length;
    const spells = Object.keys(modService.getMergedSpells(mods)).length;
    const skills = Object.keys(modService.getMergedAbilities(mods)).length;
    const bestiary = Object.keys(modService.getMergedMobs(mods)).length;
    const spawnLocations = Object.keys(modService.getMergedSpawnTable(mods)).length;
    const heroClasses = modService.getMergedHeroClasses(mods).length;
    const heroOrigins = modService.getMergedHeroOrigins(mods).length;

    return {
      activeStoryPack: mods.activeStoryPack || null,
      counts: {
        storyTree,
        factions,
        narratives,
        agents,
        items,
        world,
        actions: actionsCount,
        events,
        quests,
        spells,
        skills,
        bestiary,
        spawnLocations,
        heroClasses,
        heroOrigins,
        total:
          storyTree +
          factions +
          narratives +
          agents +
          items +
          world +
          actionsCount +
          events +
          quests +
          spells +
          skills +
          bestiary +
          heroClasses +
          heroOrigins,
      },
    };
  }, [packRefreshKey]);

  const categories: ModuleCardConfig[] = [
    {
      id: 'classes',
      label: 'Hero Classes & Stats',
      count: counts.heroClasses + counts.heroOrigins,
      icon: <Crown size={22} />,
      summary: 'Hero archetypes, fixed base attributes, portraits, origins, and stat point rules',
      cues: [
        { icon: <Sword size={12} />, label: 'Classes', hint: 'Hero classes & portraits' },
        { icon: <BarChart3 size={12} />, label: 'Stats', hint: 'Fixed attributes & point budget' },
        { icon: <Flag size={12} />, label: 'Origins', hint: 'Background bonuses & standing' },
      ],
    },
    {
      id: 'intro',
      label: 'Intro Sequence',
      count: 6,
      icon: <Clapperboard size={22} />,
      summary: 'Design the 6-stage interactive prologue: card swipe, D20 check, step-by-step gear, combat drill & signal chaos',
      cues: [
        { icon: <Layers size={12} />, label: '6 Stages', hint: 'Rigid playable onboarding arc' },
        { icon: <Package size={12} />, label: 'Relics', hint: 'Step-by-step gear claims' },
        { icon: <Flame size={12} />, label: 'Signal', hint: 'Citywide chaos climax' },
      ],
    },
    {
      id: 'narratives',
      label: 'Cutscene Studio',
      count: counts.narratives,
      icon: <Film size={22} />,
      summary: 'Stage multi-actor PNG cutscenes, backdrops, camera motion, and timed dialogue',
      cues: [
        { icon: <Clapperboard size={12} />, label: 'Actors', hint: 'Drag-and-drop foreground PNGs' },
        { icon: <Sparkles size={12} />, label: 'Timing', hint: 'Delayed entrances & exits' },
        { icon: <ImageIcon size={12} />, label: 'Backdrops', hint: 'Pans, zooms, shakes & tints' },
        { icon: <Video size={12} />, label: 'Triggers', hint: 'Launch from any card option' },
      ],
    },
    {
      id: 'quests',
      label: 'Quests & Branches',
      count: counts.quests,
      icon: <ScrollText size={22} />,
      summary: 'Quest starter cards, nonlinear branches, and faction outcomes',
      cues: [
        { icon: <Flag size={12} />, label: 'Starters', hint: 'Quest starter cards' },
        { icon: <Route size={12} />, label: 'Paths', hint: 'Branching stages' },
        { icon: <Sparkles size={12} />, label: 'Impact', hint: 'World & faction consequences' },
      ],
    },
    {
      id: 'storyTree',
      label: 'Story Tree Focuses',
      count: counts.storyTree,
      icon: <GitBranch size={22} />,
      summary: 'Strategic focus nodes, prerequisites, and world shifts',
      cues: [
        { icon: <Network size={12} />, label: 'Nodes', hint: 'Focus tree branches' },
        { icon: <Lock size={12} />, label: 'Prereqs', hint: 'Unlock conditions' },
        { icon: <Globe size={12} />, label: 'Shifts', hint: 'Live world mutations' },
      ],
    },
    {
      id: 'factions',
      label: 'Factions & Diplomacy',
      count: counts.factions,
      icon: <Shield size={22} />,
      summary: 'Realm powers, standing scales, envoys, and rivalries',
      cues: [
        { icon: <Crown size={12} />, label: 'Powers', hint: 'Realm factions & mottos' },
        { icon: <Scale size={12} />, label: 'Standing', hint: 'Diplomatic reputation' },
        { icon: <Swords size={12} />, label: 'Rivals', hint: 'Faction tensions' },
      ],
    },
    {
      id: 'agents',
      label: 'Cards: NPCs & Mobs',
      count: counts.agents,
      icon: <Users size={22} />,
      summary: 'Create and edit NPCs, monsters, and interactive landmarks',
      cues: [
        { icon: <User size={12} />, label: 'NPCs', hint: 'Characters & envoys' },
        { icon: <Skull size={12} />, label: 'Mobs', hint: 'Hostile encounters' },
        { icon: <Landmark size={12} />, label: 'Sites', hint: 'Landmarks & shrines' },
      ],
    },
    {
      id: 'events',
      label: 'Action Templates',
      count: counts.events,
      icon: <MessageSquareText size={22} />,
      summary: 'Map 1–4 Card Actions to swipe directions (← → ↑ ↓) for NPCs',
      cues: [
        { icon: <ArrowRightLeft size={12} />, label: 'Directions', hint: 'Left, Right, Up, Down slots' },
        { icon: <BookOpen size={12} />, label: 'Info (!)', hint: 'Encounter explanation text' },
        { icon: <SlidersHorizontal size={12} />, label: 'NPC Link', hint: 'Attach with conditions in NPCs' },
      ],
    },
    {
      id: 'world',
      label: 'Locations & Decks',
      count: counts.world,
      icon: <Map size={22} />,
      summary: 'Map nodes, routes, controlling factions, and card decks',
      cues: [
        { icon: <MapPin size={12} />, label: 'Nodes', hint: 'Map regions & paths' },
        { icon: <Layers size={12} />, label: 'Decks', hint: 'Location encounter cards' },
        { icon: <Music size={12} />, label: 'Ambience', hint: 'Backdrop & biome mood' },
      ],
    },
    {
      id: 'bestiary',
      label: 'Bestiary & AI',
      count: counts.bestiary,
      icon: <Skull size={22} />,
      summary: 'Monster stat templates, loot tables, and combat intents',
      cues: [
        { icon: <HeartPulse size={12} />, label: 'Stats', hint: 'HP, armor & attack' },
        { icon: <Gift size={12} />, label: 'Loot', hint: 'Drop tables & gold' },
        { icon: <Crosshair size={12} />, label: 'Intents', hint: 'Telegraphed AI actions' },
      ],
    },
    {
      id: 'items',
      label: 'Items & Gear',
      count: counts.items,
      icon: <Package size={22} />,
      summary: 'Weapons, armor, potions, and collectible loot',
      cues: [
        { icon: <Sword size={12} />, label: 'Gear', hint: 'Weapons & equipment' },
        { icon: <FlaskConical size={12} />, label: 'Potions', hint: 'Consumables & tonics' },
        { icon: <Shield size={12} />, label: 'Armor', hint: 'Defensive gear' },
      ],
    },
    {
      id: 'actions',
      label: 'Card Actions',
      count: counts.actions,
      icon: <Dices size={22} />,
      summary: 'Define what each action does: D20 checks, triggers, cutscenes & effects',
      cues: [
        { icon: <Dices size={12} />, label: 'D20', hint: 'Skill check rolls & outcomes' },
        { icon: <Zap size={12} />, label: 'Triggers', hint: 'Combat, trade & cutscenes' },
        { icon: <ArrowRightLeft size={12} />, label: 'Effects', hint: 'Variable & world mutations' },
      ],
    },
    {
      id: 'spells',
      label: 'Spells & Grimoire',
      count: counts.spells,
      icon: <Wand2 size={22} />,
      summary: 'Arcane spells, mana costs, and elemental effects',
      cues: [
        { icon: <Flame size={12} />, label: 'Arcane', hint: 'Elemental spells' },
        { icon: <Droplets size={12} />, label: 'Mana', hint: 'Casting costs' },
        { icon: <Sparkles size={12} />, label: 'Effects', hint: 'Damage & curses' },
      ],
    },
    {
      id: 'skills',
      label: 'Combat Skills',
      count: counts.skills,
      icon: <Swords size={22} />,
      summary: 'Martial techniques, stamina skills, and combat buffs',
      cues: [
        { icon: <Zap size={12} />, label: 'Strikes', hint: 'Martial techniques' },
        { icon: <Activity size={12} />, label: 'Stamina', hint: 'Action costs' },
        { icon: <ShieldCheck size={12} />, label: 'Buffs', hint: 'Stances & guards' },
      ],
    },
    {
      id: 'mobs',
      label: 'Spawn Tables',
      count: counts.spawnLocations,
      icon: <Compass size={22} />,
      summary: 'Regional monster encounter pools and spawn weights',
      cues: [
        { icon: <MapPin size={12} />, label: 'Regions', hint: 'Per-location zones' },
        { icon: <Shuffle size={12} />, label: 'Pools', hint: 'Encounter rosters' },
        { icon: <BarChart3 size={12} />, label: 'Rates', hint: 'Spawn weights' },
      ],
    },
  ];

  const registryGlyphs = [
    { icon: <GitBranch size={13} />, label: 'Story', count: counts.storyTree },
    { icon: <Shield size={13} />, label: 'Factions', count: counts.factions },
    { icon: <ScrollText size={13} />, label: 'Quests', count: counts.quests },
    { icon: <Users size={13} />, label: 'Cards', count: counts.agents },
    { icon: <MessageSquareText size={13} />, label: 'Templates', count: counts.events },
    { icon: <Map size={13} />, label: 'World', count: counts.world },
    { icon: <Package size={13} />, label: 'Items', count: counts.items },
    { icon: <Wand2 size={13} />, label: 'Magic', count: counts.spells + counts.skills },
  ];

  return (
    <div data-testid="editor-dashboard" className="h-full bg-[#120f0c] flex flex-col">
      {/* Header */}
      <div className="px-4 py-4 md:px-6 border-b border-[#e8ce9e]/14 flex flex-wrap justify-between items-center gap-3 bg-[#1b1612] sticky top-0 z-10">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-2.5">
            <h1
              data-testid="editor-studio-heading"
              className="text-lg md:text-xl font-serif font-semibold text-[#f4ead5] tracking-tight"
            >
              Side Story Studio
            </h1>
            <span className="text-[#70624f]" aria-hidden="true">·</span>
            <span
              data-testid="editor-active-pack-name"
              className="text-xs sm:text-sm font-medium text-[#dfb563] truncate"
            >
              {activeStoryPack?.name || 'Chronicles of Tymeria'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[#9d8e77] mt-0.5 font-mono tabular-nums">
            <span>
              {activeStoryPack?.author ? `by ${activeStoryPack.author}` : 'Built-in Story Pack'}
            </span>
            {activeStoryPack?.version && (
              <>
                <span aria-hidden="true">·</span>
                <span>v{activeStoryPack.version}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>Changes auto-save to this story pack</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="editor-story-pack-btn"
            onClick={() => onOpenStoryPacks('export')}
            className="min-h-[38px] flex items-center gap-1.5 text-[#120f0c] bg-[#dfb563] hover:bg-[#ecc981] px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
          >
            <FileJson size={14} />
            <span>Export / Import Pack</span>
          </button>

          {onBackToLibrary && (
            <button
              type="button"
              data-testid="editor-back-to-library-btn"
              onClick={onBackToLibrary}
              className="min-h-[38px] flex items-center gap-2 text-[#ddd0b8] hover:text-white transition-colors bg-[#241d17] hover:bg-[#2d251d] px-3.5 py-2 rounded-xl border border-[#e8ce9e]/16 text-xs font-medium cursor-pointer whitespace-nowrap"
            >
              <Package size={14} className="text-[#dfb563]" />
              <span>Story Library</span>
            </button>
          )}

          <button
            type="button"
            onClick={onExit}
            className="min-h-[38px] flex items-center gap-2 text-[#f4ead5] hover:text-white transition-colors bg-[#241d17] hover:bg-[#2d251d] px-3.5 py-2 rounded-xl border border-[#e8ce9e]/16 text-xs font-medium cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft size={14} /> <span>Pack Menu</span>
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto p-4 md:p-8 space-y-6">
        {/* Featured Unified Entity & Card Registry Manager Banner */}
        <button
          type="button"
          data-testid="editor-master-registry-btn"
          onClick={() => onSelectCategory('manager')}
          title="Search, edit, or remove every designed entity in one unified registry"
          className="w-full bg-[#1b1612] border border-[#dfb563]/40 hover:border-[#dfb563] p-5 md:p-6 rounded-2xl text-left transition-colors group flex flex-col md:flex-row items-start md:items-center justify-between gap-4 cursor-pointer"
        >
          <div className="flex items-start md:items-center gap-4 min-w-0 flex-1">
            <div className="p-3 bg-[#241d17] rounded-xl text-[#dfb563] border border-[#e8ce9e]/14 shrink-0">
              <Layers size={24} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mb-1 text-[11px] font-mono tabular-nums">
                <span className="uppercase tracking-widest text-[#dfb563] font-semibold">
                  Master Registry
                </span>
                <span className="text-[#70624f]" aria-hidden="true">·</span>
                <span className="text-[#b6a68d]">{counts.total} Entities</span>
                <span className="text-[#70624f] hidden sm:inline" aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-2.5 text-[#9d8e77] font-sans">
                  <span className="inline-flex items-center gap-1">
                    <Search size={11} className="text-[#dfb563]/80" />
                    <span>Search</span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Pencil size={11} className="text-[#dfb563]/80" />
                    <span>Edit</span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Trash2 size={11} className="text-[#dfb563]/80" />
                    <span>Prune</span>
                  </span>
                </span>
              </div>
              <h2 className="text-lg font-serif font-semibold text-[#f4ead5] group-hover:text-[#dfb563] transition-colors">
                Unified Realm Registry
              </h2>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-[#b6a68d]">
                {registryGlyphs.map((item) => (
                  <span
                    key={item.label}
                    title={`${item.label}: ${item.count}`}
                    className="inline-flex items-center gap-1.5"
                  >
                    <span className="text-[#dfb563]/80 group-hover:text-[#dfb563] transition-colors">
                      {item.icon}
                    </span>
                    <span>{item.label}</span>
                    <span className="font-mono text-[10px] text-[#8d7e69] tabular-nums">
                      {item.count}
                    </span>
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#dfb563] group-hover:bg-[#ecc981] text-[#120f0c] font-semibold text-xs uppercase tracking-wider shrink-0 self-end md:self-center transition-colors whitespace-nowrap">
            <span>Open Manager</span>
            <ChevronRight size={15} />
          </div>
        </button>

        {/* Individual Category Editors Grid */}
        <div>
          <h3 className="text-[10px] font-semibold uppercase tracking-widest text-[#9d8e77] mb-3">
            Story &amp; Realm Editors
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                data-testid={`editor-category-${cat.id}`}
                onClick={() => onSelectCategory(cat.id)}
                title={cat.summary}
                aria-label={`${cat.label}: ${cat.summary}`}
                className="bg-[#1b1612] border border-[#e8ce9e]/12 p-4 rounded-xl text-left hover:border-[#dfb563]/55 hover:bg-[#241d17] transition-colors group flex flex-col justify-between gap-3.5 cursor-pointer"
              >
                <div className="flex items-center justify-between w-full">
                  <div className="p-2.5 bg-[#120f0c] rounded-lg text-[#b6a68d] group-hover:text-[#dfb563] border border-[#e8ce9e]/12 transition-colors">
                    {cat.icon}
                  </div>
                  <span className="text-xs font-mono tabular-nums text-[#b6a68d] group-hover:text-[#dfb563]">
                    {cat.count}
                  </span>
                </div>

                <div className="space-y-2.5">
                  <h3 className="text-sm font-serif font-semibold text-[#f4ead5] group-hover:text-[#dfb563] transition-colors">
                    {cat.label}
                  </h3>
                  <div className="pt-2 border-t border-[#e8ce9e]/10 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                    {cat.cues.map((cue) => (
                      <span
                        key={cue.label}
                        title={cue.hint}
                        className="inline-flex items-center gap-1.5 text-[11px] text-[#b6a68d] group-hover:text-[#ddd0b8] transition-colors whitespace-nowrap"
                      >
                        <span className="text-[#dfb563]/75 group-hover:text-[#dfb563] transition-colors shrink-0">
                          {cue.icon}
                        </span>
                        <span>{cue.label}</span>
                      </span>
                    ))}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

