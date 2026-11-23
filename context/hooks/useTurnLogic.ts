import React from 'react';
import { Agent, WorldNode, GameSettings, RealmChronicleEntry } from '../../types';
import { spawnService } from '../../services/spawnService';
import { spellService } from '../../services/spellService';
import { mapService } from '../../services/mapService';
import { audioService } from '../../services/audioService';
import { hapticService } from '../../services/hapticService';
import { simulateWorldTurnTick } from '../../services/realmService';

interface TurnLogicProps {
    agents: Record<string, Agent>;
    worldNodes: Record<string, WorldNode>;
    playerAgentId: string;
    gameSettings: GameSettings;
    setAgents: React.Dispatch<React.SetStateAction<Record<string, Agent>>>;
    setWorldNodes: React.Dispatch<React.SetStateAction<Record<string, WorldNode>>>;
    advanceTurn: () => number;
    setActiveEvent: (event: any) => void;
    addLog: (msg: string, type?: any) => void;
    onWorldChronicleEntries?: (entries: RealmChronicleEntry[]) => void;
    autoSave: (agents: any, nodes: any, nextQuestState?: any, nextTurnCount?: number) => void;
}

export const useTurnLogic = ({
    agents, worldNodes, playerAgentId, gameSettings,
    setAgents, setWorldNodes, advanceTurn, addLog, onWorldChronicleEntries, autoSave
}: TurnLogicProps) => {

    const processTurnLogic = (currentAgents: Record<string, Agent>, currentNodes: Record<string, WorldNode>) => {
        const nextAgents = { ...currentAgents };
        let nextNodes = { ...currentNodes };
        const turnLogs: string[] = [];

        // All NPCs stay stationary in their assigned cities/locations.
        // Only refresh location monster encounters and tick active player effects.
        Object.values(nextNodes).forEach(node => {
            const spawnResult = spawnService.processSpawns(node, nextAgents);
            if (spawnResult.logs.length > 0) {
                Object.assign(nextAgents, spawnResult.updatedAgents);
                nextNodes[node.id] = spawnResult.updatedNode;
                turnLogs.push(...spawnResult.logs);
            }
        });

        if (nextAgents[playerAgentId]) {
            const buffResult = spellService.processTurnBuffs(nextAgents[playerAgentId]);
            nextAgents[playerAgentId] = buffResult.updatedAgent;
            turnLogs.push(...buffResult.logs);
        }

        const nextTurnCount = advanceTurn();

        // Living world tick (every 3 turns: frontier raid pressure & peaceful city recovery)
        const worldSim = simulateWorldTurnTick(nextNodes, nextTurnCount);
        nextNodes = worldSim.worldNodes;
        if (worldSim.logs.length > 0) {
            turnLogs.push(...worldSim.logs);
        }
        if (worldSim.chronicleEntries.length > 0) {
            onWorldChronicleEntries?.(worldSim.chronicleEntries);
        }

        return { nextAgents, nextNodes, turnLogs, nextTurnCount };
    };

    const handlePassTurn = () => {
        const { nextAgents, nextNodes, turnLogs, nextTurnCount } = processTurnLogic(agents, worldNodes);
        turnLogs.forEach(l => addLog(l));
        setAgents(nextAgents);
        setWorldNodes(nextNodes);
        addLog("Time passes...", 'system');
        autoSave(nextAgents, nextNodes, undefined, nextTurnCount);
    };

    const handleCampRest = (): { beforePlayer: Agent; afterPlayer: Agent; logs: string[]; location: WorldNode } | null => {
        const currentPlayer = agents[playerAgentId];
        if (!currentPlayer) return null;

        const beforePlayer = JSON.parse(JSON.stringify(currentPlayer)) as Agent;
        const hpGain = Math.max(8, Math.round(currentPlayer.stats.maxHp * 0.35));
        const manaGain = Math.max(6, Math.round(currentPlayer.stats.maxMana * 0.5));

        const restedPlayer: Agent = {
            ...currentPlayer,
            stats: {
                ...currentPlayer.stats,
                hp: Math.min(currentPlayer.stats.maxHp, currentPlayer.stats.hp + hpGain),
                mana: Math.min(currentPlayer.stats.maxMana, currentPlayer.stats.mana + manaGain),
                stamina: currentPlayer.stats.maxStamina,
            },
        };

        const intermediateAgents = { ...agents, [playerAgentId]: restedPlayer };
        const { nextAgents, nextNodes, turnLogs, nextTurnCount } = processTurnLogic(intermediateAgents, worldNodes);

        const afterPlayer = nextAgents[playerAgentId] || restedPlayer;
        const loc = nextNodes[afterPlayer.locationId] || worldNodes[afterPlayer.locationId];
        const summaryLog = `You set up camp at ${loc?.name || 'the clearing'}, tended wounds, and recovered strength (+HP / +MP / Full Stamina).`;

        setAgents(nextAgents);
        setWorldNodes(nextNodes);
        addLog(summaryLog, 'system');
        turnLogs.forEach(l => addLog(l));
        audioService.playUiSound('success');
        hapticService.impactLight();
        autoSave(nextAgents, nextNodes, undefined, nextTurnCount);

        return {
            beforePlayer,
            afterPlayer,
            logs: [summaryLog, ...turnLogs],
            location: loc,
        };
    };

    const handleTravel = (toNodeId: string) => {
        const playerAgent = agents[playerAgentId];
        if (!playerAgent) return;
        
        const check = mapService.canTravel(playerAgent, toNodeId, worldNodes);
        if (!check.allowed) {
            addLog(check.reason || "Travel failed.", 'error');
            audioService.playUiSound('error');
            hapticService.error();
            return;
        }

        const updatedPlayer = { ...playerAgent, locationId: toNodeId };
        const intermediateAgents = { ...agents, [playerAgent.id]: updatedPlayer };
        const intermediateNodes = { ...worldNodes };

        const oldNode = intermediateNodes[playerAgent.locationId];
        const newNode = intermediateNodes[toNodeId];

        if (oldNode) {
            intermediateNodes[oldNode.id] = { ...oldNode, presentAgentIds: oldNode.presentAgentIds.filter(id => id !== playerAgent.id) };
        }

        if (newNode) {
            if (!newNode.presentAgentIds.includes(playerAgent.id)) {
                intermediateNodes[newNode.id] = { ...newNode, presentAgentIds: [...newNode.presentAgentIds, playerAgent.id] };
            }
        }

        addLog(`Traveled to ${newNode?.name}.`, 'system');
        audioService.playUiSound('success');
        hapticService.impactMedium();

        const { nextAgents, nextNodes, turnLogs, nextTurnCount } = processTurnLogic(intermediateAgents, intermediateNodes);
        turnLogs.forEach(l => addLog(l));

        setAgents(nextAgents);
        setWorldNodes(nextNodes);

        if (gameSettings.eventMode === 'auto' && newNode) {
            const encounterCount = newNode.presentAgentIds.filter(id => id !== playerAgentId).length;
            addLog(`Scouted ${newNode.name} (${encounterCount} encounters ready on stage).`, 'info');
        }

        autoSave(nextAgents, nextNodes, undefined, nextTurnCount);
    };

    return {
        handlePassTurn,
        handleCampRest,
        handleTravel,
        processTurnLogic
    };
};