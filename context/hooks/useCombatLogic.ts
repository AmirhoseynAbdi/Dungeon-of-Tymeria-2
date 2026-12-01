
import React, { useRef, useCallback, useEffect } from 'react';
import {
    ActionOutcome,
    Agent,
    AgentAction,
    CombatOutcomesPayload,
    CombatState,
    EnemyPlannedIntent,
    GameSettings,
    NarrativeScene,
} from '../../types';
import { combatService } from '../../services/combatService';
import { spellService } from '../../services/spellService';
import { statService } from '../../services/statService';
import { economyService } from '../../services/economyService';
import { audioService } from '../../services/audioService';
import { resolveCombatSoundTarget } from '../../services/ambientAudioConfig';
import { hapticService } from '../../services/hapticService';
import { interleaveSideQueues } from '../../services/statRules';
import { getCombatActionRollMeta } from '../../services/diceService';
import { clearAbilityCooldowns, tickAbilityCooldowns } from '../../services/abilityCooldownService';

export interface CombatOutcomeContext {
    targetId: string;
    locationId: string;
    outcomes: CombatOutcomesPayload;
}

interface CombatLogicProps {
    agents: Record<string, Agent>;
    playerAgentId: string;
    combatState: CombatState;
    gameSettings: GameSettings;
    setAgents: React.Dispatch<React.SetStateAction<Record<string, Agent>>>;
    setCombatState: React.Dispatch<React.SetStateAction<CombatState>>;
    setUiState: React.Dispatch<React.SetStateAction<any>>;
    setCurrentVfx: (vfx: any) => void;
    setDiceRollRequest?: (req: any) => void;
    addLog: (msg: string, type?: any) => void;
    agentsRef: React.MutableRefObject<Record<string, Agent>>;
    gameSettingsRef: React.MutableRefObject<GameSettings>;
    setWorldNodes: React.Dispatch<React.SetStateAction<any>>;
    currentLocationId: string;
    onSaveProgress?: (agents: Record<string, Agent>, worldNodes?: Record<string, any>) => void;
    onCombatVictory?: (defeatedEnemies: Agent[], locationId: string) => void;
    onResolveCombatOutcome?: (
        kind: 'VICTORY' | 'DEFEAT' | 'FLEE',
        outcome: ActionOutcome,
        targetId: string,
        locationId: string
    ) => { revivedPlayer?: boolean; pendingCinematic?: NarrativeScene | null } | void;
    onPlayNarrativeScene?: (scene: NarrativeScene) => void;
}

export const useCombatLogic = ({
    agents, playerAgentId, combatState, gameSettings,
    setAgents, setCombatState, setUiState, setCurrentVfx, setDiceRollRequest, addLog,
    agentsRef, gameSettingsRef, setWorldNodes, currentLocationId, onSaveProgress, onCombatVictory,
    onResolveCombatOutcome, onPlayNarrativeScene
}: CombatLogicProps) => {

    const vfxCallbackRef = useRef<(() => void) | null>(null);
    const combatStateRef = useRef<CombatState>(combatState);
    combatStateRef.current = combatState;
    const combatSessionIdRef = useRef<number>(0);
    const activeTimersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
    const playerActionLockedRef = useRef<boolean>(false);
    const pendingCombatOutcomeCtxRef = useRef<CombatOutcomeContext | null>(null);
    const pendingPostCombatCinematicRef = useRef<NarrativeScene | null>(null);

    const clearAllCombatTimers = useCallback(() => {
        activeTimersRef.current.forEach((timerId) => clearTimeout(timerId));
        activeTimersRef.current.clear();
    }, []);

    const scheduleCombatTimer = useCallback((sessionId: number, fn: () => void, delayMs: number) => {
        const timerId = setTimeout(() => {
            activeTimersRef.current.delete(timerId);
            if (sessionId !== combatSessionIdRef.current) return;
            fn();
        }, delayMs);
        activeTimersRef.current.add(timerId);
        return timerId;
    }, []);

    useEffect(() => {
        return () => {
            combatSessionIdRef.current += 1;
            clearAllCombatTimers();
            playerActionLockedRef.current = false;
        };
    }, [clearAllCombatTimers]);

    const commitAgents = useCallback((updater: (prev: Record<string, Agent>) => Record<string, Agent>) => {
        const next = updater(agentsRef.current);
        agentsRef.current = next;
        setAgents(next);
        return next;
    }, [agentsRef, setAgents]);

    const buildPlannedIntents = useCallback(
        (
            liveAgents: Record<string, Agent>,
            opponentIds: string[],
            allyIds: string[],
            roundNumber: number
        ): Record<string, EnemyPlannedIntent> => {
            const intents: Record<string, EnemyPlannedIntent> = {};
            const heroSide = [liveAgents[playerAgentId], ...allyIds.map((id) => liveAgents[id])].filter(
                (a): a is Agent => Boolean(a && a.stats.hp > 0)
            );
            const enemySide = opponentIds
                .map((id) => liveAgents[id])
                .filter((a): a is Agent => Boolean(a && a.stats.hp > 0));

            enemySide.forEach((enemy) => {
                const otherEnemies = enemySide.filter((e) => e.id !== enemy.id);
                intents[enemy.id] = combatService.planEnemyIntent(enemy, heroSide, otherEnemies, roundNumber);
            });
            return intents;
        },
        [playerAgentId]
    );

    const prepareTurn = (agentId: string) => {
        commitAgents(prev => {
            const agent = prev[agentId];
            if (!agent) return prev;
            const refreshed = statService.startTurn(agent);
            return { ...prev, [agentId]: refreshed };
        });
    };

    const handleVictory = (player: Agent, enemyMap: Record<string, Agent>) => {
        combatSessionIdRef.current += 1;
        clearAllCombatTimers();
        playerActionLockedRef.current = false;
        setDiceRollRequest?.(null);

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
        const playerClone = clearAbilityCooldowns(JSON.parse(JSON.stringify(player)) as Agent);
        totalLoot.forEach(item => economyService.addItemToAgent(playerClone, item.itemId, item.quantity));
        playerClone.gold += totalGold;

        const { updatedAgent: leveledPlayer, levelsGained, pointsGained } = statService.grantXp(playerClone, totalXp);
        
        const deadIds = Object.values(enemyMap).filter(e => e.stats.hp <= 0).map(e => e.id);
        
        const nextAgentsMap = commitAgents(prev => {
            const next = { ...prev, [player.id]: leveledPlayer };
            deadIds.forEach(id => {
                if (next[id]) next[id] = { ...next[id], inventory: [], gold: 0, equipment: {} };
            });
            return next;
        });

        setWorldNodes((prev: any) => {
            const currentNode = prev[currentLocationId];
            if (!currentNode) return prev;
            const nextNodes = {
                ...prev,
                [currentLocationId]: {
                    ...currentNode,
                    presentAgentIds: currentNode.presentAgentIds.filter((id: string) => !deadIds.includes(id))
                }
            };
            onSaveProgress?.(nextAgentsMap, nextNodes);
            return nextNodes;
        });

        const defeatedEnemies = Object.values(enemyMap).filter(e => e.stats.hp <= 0);
        const victoryState: CombatState = {
            ...combatStateRef.current,
            isActive: true,
            thinkingAgentId: undefined,
            plannedIntents: {},
            victoryData: { xp: totalXp, gold: totalGold, items: totalLoot },
            turnQueue: [],
            currentTurnIndex: 0
        };
        combatStateRef.current = victoryState;
        setCombatState(victoryState);
        addLog(`Victory! Enemies defeated.`, 'loot');
        if (levelsGained > 0) {
            addLog(`Level Up! Reached Level ${leveledPlayer.level} (+${pointsGained} Stat Points).`, 'loot');
        }
        onCombatVictory?.(defeatedEnemies, currentLocationId);
        audioService.playUiSound('success');

        const outcomeCtx = pendingCombatOutcomeCtxRef.current;
        pendingCombatOutcomeCtxRef.current = null;
        if (outcomeCtx?.outcomes?.victoryOutcome && onResolveCombatOutcome) {
            const resolved = onResolveCombatOutcome(
                'VICTORY',
                outcomeCtx.outcomes.victoryOutcome,
                outcomeCtx.targetId,
                outcomeCtx.locationId
            );
            if (resolved && typeof resolved === 'object' && resolved.pendingCinematic) {
                pendingPostCombatCinematicRef.current = resolved.pendingCinematic;
            }
        }
    };

    const handleDefeat = (updatedPlayerOverride?: Agent, defeatLog = 'You have been defeated.') => {
        combatSessionIdRef.current += 1;
        clearAllCombatTimers();
        playerActionLockedRef.current = false;
        setDiceRollRequest?.(null);
        if (defeatLog) {
            addLog(defeatLog, 'error');
        }
        const defeatedState: CombatState = {
            ...combatStateRef.current,
            isActive: false,
            opponentIds: [],
            thinkingAgentId: undefined,
            turnQueue: []
        };
        combatStateRef.current = defeatedState;
        setUiState((prev: any) => ({ ...prev, isCombatOpen: false }));
        setCombatState(defeatedState);
        commitAgents(prev => {
            const next = { ...prev };
            if (updatedPlayerOverride) {
                next[playerAgentId] = clearAbilityCooldowns(updatedPlayerOverride);
            } else if (next[playerAgentId]) {
                next[playerAgentId] = clearAbilityCooldowns(next[playerAgentId]);
            }
            return next;
        });

        const outcomeCtx = pendingCombatOutcomeCtxRef.current;
        pendingCombatOutcomeCtxRef.current = null;
        if (outcomeCtx?.outcomes?.defeatOutcome && onResolveCombatOutcome) {
            onResolveCombatOutcome(
                'DEFEAT',
                outcomeCtx.outcomes.defeatOutcome,
                outcomeCtx.targetId,
                outcomeCtx.locationId
            );
        }
    };

    const advanceTurn = (sessionId: number = combatSessionIdRef.current) => {
        if (sessionId !== combatSessionIdRef.current) return;
        const prev = combatStateRef.current;
        if (!prev.isActive || prev.victoryData || prev.turnQueue.length === 0) return;

        const liveAgents = agentsRef.current;
        const livePlayer = liveAgents[playerAgentId];
        if (!livePlayer || livePlayer.stats.hp <= 0) {
            handleDefeat(undefined, '');
            return;
        }

        const livingOpponents = prev.opponentIds.filter((id) => {
            const foe = liveAgents[id];
            return Boolean(foe && foe.stats.hp > 0);
        });
        if (livingOpponents.length === 0) {
            const opponentMap: Record<string, Agent> = {};
            prev.opponentIds.forEach((id) => {
                if (liveAgents[id]) opponentMap[id] = liveAgents[id];
            });
            handleVictory(livePlayer, opponentMap);
            return;
        }

        const queue = prev.turnQueue;
        let nextIndex = prev.currentTurnIndex;
        let nextTurnCount = prev.turnCount;
        let wrappedToNewRound = false;
        let chosenAgentId: string | null = null;

        // Bounded scan: never spin infinitely if dead combatants remain in turnQueue
        for (let step = 0; step < queue.length; step++) {
            nextIndex += 1;
            if (nextIndex >= queue.length) {
                nextIndex = 0;
                nextTurnCount += 1;
                wrappedToNewRound = true;
            }
            const candidateId = queue[nextIndex];
            const candidate = liveAgents[candidateId];
            if (candidate && candidate.stats.hp > 0) {
                chosenAgentId = candidateId;
                break;
            }
        }

        if (!chosenAgentId) {
            const opponentMap: Record<string, Agent> = {};
            prev.opponentIds.forEach((id) => {
                if (liveAgents[id]) opponentMap[id] = liveAgents[id];
            });
            handleVictory(livePlayer, opponentMap);
            return;
        }

        const refreshedIntents = wrappedToNewRound
            ? buildPlannedIntents(liveAgents, prev.opponentIds, prev.allyIds, nextTurnCount)
            : prev.plannedIntents;

        const nextState: CombatState = {
            ...prev,
            currentTurnIndex: nextIndex,
            turnCount: nextTurnCount,
            thinkingAgentId: undefined,
            enemyIntention: undefined,
            plannedIntents: refreshedIntents,
        };

        playerActionLockedRef.current = false;
        combatStateRef.current = nextState;
        setCombatState(nextState);
        const resolvedNextAgentId = chosenAgentId;
        scheduleCombatTimer(sessionId, () => processTurnLoop(resolvedNextAgentId, nextState, sessionId), 90);
    };

    const runEnemyTurn = (enemyId: string, activeCombatState: CombatState, sessionId: number) => {
        if (sessionId !== combatSessionIdRef.current) return;
        const currentAgents = agentsRef.current;
        const enemyAgent = currentAgents[enemyId];
        const player = currentAgents[playerAgentId];

        if (!player || player.stats.hp <= 0) return;
        if (!enemyAgent || enemyAgent.stats.hp <= 0) { advanceTurn(sessionId); return; }
        if (enemyAgent.stats.concentration <= 0) { advanceTurn(sessionId); return; }

        const getSides = (snapshot: Record<string, Agent>) => {
            const isEnemySide = activeCombatState.opponentIds.includes(enemyId);
            const oppList = isEnemySide
                ? [snapshot[playerAgentId], ...activeCombatState.allyIds.map(id => snapshot[id])]
                : activeCombatState.opponentIds.map(id => snapshot[id]);
            const allyList = isEnemySide
                ? activeCombatState.opponentIds.filter(id => id !== enemyId).map(id => snapshot[id])
                : [snapshot[playerAgentId], ...activeCombatState.allyIds.filter(id => id !== enemyId).map(id => snapshot[id])];
            return {
                validOpponents: oppList.filter((a): a is Agent => Boolean(a && a.stats.hp > 0)),
                validAllies: allyList.filter((a): a is Agent => Boolean(a && a.stats.hp > 0)),
            };
        };

        const initialSides = getSides(currentAgents);
        if (initialSides.validOpponents.length === 0) {
            advanceTurn(sessionId);
            return;
        }

        const telegraphed = combatStateRef.current.plannedIntents?.[enemyId];
        const plannedAction =
            telegraphed?.action && combatService.canAfford(enemyAgent, telegraphed.action.costs)
                ? telegraphed.action
                : combatService.getAiDecision(enemyAgent, initialSides.validOpponents, initialSides.validAllies);
        const intentionType =
            plannedAction.type === 'guard'
                ? 'help'
                : combatService.determineActionIntent(plannedAction);

        setCombatState(prev => ({
            ...prev,
            thinkingAgentId: enemyId,
            enemyIntention: {
                sourceId: enemyId,
                targetIds: plannedAction.targetIds || [],
                type: intentionType as any
            }
        }));

        scheduleCombatTimer(sessionId, () => {
            const freshAgents = agentsRef.current;
            const freshEnemy = freshAgents[enemyId];
            const freshPlayer = freshAgents[playerAgentId];

            if (!freshPlayer || freshPlayer.stats.hp <= 0) { return; }
            if (!freshEnemy || freshEnemy.stats.hp <= 0) { advanceTurn(sessionId); return; }

            const freshSides = getSides(freshAgents);
            if (freshSides.validOpponents.length === 0) { advanceTurn(sessionId); return; }

            const result = combatService.processAiTurn(
                freshEnemy,
                freshSides.validOpponents,
                freshSides.validAllies,
                false,
                plannedAction
            );

            const applyResults = () => {
                if (sessionId !== combatSessionIdRef.current) return;
                if (result.combatStatus === 'DEFEAT' || (result.updatedPlayer && result.updatedPlayer.stats.hp <= 0)) {
                    handleDefeat(result.updatedPlayer, 'You have been defeated.');
                    return;
                }

                if (result.combatStatus === 'VICTORY') {
                    const liveNow = agentsRef.current;
                    const currentPlayer = result.updatedPlayer || liveNow[playerAgentId];
                    handleVictory(currentPlayer, result.updatedOpponents);
                    return;
                }

                setCombatState(prev => {
                    const mergedTexts = { ...prev.floatingTexts };
                    Object.entries(result.floatingTexts).forEach(([id, texts]) => {
                        if (!mergedTexts[id]) mergedTexts[id] = [];
                        mergedTexts[id] = [...mergedTexts[id], ...texts];
                    });
                    const remainingIntents = { ...(prev.plannedIntents || {}) };
                    delete remainingIntents[enemyId];

                    return {
                        ...prev,
                        thinkingAgentId: undefined,
                        enemyIntention: undefined,
                        plannedIntents: remainingIntents,
                        combatLog: [...prev.combatLog, ...result.logs],
                        vfxQueue: result.vfx ? [result.vfx] : [],
                        vfxTimestamp: Date.now(),
                        floatingTexts: mergedTexts,
                        screenShake: result.triggerShake
                    };
                });

                commitAgents(prev => {
                    const next = { ...prev };
                    if (result.updatedPlayer) next[playerAgentId] = result.updatedPlayer;
                    Object.values(result.updatedOpponents).forEach(a => next[a.id] = a);
                    Object.values(result.updatedAllies).forEach(a => next[a.id] = a);
                    return next;
                });

                if (result.combatStatus === 'CITY_FALLEN') {
                    combatSessionIdRef.current += 1;
                    clearAllCombatTimers();
                    playerActionLockedRef.current = false;
                    setDiceRollRequest?.(null);
                    addLog("The City has fallen!", 'error');
                    setUiState((prev: any) => ({ ...prev, isCombatOpen: false }));
                    setCombatState(prev => ({ ...prev, isActive: false, opponentIds: [], thinkingAgentId: undefined }));
                    return;
                }

                // Strictly 1 action per turn: always advance to next side after enemy executes its action
                scheduleCombatTimer(sessionId, () => {
                    advanceTurn(sessionId);
                }, 300);
            };

            if (result.vfx) {
                setCurrentVfx(result.vfx);
                const soundTarget = resolveCombatSoundTarget(result.vfx, 'enemy');
                if (soundTarget.kind === 'spell') audioService.playSpellSound(soundTarget.key);
                else audioService.playUiSound(soundTarget.key);
                hapticService.playEffectHaptics(result.vfx);
                scheduleCombatTimer(sessionId, () => applyResults(), 120);
            } else {
                applyResults();
            }

        }, 300);
    };

    const processTurnLoop = (activeAgentId: string, currentState: CombatState, sessionId: number) => {
        if (sessionId !== combatSessionIdRef.current) return;
        const liveState = combatStateRef.current;
        if (!liveState.isActive || liveState.victoryData) return;

        const currentAgents = agentsRef.current;
        if (!currentAgents[activeAgentId]) {
            advanceTurn(sessionId);
            return;
        }

        const buffResult = spellService.processTurnBuffs(currentAgents[activeAgentId]);
        const updatedActiveAgent = buffResult.updatedAgent;
        
        commitAgents(prev => ({ ...prev, [activeAgentId]: updatedActiveAgent }));

        if (buffResult.logs.length > 0) {
            setCombatState(prev => ({ ...prev, combatLog: [...prev.combatLog, ...buffResult.logs] }));
        }

        if (updatedActiveAgent.stats.hp <= 0) {
            addLog(`${updatedActiveAgent.name} succumbed to their wounds.`, 'combat');
            if (activeAgentId === playerAgentId) {
                handleDefeat(undefined, 'You have fallen.');
                return;
            } else {
                const isOpponent = currentState.opponentIds.includes(activeAgentId);
                if (isOpponent) {
                    const remainingOpponents = currentState.opponentIds
                        .map(id => agentsRef.current[id])
                        .filter(a => a && a.stats.hp > 0);
                    if (remainingOpponents.length === 0) {
                        const opponentMap: Record<string, Agent> = {};
                        currentState.opponentIds.forEach(id => {
                            if (agentsRef.current[id]) opponentMap[id] = agentsRef.current[id];
                        });
                        handleVictory(agentsRef.current[playerAgentId], opponentMap);
                        return;
                    }
                }
                scheduleCombatTimer(sessionId, () => advanceTurn(sessionId), 340);
                return;
            }
        }

        const player = currentAgents[playerAgentId];
        if (player && player.stats.hp <= 0) {
            handleDefeat(undefined, 'You have fallen in combat.');
            return;
        }

        prepareTurn(activeAgentId);

        if (activeAgentId !== playerAgentId) {
            runEnemyTurn(activeAgentId, currentState, sessionId);
        } else {
            playerActionLockedRef.current = false;
            addLog(`Your turn!`, 'combat');
        }
    };

    const startCombat = (
        opponents: string[],
        allies: string[],
        temporaryCombatants: Agent[] = [],
        combatOutcomeContext?: CombatOutcomeContext
    ) => {
        combatSessionIdRef.current += 1;
        const sessionId = combatSessionIdRef.current;
        clearAllCombatTimers();
        playerActionLockedRef.current = false;
        setDiceRollRequest?.(null);
        pendingCombatOutcomeCtxRef.current = combatOutcomeContext || null;
        pendingPostCombatCinematicRef.current = null;

        const nextAgents = { ...agentsRef.current };
        temporaryCombatants.forEach(a => {
            nextAgents[a.id] = a;
        });

        const uniqueOpponents = Array.from(new Set(opponents)).filter(
            id => id !== playerAgentId && Boolean(nextAgents[id]) && nextAgents[id].stats.hp > 0
        );
        if (uniqueOpponents.length === 0 || !nextAgents[playerAgentId] || nextAgents[playerAgentId].stats.hp <= 0) {
            addLog('No living foes remain to engage in combat.', 'info');
            return;
        }
        const uniqueAllies = Array.from(new Set(allies)).filter(
            id => id !== playerAgentId && Boolean(nextAgents[id]) && nextAgents[id].stats.hp > 0
        );

        // Strict 1-action-per-turn alternating side order (completely independent of DEX/stats)
        const allySide = [playerAgentId, ...uniqueAllies].filter(id => Boolean(nextAgents[id]));
        const turnQueue = interleaveSideQueues(allySide, uniqueOpponents);

        if (nextAgents[playerAgentId]) {
            nextAgents[playerAgentId] = clearAbilityCooldowns(nextAgents[playerAgentId]);
        }

        if (turnQueue.length > 0 && nextAgents[turnQueue[0]]) {
            nextAgents[turnQueue[0]] = statService.startTurn(nextAgents[turnQueue[0]]);
        }

        agentsRef.current = nextAgents;
        setAgents(nextAgents);

        const initialIntents = buildPlannedIntents(nextAgents, uniqueOpponents, uniqueAllies, 1);

        const initialState: CombatState = {
            isActive: true,
            opponentIds: uniqueOpponents,
            allyIds: uniqueAllies,
            thinkingAgentId: undefined,
            plannedIntents: initialIntents,
            turnCount: 1,
            combatLog: [`Turn-Based Combat! Order: ${turnQueue.map(id => nextAgents[id]?.name).join(' → ')}`],
            vfxQueue: [],
            vfxTimestamp: Date.now(),
            floatingTexts: {},
            screenShake: false,
            turnQueue: turnQueue,
            currentTurnIndex: 0
        };

        combatStateRef.current = initialState;
        setCombatState(initialState);
        setUiState((prev: any) => ({ ...prev, isCombatOpen: true }));
        scheduleCombatTimer(sessionId, () => processTurnLoop(turnQueue[0], initialState, sessionId), 120);
    };

    const handleCombatAction = (action: any) => {
        const sessionId = combatSessionIdRef.current;
        const liveAgents = agentsRef.current;
        const liveCombat = combatStateRef.current;
        const playerAgent = liveAgents[playerAgentId];
        if (!playerAgent || !liveCombat.isActive || liveCombat.victoryData) return;
        if (liveCombat.turnQueue[liveCombat.currentTurnIndex] !== playerAgentId) return;
        if (playerActionLockedRef.current) return;

        const isEndTurn = action.id === 'end_turn';
        if (isEndTurn) {
            playerActionLockedRef.current = true;
            commitAgents(prev => {
                const tickedPlayer = tickAbilityCooldowns(prev[playerAgentId]);
                return {
                    ...prev,
                    [playerAgentId]: {
                        ...tickedPlayer,
                        stats: { ...tickedPlayer.stats, concentration: 0 }
                    }
                };
            });
            scheduleCombatTimer(sessionId, () => advanceTurn(sessionId), 140);
            return;
        }

        playerActionLockedRef.current = true;

        const opMap: Record<string, Agent> = {};
        liveCombat.opponentIds.forEach(id => { if (liveAgents[id]) opMap[id] = liveAgents[id]; });
        const alMap: Record<string, Agent> = {};
        liveCombat.allyIds.forEach(id => { if (liveAgents[id]) alMap[id] = liveAgents[id]; });

        const pResult = combatService.processPlayerTurn(playerAgent, opMap, alMap, action);

        const applyResults = () => {
            if (sessionId !== combatSessionIdRef.current) {
                playerActionLockedRef.current = false;
                return;
            }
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

            if (pResult.updatedPlayer) {
                commitAgents(prev => {
                    const next = { ...prev, [playerAgentId]: pResult.updatedPlayer! };
                    Object.values(pResult.updatedOpponents).forEach(a => next[a.id] = a);
                    Object.values(pResult.updatedAllies).forEach(a => next[a.id] = a);
                    return next;
                });
            }

            if (pResult.updatedPlayer && pResult.updatedPlayer.stats.hp <= 0) {
                handleDefeat(pResult.updatedPlayer, 'You have been defeated.');
                return;
            }

            if (pResult.combatStatus === 'VICTORY') {
                handleVictory(pResult.updatedPlayer || agentsRef.current[playerAgentId], pResult.updatedOpponents);
                return;
            }

            if (pResult.updatedPlayer && pResult.updatedPlayer.stats.concentration <= 0) {
                scheduleCombatTimer(sessionId, () => {
                    advanceTurn(sessionId);
                }, 320);
            } else {
                // Action did not consume turn (e.g. bonus/unaffordable): unlock immediately so player never freezes
                playerActionLockedRef.current = false;
            }
        };

        const runVfxAndApply = () => {
            if (sessionId !== combatSessionIdRef.current) {
                playerActionLockedRef.current = false;
                return;
            }
            if (pResult.vfx) {
                setCurrentVfx(pResult.vfx);
                const soundTarget = resolveCombatSoundTarget(pResult.vfx, 'player');
                if (soundTarget.kind === 'spell') audioService.playSpellSound(soundTarget.key);
                else audioService.playUiSound(soundTarget.key);
                hapticService.playEffectHaptics(pResult.vfx);
                scheduleCombatTimer(sessionId, () => applyResults(), 120);
            } else {
                applyResults();
            }
        };

        if (action.type === 'guard') {
            runVfxAndApply();
            return;
        }

        const primaryTarget =
            (action.targetId && opMap[action.targetId]) ||
            (action.targetIds?.[0] && opMap[action.targetIds[0]]) ||
            Object.values(opMap).find(a => a.stats.hp > 0) ||
            Object.values(opMap)[0];

        const rollMeta = primaryTarget ? getCombatActionRollMeta(playerAgent, primaryTarget, action) : null;

        if (rollMeta && setDiceRollRequest) {
            const breakdown = pResult.rollBreakdown;
            const summaryText = pResult.logs[pResult.logs.length - 1] || pResult.logs[0] || '';

            if (rollMeta.isAttackCheck && breakdown?.isMiss) {
                const targetAc = breakdown.targetAc || rollMeta.dc || 10;
                const missRoll = Math.max(1, Math.min(19, breakdown.hitD20 || 2));
                setDiceRollRequest({
                    id: `combat_miss_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
                    title: rollMeta.title,
                    subtitle: `Attack Roll (1-20) vs ${primaryTarget.name} (AC ${targetAc})`,
                    attribute: rollMeta.attribute,
                    minRoll: 1,
                    maxRoll: 20,
                    rangeLabel: '1-20',
                    modifier: breakdown.hitMod,
                    dc: targetAc,
                    targetLabel: 'AC',
                    predeterminedRoll: missRoll,
                    subResultText: pResult.logs.join(' · '),
                    onComplete: () => {
                        setDiceRollRequest(null);
                        runVfxAndApply();
                    },
                });
                return;
            }

            const dmgMin = rollMeta.damageRange.min;
            const dmgMax = rollMeta.damageRange.max;
            let rawRoll: number | undefined;
            let effectiveModifier = rollMeta.modifier;
            let scaledResult: { label: string; finalValueText: string } | undefined;

            if (breakdown && breakdown.baseDiceRoll > 0) {
                rawRoll = Math.min(dmgMax, Math.max(dmgMin, breakdown.baseDiceRoll));
                effectiveModifier = breakdown.attributeMod + breakdown.bonusDamage;
                const tags: string[] = [];
                if (breakdown.isCritical) tags.push('CRIT ×2');
                if (breakdown.weakened) tags.push('WEAKNESS ×2');
                if (breakdown.resisted) tags.push('RESISTED ÷2');
                if (breakdown.fortitudeBlocked > 0) tags.push(`-${breakdown.fortitudeBlocked} Fortitude`);

                if (tags.length > 0) {
                    scaledResult = {
                        label: tags.join(' · '),
                        finalValueText: `Final Damage: ${breakdown.finalDamage}`,
                    };
                }
            } else {
                const healMatch = summaryText.match(/for\s+(\d+)\s+HP/i) || summaryText.match(/(\d+)\s+HP/i);
                const parsedHeal = healMatch ? parseInt(healMatch[1], 10) : null;
                if (parsedHeal !== null) {
                    rawRoll = Math.min(dmgMax, Math.max(dmgMin, parsedHeal - rollMeta.modifier));
                }
            }

            setDiceRollRequest({
                id: `combat_dmg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
                title: rollMeta.title,
                subtitle: rollMeta.isAttackCheck
                    ? `Hit ${primaryTarget.name}! Rolling Damage (${rollMeta.damageRange.rangeLabel})`
                    : `Rolling Effect (${rollMeta.damageRange.rangeLabel})`,
                attribute: rollMeta.attribute,
                minRoll: dmgMin,
                maxRoll: dmgMax,
                rangeLabel: rollMeta.damageRange.rangeLabel,
                modifier: effectiveModifier,
                modifierLabel: `${rollMeta.attribute} Mod`,
                dc: undefined,
                predeterminedRoll: rawRoll,
                scaledResult,
                subResultText: summaryText,
                onComplete: () => {
                    setDiceRollRequest(null);
                    runVfxAndApply();
                },
            });
            return;
        }

        runVfxAndApply();
    };

    const handleCombatFlee = () => {
        combatSessionIdRef.current += 1;
        clearAllCombatTimers();
        playerActionLockedRef.current = false;
        setDiceRollRequest?.(null);
        addLog("Escaped combat!", 'info');
        commitAgents(prev => prev[playerAgentId]
            ? { ...prev, [playerAgentId]: clearAbilityCooldowns(prev[playerAgentId]) }
            : prev
        );
        const closedState: CombatState = {
            ...combatStateRef.current,
            isActive: false,
            opponentIds: [],
            thinkingAgentId: undefined,
            turnQueue: []
        };
        combatStateRef.current = closedState;
        setUiState((prev: any) => ({ ...prev, isCombatOpen: false }));
        setCombatState(closedState);

        const outcomeCtx = pendingCombatOutcomeCtxRef.current;
        pendingCombatOutcomeCtxRef.current = null;
        if (outcomeCtx?.outcomes?.fleeOutcome && onResolveCombatOutcome) {
            onResolveCombatOutcome(
                'FLEE',
                outcomeCtx.outcomes.fleeOutcome,
                outcomeCtx.targetId,
                outcomeCtx.locationId
            );
        }
    };

    const handleCombatClose = () => {
        combatSessionIdRef.current += 1;
        clearAllCombatTimers();
        playerActionLockedRef.current = false;
        setDiceRollRequest?.(null);
        commitAgents(prev => prev[playerAgentId]
            ? { ...prev, [playerAgentId]: clearAbilityCooldowns(prev[playerAgentId]) }
            : prev
        );
        const hasPendingUpgrades = (agentsRef.current[playerAgentId]?.stats.unspentStatPoints || 0) > 0;
        const closedState: CombatState = {
            ...combatStateRef.current,
            isActive: false,
            opponentIds: [],
            thinkingAgentId: undefined,
            victoryData: undefined,
            turnQueue: []
        };
        combatStateRef.current = closedState;
        setUiState((prev: any) => ({
            ...prev,
            isCombatOpen: false,
            ...(hasPendingUpgrades ? { isLevelUpOpen: true } : {}),
        }));
        setCombatState(closedState);
        onSaveProgress?.(agentsRef.current);

        const queuedCinematic = pendingPostCombatCinematicRef.current;
        pendingPostCombatCinematicRef.current = null;
        if (queuedCinematic && onPlayNarrativeScene) {
            onPlayNarrativeScene(queuedCinematic);
        }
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
