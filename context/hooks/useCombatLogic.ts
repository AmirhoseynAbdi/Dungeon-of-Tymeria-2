
import React, { useRef, useCallback } from 'react';
import { Agent, AgentAction, CombatState, GameSettings } from '../../types';
import { combatService } from '../../services/combatService';
import { spellService } from '../../services/spellService';
import { statService } from '../../services/statService';
import { qLearningCombatService } from '../../services/qLearningCombatService';
import { economyService } from '../../services/economyService';
import { audioService } from '../../services/audioService';
import { hapticService } from '../../services/hapticService';

interface CombatLogicProps {
    agents: Record<string, Agent>;
    playerAgentId: string;
    combatState: CombatState;
    gameSettings: GameSettings;
    setAgents: React.Dispatch<React.SetStateAction<Record<string, Agent>>>;
    setCombatState: React.Dispatch<React.SetStateAction<CombatState>>;
    setUiState: React.Dispatch<React.SetStateAction<any>>;
    setCurrentVfx: (vfx: any) => void;
    addLog: (msg: string, type?: any) => void;
    agentsRef: React.MutableRefObject<Record<string, Agent>>;
    gameSettingsRef: React.MutableRefObject<GameSettings>;
    setWorldNodes: React.Dispatch<React.SetStateAction<any>>;
    currentLocationId: string;
}

export const useCombatLogic = ({
    agents, playerAgentId, combatState, gameSettings,
    setAgents, setCombatState, setUiState, setCurrentVfx, addLog,
    agentsRef, gameSettingsRef, setWorldNodes, currentLocationId
}: CombatLogicProps) => {

    const vfxCallbackRef = useRef<(() => void) | null>(null);

    const prepareTurn = (agentId: string) => {
        setAgents(prev => {
            const agent = prev[agentId];
            if (!agent) return prev;
            const refreshed = statService.startTurn(agent);
            return { ...prev, [agentId]: refreshed };
        });
    };

    const handleVictory = (player: Agent, enemyMap: Record<string, Agent>) => {
        let totalXp = 0;
        let totalGold = 0;
        let totalLoot: any[] = [];
        Object.values(enemyMap).forEach(enemy => {
            if (enemy.stats.hp <= 0) {
                totalXp += (enemy.stats.xp || 50);
                totalGold += enemy.gold;
                totalLoot.push(...economyService.getLootableInventory(enemy));
            }
        });
        const updatedPlayer = { ...player };
        updatedPlayer.stats.xp += totalXp;
        totalLoot.forEach(item => economyService.addItemToAgent(updatedPlayer, item.itemId, item.quantity));
        updatedPlayer.gold += totalGold;
        
        const deadIds = Object.values(enemyMap).filter(e => e.stats.hp <= 0).map(e => e.id);
        
        setAgents(prev => {
            const next = { ...prev, [player.id]: updatedPlayer };
            deadIds.forEach(id => {
                if (next[id]) next[id] = { ...next[id], inventory: [], gold: 0, equipment: {} };
            });
            return next;
        });

        setWorldNodes((prev: any) => ({
            ...prev,
            [currentLocationId]: {
                ...prev[currentLocationId],
                presentAgentIds: prev[currentLocationId].presentAgentIds.filter((id: string) => !deadIds.includes(id))
            }
        }));

        setCombatState(prev => ({
            ...prev,
            isActive: true,
            thinkingAgentId: undefined,
            victoryData: { xp: totalXp, gold: totalGold, items: totalLoot },
            turnQueue: [],
            currentTurnIndex: 0
        }));
        addLog(`Victory! Enemies defeated.`, 'loot');
        audioService.playUiSound('success');
    };

    const advanceTurn = () => {
        setCombatState(prev => {
            const queue = prev.turnQueue;
            let nextIndex = prev.currentTurnIndex + 1;
            let nextTurnCount = prev.turnCount;

            if (nextIndex >= queue.length) {
                nextIndex = 0;
                nextTurnCount += 1;
            }

            const nextAgentId = queue[nextIndex];
            const nextState = {
                ...prev,
                currentTurnIndex: nextIndex,
                turnCount: nextTurnCount,
                thinkingAgentId: undefined,
                aiIntention: undefined
            };

            setTimeout(() => processTurnLoop(nextAgentId, nextState), 100);
            return nextState;
        });
    };

    const runAiTurn = (aiId: string, combatStateRef: CombatState) => {
        const currentAgents = agentsRef.current;
        const aiAgent = currentAgents[aiId];
        const settings = gameSettingsRef.current;
        const player = currentAgents[playerAgentId];

        if (!player || player.stats.hp <= 0) return;
        if (!aiAgent || aiAgent.stats.hp <= 0) { advanceTurn(); return; }
        if (aiAgent.stats.concentration <= 0) { advanceTurn(); return; }

        const opponents = combatStateRef.opponentIds.includes(aiId)
            ? [currentAgents[playerAgentId], ...combatStateRef.allyIds.map(id => currentAgents[id])]
            : combatStateRef.opponentIds.map(id => currentAgents[id]);

        const allies = combatStateRef.opponentIds.includes(aiId)
            ? combatStateRef.opponentIds.filter(id => id !== aiId).map(id => currentAgents[id])
            : [currentAgents[playerAgentId], ...combatStateRef.allyIds.filter(id => id !== aiId).map(id => currentAgents[id])];

        const validOpponents = opponents.filter(Boolean);
        const validAllies = allies.filter(Boolean);

        let plannedAction;
        let intentionType;

        if (settings.useRLCombat) {
            plannedAction = qLearningCombatService.getDecision(aiAgent, validOpponents, validAllies);
            intentionType = combatService.determineActionIntent(plannedAction);
        } else {
            plannedAction = combatService.getAiDecision(aiAgent, validOpponents, validAllies);
            intentionType = combatService.determineActionIntent(plannedAction);
        }

        setCombatState(prev => ({
            ...prev,
            thinkingAgentId: aiId,
            aiIntention: {
                sourceId: aiId,
                targetIds: plannedAction.targetIds || [],
                type: intentionType as any
            }
        }));

        let thinkDelay = 480;
        if (settings.aiSpeed === 'fast') thinkDelay = 280;
        if (settings.aiSpeed === 'slow') thinkDelay = 750;

        setTimeout(() => {
            const freshAgents = agentsRef.current;
            const freshAi = freshAgents[aiId];
            const freshPlayer = freshAgents[playerAgentId];

            if (!freshPlayer || freshPlayer.stats.hp <= 0) { return; }
            if (!freshAi || freshAi.stats.hp <= 0) { advanceTurn(); return; }

            const result = combatService.processAiTurn(freshAi, validOpponents, validAllies, false, plannedAction);

            if (settings.useRLCombat) {
                const freshOpponentsAfter = validOpponents.map(o => result.updatedOpponents[o.id] || o);
                const freshAlliesAfter = validAllies.map(a => result.updatedAllies[a.id] || a);
                const freshAiAfter = result.updatedAllies[aiId] || freshAi;

                qLearningCombatService.learn(
                    freshAi, freshAiAfter, validOpponents, freshOpponentsAfter,
                    validAllies, freshAlliesAfter, plannedAction.id
                );
            }

            const applyResults = () => {
                if (result.combatStatus === 'DEFEAT' || (result.updatedPlayer && result.updatedPlayer.stats.hp <= 0)) {
                    addLog("You have been defeated.", 'error');
                    setUiState((prev: any) => ({ ...prev, isCombatOpen: false }));
                    setCombatState(prev => ({ ...prev, isActive: false, opponentIds: [], thinkingAgentId: undefined, turnQueue: [] }));
                    setAgents(prev => {
                        const next = { ...prev };
                        if (result.updatedPlayer) next[playerAgentId] = result.updatedPlayer;
                        return next;
                    });
                    return;
                }

                if (result.combatStatus === 'VICTORY') {
                    const currentAgents = agentsRef.current;
                    const currentPlayer = result.updatedPlayer || currentAgents[playerAgentId];
                    handleVictory(currentPlayer, result.updatedOpponents);
                    return;
                }

                setCombatState(prev => {
                    const mergedTexts = { ...prev.floatingTexts };
                    Object.entries(result.floatingTexts).forEach(([id, texts]) => {
                        if (!mergedTexts[id]) mergedTexts[id] = [];
                        mergedTexts[id] = [...mergedTexts[id], ...texts];
                    });

                    return {
                        ...prev,
                        thinkingAgentId: undefined,
                        aiIntention: undefined,
                        combatLog: [...prev.combatLog, ...result.logs],
                        vfxQueue: result.vfx ? [result.vfx] : [],
                        vfxTimestamp: Date.now(),
                        floatingTexts: mergedTexts,
                        screenShake: result.triggerShake
                    };
                });

                setAgents(prev => {
                    const next = { ...prev };
                    if (result.updatedPlayer) next[playerAgentId] = result.updatedPlayer;
                    Object.values(result.updatedOpponents).forEach(a => next[a.id] = a);
                    Object.values(result.updatedAllies).forEach(a => next[a.id] = a);
                    return next;
                });

                if (result.combatStatus === 'CITY_FALLEN') {
                    addLog("The City has fallen!", 'error');
                    setUiState((prev: any) => ({ ...prev, isCombatOpen: false }));
                    setCombatState(prev => ({ ...prev, isActive: false, opponentIds: [], thinkingAgentId: undefined }));
                    return;
                }

                const freshSelf = result.updatedAllies[aiId] || result.updatedOpponents[aiId];
                setTimeout(() => {
                    if (freshSelf && freshSelf.stats.concentration > 0) {
                        runAiTurn(aiId, combatStateRef);
                    } else {
                        advanceTurn();
                    }
                }, 360);
            };

            if (result.vfx) {
                setCurrentVfx(result.vfx);
                audioService.playUiSound(result.vfx === 'miss' ? 'miss' : 'hurt');
                hapticService.playEffectHaptics(result.vfx);
                setTimeout(() => applyResults(), 120);
            } else {
                applyResults();
            }

        }, thinkDelay);
    };

    const processTurnLoop = (activeAgentId: string, currentState: CombatState) => {
        const currentAgents = agentsRef.current;
        if (!currentAgents[activeAgentId]) {
            advanceTurn();
            return;
        }

        const buffResult = spellService.processTurnBuffs(currentAgents[activeAgentId]);
        const updatedActiveAgent = buffResult.updatedAgent;
        
        setAgents(prev => ({ ...prev, [activeAgentId]: updatedActiveAgent }));

        if (buffResult.logs.length > 0) {
            setCombatState(prev => ({ ...prev, combatLog: [...prev.combatLog, ...buffResult.logs] }));
        }

        if (updatedActiveAgent.stats.hp <= 0) {
            addLog(`${updatedActiveAgent.name} succumbed to their wounds.`, 'combat');
            if (activeAgentId === playerAgentId) {
                addLog("You have fallen.", 'error');
                setUiState((prev: any) => ({ ...prev, isCombatOpen: false }));
                setCombatState(prev => ({ ...prev, isActive: false, thinkingAgentId: undefined, turnQueue: [] }));
                return;
            } else {
                // If an NPC died, check if battle is over
                const opIds = currentState.opponentIds.includes(activeAgentId) ? currentState.opponentIds : currentState.allyIds;
                const remaining = opIds.map(id => agentsRef.current[id]).filter(a => a && a.stats.hp > 0);
                if (remaining.length === 0) {
                     // Force victory check
                     handleVictory(currentAgents[playerAgentId], agentsRef.current);
                } else {
                    setTimeout(() => advanceTurn(), 500);
                }
                return;
            }
        }

        const player = currentAgents[playerAgentId];
        if (player && player.stats.hp <= 0) {
            addLog("You have fallen in combat.", 'error');
            setUiState((prev: any) => ({ ...prev, isCombatOpen: false }));
            setCombatState(prev => ({ ...prev, isActive: false, thinkingAgentId: undefined, turnQueue: [] }));
            return;
        }

        prepareTurn(activeAgentId);

        if (activeAgentId !== playerAgentId) {
            runAiTurn(activeAgentId, currentState);
        } else {
            addLog(`Your turn!`, 'combat');
        }
    };

    const startCombat = (opponents: string[], allies: string[], temporaryCombatants: Agent[] = []) => {
        const nextAgents = { ...agentsRef.current };
        temporaryCombatants.forEach(a => {
            nextAgents[a.id] = a;
        });

        const uniqueOpponents = Array.from(new Set(opponents));
        const uniqueAllies = Array.from(new Set(allies)).filter(id => id !== playerAgentId);
        const allParticipants = [playerAgentId, ...uniqueOpponents, ...uniqueAllies];

        const initiativeList = allParticipants
            .filter(id => nextAgents[id])
            .map(id => ({ id, roll: combatService.rollInitiative(nextAgents[id]) }))
            .sort((a, b) => b.roll - a.roll);

        const turnQueue = initiativeList.map(i => i.id);

        if (turnQueue.length > 0 && nextAgents[turnQueue[0]]) {
            nextAgents[turnQueue[0]] = statService.startTurn(nextAgents[turnQueue[0]]);
        }

        setAgents(nextAgents);

        const initialState: CombatState = {
            isActive: true,
            opponentIds: uniqueOpponents,
            allyIds: uniqueAllies,
            thinkingAgentId: undefined,
            turnCount: 1,
            combatLog: [`Combat Started! Order: ${turnQueue.map(id => nextAgents[id]?.name).join(', ')}`],
            vfxQueue: [],
            vfxTimestamp: Date.now(),
            floatingTexts: {},
            screenShake: false,
            turnQueue: turnQueue,
            currentTurnIndex: 0
        };

        setCombatState(initialState);
        setUiState((prev: any) => ({ ...prev, isCombatOpen: true }));
        setTimeout(() => processTurnLoop(turnQueue[0], initialState), 150);
    };

    const handleCombatAction = (action: any) => {
        const playerAgent = agents[playerAgentId];
        if (!playerAgent) return;
        const isEndTurn = action.id === 'end_turn';
        if (isEndTurn) {
            setAgents(prev => ({ ...prev, [playerAgentId]: { ...playerAgent, stats: { ...playerAgent.stats, concentration: 0 } } }));
            setTimeout(() => advanceTurn(), 150);
            return;
        }

        const opMap: Record<string, Agent> = {};
        combatState.opponentIds.forEach(id => { if (agents[id]) opMap[id] = agents[id]; });
        const alMap: Record<string, Agent> = {};
        combatState.allyIds.forEach(id => { if (agents[id]) alMap[id] = agents[id]; });

        const pResult = combatService.processPlayerTurn(playerAgent, opMap, alMap, action);

        const applyResults = () => {
            setCombatState(prev => {
                const mergedTexts = { ...prev.floatingTexts };
                Object.entries(pResult.floatingTexts).forEach(([id, texts]) => {
                    if (!mergedTexts[id]) mergedTexts[id] = [];
                    mergedTexts[id] = [...mergedTexts[id], ...texts];
                });

                return {
                    ...prev,
                    combatLog: [...prev.combatLog, ...pResult.logs],
                    vfxQueue: pResult.vfx ? [pResult.vfx] : [],
                    vfxTimestamp: Date.now(),
                    floatingTexts: mergedTexts,
                    screenShake: pResult.triggerShake
                };
            });

            setAgents(prev => {
                const next = { ...prev, [playerAgentId]: pResult.updatedPlayer! };
                Object.values(pResult.updatedOpponents).forEach(a => next[a.id] = a);
                Object.values(pResult.updatedAllies).forEach(a => next[a.id] = a);
                return next;
            });

            if (pResult.combatStatus === 'VICTORY') {
                handleVictory(pResult.updatedPlayer!, pResult.updatedOpponents);
                return;
            }

            if (pResult.updatedPlayer!.stats.concentration <= 0) {
                setTimeout(() => {
                    advanceTurn();
                }, 380);
            }
        };

        if (pResult.vfx) {
            setCurrentVfx(pResult.vfx);
            audioService.playUiSound(pResult.vfx === 'miss' ? 'miss' : 'clash');
            hapticService.playEffectHaptics(pResult.vfx);
            setTimeout(() => applyResults(), 120);
        } else {
            applyResults();
        }
    };

    const handleCombatFlee = () => {
        addLog("Escaped combat!", 'info');
        setUiState((prev: any) => ({ ...prev, isCombatOpen: false }));
        setCombatState(prev => ({ ...prev, isActive: false, opponentIds: [], thinkingAgentId: undefined, turnQueue: [] }));
    };

    const handleCombatClose = () => {
        setUiState((prev: any) => ({ ...prev, isCombatOpen: false }));
        setCombatState(prev => ({ ...prev, isActive: false, opponentIds: [], thinkingAgentId: undefined, victoryData: undefined, turnQueue: [] }));
    };

    const clearCombatVfx = useCallback(() => {
        if (vfxCallbackRef.current) {
            vfxCallbackRef.current();
            vfxCallbackRef.current = null;
        }
        setCombatState(prev => {
            const newQueue = [...prev.vfxQueue];
            newQueue.shift();
            return { ...prev, vfxQueue: newQueue, screenShake: false };
        });
        setCurrentVfx(null);
    }, []);

    return {
        startCombat,
        handleCombatAction,
        handleCombatFlee,
        handleCombatClose,
        clearCombatVfx
    };
};
