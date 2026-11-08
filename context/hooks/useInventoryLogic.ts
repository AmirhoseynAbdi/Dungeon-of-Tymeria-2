import React from 'react';
import { Agent, Spell, CombatState } from '../../types';
import { ITEM_DEFINITIONS } from '../../static/itemData';
import { statService } from '../../services/statService';
import { spellService } from '../../services/spellService';
import { alchemyService } from '../../services/alchemyService';
import { audioService } from '../../services/audioService';
import { hapticService } from '../../services/hapticService';

interface InventoryLogicProps {
    agents: Record<string, Agent>;
    playerAgentId: string;
    combatState: CombatState;
    setAgents: React.Dispatch<React.SetStateAction<Record<string, Agent>>>;
    setCombatState: React.Dispatch<React.SetStateAction<CombatState>>;
    setCurrentVfx: (vfx: any) => void;
    addLog: (msg: string, type?: any) => void;
}

export const useInventoryLogic = ({
    agents, playerAgentId, combatState,
    setAgents, setCombatState, setCurrentVfx, addLog
}: InventoryLogicProps) => {

    const playerAgent = agents[playerAgentId];

    const handleEquipItem = (itemId: string, slot?: any) => {
        if (!playerAgent) return;
        const def = ITEM_DEFINITIONS[itemId];
        if (!def || !def.equipSlot) return;

        const targetSlot = slot || def.equipSlot;
        const currentEquipped = playerAgent.equipment[targetSlot];

        const newEquipment = { ...playerAgent.equipment, [targetSlot]: itemId };
        let newInventory = [...playerAgent.inventory];

        const idx = newInventory.findIndex(i => i.itemId === itemId);
        if (idx > -1) {
            if (newInventory[idx].quantity > 1) newInventory[idx].quantity--;
            else newInventory.splice(idx, 1);
        }

        if (currentEquipped) {
            const eqDef = ITEM_DEFINITIONS[currentEquipped];
            const existIdx = newInventory.findIndex(i => i.itemId === currentEquipped);
            if (existIdx > -1 && eqDef?.stackable) {
                newInventory[existIdx].quantity++;
            } else {
                newInventory.push({ itemId: currentEquipped, quantity: 1 });
            }
        }

        let updatedAgent = { ...playerAgent, inventory: newInventory, equipment: newEquipment };
        updatedAgent = statService.recalculateDerivedStats(updatedAgent);

        setAgents(prev => ({ ...prev, [playerAgentId]: updatedAgent }));
        audioService.playUiSound('equip');
    };

    const handleUnequipItem = (slot: any) => {
        if (!playerAgent) return;
        const itemId = playerAgent.equipment[slot];
        if (!itemId) return;

        const newEquipment = { ...playerAgent.equipment };
        delete newEquipment[slot];

        const newInventory = [...playerAgent.inventory];
        const def = ITEM_DEFINITIONS[itemId];
        const existIdx = newInventory.findIndex(i => i.itemId === itemId);
        if (existIdx > -1 && def?.stackable) {
            newInventory[existIdx].quantity++;
        } else {
            newInventory.push({ itemId, quantity: 1 });
        }

        let updatedAgent = { ...playerAgent, inventory: newInventory, equipment: newEquipment };
        updatedAgent = statService.recalculateDerivedStats(updatedAgent);

        setAgents(prev => ({ ...prev, [playerAgentId]: updatedAgent }));
        audioService.playUiSound('equip');
    };

    const handleCombatEquip = (itemId: string) => {
        if (!playerAgent) return;
        if (playerAgent.stats.concentration < 1) return;
        handleEquipItem(itemId);
        setAgents(prev => {
            const agent = prev[playerAgentId];
            const updated = {
                ...agent,
                stats: { ...agent.stats, concentration: Math.max(0, agent.stats.concentration - 1) }
            };
            return { ...prev, [playerAgentId]: updated };
        });
        setCombatState(prev => ({ ...prev, combatLog: [...prev.combatLog, `${playerAgent.name} equips a new item.`] }));
    };

    const handleUseItem = (itemId: string) => {
        if (!playerAgent) return;
        const def = ITEM_DEFINITIONS[itemId];
        if (!def) return;

        let updatedPlayer = { ...playerAgent };
        let used = false;

        if (combatState.isActive) {
            if (updatedPlayer.stats.concentration < 1) {
                audioService.playUiSound('error');
                return;
            }
            updatedPlayer.stats.concentration -= 1;
        }

        if (def.effect) {
            if (def.effect.hp) {
                updatedPlayer.stats.hp = Math.min(updatedPlayer.stats.maxHp, updatedPlayer.stats.hp + def.effect.hp);
                addLog(`Recovered ${def.effect.hp} HP.`);
                used = true;
            }
            if (def.effect.mana) {
                updatedPlayer.stats.mana = Math.min(updatedPlayer.stats.maxMana, updatedPlayer.stats.mana + def.effect.mana);
                addLog(`Recovered ${def.effect.mana} MP.`);
                used = true;
            }
        }

        if (def.buff) {
            updatedPlayer = spellService.applyBuff(updatedPlayer, def.buff, def.name, def.id);
            addLog(`Applied ${def.name} buff.`);
            used = true;
        }

        if (used && def.consumeOnUse) {
            const idx = updatedPlayer.inventory.findIndex(i => i.itemId === itemId);
            if (idx > -1) {
                if (updatedPlayer.inventory[idx].quantity > 1) updatedPlayer.inventory[idx].quantity--;
                else updatedPlayer.inventory.splice(idx, 1);
            }
            if (def.vfx) setCurrentVfx(def.vfx);
            audioService.playUiSound('success');
        }

        setAgents(prev => ({ ...prev, [playerAgentId]: updatedPlayer }));

        if (combatState.isActive && used) {
            setCombatState(prev => ({ ...prev, combatLog: [...prev.combatLog, `${playerAgent.name} uses ${def.name}.`] }));
        }
    };

    const handleAlchemyBrew = (ingredients: string[]) => {
        if (!playerAgent) return;
        const result = alchemyService.processAlchemy(ingredients, playerAgent);
        const newInventory = [...playerAgent.inventory];
        result.consumedItems.forEach(c => {
            const idx = newInventory.findIndex(i => i.itemId === c.itemId);
            if (idx > -1) {
                newInventory[idx].quantity -= c.quantity;
                if (newInventory[idx].quantity <= 0) newInventory.splice(idx, 1);
            }
        });
        const resDef = ITEM_DEFINITIONS[result.resultItemId];
        if (resDef) {
            const existIdx = newInventory.findIndex(i => i.itemId === result.resultItemId);
            if (existIdx > -1 && resDef.stackable) newInventory[existIdx].quantity++;
            else newInventory.push({ itemId: result.resultItemId, quantity: 1 });
        }
        let hp = playerAgent.stats.hp;
        if (result.damage) {
            hp = Math.max(0, hp - result.damage);
            addLog(`Alchemy accident! Took ${result.damage} damage.`, 'error');
            hapticService.impactHeavy();
        }
        setAgents(prev => ({
            ...prev,
            [playerAgentId]: {
                ...prev[playerAgentId],
                inventory: newInventory,
                stats: { ...prev[playerAgentId].stats, hp }
            }
        }));
        addLog(result.message, result.success ? 'loot' : 'info');
    };

    const handleCastSpell = (spell: Spell) => {
        if (!playerAgent) return;
        const result = spellService.castSpell(playerAgent, spell, [playerAgent]);
        if (result.success) {
            setAgents(prev => ({ ...prev, [playerAgentId]: result.updatedCaster }));
            result.logs.forEach(l => addLog(l, 'magic'));
            if (result.vfx) setCurrentVfx(result.vfx);
            audioService.playSpellSound(result.vfx || 'force');
        } else {
            result.logs.forEach(l => addLog(l, 'error'));
            audioService.playUiSound('error');
        }
    };

    return {
        handleEquipItem,
        handleUnequipItem,
        handleCombatEquip,
        handleUseItem,
        handleAlchemyBrew,
        handleCastSpell
    };
};