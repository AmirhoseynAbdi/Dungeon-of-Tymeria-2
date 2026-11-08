
import React, { useState } from 'react';
import { Sword, BookOpen, Lock, Shield, FlaskConical, AlertCircle, CheckCircle2 } from 'lucide-react';
import { Agent, AgentAction, CharacterStats } from '../../types';
import { combatService } from '../../services/combatService';
import { assetService } from '../../services/assetService';
import { ABILITIES } from '../../static/abilityData';
import { getSkillIcon, getSpellIcon } from '../../utils/iconUtils';

interface ActionPanelProps {
    player: Agent;
    activePanel: 'ATTACKS' | 'SPELLS' | 'ITEMS' | 'SKILLS' | null;
    isDesktop: boolean;
    onActionClick: (action: AgentAction) => void;
    onInitiateSelection: (type: 'SPELL' | 'ABILITY' | 'ATTACK', item: any) => void;
}

interface ActionButtonProps {
    label: string;
    icon: any; // Can be a Component (Lucide) or String (Emoji)
    costs?: Partial<CharacterStats>;
    type: string;
    targetType?: string;
    damage?: string;
    disabled: boolean;
    disabledReason?: string;
    onClick: () => void;
}

const ActionButton: React.FC<ActionButtonProps> = ({ label, icon: IconOrEmoji, costs, type, targetType, damage, disabled, disabledReason, onClick }) => {
    const isEmoji = typeof IconOrEmoji === 'string';

    return (
        <button 
            onClick={onClick} disabled={disabled}
            className={`relative flex flex-col p-1.5 rounded-lg border transition-all active:scale-95 group h-full w-24 shrink-0 overflow-hidden
                ${disabled ? 'bg-stone-950 border-stone-800 opacity-60 cursor-not-allowed' : 'bg-stone-800 border-stone-600 hover:border-rpg-gold hover:bg-stone-700 shadow-md'}
            `}
        >
            {disabled && (
                <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center z-10 p-1 text-center">
                    <Lock size={12} className="text-red-500 mb-1" />
                    {disabledReason && <span className="text-[6px] uppercase font-bold text-red-300 leading-tight">{disabledReason}</span>}
                </div>
            )}

            <div className="flex items-center justify-between w-full mb-0.5 min-w-0">
                <div className="flex items-center gap-1.5 min-w-0">
                    {/* Render Emoji or Lucide Icon */}
                    {isEmoji ? (
                        <span className="text-lg leading-none filter drop-shadow-sm">{IconOrEmoji}</span>
                    ) : (
                        <IconOrEmoji size={14} className={type === 'attack' ? 'text-red-400' : type === 'spell' ? 'text-blue-400' : type === 'skill' ? 'text-orange-400' : 'text-green-400'} />
                    )}
                    <span className="text-[9px] font-bold uppercase truncate pr-1 text-stone-200">{label}</span>
                </div>
            </div>
            {damage && damage !== '0' && <span className="text-[8px] font-mono text-stone-400 mb-0.5">{damage}</span>}
            <div className="flex flex-wrap gap-0.5 mt-auto overflow-hidden">
                {targetType && <span className={`text-[6px] px-1 rounded-sm uppercase font-bold border ${targetType === 'aoe' ? 'bg-purple-900/40 text-purple-300 border-purple-800' : 'bg-stone-700 text-stone-400 border-stone-600'}`}>{targetType}</span>}
                {costs && Object.entries(costs).map(([k, v]) => <span key={k} className={`text-[6px] px-1 rounded-sm uppercase font-bold border ${k === 'mana' ? 'bg-blue-900/40 text-blue-300 border-blue-800' : 'bg-yellow-900/40 text-yellow-300 border-yellow-800'}`}>{v}{k[0]}</span>)}
            </div>
        </button>
    );
};

export const ActionPanel: React.FC<ActionPanelProps> = ({ player, activePanel, isDesktop, onActionClick, onInitiateSelection }) => {
    const gridClass = isDesktop ? "grid grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3" : "flex gap-2 px-4 py-2 w-max";
    const actions_list = combatService.getAvailableCombatActions(player);
    const { consumables, gear } = combatService.getCombatInventory(player);
    const [inventoryTab, setInventoryTab] = useState<'CONSUMABLES' | 'GEAR'>('CONSUMABLES');

    const handleItemClick = (itemId: string, type: 'USE' | 'EQUIP', isEquipped: boolean) => {
        if (type === 'EQUIP') {
            if (isEquipped) return;
            // Send special action type for equip handled in Modal
            onActionClick({ 
                id: `equip_${itemId}`, 
                name: 'Equip', 
                type: 'equip', // Special Type
                damage: '0', 
                damageType: 'force', 
                sourceItemId: itemId 
            });
        } else {
            // Use Consumable
            actions_list.forEach(a => {
                if (a.sourceItemId === itemId) onActionClick(a);
            });
        }
    };

    if (activePanel === 'ITEMS') {
        return (
            <div className="w-full h-full flex flex-col">
                {/* Sub-tabs for Inventory */}
                <div className="flex gap-2 px-4 py-2 border-b border-stone-800 shrink-0">
                    <button 
                        onClick={() => setInventoryTab('CONSUMABLES')}
                        className={`flex items-center gap-1 px-3 py-1 rounded-full text-[10px] font-bold uppercase border transition-all ${inventoryTab === 'CONSUMABLES' ? 'bg-green-900/40 border-green-500 text-green-200' : 'bg-stone-900 border-stone-700 text-stone-500 hover:text-stone-300'}`}
                    >
                        <FlaskConical size={12} /> Belt ({consumables.length})
                    </button>
                    <button 
                        onClick={() => setInventoryTab('GEAR')}
                        className={`flex items-center gap-1 px-3 py-1 rounded-full text-[10px] font-bold uppercase border transition-all ${inventoryTab === 'GEAR' ? 'bg-orange-900/40 border-orange-500 text-orange-200' : 'bg-stone-900 border-stone-700 text-stone-500 hover:text-stone-300'}`}
                    >
                        <Shield size={12} /> Armory ({gear.length})
                    </button>
                </div>

                {/* Items List */}
                <div className={`${isDesktop ? 'p-4' : 'px-4 py-2'} flex-1 overflow-x-auto no-scrollbar`}>
                    <div className={gridClass}>
                        {inventoryTab === 'CONSUMABLES' && consumables.length === 0 && <div className="text-stone-600 text-xs italic p-2">No consumables.</div>}
                        {inventoryTab === 'CONSUMABLES' && consumables.map(({ item, def }, idx) => (
                            <div 
                                key={idx} 
                                className="h-full w-24 flex flex-col items-center justify-between bg-stone-800 border border-stone-600 rounded-lg p-2 shrink-0 active:scale-95 hover:border-green-500 cursor-pointer group shadow-sm transition-all" 
                                onClick={() => handleItemClick(item.itemId, 'USE', false)}
                            >
                                <div className="relative w-8 h-8 mb-1">
                                    <img src={assetService.getItemUrl(def.icon)} className="w-full h-full object-contain" />
                                    <span className="absolute -bottom-1 -right-2 bg-stone-950 text-white text-[9px] px-1.5 rounded-full border border-stone-700 font-mono">x{item.quantity}</span>
                                </div>
                                <span className="text-[9px] font-bold text-stone-300 uppercase truncate w-full text-center">{def.name}</span>
                                <span className="text-[8px] font-bold text-green-400 uppercase tracking-wider bg-green-900/20 px-2 py-0.5 rounded border border-green-900/50 w-full text-center group-hover:bg-green-500 group-hover:text-black transition-colors">USE</span>
                            </div>
                        ))}

                        {inventoryTab === 'GEAR' && gear.length === 0 && <div className="text-stone-600 text-xs italic p-2">No equipment.</div>}
                        {inventoryTab === 'GEAR' && gear.map(({ item, def, isEquipped }, idx) => (
                            <div 
                                key={idx} 
                                className={`h-full w-24 flex flex-col items-center justify-between rounded-lg p-2 shrink-0 transition-all shadow-sm
                                    ${isEquipped 
                                        ? 'bg-blue-900/20 border border-blue-500/50 cursor-default' 
                                        : 'bg-stone-800 border border-stone-600 cursor-pointer active:scale-95 hover:border-orange-500 group'}
                                `}
                                onClick={() => handleItemClick(item.itemId, 'EQUIP', isEquipped)}
                            >
                                <div className="relative w-8 h-8 mb-1">
                                    <img src={assetService.getItemUrl(def.icon)} className="w-full h-full object-contain" />
                                    {isEquipped && <div className="absolute -top-1 -right-2 bg-blue-600 text-white p-0.5 rounded-full border border-black"><CheckCircle2 size={10} /></div>}
                                </div>
                                <span className={`text-[9px] font-bold uppercase truncate w-full text-center ${isEquipped ? 'text-blue-200' : 'text-stone-300'}`}>{def.name}</span>
                                
                                {isEquipped ? (
                                    <span className="text-[8px] font-bold text-blue-300 uppercase tracking-wider bg-blue-900/30 px-2 py-0.5 rounded border border-blue-800 w-full text-center">EQUIPPED</span>
                                ) : (
                                    <div className="flex flex-col items-center w-full gap-0.5">
                                        <span className="text-[8px] font-bold text-orange-400 uppercase tracking-wider bg-orange-900/20 px-2 py-0.5 rounded border border-orange-900/50 w-full text-center group-hover:bg-orange-500 group-hover:text-black transition-colors">EQUIP</span>
                                        <span className="text-[7px] text-stone-500 font-mono">1 AP</span>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className={gridClass}>
            {activePanel === 'ATTACKS' && actions_list.filter(a => a.type === 'attack').map(action => (
                <ActionButton 
                    key={action.id} 
                    label={action.name.replace('Attack (','').replace(')','')} 
                    icon={Sword} 
                    type="attack" 
                    damage={action.damage} 
                    targetType="single" 
                    disabled={!combatService.canAfford(player, action.costs)} 
                    onClick={() => onInitiateSelection('ATTACK', action)} 
                />
            ))}
            
            {activePanel === 'SKILLS' && actions_list.filter(a => a.type === 'ability').map(action => {
                const ab = ABILITIES[action.id];
                const canAfford = combatService.canAfford(player, ab.costs);
                const icon = getSkillIcon(ab); // Returns Emoji String
                return (
                    <ActionButton 
                        key={action.id} 
                        label={ab.name} 
                        icon={icon} 
                        type="skill" 
                        costs={ab.costs} 
                        targetType={ab.targetType} 
                        disabled={action.disabled || !canAfford}
                        disabledReason={action.disabledReason}
                        onClick={() => onInitiateSelection('ABILITY', ab)} 
                    />
                );
            })}
            
            {activePanel === 'SPELLS' && player.knownSpells.map(spell => {
                const icon = getSpellIcon(spell); // Returns Emoji String
                return (
                    <ActionButton 
                        key={spell.id} 
                        label={spell.name} 
                        icon={icon} 
                        type="spell" 
                        costs={spell.costs} 
                        targetType={spell.targetType} 
                        disabled={!combatService.canAfford(player, spell.costs)} 
                        onClick={() => onInitiateSelection('SPELL', spell)} 
                    />
                );
            })}
        </div>
    );
};
