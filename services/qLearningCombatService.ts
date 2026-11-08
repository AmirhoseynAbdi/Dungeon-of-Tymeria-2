
import { Agent, AgentAction, QTable, CharacterStats } from '../types';
import { combatService } from './combatService';

class QLearningCombatService {
    private qTable: QTable = {};
    
    // Parameters geared for global state stability
    private readonly learningRate = 0.15; 
    private readonly discountFactor = 0.90; 
    private readonly temperature = 0.2; 
    
    // V9: Raw Stamina, HP/10, Mana/10
    private readonly STORAGE_KEY = 'dungeon_agent_rl_qtable_mc_v9'; 

    constructor() {
        this.loadTable();
    }

    private loadTable() {
        try {
            const stored = localStorage.getItem(this.STORAGE_KEY);
            if (stored) {
                this.qTable = JSON.parse(stored);
            }
        } catch (e) {
            console.error("Failed to load Q-Table", e);
        }
    }

    public getTableSnapshot(): string {
        return JSON.stringify(this.qTable);
    }

    public async loadStaticModels(filenames: string[] = ['brain.json']) {
        for (const filename of filenames) {
            try {
                const response = await fetch(`/assets/rl/${filename}`);
                if (response.ok) {
                    const staticData = await response.json();
                    this.mergeTables(staticData);
                    console.log(`[RL] Loaded static brain: ${filename}`);
                }
            } catch (e) {
                // Silent fail is okay
            }
        }
    }

    public mergeTables(importedTable: QTable) {
        Object.entries(importedTable).forEach(([stateKey, actions]) => {
            if (!this.qTable[stateKey]) {
                this.qTable[stateKey] = actions;
            } else {
                Object.entries(actions).forEach(([actionId, value]) => {
                    if (this.qTable[stateKey][actionId] !== undefined) {
                        this.qTable[stateKey][actionId] = (this.qTable[stateKey][actionId] + value) / 2;
                    } else {
                        this.qTable[stateKey][actionId] = value;
                    }
                });
            }
        });
    }

    public persist() {
        try {
            localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.qTable));
        } catch (e) {
            console.warn("Failed to save Q-Table (Quota exceeded?)");
        }
    }

    // --- ENCODING HELPERS ---

    private getEntityId(agent: Agent): string {
        const simMatch = agent.id.match(/^(.*)_[AB]_\d+$/);
        if (simMatch) return simMatch[1]; 
        
        const parts = agent.id.split('_');
        if (parts.length > 1 && /^\d+$/.test(parts[parts.length-1])) {
            parts.pop(); 
            if (parts.length > 1 && /^\d+$/.test(parts[parts.length-1])) parts.pop();
            return parts.join('_');
        }
        return agent.id;
    }

    private encodeAgentProfile(agent: Agent): string {
        if (agent.stats.hp <= 0) return 'DEAD';

        const s = agent.stats;
        
        // Revised Encoding V9:
        // HP & Mana: 1 unit = 10 real points. (Rounded up to capture low values)
        // Stamina: Raw value (1 unit = 1 point)
        const hp = Math.ceil(s.hp / 10); 
        const mp = Math.ceil(s.mana / 10);
        const st = Math.floor(s.stamina); 
        
        const str = s.str;
        const dex = s.dex;
        const con = s.con;
        const int = s.int;
        const wis = s.wis;
        const cha = s.cha;
        const ac = s.ac;

        const role = this.getEntityId(agent); 

        return `${role}:H${hp}M${mp}St${st}_S${str}D${dex}C${con}I${int}W${wis}Ch${cha}A${ac}`;
    }

    public encodeState(agent: Agent, opponents: Agent[], friendlies: Agent[]): string {
        const activeProfile = this.encodeAgentProfile(agent);

        const allyProfiles = friendlies
            .filter(a => a.id !== agent.id && a.stats.hp > 0)
            .map(a => this.encodeAgentProfile(a))
            .sort() 
            .join('+');

        const enemyProfiles = opponents
            .filter(a => a.stats.hp > 0)
            .map(a => this.encodeAgentProfile(a))
            .sort()
            .join('+');

        return `${activeProfile}|${allyProfiles || 'NONE'}|${enemyProfiles || 'NONE'}`;
    }

    // --- DECISION ---

    public getDecision(agent: Agent, hostiles: Agent[], friendlies: Agent[]): AgentAction {
        // Safety: Dead agents can't think
        if (agent.stats.hp <= 0) {
            return { id: 'wait', name: 'Dead', type: 'wait', damage: '0', damageType: 'force', costs: { concentration: 1 } };
        }

        const stateKey = this.encodeState(agent, hostiles, friendlies);
        
        // Strictly filter actions based on cost
        const validActions = combatService.getAvailableCombatActions(agent).filter(a => {
            const isAffordable = combatService.canAfford(agent, a.costs);
            return !a.disabled && isAffordable && a.type !== 'item'; 
        });

        if (validActions.length === 0) {
            return { id: 'wait', name: 'Wait', type: 'wait', damage: '0', damageType: 'force', costs: { concentration: 1 } };
        }

        if (!this.qTable[stateKey]) {
            this.qTable[stateKey] = {};
            // Initialization Bias
            validActions.forEach(a => {
                let initVal = 0.0;
                const isAoE = combatService.getDefinition(a.id)?.targetType === 'aoe';
                if (isAoE && hostiles.length > 1) initVal += 0.5;
                this.qTable[stateKey][a.id] = initVal;
            });
        }

        const qValues = validActions.map(a => this.qTable[stateKey][a.id] || 0);
        const maxQ = Math.max(...qValues);
        const expValues = qValues.map(q => Math.exp((q - maxQ) / this.temperature));
        const sumExp = expValues.reduce((sum, val) => sum + val, 0);
        const probabilities = expValues.map(val => val / sumExp);

        const rand = Math.random();
        let cumulative = 0;
        let selectedIndex = 0;

        for (let i = 0; i < probabilities.length; i++) {
            cumulative += probabilities[i];
            if (rand <= cumulative) {
                selectedIndex = i;
                break;
            }
        }

        const selectedAction = validActions[selectedIndex];
        this.assignDefaultTarget(agent, selectedAction, hostiles, friendlies);

        return selectedAction;
    }

    private assignDefaultTarget(ai: Agent, action: AgentAction, hostiles: Agent[], friendlies: Agent[]) {
        const intent = combatService.determineActionIntent(action);
        const def = combatService.getDefinition(action.id);
        
        if (def?.targetType === 'aoe') {
            if (intent === 'help') {
                action.targetIds = [ai.id];
            } else {
                const randomEnemy = hostiles[Math.floor(Math.random() * hostiles.length)];
                action.targetIds = [randomEnemy?.id || ai.id];
            }
            return;
        }

        if (intent === 'help') {
            const target = [...friendlies, ai].sort((a,b) => (a.stats.hp/a.stats.maxHp) - (b.stats.hp/b.stats.maxHp))[0];
            action.targetIds = [target?.id || ai.id];
        } else {
            const target = hostiles.sort((a,b) => (a.stats.hp/a.stats.maxHp) - (b.stats.hp/b.stats.maxHp))[0];
            action.targetIds = [target?.id || hostiles[0]?.id];
        }
    }

    // --- LEARNING (MC UPDATE) ---

    public learn(
        agentBefore: Agent,
        agentAfter: Agent,
        opponentsBefore: Agent[],
        opponentsAfter: Agent[],
        alliesBefore: Agent[],
        alliesAfter: Agent[],
        actionId: string
    ): { oldStateKey: string, reward: number } {
        
        const oldStateKey = this.encodeState(agentBefore, opponentsBefore, alliesBefore);
        const newStateKey = this.encodeState(agentAfter, opponentsAfter, alliesAfter);

        let reward = 0;

        const enemyHpBefore = opponentsBefore.reduce((sum, a) => sum + Math.max(0, a.stats.hp), 0);
        const enemyHpAfter = opponentsAfter.reduce((sum, a) => sum + Math.max(0, a.stats.hp), 0);
        const allyHpBefore = alliesBefore.reduce((sum, a) => sum + Math.max(0, a.stats.hp), 0) + agentBefore.stats.hp;
        const allyHpAfter = alliesAfter.reduce((sum, a) => sum + Math.max(0, a.stats.hp), 0) + agentAfter.stats.hp;

        const dmgDealt = enemyHpBefore - enemyHpAfter;
        const dmgTaken = allyHpBefore - allyHpAfter;

        reward += (dmgDealt * 2.0); 
        reward -= (dmgTaken * 1.0); 

        const enemiesDead = opponentsAfter.filter(a => a.stats.hp <= 0).length - opponentsBefore.filter(a => a.stats.hp <= 0).length;
        if (enemiesDead > 0) reward += 50 * enemiesDead;

        if (agentAfter.stats.hp <= 0 && agentBefore.stats.hp > 0) reward -= 100;

        if (!this.qTable[oldStateKey]) this.qTable[oldStateKey] = {};
        
        const currentQ = this.qTable[oldStateKey][actionId] || 0;
        
        let maxNextQ = 0;
        if (agentAfter.stats.hp > 0 && opponentsAfter.some(o => o.stats.hp > 0)) {
            if (!this.qTable[newStateKey]) this.qTable[newStateKey] = {};
            const nextQs = Object.values(this.qTable[newStateKey]);
            if (nextQs.length > 0) maxNextQ = Math.max(...nextQs);
        }

        const newQ = currentQ + this.learningRate * (reward + this.discountFactor * maxNextQ - currentQ);
        this.qTable[oldStateKey][actionId] = parseFloat(newQ.toFixed(4));
        
        this.persist();
        return { oldStateKey, reward };
    }

    public finishEpisode(history: Array<{state: string, action: string}>, finalReward: number) {
        let G = finalReward; 
        for (let i = history.length - 1; i >= 0; i--) {
            const { state, action } = history[i];
            if (!this.qTable[state]) this.qTable[state] = {};
            const oldQ = this.qTable[state][action] || 0;
            const newQ = oldQ + this.learningRate * (G - oldQ);
            
            const clampedQ = Math.max(-200, Math.min(200, newQ));
            this.qTable[state][action] = parseFloat(clampedQ.toFixed(4));
            
            G = G * this.discountFactor;
        }
    }
}

export const qLearningCombatService = new QLearningCombatService();
