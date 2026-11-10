import React, { useState } from 'react';
import { Sword, Lock, Shield, FlaskConical, CheckCircle2, Crosshair } from 'lucide-react';
import { Agent, AgentAction, CharacterStats, Spell, Ability } from '../../types';
import { combatService } from '../../services/combatService';
import { assetService } from '../../services/assetService';
import { ABILITIES } from '../../static/abilityData';
import { getSkillIcon, getSpellIcon } from '../../utils/iconUtils';

interface ActionPanelProps {
  player: Agent;
  lockedTarget?: Agent;
  activePanel: 'ATTACKS' | 'SPELLS' | 'ITEMS' | 'SKILLS' | null;
  canAct: boolean;
  onExecuteImmediate: (
    type: 'SPELL' | 'ABILITY' | 'ATTACK',
    item: Spell | Ability | AgentAction
  ) => void;
  onActionClick: (action: AgentAction) => void;
  onInitiateSelection: (type: 'SPELL' | 'ABILITY' | 'ATTACK', item: any) => void;
}

interface TacticalCardProps {
  hotkey: number;
  label: string;
  subtitle?: string;
  icon: any;
  costs?: Partial<CharacterStats>;
  type: 'attack' | 'skill' | 'spell';
  targetType?: string;
  damage?: string;
  hitChance?: number;
  disabled: boolean;
  disabledReason?: string;
  onClick: () => void;
  onAimClick?: () => void;
}

const TacticalActionCard: React.FC<TacticalCardProps> = ({
  hotkey,
  label,
  subtitle,
  icon: IconOrEmoji,
  costs,
  type,
  targetType,
  damage,
  hitChance,
  disabled,
  disabledReason,
  onClick,
  onAimClick,
}) => {
  const isEmoji = typeof IconOrEmoji === 'string';

  const accentBorder =
    type === 'attack'
      ? 'hover:border-rose-500/80 border-[#43392e]'
      : type === 'spell'
        ? 'hover:border-sky-400/80 border-[#384152]'
        : 'hover:border-amber-400/80 border-[#4a3f2d]';

  const costText = costs
    ? Object.entries(costs)
        .filter(([, v]) => Number(v) > 0)
        .map(([k, v]) => {
          if (k === 'concentration') return `${v} AP`;
          if (k === 'mana') return `${v} MP`;
          if (k === 'stamina') return `${v} STA`;
          return `${v} ${k.toUpperCase()}`;
        })
        .join(' · ')
    : '1 AP';

  return (
    <div className="relative flex items-stretch">
      <button
        type="button"
        data-testid={`combat-action-${hotkey}`}
        onClick={onClick}
        disabled={disabled}
        className={`relative w-full text-left flex flex-col justify-between p-2.5 sm:p-3 rounded-lg border transition-all duration-150 active:scale-[0.98] min-h-[76px] sm:min-h-[84px] ${
          disabled
            ? 'bg-[#12100e] border-[#29241e] opacity-50 cursor-not-allowed'
            : `bg-[#1d1915] hover:bg-[#27211c] ${accentBorder} shadow-md cursor-pointer`
        }`}
      >
        {/* Top Row: Icon + Title + Hotkey */}
        <div className="flex items-start justify-between gap-2 w-full">
          <div className="flex items-center gap-2 min-w-0">
            <div
              className={`w-7 h-7 rounded flex items-center justify-center shrink-0 border ${
                type === 'attack'
                  ? 'bg-rose-950/60 border-rose-800/60 text-rose-300'
                  : type === 'spell'
                    ? 'bg-sky-950/60 border-sky-800/60 text-sky-300'
                    : 'bg-amber-950/60 border-amber-800/60 text-amber-300'
              }`}
            >
              {isEmoji ? (
                <span className="text-sm leading-none">{IconOrEmoji}</span>
              ) : (
                <IconOrEmoji size={15} />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-serif font-bold text-[#f2e6d0] truncate">
                {label}
              </div>
              {subtitle && (
                <div className="text-[10px] text-[#9c8c74] truncate">{subtitle}</div>
              )}
            </div>
          </div>

          {hotkey <= 6 && (
            <span className="text-[10px] font-mono font-bold text-[#8c7b65] px-1.5 py-0.5 rounded bg-[#110f0c] border border-[#332c24] shrink-0">
              [{hotkey}]
            </span>
          )}
        </div>

        {/* Bottom Metadata Line: Damage · Hit Chance · Target · Cost */}
        <div className="flex items-center justify-between gap-2 mt-2 pt-1.5 border-t border-[#2d2720] text-[10px] font-mono tabular-nums">
          <div className="flex items-center gap-1.5 text-[#d8c7a8] truncate">
            {damage && damage !== '0' ? (
              <span className="font-bold text-rose-300">{damage} DMG</span>
            ) : (
              <span className="text-emerald-300">Effect</span>
            )}
            {hitChance !== undefined && (
              <>
                <span className="text-[#5e5243]">·</span>
                <span className="text-amber-300">{hitChance}% Hit</span>
              </>
            )}
            {targetType && (
              <>
                <span className="text-[#5e5243]">·</span>
                <span className="uppercase text-[#9c8c74]">{targetType}</span>
              </>
            )}
          </div>

          <span className="text-[#c8b696] font-bold shrink-0">{costText}</span>
        </div>

        {/* Disabled Lock Overlay */}
        {disabled && disabledReason && (
          <div className="absolute inset-0 bg-black/75 rounded-lg flex items-center justify-center gap-1.5 px-2 text-center z-10">
            <Lock size={13} className="text-rose-400 shrink-0" />
            <span className="text-[10px] font-mono font-bold uppercase text-rose-300">
              {disabledReason}
            </span>
          </div>
        )}
      </button>

      {/* Optional Manual Reticle Target Selector Button */}
      {!disabled && onAimClick && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onAimClick();
          }}
          title="Pick specific target manually"
          aria-label={`Choose target manually for ${label}`}
          className="hidden sm:flex items-center justify-center px-2 ml-1 rounded-lg bg-[#161310] hover:bg-[#27211c] border border-[#3a3128] text-[#9c8c74] hover:text-[#f5d77f] transition-colors"
        >
          <Crosshair size={14} />
        </button>
      )}
    </div>
  );
};

export const ActionPanel: React.FC<ActionPanelProps> = ({
  player,
  lockedTarget,
  activePanel,
  canAct,
  onExecuteImmediate,
  onActionClick,
  onInitiateSelection,
}) => {
  const actionsList = combatService.getAvailableCombatActions(player);
  const { consumables, gear } = combatService.getCombatInventory(player);
  const [inventoryTab, setInventoryTab] = useState<'CONSUMABLES' | 'GEAR'>('CONSUMABLES');

  const handleItemClick = (itemId: string, type: 'USE' | 'EQUIP', isEquipped: boolean) => {
    if (!canAct) return;
    if (type === 'EQUIP') {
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
      actionsList.forEach((a) => {
        if (a.sourceItemId === itemId) onActionClick(a);
      });
    }
  };

  if (activePanel === 'ITEMS') {
    return (
      <div className="w-full h-full flex flex-col gap-2">
        {/* Sub-tabs for Belt Consumables vs Armory Gear */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setInventoryTab('CONSUMABLES')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded text-xs font-serif font-bold uppercase tracking-wider border transition-colors ${
              inventoryTab === 'CONSUMABLES'
                ? 'bg-[#2a231c] border-[#c8b696] text-[#f5d77f]'
                : 'bg-[#14110e] border-[#332c24] text-[#8c7b65] hover:text-[#d8c7a8]'
            }`}
          >
            <FlaskConical size={13} />
            <span>Belt Potions ({consumables.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setInventoryTab('GEAR')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded text-xs font-serif font-bold uppercase tracking-wider border transition-colors ${
              inventoryTab === 'GEAR'
                ? 'bg-[#2a231c] border-[#c8b696] text-[#f5d77f]'
                : 'bg-[#14110e] border-[#332c24] text-[#8c7b65] hover:text-[#d8c7a8]'
            }`}
          >
            <Shield size={13} />
            <span>Armory ({gear.length})</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 overflow-y-auto pr-1">
          {inventoryTab === 'CONSUMABLES' && consumables.length === 0 && (
            <div className="col-span-full text-[#8c7b65] text-xs italic py-3">
              No potions or consumables in your belt.
            </div>
          )}
          {inventoryTab === 'CONSUMABLES' &&
            consumables.map(({ item, def }, idx) => (
              <button
                key={`${item.itemId}-${idx}`}
                type="button"
                disabled={!canAct}
                onClick={() => handleItemClick(item.itemId, 'USE', false)}
                className="flex items-center justify-between gap-2.5 p-2.5 rounded-lg bg-[#1d1915] hover:bg-[#27211c] border border-[#43392e] hover:border-emerald-500/80 transition-all text-left active:scale-[0.98] disabled:opacity-45"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="relative w-9 h-9 rounded bg-[#12100e] border border-[#332c24] p-1 shrink-0">
                    <img
                      src={assetService.getItemUrl(def.icon)}
                      alt={def.name}
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-serif font-bold text-[#f2e6d0] truncate">
                      {def.name}
                    </div>
                    <div className="text-[10px] font-mono text-emerald-300">
                      x{item.quantity} · Instant Use
                    </div>
                  </div>
                </div>
                <span className="text-[10px] font-mono font-bold uppercase text-emerald-300 px-2 py-1 rounded bg-emerald-950/60 border border-emerald-800/60 shrink-0">
                  Use
                </span>
              </button>
            ))}

          {inventoryTab === 'GEAR' && gear.length === 0 && (
            <div className="col-span-full text-[#8c7b65] text-xs italic py-3">
              No spare equipment in pack.
            </div>
          )}
          {inventoryTab === 'GEAR' &&
            gear.map(({ item, def, isEquipped }, idx) => (
              <button
                key={`${item.itemId}-${idx}`}
                type="button"
                disabled={!canAct || isEquipped}
                onClick={() => handleItemClick(item.itemId, 'EQUIP', isEquipped)}
                className={`flex items-center justify-between gap-2.5 p-2.5 rounded-lg border transition-all text-left ${
                  isEquipped
                    ? 'bg-[#161b22] border-sky-700/60 cursor-default'
                    : 'bg-[#1d1915] hover:bg-[#27211c] border-[#43392e] hover:border-amber-400 active:scale-[0.98]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="relative w-9 h-9 rounded bg-[#12100e] border border-[#332c24] p-1 shrink-0">
                    <img
                      src={assetService.getItemUrl(def.icon)}
                      alt={def.name}
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-serif font-bold text-[#f2e6d0] truncate">
                      {def.name}
                    </div>
                    <div className="text-[10px] font-mono text-[#9c8c74]">
                      {isEquipped ? 'Currently Equipped' : '1 AP to Equip'}
                    </div>
                  </div>
                </div>
                {isEquipped ? (
                  <CheckCircle2 size={15} className="text-sky-400 shrink-0" />
                ) : (
                  <span className="text-[10px] font-mono font-bold uppercase text-amber-300 px-2 py-1 rounded bg-amber-950/60 border border-amber-800/60 shrink-0">
                    Equip
                  </span>
                )}
              </button>
            ))}
        </div>
      </div>
    );
  }

  const attackActions = actionsList.filter((a) => a.type === 'attack');
  const skillActions = actionsList.filter((a) => a.type === 'ability');
  const spellList = player.knownSpells || [];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 w-full">
      {activePanel === 'ATTACKS' &&
        attackActions.map((action, idx) => {
          const canAfford = combatService.canAfford(player, action.costs);
          const hitChance = combatService.getEstimatedHitChance(player, lockedTarget, action);
          return (
            <TacticalActionCard
              key={action.id}
              hotkey={idx + 1}
              label={action.name.replace('Attack (', '').replace(')', '')}
              subtitle={action.description || 'Primary weapon strike'}
              icon={Sword}
              type="attack"
              damage={action.damage}
              hitChance={hitChance}
              targetType="single"
              costs={action.costs}
              disabled={!canAct || !canAfford}
              disabledReason={!canAfford ? 'No AP' : undefined}
              onClick={() => onExecuteImmediate('ATTACK', action)}
              onAimClick={() => onInitiateSelection('ATTACK', action)}
            />
          );
        })}

      {activePanel === 'SKILLS' &&
        skillActions.map((action, idx) => {
          const ab = ABILITIES[action.id];
          if (!ab) return null;
          const fullCosts = { ...ab.costs, concentration: 1 };
          const canAfford = combatService.canAfford(player, fullCosts);
          const icon = getSkillIcon(ab);
          const hitChance =
            combatService.determineActionIntent(action) === 'harm'
              ? combatService.getEstimatedHitChance(player, lockedTarget, action)
              : undefined;
          return (
            <TacticalActionCard
              key={action.id}
              hotkey={idx + 1}
              label={ab.name}
              subtitle={ab.description}
              icon={icon}
              type="skill"
              damage={ab.damage}
              hitChance={hitChance}
              costs={fullCosts}
              targetType={ab.targetType}
              disabled={!canAct || !!action.disabled || !canAfford}
              disabledReason={action.disabledReason || (!canAfford ? 'Low STA/AP' : undefined)}
              onClick={() => onExecuteImmediate('ABILITY', ab)}
              onAimClick={() => onInitiateSelection('ABILITY', ab)}
            />
          );
        })}

      {activePanel === 'SPELLS' &&
        spellList.map((spell, idx) => {
          const fullCosts = { ...spell.costs, concentration: 1 };
          const canAfford = combatService.canAfford(player, fullCosts);
          const icon = getSpellIcon(spell);
          const hitChance =
            combatService.determineActionIntent(spell) === 'harm'
              ? combatService.getEstimatedHitChance(
                  player,
                  lockedTarget,
                  combatService.createActionFromSelection('SPELL', spell, [])
                )
              : undefined;
          return (
            <TacticalActionCard
              key={spell.id}
              hotkey={idx + 1}
              label={spell.name}
              subtitle={spell.description}
              icon={icon}
              type="spell"
              damage={spell.damage}
              hitChance={hitChance}
              costs={fullCosts}
              targetType={spell.targetType}
              disabled={!canAct || !canAfford}
              disabledReason={!canAfford ? 'Low Mana/AP' : undefined}
              onClick={() => onExecuteImmediate('SPELL', spell)}
              onAimClick={() => onInitiateSelection('SPELL', spell)}
            />
          );
        })}

      {activePanel === 'SPELLS' && spellList.length === 0 && (
        <div className="col-span-full text-xs italic text-[#8c7b65] py-3">
          No arcane spells memorized yet.
        </div>
      )}
    </div>
  );
};
