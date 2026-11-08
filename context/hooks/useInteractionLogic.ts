
import React from 'react';
import { Agent, WorldNode, GameEvent, EventOption } from '../../types';
import { eventService } from '../../services/eventService';
import { actionService } from '../../services/actionService';
import { NPC_ORC_GRUNT, BOSS_WARLORD, NPC_KING_ALARIC } from '../../static/agentData';

interface InteractionLogicProps {
    agents: Record<string, Agent>;
    worldNodes: Record<string, WorldNode>;
    playerAgentId: string;
    currentLocation: WorldNode;
    setAgents: React.Dispatch<React.SetStateAction<Record<string, Agent>>>;
    setWorldNodes: React.Dispatch<React.SetStateAction<Record<string, WorldNode>>>;
    setActiveEvent: (event: any) => void;
    setActiveTradePartnerId: (id: string | null) => void;
    setUiState: React.Dispatch<React.SetStateAction<any>>;
    addLog: (msg: string, type?: any) => void;
    startCombat: (opponents: string[], allies: string[], temps?: Agent[]) => void;
}

export const useInteractionLogic = ({
    agents, worldNodes, playerAgentId, currentLocation,
    setAgents, setWorldNodes, setActiveEvent, setActiveTradePartnerId, setUiState, addLog, startCombat
}: InteractionLogicProps) => {

    const playerAgent = agents[playerAgentId];

    const spawnTempAgent = (template: Agent, idSuffix: string): Agent => {
        return {
            ...JSON.parse(JSON.stringify(template)),
            id: `${template.id}_${idSuffix}_${Date.now()}`
        };
    };

    const handleAgentClick = (agentId: string) => {
        if (!playerAgent) return;
        const target = agents[agentId];
        if (!target) return;

        if (target.id === playerAgent.id) {
            const selfEvent = eventService.getEvent(playerAgent, playerAgent, currentLocation);
            setActiveEvent(selfEvent);
            return;
        }

        const event = eventService.getEvent(target, playerAgent, currentLocation);
        setActiveEvent(event);
    };

    const handleEventAction = (option: EventOption, event: GameEvent) => {
        if (!playerAgent) return;
        const target = agents[event.targetAgentId] || playerAgent;

        const result = actionService.executeAction(option.action, playerAgent, target, currentLocation);

        if (result.success) {
            if (result.updatedPlayer) setAgents(prev => ({ ...prev, [playerAgent.id]: result.updatedPlayer! }));
            if (result.updatedTarget) setAgents(prev => ({ ...prev, [target.id]: result.updatedTarget! }));
            if (result.updatedLocation) setWorldNodes(prev => ({ ...prev, [currentLocation.id]: result.updatedLocation! }));

            result.logs.forEach(l => addLog(l));

            if (result.triggerUi === 'CLOSE') setActiveEvent(null);
            else if (result.triggerUi === 'COMBAT') {
                setActiveEvent(null);
                startCombat([target.id], []);
            }
            else if (result.triggerUi === 'SIEGE') {
                setActiveEvent(null);
                const goblin1 = spawnTempAgent(NPC_ORC_GRUNT, 's1');
                const goblin2 = spawnTempAgent(NPC_ORC_GRUNT, 's2');
                
                // Identify key figures at location
                const existingKingId = currentLocation.presentAgentIds.find(id => agents[id]?.role === 'LEADER');
                const king = existingKingId ? agents[existingKingId] : spawnTempAgent(NPC_KING_ALARIC, 'leader');
                
                const existingWarlordId = currentLocation.presentAgentIds.find(id => agents[id]?.role === 'BOSS');
                const warlord = existingWarlordId ? agents[existingWarlordId] : spawnTempAgent(BOSS_WARLORD, 'attacker');
                
                const cityId = currentLocation.associatedAgentId || target.id;
                
                // Join the Horde side: Enemies are King and City
                const enemies = [cityId, king.id];
                const allies = [warlord.id, goblin1.id, goblin2.id];
                
                startCombat(enemies, allies, [king, warlord, goblin1, goblin2]);
            }
            else if (result.triggerUi === 'DEFEND') {
                setActiveEvent(null);
                const goblin1 = spawnTempAgent(NPC_ORC_GRUNT, 's1');
                const goblin2 = spawnTempAgent(NPC_ORC_GRUNT, 's2');
                const goblin3 = spawnTempAgent(NPC_ORC_GRUNT, 's3');
                
                const existingKingId = currentLocation.presentAgentIds.find(id => agents[id]?.role === 'LEADER');
                const king = existingKingId ? agents[existingKingId] : spawnTempAgent(NPC_KING_ALARIC, 'leader');
                
                const existingWarlordId = currentLocation.presentAgentIds.find(id => agents[id]?.role === 'BOSS');
                const warlord = existingWarlordId ? agents[existingWarlordId] : spawnTempAgent(BOSS_WARLORD, 'attacker');
                
                const cityId = currentLocation.associatedAgentId || target.id;

                // Join Defenders: Enemies are Warlord and his minions
                const enemies = [warlord.id, goblin1.id, goblin2.id, goblin3.id];
                const allies = [cityId, king.id];

                startCombat(enemies, allies, [king, warlord, goblin1, goblin2, goblin3]);
            }
            else if (result.triggerUi === 'TRADE') {
                setActiveEvent(null);
                setActiveTradePartnerId(target.id);
                setUiState((prev: any) => ({ ...prev, isTradeOpen: true }));
            }
            else if (result.triggerUi === 'ALCHEMY') {
                setActiveEvent(null);
                setUiState((prev: any) => ({ ...prev, isAlchemyOpen: true }));
            }
            else if (result.triggerUi === 'MAP') {
                setActiveEvent(null);
                setUiState((prev: any) => ({ ...prev, isMapOpen: true }));
            }
        } else {
            result.logs.forEach(l => addLog(l, 'error'));
        }
    };

    const updateAgentsAfterTrade = (p: Agent, m: Agent) => {
        setAgents(prev => ({ ...prev, [p.id]: p, [m.id]: m }));
    };

    return {
        handleAgentClick,
        handleEventAction,
        updateAgentsAfterTrade
    };
};
