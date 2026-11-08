import React from 'react';
import { Agent, WorldNode, GameSettings } from '../../types';
import { economyService } from '../../services/economyService';
import { spawnService } from '../../services/spawnService';
import { spellService } from '../../services/spellService';
import { mapService } from '../../services/mapService';
import { eventService } from '../../services/eventService';
import { audioService } from '../../services/audioService';
import { hapticService } from '../../services/hapticService';

interface TurnLogicProps {
    agents: Record<string, Agent>;
    worldNodes: Record<string, WorldNode>;
    playerAgentId: string;
    gameSettings: GameSettings;
    setAgents: React.Dispatch<React.SetStateAction<Record<string, Agent>>>;
    setWorldNodes: React.Dispatch<React.SetStateAction<Record<string, WorldNode>>>;
    setTurnCount: React.Dispatch<React.SetStateAction<number>>;
    setActiveEvent: (event: any) => void;
    addLog: (msg: string, type?: any) => void;
    autoSave: (agents: any, nodes: any) => void;
}

export const useTurnLogic = ({
    agents, worldNodes, playerAgentId, gameSettings,
    setAgents, setWorldNodes, setTurnCount, setActiveEvent, addLog, autoSave
}: TurnLogicProps) => {

    const processTurnLogic = (currentAgents: Record<string, Agent>, currentNodes: Record<string, WorldNode>) => {
        const nextAgents = { ...currentAgents };
        const nextNodes = { ...currentNodes };
        const turnLogs: string[] = [];

        Object.keys(nextAgents).forEach(agentId => {
            const agent = nextAgents[agentId];
            if (agent.id === playerAgentId) return;

            if (agent.type === 'CITY') {
                const result = economyService.processCityTurn(agentId, nextAgents, nextNodes);
                if (result) nextAgents[agentId] = result.updatedCity;
            }

            if (agent.type === 'NPC' && (agent.role === 'MERCHANT' || agent.role === 'ALCHEMIST')) {
                const result = economyService.processMerchantTurn(agentId, nextAgents, nextNodes);
                if (result) {
                    nextAgents[agentId] = result.updatedMerchant;
                    if (result.newLocationId !== agent.locationId) {
                        const oldLoc = nextNodes[agent.locationId];
                        const newLoc = nextNodes[result.newLocationId];
                        if (oldLoc) nextNodes[oldLoc.id] = { ...oldLoc, presentAgentIds: oldLoc.presentAgentIds.filter(id => id !== agentId) };
                        if (newLoc && !newLoc.presentAgentIds.includes(agentId)) nextNodes[newLoc.id] = { ...newLoc, presentAgentIds: [...newLoc.presentAgentIds, agentId] };
                    }
                    if (result.updatedCity) nextAgents[result.updatedCity.id] = result.updatedCity;
                }
            }
        });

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

        setTurnCount(prev => prev + 1);
        return { nextAgents, nextNodes, turnLogs };
    };

    const handlePassTurn = (skipEvent = false) => {
        const { nextAgents, nextNodes, turnLogs } = processTurnLogic(agents, worldNodes);
        turnLogs.forEach(l => addLog(l));
        setAgents(nextAgents);
        setWorldNodes(nextNodes);
        addLog("Time passes...", 'system');
        autoSave(nextAgents, nextNodes);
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
        let intermediateAgents = { ...agents, [playerAgent.id]: updatedPlayer };
        let intermediateNodes = { ...worldNodes };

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

        const { nextAgents, nextNodes, turnLogs } = processTurnLogic(intermediateAgents, intermediateNodes);
        turnLogs.forEach(l => addLog(l));

        setAgents(nextAgents);
        setWorldNodes(nextNodes);

        if (gameSettings.eventMode === 'auto') {
            const nextPlayer = nextAgents[playerAgentId];
            const destinationNode = nextNodes[toNodeId];
            const autoEvent = eventService.findBestEventForLocation(destinationNode, nextAgents, nextPlayer);
            if (autoEvent) setActiveEvent(autoEvent);
        }

        autoSave(nextAgents, nextNodes);
    };

    return {
        handlePassTurn,
        handleTravel,
        processTurnLogic // Exposed for advanced usage if needed
    };
};