import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Clock,
  Crosshair,
  FlaskConical,
  Footprints,
  Lock,
  Shield,
  SkipForward,
  Sword,
  X,
} from 'lucide-react';
import { Ability, Agent, AgentAction, Spell } from '../../types';
import { assetService } from '../../services/assetService';
import {
  formatCooldownBadge,
  formatRemainingTurnsLabel,
} from '../../services/abilityCooldownService';
import { CombatCommandEntry, CombatCommandSummary } from '../../services/combatHudModel';
import { getSkillIcon, getSpellIcon } from '../../utils/iconUtils';

export type CommandDrawerTab = 'ROOT' | 'ATTACKS' | 'SKILLS' | 'SPELLS' | 'ITEMS';

interface ExpeditionCommandHubProps {
  player: Agent;
  summary: CombatCommandSummary;
  activeDrawer: CommandDrawerTab;
  onSelectDrawer: (tab: CommandDrawerTab) => void;
  canAct: boolean;
  isPlayerTurn: boolean;
  isCombatOver: boolean;
  isEnemyActing: boolean;
  hasMultipleEnemies: boolean;
  onExecuteImmediate: (
    type: 'SPELL' | 'ABILITY' | 'ATTACK',
    item: Spell | Ability | AgentAction
  ) => void;
  onActionClick: (action: AgentAction) => void;
  onInitiateSelection: (type: 'SPELL' | 'ABILITY' | 'ATTACK', item: any) => void;
  onGuard: () => void;
  onEndTurn: () => void;
}

const KeyDiamond: React.FC<{ label: string; active?: boolean; muted?: boolean }> = ({
  label,
  active = false,
  muted = false,
}) => (
  <span
    aria-hidden="true"
    className={`w-6 h-6 rotate-45 border flex items-center justify-center shrink-0 transition-colors ${
      active
        ? 'bg-[#dfb563] border-[#f4ead5] text-[#120f0c]'
        : muted
          ? 'bg-[#1b1612] border-[#e8ce9e]/12 text-[#b6a68d]/50'
          : 'bg-[#241d17] border-[#dfb563]/55 text-[#ecc981]'
    }`}
  >
    <span className="-rotate-45 text-[10px] font-mono font-bold leading-none">{label}</span>
  </span>
);

export const ExpeditionCommandHub: React.FC<ExpeditionCommandHubProps> = ({
  summary,
  activeDrawer,
  onSelectDrawer,
  canAct,
  isPlayerTurn,
  isCombatOver,
  isEnemyActing,
  hasMultipleEnemies,
  onExecuteImmediate,
  onActionClick,
  onInitiateSelection,
  onGuard,
  onEndTurn,
}) => {
  const [inventorySubTab, setInventorySubTab] = useState<'CONSUMABLES' | 'GEAR'>('CONSUMABLES');
  const primaryAttack = summary.primaryAttack;

  const handlePrimaryStrike = () => {
    if (!canAct || !primaryAttack || primaryAttack.disabled || !primaryAttack.rawAction) return;
    if (summary.attacks.length > 1) {
      onSelectDrawer(activeDrawer === 'ATTACKS' ? 'ROOT' : 'ATTACKS');
      return;
    }
    onExecuteImmediate('ATTACK', primaryAttack.rawAction);
  };

  const handleDrawerEntryExecute = (entry: CombatCommandEntry) => {
    if (!canAct || entry.disabled) return;
    if (entry.kind === 'ATTACK' && entry.rawAction) {
      onExecuteImmediate('ATTACK', entry.rawAction);
    } else if (entry.kind === 'ABILITY' && entry.rawAbility) {
      onExecuteImmediate('ABILITY', entry.rawAbility);
    } else if (entry.kind === 'SPELL' && entry.rawSpell) {
      onExecuteImmediate('SPELL', entry.rawSpell);
    }
    onSelectDrawer('ROOT');
  };

  const handleItemAction = (itemId: string, mode: 'USE' | 'EQUIP', isEquipped: boolean) => {
    if (!canAct) return;
    if (mode === 'EQUIP') {
      if (isEquipped) return;
      onActionClick({
        id: `equip_${itemId}`,
        name: 'Equip',
        type: 'equip',
        damage: '0',
        damageType: 'force',
        sourceItemId: itemId,
      });
    } else {
      onActionClick({
        id: `use_${itemId}`,
        name: 'Use Item',
        type: 'item',
        damage: '0',
        damageType: 'force',
        sourceItemId: itemId,
      });
    }
    onSelectDrawer('ROOT');
  };

  const drawerEntries: CombatCommandEntry[] =
    activeDrawer === 'ATTACKS'
      ? summary.attacks
      : activeDrawer === 'SKILLS'
        ? summary.skills
        : activeDrawer === 'SPELLS'
          ? summary.spells
          : [];

  const drawerHeading =
    activeDrawer === 'ATTACKS'
      ? 'Weapon Strikes'
      : activeDrawer === 'SKILLS'
        ? 'Martial Skills'
        : activeDrawer === 'SPELLS'
          ? 'Arcane Grimoire'
          : 'Belt & Armory';

  return (
    <div
      data-testid="combat-command-hub"
      className="relative flex flex-col items-end w-full md:w-[318px] lg:w-[336px] select-none"
    >
      {/* KINETIC SUBMENU DRAWER (OPENS LEFT OF HUB ON DESKTOP, ABOVE ON MOBILE) */}
      <AnimatePresence>
        {activeDrawer !== 'ROOT' && (
          <motion.div
            key={activeDrawer}
            data-testid={`combat-drawer-${activeDrawer.toLowerCase()}`}
            initial={{ opacity: 0, x: 14, y: 6 }}
            animate={{ opacity: 1, x: 0, y: 0 }}
            exit={{ opacity: 0, x: 10, y: 4 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className="w-full mb-2.5 md:mb-0 md:absolute md:right-[calc(100%+16px)] md:bottom-0 md:w-[344px] lg:w-[376px] rounded-xl bg-[#1b1612]/96 backdrop-blur-md border border-[#dfb563]/50 shadow-[0_24px_60px_rgba(0,0,0,0.82)] z-40"
          >
            {/* Corner ornaments */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1.5 left-1.5 w-2 h-2 border-t border-l border-[#dfb563]/80"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-1.5 right-1.5 w-2 h-2 border-b border-r border-[#dfb563]/80"
            />

            {/* Drawer Header */}
            <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-[#e8ce9e]/14">
              <div className="flex items-center gap-2">
                <span className="font-serif text-sm font-semibold tracking-wide text-[#f4ead5]">
                  {drawerHeading}
                </span>
                <span className="text-[10px] font-mono text-[#b6a68d]">
                  Keys 1–6
                </span>
              </div>
              <button
                type="button"
                onClick={() => onSelectDrawer('ROOT')}
                aria-label="Close action submenu"
                className="flex items-center gap-1 px-2 py-1 text-[10px] font-mono uppercase tracking-wider text-[#b6a68d] hover:text-[#f4ead5] transition-colors cursor-pointer"
              >
                <span>Esc</span>
                <X size={13} />
              </button>
            </div>

            {/* Drawer Body */}
            <div className="max-h-[250px] sm:max-h-[296px] overflow-y-auto p-2.5 space-y-1.5">
              {activeDrawer === 'ITEMS' ? (
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 border-b border-[#e8ce9e]/12 pb-2">
                    <button
                      type="button"
                      onClick={() => setInventorySubTab('CONSUMABLES')}
                      className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                        inventorySubTab === 'CONSUMABLES'
                          ? 'bg-[#241d17] border-[#dfb563]/55 text-[#f4ead5]'
                          : 'bg-transparent border-[#e8ce9e]/12 text-[#b6a68d] hover:text-[#f4ead5]'
                      }`}
                    >
                      <FlaskConical size={13} />
                      <span>Potions ({summary.consumables.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setInventorySubTab('GEAR')}
                      className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                        inventorySubTab === 'GEAR'
                          ? 'bg-[#241d17] border-[#dfb563]/55 text-[#f4ead5]'
                          : 'bg-transparent border-[#e8ce9e]/12 text-[#b6a68d] hover:text-[#f4ead5]'
                      }`}
                    >
                      <Shield size={13} />
                      <span>Armory ({summary.gear.length})</span>
                    </button>
                  </div>

                  {inventorySubTab === 'CONSUMABLES' && summary.consumables.length === 0 && (
                    <div className="py-4 px-2 text-xs text-[#b6a68d] italic">
                      No potions or tonics carried on your belt.
                    </div>
                  )}

                  {inventorySubTab === 'CONSUMABLES' &&
                    summary.consumables.map(({ item, def }, idx) => (
                      <button
                        key={`${item.itemId}-${idx}`}
                        type="button"
                        disabled={!canAct}
                        onClick={() => handleItemAction(item.itemId, 'USE', false)}
                        className="w-full min-h-[48px] flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg bg-[#241d17] hover:bg-[#2d241c] border border-[#e8ce9e]/14 hover:border-[#59a976]/55 transition-colors text-left disabled:opacity-45 cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded bg-[#120f0c] border border-[#e8ce9e]/14 p-1 shrink-0">
                            <img
                              src={assetService.getItemUrl(def.icon)}
                              alt={def.name}
                              className="w-full h-full object-contain"
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#f4ead5] truncate">
                              {def.name}
                            </div>
                            <div className="text-[10px] font-mono text-[#b6a68d] tabular-nums">
                              x{item.quantity} · Instant Use
                            </div>
                          </div>
                        </div>
                        <span className="text-[11px] font-mono font-semibold text-[#59a976] shrink-0">
                          Drink
                        </span>
                      </button>
                    ))}

                  {inventorySubTab === 'GEAR' && summary.gear.length === 0 && (
                    <div className="py-4 px-2 text-xs text-[#b6a68d] italic">
                      No spare weapons or armor in pack.
                    </div>
                  )}

                  {inventorySubTab === 'GEAR' &&
                    summary.gear.map(({ item, def, isEquipped }, idx) => (
                      <button
                        key={`${item.itemId}-${idx}`}
                        type="button"
                        disabled={!canAct || isEquipped}
                        onClick={() => handleItemAction(item.itemId, 'EQUIP', isEquipped)}
                        className={`w-full min-h-[48px] flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg border transition-colors text-left ${
                          isEquipped
                            ? 'bg-[#1a1e24] border-[#6c9be8]/40 cursor-default'
                            : 'bg-[#241d17] hover:bg-[#2d241c] border-[#e8ce9e]/14 hover:border-[#dfb563]/60 cursor-pointer disabled:opacity-45'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded bg-[#120f0c] border border-[#e8ce9e]/14 p-1 shrink-0">
                            <img
                              src={assetService.getItemUrl(def.icon)}
                              alt={def.name}
                              className="w-full h-full object-contain"
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#f4ead5] truncate">
                              {def.name}
                            </div>
                            <div className="text-[10px] font-mono text-[#b6a68d]">
                              {isEquipped ? 'Equipped' : '1 AP Swap'}
                            </div>
                          </div>
                        </div>
                        {isEquipped ? (
                          <CheckCircle2 size={14} className="text-[#6c9be8] shrink-0" />
                        ) : (
                          <span className="text-[11px] font-mono font-semibold text-[#ecc981] shrink-0">
                            Equip
                          </span>
                        )}
                      </button>
                    ))}
                </div>
              ) : drawerEntries.length === 0 ? (
                <div className="py-5 px-2 text-xs text-[#b6a68d] italic">
                  {activeDrawer === 'SPELLS'
                    ? 'No arcane spells memorized yet.'
                    : 'No martial techniques learned yet.'}
                </div>
              ) : (
                drawerEntries.map((entry) => {
                  const IconOrEmoji =
                    entry.kind === 'SPELL' && entry.rawSpell
                      ? getSpellIcon(entry.rawSpell)
                      : entry.kind === 'ABILITY' && entry.rawAbility
                        ? getSkillIcon(entry.rawAbility)
                        : Sword;
                  const isEmoji = typeof IconOrEmoji === 'string';
                  const isOnCooldown =
                    entry.kind === 'ABILITY' &&
                    typeof entry.cooldownRemaining === 'number' &&
                    entry.cooldownRemaining > 0;
                  const isEntryDisabled = !canAct || entry.disabled || isOnCooldown;
                  const cooldownLabel = isOnCooldown
                    ? formatRemainingTurnsLabel(entry.cooldownRemaining || 0)
                    : '';
                  const cooldownMetaBadge =
                    entry.kind === 'ABILITY' &&
                    !isOnCooldown &&
                    entry.cooldownTurns &&
                    entry.cooldownTurns > 0
                      ? formatCooldownBadge(entry.cooldownTurns)
                      : '';

                  const accentHover =
                    entry.kind === 'SPELL'
                      ? 'hover:border-[#6c9be8]/65'
                      : entry.kind === 'ABILITY'
                        ? 'hover:border-[#dfb563]/70'
                        : 'hover:border-[#cf564e]/70';

                  return (
                    <div key={entry.id} className="flex items-stretch gap-1">
                      <button
                        type="button"
                        data-testid={`combat-action-${entry.hotkey}`}
                        disabled={isEntryDisabled}
                        onClick={() => handleDrawerEntryExecute(entry)}
                        className={`relative flex-1 min-h-[58px] px-3 py-2 rounded-lg text-left border transition-colors ${
                          isOnCooldown
                            ? 'bg-[#1a1310] border-[#d48b45]/45 opacity-80 cursor-not-allowed'
                            : isEntryDisabled
                              ? 'bg-[#17130f] border-[#e8ce9e]/8 opacity-45 cursor-not-allowed'
                              : `bg-[#241d17] hover:bg-[#2d241c] border-[#e8ce9e]/16 ${accentHover} cursor-pointer`
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <KeyDiamond
                              label={String(entry.hotkey)}
                              muted={isEntryDisabled}
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className={`shrink-0 ${isOnCooldown ? 'text-[#b6a68d]' : 'text-[#e6dac3]'}`}>
                                  {isEmoji ? (
                                    <span className="text-xs leading-none">{IconOrEmoji}</span>
                                  ) : (
                                    <IconOrEmoji size={13} />
                                  )}
                                </span>
                                <span className={`text-xs sm:text-sm font-serif font-semibold truncate ${isOnCooldown ? 'text-[#c9bda6]' : 'text-[#f4ead5]'}`}>
                                  {entry.label}
                                </span>
                              </div>
                              <div className="text-[11px] text-[#b6a68d] truncate">
                                {entry.subtitle}
                              </div>
                            </div>
                          </div>

                          <div className="text-right shrink-0 font-mono tabular-nums">
                            {isOnCooldown ? (
                              <>
                                <div
                                  data-testid={`skill-cooldown-${entry.id}`}
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#2d1c13] border border-[#dfb563]/55 text-[11px] font-bold text-[#f2c173]"
                                >
                                  <Clock size={11} className="shrink-0" />
                                  <span>{cooldownLabel}</span>
                                </div>
                                <div className="mt-0.5 text-[10px] text-[#b6a68d]">
                                  Cooldown · {entry.costText}
                                </div>
                              </>
                            ) : (
                              <>
                                <div className="text-[11px] font-semibold text-[#ecc981]">
                                  {entry.costText}
                                  {cooldownMetaBadge && (
                                    <span className="text-[#b6a68d] font-normal"> · {cooldownMetaBadge}</span>
                                  )}
                                </div>
                                <div className="text-[10px] text-[#e6dac3]">
                                  {entry.damage && entry.damage !== '0' ? (
                                    <span className="text-[#e88780]">{entry.damage}</span>
                                  ) : (
                                    <span className="text-[#59a976]">Effect</span>
                                  )}
                                  {entry.hitChance !== undefined && (
                                    <span className="text-[#b6a68d]"> · {entry.hitChance}%</span>
                                  )}
                                </div>
                              </>
                            )}
                          </div>
                        </div>

                        {isEntryDisabled && !isOnCooldown && entry.disabledReason && (
                          <div className="mt-1 flex items-center gap-1 text-[10px] font-mono text-[#e88780]">
                            <Lock size={10} />
                            <span>{entry.disabledReason}</span>
                          </div>
                        )}
                      </button>

                      {!isEntryDisabled && hasMultipleEnemies && entry.targetType === 'single' && (
                        <button
                          type="button"
                          onClick={() => {
                            const raw =
                              entry.kind === 'ATTACK'
                                ? entry.rawAction
                                : entry.kind === 'ABILITY'
                                  ? entry.rawAbility
                                  : entry.rawSpell;
                            if (raw) onInitiateSelection(entry.kind, raw);
                          }}
                          title={`Manually choose target for ${entry.label}`}
                          aria-label={`Choose target manually for ${entry.label}`}
                          className="w-10 rounded-lg flex items-center justify-center bg-[#241d17] hover:bg-[#2d241c] border border-[#e8ce9e]/16 hover:border-[#dfb563]/60 text-[#b6a68d] hover:text-[#ecc981] transition-colors cursor-pointer"
                        >
                          <Crosshair size={14} />
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* STAGGERED DIAGONAL COMMAND BLADES */}
      <div className="w-full flex flex-col gap-2">
        {/* BLADE 1: PRIMARY STRIKE [Q] */}
        <div className="flex items-stretch gap-1 md:pr-0">
          <button
            type="button"
            data-testid="combat-tab-attacks"
            disabled={!canAct || !primaryAttack || primaryAttack.disabled}
            onClick={handlePrimaryStrike}
            className={`group relative flex-1 min-h-[50px] px-3.5 py-2 rounded-xl flex items-center justify-between gap-3 border transition-all duration-150 ${
              !canAct || !primaryAttack || primaryAttack.disabled
                ? 'bg-[#1b1612]/85 border-[#e8ce9e]/12 opacity-45 cursor-not-allowed'
                : activeDrawer === 'ATTACKS'
                  ? 'bg-[#2a1d19]/96 border-[#ecc981] shadow-[0_0_24px_rgba(223,181,99,0.22)] cursor-pointer'
                  : 'bg-[#1b1612]/94 hover:bg-[#241d17] border-[#dfb563]/55 hover:border-[#ecc981] md:hover:-translate-x-1 cursor-pointer shadow-lg'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <KeyDiamond
                label="Q"
                active={activeDrawer === 'ATTACKS'}
                muted={!canAct || !primaryAttack || primaryAttack.disabled}
              />
              <div className="text-left min-w-0">
                <div className="flex items-center gap-1.5">
                  <Sword size={13} className="text-[#e88780] shrink-0" />
                  <span className="font-serif font-semibold text-sm sm:text-base tracking-wide text-[#f4ead5] truncate">
                    {summary.attacks.length > 1 ? 'Attack' : primaryAttack?.label || 'Strike'}
                  </span>
                </div>
                <div className="text-[10px] font-mono text-[#b6a68d] tabular-nums truncate">
                  {primaryAttack
                    ? `${primaryAttack.damage} DMG · ${primaryAttack.hitChance ?? 75}% Hit · 1-Click`
                    : 'Basic weapon strike'}
                </div>
              </div>
            </div>
            <ChevronRight
              size={15}
              className="text-[#dfb563]/75 group-hover:translate-x-0.5 transition-transform shrink-0"
            />
          </button>

          {canAct && primaryAttack && !primaryAttack.disabled && hasMultipleEnemies && (
            <button
              type="button"
              onClick={() => primaryAttack.rawAction && onInitiateSelection('ATTACK', primaryAttack.rawAction)}
              title="Aim weapon strike at a specific enemy"
              aria-label="Aim weapon strike manually"
              className="w-11 rounded-xl flex items-center justify-center bg-[#1b1612]/94 hover:bg-[#241d17] border border-[#e8ce9e]/18 hover:border-[#dfb563]/60 text-[#e6dac3] hover:text-[#ecc981] transition-colors cursor-pointer"
            >
              <Crosshair size={15} />
            </button>
          )}
        </div>

        {/* BLADE 2: SKILLS [W] (STAGGERED LEFT ON DESKTOP) */}
        <button
          type="button"
          data-testid="combat-tab-skills"
          onClick={() => onSelectDrawer(activeDrawer === 'SKILLS' ? 'ROOT' : 'SKILLS')}
          className={`group relative w-full min-h-[46px] px-3.5 py-2 rounded-xl flex items-center justify-between gap-3 border transition-all duration-150 md:-translate-x-2.5 cursor-pointer ${
            activeDrawer === 'SKILLS'
              ? 'bg-[#261f16]/96 border-[#ecc981] shadow-[0_0_24px_rgba(223,181,99,0.22)]'
              : 'bg-[#1b1612]/94 hover:bg-[#241d17] border-[#e8ce9e]/16 hover:border-[#dfb563]/60 md:hover:-translate-x-3.5 shadow-lg'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <KeyDiamond label="W" active={activeDrawer === 'SKILLS'} />
            <div className="flex items-center gap-2 min-w-0">
              <Footprints size={14} className="text-[#dfb563] shrink-0" />
              <span className="font-serif font-semibold text-sm sm:text-base tracking-wide text-[#f4ead5]">
                Skills
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums">
            <span
              data-testid="combat-skills-ready-count"
              className={
                summary.counts.skillsReady < summary.counts.skills
                  ? 'text-[#f2c173]'
                  : 'text-[#b6a68d]'
              }
            >
              {summary.counts.skillsReady < summary.counts.skills
                ? `${summary.counts.skillsReady}/${summary.counts.skills} ready`
                : `${summary.counts.skills} ready`}
            </span>
            <ChevronRight
              size={14}
              className={`transition-transform ${
                activeDrawer === 'SKILLS' ? 'rotate-180 text-[#ecc981]' : 'text-[#b6a68d]/65'
              }`}
            />
          </div>
        </button>

        {/* BLADE 3: SPELLS [E] (STAGGERED FURTHER LEFT ON DESKTOP) */}
        <button
          type="button"
          data-testid="combat-tab-spells"
          onClick={() => onSelectDrawer(activeDrawer === 'SPELLS' ? 'ROOT' : 'SPELLS')}
          className={`group relative w-full min-h-[46px] px-3.5 py-2 rounded-xl flex items-center justify-between gap-3 border transition-all duration-150 md:-translate-x-4 cursor-pointer ${
            activeDrawer === 'SPELLS'
              ? 'bg-[#1b1e28]/96 border-[#ecc981] shadow-[0_0_24px_rgba(223,181,99,0.22)]'
              : 'bg-[#1b1612]/94 hover:bg-[#241d17] border-[#e8ce9e]/16 hover:border-[#6c9be8]/60 md:hover:-translate-x-5 shadow-lg'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <KeyDiamond label="E" active={activeDrawer === 'SPELLS'} />
            <div className="flex items-center gap-2 min-w-0">
              <BookOpen size={14} className="text-[#6c9be8] shrink-0" />
              <span className="font-serif font-semibold text-sm sm:text-base tracking-wide text-[#f4ead5]">
                Spells
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums">
            <span className="text-[#b6a68d]">{summary.counts.spells} known</span>
            <ChevronRight
              size={14}
              className={`transition-transform ${
                activeDrawer === 'SPELLS' ? 'rotate-180 text-[#ecc981]' : 'text-[#b6a68d]/65'
              }`}
            />
          </div>
        </button>

        {/* BLADE 4: BELT & GEAR [R] */}
        <button
          type="button"
          data-testid="combat-tab-items"
          onClick={() => onSelectDrawer(activeDrawer === 'ITEMS' ? 'ROOT' : 'ITEMS')}
          className={`group relative w-full min-h-[46px] px-3.5 py-2 rounded-xl flex items-center justify-between gap-3 border transition-all duration-150 md:-translate-x-2 cursor-pointer ${
            activeDrawer === 'ITEMS'
              ? 'bg-[#18221b]/96 border-[#ecc981] shadow-[0_0_24px_rgba(223,181,99,0.22)]'
              : 'bg-[#1b1612]/94 hover:bg-[#241d17] border-[#e8ce9e]/16 hover:border-[#59a976]/60 md:hover:-translate-x-3 shadow-lg'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <KeyDiamond label="R" active={activeDrawer === 'ITEMS'} />
            <div className="flex items-center gap-2 min-w-0">
              <FlaskConical size={14} className="text-[#59a976] shrink-0" />
              <span className="font-serif font-semibold text-sm sm:text-base tracking-wide text-[#f4ead5]">
                Belt & Gear
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums">
            <span className="text-[#b6a68d]">{summary.counts.items} items</span>
            <ChevronRight
              size={14}
              className={`transition-transform ${
                activeDrawer === 'ITEMS' ? 'rotate-180 text-[#ecc981]' : 'text-[#b6a68d]/65'
              }`}
            />
          </div>
        </button>

        {/* UTILITY STANCE ROW: GUARD [G] & END TURN [SPACE] */}
        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            data-testid="combat-guard-btn"
            disabled={!canAct}
            onClick={onGuard}
            title="Guard & Brace: +4 AC, halve incoming damage, and Counter-Riposte melee attacks"
            className={`min-h-[44px] px-3 py-2 rounded-xl flex items-center justify-center gap-2 border text-xs font-semibold transition-colors whitespace-nowrap ${
              !canAct
                ? 'bg-[#1b1612]/85 text-[#b6a68d]/45 border-[#e8ce9e]/10 cursor-not-allowed opacity-55'
                : 'bg-[#18202c]/94 hover:bg-[#202c3d] text-[#c9defa] border-[#6c9be8]/45 cursor-pointer'
            }`}
          >
            <Shield size={14} className="shrink-0" />
            <span>Guard [G]</span>
          </button>

          <button
            type="button"
            data-testid="combat-end-turn"
            disabled={!isPlayerTurn || isCombatOver || isEnemyActing}
            onClick={onEndTurn}
            className={`min-h-[44px] px-3 py-2 rounded-xl flex items-center justify-center gap-2 border text-xs font-semibold transition-colors whitespace-nowrap ${
              !isPlayerTurn || isCombatOver || isEnemyActing
                ? 'bg-[#1b1612]/85 text-[#b6a68d]/45 border-[#e8ce9e]/10 cursor-not-allowed opacity-55'
                : canAct
                  ? 'bg-[#241d17]/94 hover:bg-[#2d241c] text-[#f4ead5] border-[#e8ce9e]/20 cursor-pointer'
                  : 'bg-[#dfb563] hover:bg-[#ecc981] text-[#120f0c] border-[#f4ead5]/40 cursor-pointer shadow-[0_0_22px_rgba(223,181,99,0.35)]'
            }`}
          >
            <SkipForward size={14} className="shrink-0" />
            <span>End Turn</span>
          </button>
        </div>
      </div>
    </div>
  );
};
