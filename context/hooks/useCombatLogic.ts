
import React, { useRef, useCallback } from 'react';
import { Agent, AgentAction, CombatState, EnemyPlannedIntent, GameSettings } from '../../types';
import { combatService } from '../../services/combatService';
import { spellService } from '../../services/spellService';
import { statService } from '../../services/statService';
import { economyService } from '../../services/economyService';
import { audioService } from '../../services/audioService';
import { resolveCombatSoundTarget } from '../../services/ambientAudioConfig';
import { hapticService } from '../../services/hapticService';
import { interleaveSideQueues } from '../../services/statRules';
import { getCombatActionRollMeta } from '../../services/diceService';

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
}

export const useCombatLogic = ({
    agents, playerAgentId, combatState, gameSettings,
    setAgents, setCombatState, setUiState, setCurrentVfx, setDiceRollRequest, addLog,
    agentsRef, gameSettingsRef, setWorldNodes, currentLocationId, onSaveProgress, onCombatVictory
}: CombatLogicProps) => {

    const vfxCallbackRef = useRef<(() => void) | null>(null);
    const combatStateRef = useRef<CombatState>(combatState);
    combatStateRef.current = combatState;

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
        const playerClone = JSON.parse(JSON.stringify(player)) as Agent;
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
            const nextNodes = {
                ...prev,
                [currentLocationId]: {
                    ...prev[currentLocationId],
                    presentAgentIds: prev[currentLocationId].presentAgentIds.filter((id: string) => !deadIds.includes(id))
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
    };

    const advanceTurn = () => {
        const prev = combatStateRef.current;
        if (!prev.isActive || prev.victoryData || prev.turnQueue.length === 0) return;

        const queue = prev.turnQueue;
        let nextIndex = prev.currentTurnIndex + 1;
        let nextTurnCount = prev.turnCount;

        if (nextIndex >= queue.length) {
            nextIndex = 0;
            nextTurnCount += 1;
        }

        const nextAgentId = queue[nextIndex];
        const wrappedToNewRound = nextIndex === 0;
        const refreshedIntents = wrappedToNewRound
            ? buildPlannedIntents(agentsRef.current, prev.opponentIds, prev.allyIds, nextTurnCount)
            : prev.plannedIntents;

        const nextState: CombatState = {
            ...prev,
            currentTurnIndex: nextIndex,
            turnCount: nextTurnCount,
            thinkingAgentId: undefined,
            enemyIntention: undefined,
            plannedIntents: refreshedIntents,
        };

        combatStateRef.current = nextState;
        setCombatState(nextState);
        setTimeout(() => processTurnLoop(nextAgentId, nextState), 100);
    };

    const runEnemyTurn = (enemyId: string, activeCombatState: CombatState) => {
        const currentAgents = agentsRef.current;
        const enemyAgent = currentAgents[enemyId];
        const player = currentAgents[playerAgentId];

        if (!player || player.stats.hp <= 0) return;
        if (!enemyAgent || enemyAgent.stats.hp <= 0) { advanceTurn(); return; }
        if (enemyAgent.stats.concentration <= 0) { advanceTurn(); return; }

        const opponents = activeCombatState.opponentIds.includes(enemyId)
            ? [currentAgents[playerAgentId], ...activeCombatState.allyIds.map(id => currentAgents[id])]
            : activeCombatState.opponentIds.map(id => currentAgents[id]);

        const allies = activeCombatState.opponentIds.includes(enemyId)
            ? activeCombatState.opponentIds.filter(id => id !== enemyId).map(id => currentAgents[id])
            : [currentAgents[playerAgentId], ...activeCombatState.allyIds.filter(id => id !== enemyId).map(id => currentAgents[id])];

        const validOpponents = opponents.filter(Boolean);
        const validAllies = allies.filter(Boolean);

        const telegraphed = combatStateRef.current.plannedIntents?.[enemyId];
        const plannedAction =
            telegraphed?.action && combatService.canAfford(enemyAgent, telegraphed.action.costs)
                ? telegraphed.action
                : combatService.getAiDecision(enemyAgent, validOpponents, validAllies);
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

        setTimeout(() => {
            const freshAgents = agentsRef.current;
            const freshEnemy = freshAgents[enemyId];
            const freshPlayer = freshAgents[playerAgentId];

            if (!freshPlayer || freshPlayer.stats.hp <= 0) { return; }
            if (!freshEnemy || freshEnemy.stats.hp <= 0) { advanceTurn(); return; }

            const result = combatService.processAiTurn(freshEnemy, validOpponents, validAllies, false, plannedAction);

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
                    addLog("The City has fallen!", 'error');
                    setUiState((prev: any) => ({ ...prev, isCombatOpen: false }));
                    setCombatState(prev => ({ ...prev, isActive: false, opponentIds: [], thinkingAgentId: undefined }));
                    return;
                }

                // Strictly 1 action per turn: always advance to next side after enemy executes its action
                setTimeout(() => {
                    advanceTurn();
                }, 320);
            };

            if (result.vfx) {
                setCurrentVfx(result.vfx);
                const soundTarget = resolveCombatSoundTarget(result.vfx, 'enemy');
                if (soundTarget.kind === 'spell') audioService.playSpellSound(soundTarget.key);
                else audioService.playUiSound(soundTarget.key);
                hapticService.playEffectHaptics(result.vfx);
                setTimeout(() => applyResults(), 120);
            } else {
                applyResults();
            }

        }, 320);
    };

    const processTurnLoop = (activeAgentId: string, currentState: CombatState) => {
        const liveState = combatStateRef.current;
        if (!liveState.isActive || liveState.victoryData) return;

        const currentAgents = agentsRef.current;
        if (!currentAgents[activeAgentId]) {
            advanceTurn();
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
            runEnemyTurn(activeAgentId, currentState);
        } else {
            addLog(`Your turn!`, 'combat');
        }
    };

    const startCombat = (opponents: string[], allies: string[], temporaryCombatants: Agent[] = []) => {
        const nextAgents = { ...agentsRef.current };
        temporaryCombatants.forEach(a => {
            nextAgents[a.id] = a;
        });

        const uniqueOpponents = Array.from(new Set(opponents)).filter(id => Boolean(nextAgents[id]));
        const uniqueAllies = Array.from(new Set(allies)).filter(id => id !== playerAgentId && Boolean(nextAgents[id]));

        // Strict 1-action-per-turn alternating side order (completely independent of DEX/stats)
        const allySide = [playerAgentId, ...uniqueAllies].filter(id => Boolean(nextAgents[id]));
        const turnQueue = interleaveSideQueues(allySide, uniqueOpponents);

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
        setTimeout(() => processTurnLoop(turnQueue[0], initialState), 150);
    };

    const handleCombatAction = (action: any) => {
        const liveAgents = agentsRef.current;
        const liveCombat = combatStateRef.current;
        const playerAgent = liveAgents[playerAgentId];
        if (!playerAgent || !liveCombat.isActive || liveCombat.victoryData) return;
        if (liveCombat.turnQueue[liveCombat.currentTurnIndex] !== playerAgentId) return;

        const isEndTurn = action.id === 'end_turn';
        if (isEndTurn) {
            commitAgents(prev => ({
                ...prev,
                [playerAgentId]: {
                    ...prev[playerAgentId],
                    stats: { ...prev[playerAgentId].stats, concentration: 0 }
                }
            }));
            setTimeout(() => advanceTurn(), 150);
            return;
        }

        const opMap: Record<string, Agent> = {};
        liveCombat.opponentIds.forEach(id => { if (liveAgents[id]) opMap[id] = liveAgents[id]; });
        const alMap: Record<string, Agent> = {};
        liveCombat.allyIds.forEach(id => { if (liveAgents[id]) alMap[id] = liveAgents[id]; });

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

            commitAgents(prev => {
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

        const runVfxAndApply = () => {
            if (pResult.vfx) {
                setCurrentVfx(pResult.vfx);
                const soundTarget = resolveCombatSoundTarget(pResult.vfx, 'player');
                if (soundTarget.kind === 'spell') audioService.playSpellSound(soundTarget.key);
                else audioService.playUiSound(soundTarget.key);
                hapticService.playEffectHaptics(pResult.vfx);
                setTimeout(() => applyResults(), 120);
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

            // Show the true pre-multiplier base die roll alongside any Crit/Weakness/Resistance/Fortitude scaling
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
        addLog("Escaped combat!", 'info');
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
    };

    const handleCombatClose = () => {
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
