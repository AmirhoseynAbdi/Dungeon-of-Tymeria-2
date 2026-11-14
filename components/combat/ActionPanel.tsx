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
      ? 'hover:border-rose-400/50 border-white/10'
      : type === 'spell'
        ? 'hover:border-sky-400/50 border-white/10'
        : 'hover:border-amber-400/50 border-white/10';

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
        className={`relative w-full text-left flex flex-col justify-between p-2.5 sm:p-3 rounded-xl border transition-colors duration-150 active:scale-[0.98] min-h-[76px] sm:min-h-[82px] ${
          disabled
            ? 'bg-[#111316] border-white/5 opacity-45 cursor-not-allowed'
            : `bg-[#16191e] hover:bg-[#1c2026] ${accentBorder} cursor-pointer`
        }`}
      >
        <div className="flex items-start justify-between gap-2 w-full">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border ${
                type === 'attack'
                  ? 'bg-rose-500/10 border-rose-500/25 text-rose-300'
                  : type === 'spell'
                    ? 'bg-sky-500/10 border-sky-500/25 text-sky-300'
                    : 'bg-amber-500/10 border-amber-500/25 text-amber-300'
              }`}
            >
              {isEmoji ? (
                <span className="text-sm leading-none">{IconOrEmoji}</span>
              ) : (
                <IconOrEmoji size={14} />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-semibold text-stone-100 truncate">
                {label}
              </div>
              {subtitle && (
                <div className="text-[11px] text-stone-400 truncate">{subtitle}</div>
              )}
            </div>
          </div>

          {hotkey <= 6 && (
            <span className="text-[10px] font-mono text-stone-400 px-1.5 py-0.5 rounded bg-black/40 border border-white/10 shrink-0 tabular-nums">
              {hotkey}
            </span>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 mt-2 pt-1.5 border-t border-white/[0.06] text-[10px] font-mono tabular-nums">
          <div className="flex items-center gap-1.5 text-stone-300 truncate">
            {damage && damage !== '0' ? (
              <span className="font-semibold text-rose-300">{damage} DMG</span>
            ) : (
              <span className="text-emerald-300">Effect</span>
            )}
            {hitChance !== undefined && (
              <>
                <span className="text-stone-600">·</span>
                <span className="text-amber-300">{hitChance}%</span>
              </>
            )}
            {targetType && (
              <>
                <span className="text-stone-600">·</span>
                <span className="text-stone-400">{targetType}</span>
              </>
            )}
          </div>

          <span className="text-stone-200 font-semibold shrink-0">{costText}</span>
        </div>

        {disabled && disabledReason && (
          <div className="absolute inset-0 bg-[#0b0d0e]/80 rounded-xl flex items-center justify-center gap-1.5 px-2 text-center z-10">
            <Lock size={12} className="text-rose-400 shrink-0" />
            <span className="text-[10px] font-mono font-semibold text-rose-300">
              {disabledReason}
            </span>
          </div>
        )}
      </button>

      {!disabled && onAimClick && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onAimClick();
          }}
          title="Pick specific target manually"
          aria-label={`Choose target manually for ${label}`}
          className="hidden sm:flex items-center justify-center px-2 ml-1 rounded-xl bg-[#16191e] hover:bg-[#1c2026] border border-white/10 text-stone-400 hover:text-[#d9b664] transition-colors cursor-pointer"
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
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setInventoryTab('CONSUMABLES')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
              inventoryTab === 'CONSUMABLES'
                ? 'bg-[#1d2128] border-white/15 text-stone-100'
                : 'bg-transparent border-white/5 text-stone-400 hover:text-stone-200'
            }`}
          >
            <FlaskConical size={13} />
            <span>Potions ({consumables.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setInventoryTab('GEAR')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
              inventoryTab === 'GEAR'
                ? 'bg-[#1d2128] border-white/15 text-stone-100'
                : 'bg-transparent border-white/5 text-stone-400 hover:text-stone-200'
            }`}
          >
            <Shield size={13} />
            <span>Armory ({gear.length})</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 overflow-y-auto pr-1">
          {inventoryTab === 'CONSUMABLES' && consumables.length === 0 && (
            <div className="col-span-full text-stone-500 text-xs py-3">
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
                className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-[#16191e] hover:bg-[#1c2026] border border-white/10 hover:border-emerald-500/40 transition-colors text-left active:scale-[0.98] disabled:opacity-45 cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="relative w-8 h-8 rounded-lg bg-[#0b0d0e] border border-white/10 p-1 shrink-0">
                    <img
                      src={assetService.getItemUrl(def.icon)}
                      alt={def.name}
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-stone-100 truncate">
                      {def.name}
                    </div>
                    <div className="text-[10px] font-mono text-stone-400 tabular-nums">
                      x{item.quantity} · Instant
                    </div>
                  </div>
                </div>
                <span className="text-[10px] font-medium text-emerald-300 shrink-0">Use</span>
              </button>
            ))}

          {inventoryTab === 'GEAR' && gear.length === 0 && (
            <div className="col-span-full text-stone-500 text-xs py-3">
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
                className={`flex items-center justify-between gap-2.5 p-2.5 rounded-xl border transition-colors text-left ${
                  isEquipped
                    ? 'bg-[#131920] border-sky-500/30 cursor-default'
                    : 'bg-[#16191e] hover:bg-[#1c2026] border-white/10 hover:border-[#d9b664]/50 active:scale-[0.98] cursor-pointer'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="relative w-8 h-8 rounded-lg bg-[#0b0d0e] border border-white/10 p-1 shrink-0">
                    <img
                      src={assetService.getItemUrl(def.icon)}
                      alt={def.name}
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-stone-100 truncate">
                      {def.name}
                    </div>
                    <div className="text-[10px] font-mono text-stone-400">
                      {isEquipped ? 'Equipped' : '1 AP'}
                    </div>
                  </div>
                </div>
                {isEquipped ? (
                  <CheckCircle2 size={14} className="text-sky-400 shrink-0" />
                ) : (
                  <span className="text-[10px] font-medium text-[#d9b664] shrink-0">Equip</span>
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
