
import React, { useMemo, useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Agent, Attribute, EquipmentSlot, DamageType } from '../types';
import { ITEM_DEFINITIONS } from '../static/itemData';
import { ABILITIES } from '../static/abilityData';
import { assetService } from '../services/assetService';
import { statService } from '../services/statService';
import { calculateDerivedSummary, getStatUpgradePreview, STAT_ROLE_SUMMARIES } from '../services/statRules';
import { AttributeBox } from './AttributeBox';
import { getSkillIcon } from '../utils/iconUtils';
import { splitPortraitIndicators } from '../services/statusEffectService';
import { PortraitStatusBarRow, PortraitStatusChip } from './StatusIndicatorIcon';
import { 
    Shirt, Footprints, Sword, Shield, Crown, Gem, CircleDot, Ban, 
    X, Heart, Zap, Activity, Flame, Skull, ShieldAlert, Crosshair, Plus, Sparkles 
} from 'lucide-react';

interface HeroModalProps {
  isOpen: boolean;
  onClose: () => void;
  agent: Agent;
  onUnequip?: (slot: EquipmentSlot) => void;
  onUpgradeStat?: (attribute: Attribute) => void;
  onQuickEquipBest?: () => { upgradedCount: number; names: string[] };
}

// Visual mapping for the Paper Doll grid
const DOLL_LAYOUT: Record<EquipmentSlot, { row: number, col: number, icon: any }> = {
  head:     { row: 1, col: 2, icon: Crown },
  amulet:   { row: 1, col: 3, icon: Gem },
  mainHand: { row: 2, col: 1, icon: Sword },
  body:     { row: 2, col: 2, icon: Shirt },
  offHand:  { row: 2, col: 3, icon: Shield },
  ring:     { row: 3, col: 1, icon: CircleDot },
  legs:     { row: 3, col: 2, icon: Footprints },
};

// --- SUB-COMPONENTS ---

const StatRow = ({ label, val, max, icon: Icon, barColor, iconColor }: any) => (
  <div className="flex items-center gap-3 bg-[#16191e] px-3 py-2.5 rounded-xl border border-white/8">
    <div className={`p-1.5 rounded-lg bg-[#0b0d0e] border border-white/8 ${iconColor}`}>
      <Icon size={14} />
    </div>
    <div className="flex-1 min-w-0">
      <div className="flex justify-between text-[11px] font-medium text-stone-400 mb-1.5">
        <span>{label}</span>
        <span className="font-mono tabular-nums text-stone-200">{val} / {max}</span>
      </div>
      <div className="h-1.5 w-full bg-[#0b0d0e] rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full ${barColor}`}
          style={{ width: `${Math.min(100, (val / Math.max(1, max)) * 100)}%` }}
        />
      </div>
    </div>
  </div>
);

const ResistanceTag: React.FC<{ type: DamageType; isWeakness?: boolean }> = ({ type, isWeakness }) => (
  <div
    className={`
      flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-semibold uppercase tracking-wide border
      ${isWeakness
        ? 'bg-rose-950/35 border-rose-500/30 text-rose-300'
        : 'bg-emerald-950/35 border-emerald-500/30 text-emerald-300'}
    `}
  >
    {isWeakness ? <Skull size={10} /> : <ShieldAlert size={10} />}
    {type}
  </div>
);

export const HeroModal: React.FC<HeroModalProps> = ({
  isOpen,
  onClose,
  agent,
  onUnequip,
  onUpgradeStat,
  onQuickEquipBest,
}) => {
  const [mobileTab, setMobileTab] = useState<'OVERVIEW' | 'GEAR' | 'MAGIC'>('OVERVIEW');
  const [quickEquipNote, setQuickEquipNote] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setQuickEquipNote(null);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const baseStats = useMemo(() => statService.getBaseStats(agent), [agent]);
  const derived = useMemo(() => calculateDerivedSummary(agent.stats), [agent.stats]);
  const { debuffs, buffs, all: statusIndicators } = useMemo(
    () => splitPortraitIndicators(agent),
    [agent]
  );
  const portraitGlow = debuffs[0]?.glowColor || buffs[0]?.glowColor || null;
  const { stats, equipment } = agent;
  const unspentPoints = stats.unspentStatPoints || 0;

  if (!isOpen) return null;

  const handleQuickEquipClick = () => {
    if (!onQuickEquipBest) return;
    const res = onQuickEquipBest();
    if (res.upgradedCount > 0) {
      setQuickEquipNote(`Equipped ${res.names.join(', ')}`);
    } else {
      setQuickEquipNote('Optimal gear already equipped.');
    }
  };

  const EquipmentSlotBox = ({ slot }: { slot: EquipmentSlot }) => {
    const config = DOLL_LAYOUT[slot];
    const itemId = equipment[slot];
    const itemDef = itemId ? ITEM_DEFINITIONS[itemId] : null;
    const isBlocked = statService.isSlotBlocked(agent, slot);
    const Icon = config.icon;

    return (
      <button
        onClick={() => !isBlocked && itemId && onUnequip?.(slot)}
        disabled={!itemId}
        className={`
          relative aspect-square rounded-xl border flex flex-col items-center justify-center transition-colors group overflow-hidden
          ${isBlocked
            ? 'bg-[#0b0d0e]/70 border-rose-500/20 opacity-50'
            : itemDef
              ? 'bg-[#16191e] border-[#d9b664]/50 hover:border-[#d9b664]'
              : 'bg-[#111316]/80 border-white/10 hover:border-white/25'}
        `}
        style={{ gridRow: config.row, gridColumn: config.col }}
      >
        {isBlocked ? (
          <Ban size={20} className="text-rose-500/60" />
        ) : itemDef ? (
          <>
            <img src={assetService.getItemUrl(itemDef.icon)} className="w-10 h-10 object-contain z-10" />
            <div className="absolute inset-0 bg-rose-950/90 text-rose-100 text-[10px] font-semibold uppercase tracking-wider flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity z-20 backdrop-blur-sm">
              Unequip
            </div>
            {(itemDef.rarity === 'legendary' || itemDef.rarity === 'epic') && (
              <div
                className={`absolute inset-0 opacity-15 z-0 bg-gradient-to-t ${
                  itemDef.rarity === 'legendary' ? 'from-amber-500' : 'from-violet-400'
                } to-transparent`}
              />
            )}
          </>
        ) : (
          <Icon size={18} className="text-stone-600 group-hover:text-stone-400 transition-colors" />
        )}

        {!itemDef && !isBlocked && (
          <span className="absolute bottom-1 text-[8px] font-medium text-stone-600 uppercase tracking-wider">
            {slot.replace(/([A-Z])/g, ' $1').trim()}
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md">
      <div className="relative w-full max-w-5xl bg-[#111316] rounded-2xl shadow-2xl border border-white/12 flex flex-col h-[90vh] md:h-[85vh] overflow-hidden">

        {/* HEADER */}
        <div className="flex justify-between items-center px-5 py-4 border-b border-white/10 bg-[#16191e] z-10">
          <div className="flex flex-col min-w-0">
            <div className="flex items-baseline gap-3">
              <h2 className="text-xl sm:text-2xl font-serif text-[#f3efe7] font-semibold tracking-tight truncate">
                {agent.name}
              </h2>
              <span className="text-[11px] font-mono text-stone-400 border border-white/10 bg-[#0b0d0e] px-2 py-0.5 rounded-md shrink-0">
                Lv.{agent.level} {agent.stats.class}
              </span>
            </div>
            {/* XP Bar */}
            <div className="mt-2 flex items-center gap-2.5">
              <div className="w-44 md:w-60 h-1 bg-[#0b0d0e] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#d9b664] transition-all"
                  style={{ width: `${Math.min(100, (stats.xp / Math.max(1, stats.maxXp)) * 100)}%` }}
                />
              </div>
              <span className="text-[10px] font-mono tabular-nums text-stone-500">
                XP {stats.xp}/{stats.maxXp}
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close Hero Sheet"
            className="p-2 text-stone-400 hover:text-white bg-[#0b0d0e] border border-white/10 rounded-xl hover:border-white/25 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* MOBILE TABS */}
        <div className="md:hidden flex border-b border-white/10 bg-[#111316]">
          {(['OVERVIEW', 'GEAR', 'MAGIC'] as const).map(tab => (
            <button
              key={tab}
              onClick={() => setMobileTab(tab)}
              className={`flex-1 py-2.5 text-[11px] font-semibold uppercase tracking-wider transition-colors ${
                mobileTab === tab
                  ? 'text-[#d9b664] border-b-2 border-[#d9b664] bg-[#16191e]'
                  : 'text-stone-500 hover:text-stone-300'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {/* CONTENT GRID */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-6 bg-[#0b0d0e]">

          {/* LEFT COL: STATS */}
          <div className={`md:col-span-3 space-y-5 ${mobileTab === 'OVERVIEW' ? 'block' : 'hidden md:block'}`}>

            {/* Mobile Portrait Summary & Status Badges */}
            <div className="md:hidden flex items-center gap-3 bg-[#16191e] p-3 rounded-xl border border-white/10">
              <div
                className="relative w-14 h-14 rounded-full border border-white/15 bg-[#0b0d0e] overflow-hidden shrink-0"
                style={portraitGlow ? { boxShadow: `0 0 14px ${portraitGlow}` } : undefined}
              >
                <img
                  src={assetService.getAvatarUrl(agent.icon, `${agent.name} ${agent.role} ${agent.type}`)}
                  alt={agent.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-semibold text-stone-100 truncate">{agent.name}</div>
                {statusIndicators.length > 0 ? (
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {statusIndicators.slice(0, 4).map(ind => (
                      <PortraitStatusChip key={ind.id} indicator={ind} compact />
                    ))}
                  </div>
                ) : (
                  <div className="text-[10px] text-stone-500 mt-0.5">No active conditions</div>
                )}
              </div>
            </div>

            {/* Vitals */}
            <div className="space-y-1.5">
              <StatRow label="Health" val={stats.hp} max={stats.maxHp} icon={Heart} barColor="bg-[#e05252]" iconColor="text-[#e05252]" />
              <StatRow label="Mana" val={stats.mana} max={stats.maxMana} icon={Zap} barColor="bg-[#5b95f9]" iconColor="text-[#5b95f9]" />
              <StatRow label="Stamina" val={stats.stamina} max={stats.maxStamina} icon={Activity} barColor="bg-[#d99b38]" iconColor="text-[#d99b38]" />
            </div>

            {/* Attributes & Reworked Roles */}
            <div className="bg-[#16191e] p-3.5 rounded-xl border border-white/8 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-stone-400 text-[10px] font-semibold uppercase tracking-widest">Attributes</h3>
                <span className="text-[10px] font-mono text-[#d9b664]">1 Action / Turn</span>
              </div>

              {unspentPoints > 0 && (
                <div
                  data-testid="hero-unspent-points-banner"
                  className="px-2.5 py-1.5 rounded-lg bg-[#d9b664]/15 border border-[#d9b664]/45 flex items-center justify-between text-[11px] font-semibold text-[#d9b664]"
                >
                  <span>Stat Points Ready</span>
                  <span className="font-mono">+{unspentPoints}</span>
                </div>
              )}

              <div className="grid grid-cols-3 gap-2">
                {(['str', 'dex', 'con', 'int', 'wis', 'cha'] as Attribute[]).map((attrKey) => (
                  <div key={attrKey} className="flex flex-col gap-1">
                    <AttributeBox
                      label={attrKey.toUpperCase()}
                      value={stats[attrKey]}
                      baseValue={baseStats[attrKey]}
                      compact
                    />
                    {unspentPoints > 0 && onUpgradeStat && (
                      <button
                        type="button"
                        data-testid={`hero-upgrade-${attrKey}`}
                        onClick={() => onUpgradeStat(attrKey)}
                        className="w-full py-0.5 rounded bg-[#d9b664] hover:bg-[#e5c67a] text-[#0b0d0e] font-mono font-bold text-[10px] flex items-center justify-center gap-0.5 cursor-pointer transition-colors"
                        title={getStatUpgradePreview(stats, attrKey).join(' · ')}
                      >
                        <Plus size={10} />1
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <div className="pt-2 border-t border-white/8 space-y-1" data-testid="hero-stat-roles">
                {STAT_ROLE_SUMMARIES.map((role) => (
                  <div key={role.key} className="text-[10px] leading-tight text-stone-400">
                    <span className="font-mono font-semibold text-stone-200">{role.shortLabel}</span>{' '}
                    <span className="text-[#d9b664]/90">{role.primaryRole}:</span>{' '}
                    <span>{role.effectsSummary}</span>
                    {unspentPoints > 0 && (
                      <span className="block font-mono text-[9px] text-emerald-300/90 mt-0.5">
                        +1: {getStatUpgradePreview(stats, role.key).join(' · ')}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Resistances */}
            {(agent.resistances.length > 0 || agent.weaknesses.length > 0) && (
              <div className="bg-[#16191e] p-4 rounded-xl border border-white/8">
                <h3 className="text-stone-400 text-[10px] font-semibold uppercase tracking-widest mb-3">Affinities</h3>
                <div className="flex flex-wrap gap-2">
                  {agent.resistances.map(r => <ResistanceTag key={r} type={r} />)}
                  {agent.weaknesses.map(w => <ResistanceTag key={w} type={w} isWeakness />)}
                </div>
              </div>
            )}
          </div>

          {/* CENTER COL: PAPER DOLL */}
          <div className={`md:col-span-5 flex flex-col items-center justify-start pt-2 relative ${mobileTab === 'GEAR' ? 'block' : 'hidden md:flex'}`}>
            <div className="relative w-full max-w-sm aspect-square bg-[#111316] rounded-2xl border border-white/8">
              {/* Character Sprite (Center) */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-0">
                <div
                  data-testid="hero-modal-portrait-frame"
                  className={`w-40 h-40 md:w-52 md:h-52 rounded-full border-2 bg-[#0b0d0e] overflow-hidden relative transition-all ${
                    debuffs.length > 0
                      ? 'border-rose-500/80'
                      : buffs.length > 0
                        ? 'border-emerald-400/80'
                        : 'border-white/15'
                  }`}
                  style={
                    portraitGlow
                      ? { boxShadow: `0 0 24px ${portraitGlow}, inset 0 0 18px ${portraitGlow}` }
                      : undefined
                  }
                >
                  <img
                    src={assetService.getAvatarUrl(agent.icon, `${agent.name} ${agent.role} ${agent.type}`)}
                    alt={agent.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>

              {/* Equipment Grid Overlay */}
              <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 gap-3.5 p-4 z-10">
                {debuffs.length > 0 && (
                  <div
                    data-testid="hero-portrait-debuffs"
                    style={{ gridRow: 1, gridColumn: 1 }}
                    className="flex flex-col items-start justify-start gap-1 z-20 pointer-events-auto"
                  >
                    {debuffs.slice(0, 3).map(ind => (
                      <PortraitStatusChip key={ind.id} indicator={ind} compact />
                    ))}
                    {debuffs.length > 3 && (
                      <span className="px-1.5 py-0.5 rounded bg-rose-950/95 border border-rose-500/80 text-[9px] font-bold text-rose-200">
                        +{debuffs.length - 3} more
                      </span>
                    )}
                  </div>
                )}

                <EquipmentSlotBox slot="head" />
                <EquipmentSlotBox slot="amulet" />
                <EquipmentSlotBox slot="mainHand" />
                <EquipmentSlotBox slot="body" />
                <EquipmentSlotBox slot="offHand" />
                <EquipmentSlotBox slot="ring" />
                <EquipmentSlotBox slot="legs" />

                {buffs.length > 0 && (
                  <div
                    data-testid="hero-portrait-buffs"
                    style={{ gridRow: 3, gridColumn: 3 }}
                    className="flex flex-col items-end justify-end gap-1 z-20 pointer-events-auto"
                  >
                    {buffs.slice(0, 3).map(ind => (
                      <PortraitStatusChip key={ind.id} indicator={ind} compact />
                    ))}
                    {buffs.length > 3 && (
                      <span className="px-1.5 py-0.5 rounded bg-sky-950/95 border border-sky-400/80 text-[9px] font-bold text-sky-200">
                        +{buffs.length - 3} more
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>

            {onQuickEquipBest && (
              <div className="mt-3 w-full max-w-sm space-y-1.5">
                <button
                  type="button"
                  data-testid="hero-quick-equip-btn"
                  onClick={handleQuickEquipClick}
                  className="w-full py-2 px-3 rounded-xl bg-[#16191e] hover:bg-[#1e232a] border border-[#d9b664]/45 text-[#d9b664] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Sparkles size={13} />
                  <span>Quick Equip Best Gear</span>
                </button>
                {quickEquipNote && (
                  <div
                    data-testid="hero-quick-equip-note"
                    className="text-[11px] text-center text-emerald-300 font-mono truncate px-2"
                  >
                    {quickEquipNote}
                  </div>
                )}
              </div>
            )}

            {/* Portrait Status Bars Dock */}
            {statusIndicators.length > 0 && (
              <div
                data-testid="hero-portrait-status-bars"
                className="mt-3 w-full max-w-sm bg-[#16191e] p-3 rounded-xl border border-white/10 space-y-1.5"
              >
                <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-widest text-stone-400 px-0.5">
                  <span>Portrait Conditions</span>
                  <span className="font-mono">{statusIndicators.length} Active</span>
                </div>
                <div className="grid grid-cols-1 gap-1.5 max-h-52 overflow-y-auto pr-0.5">
                  {statusIndicators.map(ind => (
                    <PortraitStatusBarRow key={ind.id} indicator={ind} />
                  ))}
                </div>
              </div>
            )}

            {/* Combat Stats Summary */}
            <div className={`${statusIndicators.length > 0 ? 'mt-4' : 'mt-6'} w-full max-w-sm grid grid-cols-3 gap-2.5`}>
              <div className="flex flex-col items-center bg-[#16191e] border border-white/8 rounded-xl py-2.5">
                <span className="text-[10px] text-stone-500 uppercase tracking-wider font-medium">Armor</span>
                <div className="flex items-center gap-1.5 text-lg font-mono font-semibold tabular-nums text-stone-200 mt-0.5">
                  <Shield size={16} className="text-stone-400" /> {stats.ac}
                </div>
              </div>
              <div className="flex flex-col items-center bg-[#16191e] border border-white/8 rounded-xl py-2.5">
                <span className="text-[10px] text-stone-500 uppercase tracking-wider font-medium">Crit (DEX)</span>
                <div className="flex items-center gap-1.5 text-lg font-mono font-semibold tabular-nums text-amber-300 mt-0.5">
                  <Crosshair size={15} className="text-amber-400" /> {derived.critChancePct}%
                </div>
              </div>
              <div className="flex flex-col items-center bg-[#16191e] border border-white/8 rounded-xl py-2.5">
                <span className="text-[10px] text-stone-500 uppercase tracking-wider font-medium">Fortitude</span>
                <div className="flex items-center gap-1.5 text-lg font-mono font-semibold tabular-nums text-emerald-300 mt-0.5">
                  <ShieldAlert size={15} className="text-emerald-400" /> -{derived.fortitude}
                </div>
              </div>
            </div>

            <div className="mt-2.5 w-full max-w-sm grid grid-cols-2 sm:grid-cols-4 gap-2 text-center bg-[#16191e] border border-white/8 rounded-xl px-3 py-2">
              <div>
                <div className="text-[9px] uppercase tracking-wider text-stone-500">Gather Yield</div>
                <div className="text-xs font-mono font-semibold text-[#d9b664]">+{derived.gatherBonus}</div>
              </div>
              <div>
                <div className="text-[9px] uppercase tracking-wider text-stone-500">MP Regen</div>
                <div className="text-xs font-mono font-semibold text-sky-300">+{derived.manaRegen}/t</div>
              </div>
              <div>
                <div className="text-[9px] uppercase tracking-wider text-stone-500">Heal Bonus</div>
                <div className="text-xs font-mono font-semibold text-emerald-300">+{derived.healingBonus}</div>
              </div>
              <div>
                <div className="text-[9px] uppercase tracking-wider text-stone-500">Debuff Res</div>
                <div className="text-xs font-mono font-semibold text-violet-300">{derived.debuffResistPct}%</div>
              </div>
            </div>
          </div>

          {/* RIGHT COL: GRIMOIRE & BUFFS */}
          <div className={`md:col-span-4 space-y-5 ${mobileTab === 'MAGIC' ? 'block' : 'hidden md:block'}`}>

            {/* Active Effects */}
            {statusIndicators.length > 0 && (
              <div className="bg-[#16191e] p-4 rounded-xl border border-white/8">
                <h3 className="text-stone-400 text-[10px] font-semibold uppercase tracking-widest mb-3 pb-2 border-b border-white/8 flex items-center gap-2">
                  <Flame size={13} className="text-amber-400" /> Active Effects
                </h3>
                <div className="space-y-2">
                  {statusIndicators.map(ind => (
                    <PortraitStatusBarRow key={ind.id} indicator={ind} />
                  ))}
                </div>
              </div>
            )}

            {/* Skills List */}
            <div className="bg-[#16191e] rounded-xl border border-white/8 flex flex-col max-h-[280px]">
              <div className="px-4 py-3 border-b border-white/8">
                <h3 className="text-[#d9b664] text-[10px] font-semibold uppercase tracking-widest flex items-center gap-2">
                  <Sword size={13} /> Combat Skills
                </h3>
              </div>
              <div className="flex-1 overflow-y-auto p-2 space-y-1 custom-scrollbar">
                {agent.knownAbilities.length === 0 ? (
                  <div className="text-center p-8 text-stone-500 text-xs">No skills learned.</div>
                ) : (
                  agent.knownAbilities.map(abId => {
                    const ability = ABILITIES[abId];
                    if (!ability) return null;
                    const icon = getSkillIcon(ability);

                    return (
                      <div key={ability.id} className="group flex items-center gap-3 p-2 rounded-lg hover:bg-white/5 transition-colors">
                        <div className="w-8 h-8 bg-[#0b0d0e] rounded-lg border border-white/8 flex items-center justify-center shrink-0 text-base">
                          {icon}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex justify-between gap-2">
                            <span className="text-xs font-semibold text-stone-200 truncate">{ability.name}</span>
                            <span className="text-[10px] font-mono tabular-nums text-[#d99b38] shrink-0">{ability.costs.stamina} STA</span>
                          </div>
                          <p className="text-[11px] text-stone-500 truncate">{ability.description}</p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Spell List */}
            <div className="bg-[#16191e] rounded-xl border border-white/8 flex flex-col max-h-[280px]">
              <div className="px-4 py-3 border-b border-white/8">
                <h3 className="text-[#5b95f9] text-[10px] font-semibold uppercase tracking-widest flex items-center gap-2">
                  <Zap size={13} /> Known Spells
                </h3>
              </div>
              <div className="flex-1 overflow-y-auto p-2 space-y-1 custom-scrollbar">
                {agent.knownSpells.length === 0 ? (
                  <div className="text-center p-8 text-stone-500 text-xs">No spells memorized.</div>
                ) : (
                  agent.knownSpells.map(spell => (
                    <div key={spell.id} className="group flex items-center gap-3 p-2 rounded-lg hover:bg-white/5 transition-colors">
                      <div className="w-8 h-8 bg-[#0b0d0e] rounded-lg border border-white/8 flex items-center justify-center text-base shrink-0">
                        {spell.icon}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between gap-2">
                          <span className="text-xs font-semibold text-stone-200 truncate">{spell.name}</span>
                          <span className="text-[10px] font-mono tabular-nums text-[#5b95f9] shrink-0">{spell.costs.mana} MP</span>
                        </div>
                        <p className="text-[11px] text-stone-500 truncate">{spell.description}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
};
