
import { Agent, AgentAction, CombatState } from '../types';
import { combatService } from './combatService';
import { qLearningCombatService } from './qLearningCombatService';
import { statService } from './statService';
import { spellService } from './spellService';

interface SimulationConfig {
    teamA: Agent[];
    teamB: Agent[];
    epochs: number;
    onProgress: (current: number, total: number) => void;
}

interface SimulationResult {
    lastEpochLogs: string[];
    finalAgents: Agent[];
    winner: 'A' | 'B' | 'DRAW';
    qTableSnapshot: any; // Raw table data
}

class SimulationService {

    public async runSimulation(config: SimulationConfig): Promise<SimulationResult> {
        const { teamA, teamB, epochs, onProgress } = config;
        
        let lastLogs: string[] = [];
        let finalAgentsState: Agent[] = [];
        let winner: 'A' | 'B' | 'DRAW' = 'DRAW';

        const chunkSize = 5; // Yield every 5 battles
        
        for (let i = 0; i < epochs; i++) {
            if (i % chunkSize === 0) {
                onProgress(i, epochs);
                await new Promise(resolve => setTimeout(resolve, 0));
            }

            // 1. Reset
            const currentTeamA = teamA.map(a => JSON.parse(JSON.stringify(a)));
            const currentTeamB = teamB.map(b => JSON.parse(JSON.stringify(b)));
            [...currentTeamA, ...currentTeamB].forEach(a => statService.recalculateDerivedStats(a));

            // 2. Track History for MC Update
            const episodeHistory: Record<string, Array<{state: string, action: string}>> = {};
            [...currentTeamA, ...currentTeamB].forEach(a => episodeHistory[a.id] = []);

            const battleLogs: string[] = [`--- BATTLE ${i + 1} ---`];
            let battleOver = false;
            let turnLimit = 40; 
            
            while (!battleOver && turnLimit > 0) {
                turnLimit--;

                // Filter list for initiative sorting, but we process everyone who was alive at start of round
                // (Though strictly turn-based RPGs re-check death on every turn)
                const participants = [...currentTeamA, ...currentTeamB].filter(a => a.stats.hp > 0);
                if (participants.length === 0) break;

                // Initiative Order
                participants.sort((a, b) => b.stats.dex - a.stats.dex);

                for (const actor of participants) {
                    // 0. IMMEDIATE DEATH CHECK (In case they died from a previous attacker this round)
                    if (actor.stats.hp <= 0) continue; 

                    // 1. PROCESS TURN BUFFS (DoTs, HoTs)
                    // This mirrors GameContext logic. DoTs might kill the actor here.
                    const buffResult = spellService.processTurnBuffs(actor);
                    Object.assign(actor, buffResult.updatedAgent);
                    
                    if (i === epochs - 1 && buffResult.logs.length > 0) {
                        battleLogs.push(...buffResult.logs);
                    }

                    // 2. POST-BUFF DEATH CHECK
                    if (actor.stats.hp <= 0) {
                        if (i === epochs - 1) battleLogs.push(`${actor.name} died from status effects.`);
                        continue; 
                    }

                    // 3. START TURN (Regen Stamina, Reset Concentration)
                    const refreshedActor = statService.startTurn(actor);
                    Object.assign(actor, refreshedActor); // Update reference in place

                    // Teams context
                    const isActorInA = currentTeamA.some(a => a.id === actor.id);
                    const allies = isActorInA ? currentTeamA : currentTeamB;
                    const enemies = isActorInA ? currentTeamB : currentTeamA;
                    
                    const validEnemies = enemies.filter(e => e.stats.hp > 0);
                    const validAllies = allies.filter(a => a.stats.hp > 0);

                    if (validEnemies.length === 0) {
                        battleOver = true;
                        winner = isActorInA ? 'A' : 'B';
                        break;
                    }

                    // 4. GET DECISION (Respecting Costs)
                    // The Q-Service filters out actions the agent cannot afford
                    const action = qLearningCombatService.getDecision(actor, validEnemies, validAllies);
                    const stateKey = qLearningCombatService.encodeState(actor, validEnemies, validAllies);
                    
                    // 5. Record Move
                    episodeHistory[actor.id].push({ state: stateKey, action: action.id });

                    // 6. EXECUTE
                    const opMap: Record<string, Agent> = {};
                    validEnemies.forEach(e => opMap[e.id] = e);
                    const alMap: Record<string, Agent> = {};
                    validAllies.forEach(a => alMap[a.id] = a);

                    const turnResult = combatService.processTurn(actor, action, opMap, alMap, false);
                    
                    // Update Refs
                    if (turnResult.updatedAllies[actor.id]) Object.assign(actor, turnResult.updatedAllies[actor.id]);
                    [...currentTeamA, ...currentTeamB].forEach(agent => {
                        // Update everyone involved
                        if (turnResult.updatedAllies[agent.id]) Object.assign(agent, turnResult.updatedAllies[agent.id]);
                        if (turnResult.updatedOpponents[agent.id]) Object.assign(agent, turnResult.updatedOpponents[agent.id]);
                    });

                    // Log Details for the final epoch
                    if (i === epochs - 1) {
                        battleLogs.push(...turnResult.logs);
                    }
                }
            }

            // CHECK TIMEOUT WINNER
            if (!battleOver) {
                // Determine winner by Health % Remaining
                const calcHealthScore = (team: Agent[]) => {
                    return team.reduce((sum, a) => sum + (Math.max(0, a.stats.hp) / Math.max(1, a.stats.maxHp)), 0);
                };
                const scoreA = calcHealthScore(currentTeamA);
                const scoreB = calcHealthScore(currentTeamB);
                
                if (scoreA > scoreB) winner = 'A';
                else if (scoreB > scoreA) winner = 'B';
                else winner = 'DRAW';
            }

            // 7. END OF BATTLE - MONTE CARLO UPDATE
            if (winner !== 'DRAW') {
                const winningTeam = winner === 'A' ? currentTeamA : currentTeamB;
                const losingTeam = winner === 'A' ? currentTeamB : currentTeamA;

                winningTeam.forEach(agent => {
                    if (episodeHistory[agent.id].length > 0) {
                        // Winner gets +1.0
                        qLearningCombatService.finishEpisode(episodeHistory[agent.id], 1.0);
                    }
                });

                losingTeam.forEach(agent => {
                    if (episodeHistory[agent.id].length > 0) {
                        // Loss gets -1.0 if dead, -0.2 if survived
                        const penalty = agent.stats.hp <= 0 ? -1.0 : -0.2;
                        qLearningCombatService.finishEpisode(episodeHistory[agent.id], penalty);
                    }
                });
            }

            if (i === epochs - 1) {
                lastLogs = battleLogs;
                finalAgentsState = [...currentTeamA, ...currentTeamB];
                qLearningCombatService.persist();
            }
        }

        return {
            lastEpochLogs: lastLogs,
            finalAgents: finalAgentsState,
            winner,
            qTableSnapshot: qLearningCombatService.getTableSnapshot() 
        };
    }
}

export const simulationService = new SimulationService();
