
import React, { useState, useEffect, useMemo } from 'react';
import { Agent } from '../../types';
import { INITIAL_AGENTS } from '../../static/agentData';
import { MOB_TEMPLATES } from '../../static/mobData';
import { simulationService } from '../../services/simulationService';
import { assetService } from '../../services/assetService';
import { ArrowLeft, Play, Cpu, Activity, ScrollText, Database, Shield, Sword, Download, Zap, Heart, Brain, Footprints, Eye, Crown } from 'lucide-react';

interface SimulationDashboardProps {
  onBack: () => void;
}

// --- SUB COMPONENTS FOR RICH UI ---

const MiniResourceBar = ({ value, max, color, label }: { value: number, max: number, color: string, label: string }) => (
    <div className="flex items-center gap-1 w-full">
        <span className={`text-[6px] font-bold w-2 ${color.replace('bg-', 'text-')}`}>{label}</span>
        <div className="h-1.5 flex-1 bg-stone-950 rounded-full overflow-hidden border border-stone-800/50">
            <div className={`h-full ${color}`} style={{ width: `${Math.min(100, (value / (max || 1)) * 100)}%` }} />
        </div>
        <span className="text-[6px] font-mono text-stone-500">{value}</span>
    </div>
);

const StatPill = ({ label, value }: { label: string, value: number }) => {
    // Coloring based on D&D standards (approximate)
    let color = 'text-stone-500';
    let bg = 'bg-stone-900';
    if (value >= 12) { color = 'text-stone-300'; bg = 'bg-stone-800'; }
    if (value >= 14) { color = 'text-blue-300'; bg = 'bg-stone-800'; }
    if (value >= 16) { color = 'text-green-400'; bg = 'bg-stone-700'; }
    if (value >= 18) { color = 'text-orange-400'; bg = 'bg-stone-700'; }
    if (value >= 20) { color = 'text-purple-400'; bg = 'bg-stone-600'; }

    return (
        <div className={`flex flex-col items-center justify-center w-5 h-6 rounded border border-stone-800 ${bg}`}>
            <span className="text-[5px] uppercase font-bold text-stone-500 leading-none">{label}</span>
            <span className={`text-[9px] font-bold leading-none ${color}`}>{value}</span>
        </div>
    );
};

const SimAgentCard: React.FC<{ data: any, type: 'ACTOR' | 'ALLY' | 'ENEMY', availableAgents: Agent[] }> = ({ data, type, availableAgents }) => {
    // 1. Resolve Avatar and Max Stats from Template
    const agentMatch = availableAgents.find(a => data.role.includes(a.id) || a.id.includes(data.role) || a.role === data.role);
    const icon = agentMatch ? agentMatch.icon : 'default.png';
    const name = agentMatch ? agentMatch.name : data.role;

    // Decode encoded stats back to approximation
    const estHp = data.hp * 10;
    const maxHp = agentMatch ? agentMatch.stats.maxHp : 100;
    
    const estMp = data.mp * 10;
    const maxMp = agentMatch ? agentMatch.stats.maxMana : 50;
    
    // Stamina is raw
    const estSt = data.st; 
    const maxSt = agentMatch ? agentMatch.stats.maxStamina : 20;

    // Borders
    let borderClass = 'border-stone-700';
    let bgClass = 'bg-stone-900';
    if (type === 'ACTOR') { borderClass = 'border-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.3)]'; bgClass = 'bg-slate-900'; }
    if (type === 'ALLY') { borderClass = 'border-green-600/50'; bgClass = 'bg-stone-900'; }
    if (type === 'ENEMY') { borderClass = 'border-red-600/50'; bgClass = 'bg-red-950/20'; }

    return (
        <div className={`flex flex-col rounded-lg border ${borderClass} ${bgClass} overflow-hidden w-28 shrink-0 relative`}>
            {/* Header */}
            <div className="flex items-center gap-2 p-1.5 border-b border-stone-800 bg-black/40">
                <div className="w-6 h-6 rounded border border-stone-700 overflow-hidden shrink-0">
                    <img src={assetService.getAvatarUrl(icon)} className="w-full h-full object-cover" />
                </div>
                <div className="min-w-0">
                    <div className="text-[9px] font-bold text-stone-200 truncate leading-none">{name}</div>
                    <div className="text-[7px] text-stone-500 truncate leading-none">{data.role}</div>
                </div>
            </div>

            {/* Resources (Scaled) */}
            <div className="p-1.5 space-y-1">
                <MiniResourceBar value={estHp} max={maxHp} color="bg-red-600" label="HP" />
                <MiniResourceBar value={estMp} max={maxMp} color="bg-blue-600" label="MP" />
                <MiniResourceBar value={estSt} max={maxSt} color="bg-yellow-600" label="ST" />
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-3 gap-0.5 p-1 bg-black/20">
                <StatPill label="STR" value={data.stats.str} />
                <StatPill label="DEX" value={data.stats.dex} />
                <StatPill label="CON" value={data.stats.con} />
                <StatPill label="INT" value={data.stats.int} />
                <StatPill label="WIS" value={data.stats.wis} />
                <StatPill label="AC" value={data.stats.ac} />
            </div>
            
            {type === 'ACTOR' && (
                <div className="absolute top-0 right-0 bg-blue-600 text-white text-[8px] font-bold px-1 rounded-bl">SELF</div>
            )}
        </div>
    );
};

export const SimulationDashboard: React.FC<SimulationDashboardProps> = ({ onBack }) => {
  const [availableAgents, setAvailableAgents] = useState<Agent[]>([]);
  const [teamA, setTeamA] = useState<Agent[]>([]);
  const [teamB, setTeamB] = useState<Agent[]>([]);
  const [epochs, setEpochs] = useState(100);
  
  const [isRunning, setIsRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [results, setResults] = useState<any | null>(null);
  const [activeTab, setActiveTab] = useState<'LOGS' | 'STATE' | 'QTABLE'>('QTABLE');

  useEffect(() => {
      const all = [ ...Object.values(INITIAL_AGENTS), ...Object.values(MOB_TEMPLATES) ];
      const map = new Map();
      all.forEach(a => map.set(a.id, a));
      setAvailableAgents(Array.from(map.values()));
  }, []);

  const addToTeam = (agent: Agent, team: 'A' | 'B') => {
      const clone = JSON.parse(JSON.stringify(agent));
      clone.id = `${agent.id}_${team}_${Date.now()}`;
      if (team === 'A') setTeamA([...teamA, clone]);
      else setTeamB([...teamB, clone]);
  };

  const removeFromTeam = (idx: number, team: 'A' | 'B') => {
      if (team === 'A') {
          const n = [...teamA]; n.splice(idx, 1); setTeamA(n);
      } else {
          const n = [...teamB]; n.splice(idx, 1); setTeamB(n);
      }
  };

  const runSim = async () => {
      if (teamA.length === 0 || teamB.length === 0) return;
      setIsRunning(true);
      setProgress(0);
      setResults(null);

      const res = await simulationService.runSimulation({
          teamA, teamB, epochs,
          onProgress: (curr, total) => setProgress(Math.floor((curr / total) * 100))
      });

      setResults(res);
      setIsRunning(false);
      setProgress(100);
  };

  const exportQTable = () => {
      if (!results?.qTableSnapshot) return;
      const blob = new Blob([results.qTableSnapshot], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `qtable_export_${Date.now()}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
  };

  // RAW STAT PARSER (v9)
  const parseQTable = (jsonString: string) => {
      if (!jsonString) return [];
      try {
          const table = JSON.parse(jsonString);
          const entries: any[] = [];
          
          Object.entries(table).forEach(([stateKey, actions]: [string, any]) => {
              const sections = stateKey.split('|');
              
              if (sections.length === 3) {
                  const actorRaw = sections[0];
                  const alliesRaw = sections[1];
                  const enemiesRaw = sections[2];

                  const parseEntity = (str: string) => {
                      if (str === 'NONE' || str === 'DEAD') return null;
                      
                      const colonIdx = str.lastIndexOf(':');
                      if (colonIdx === -1) return { role: str, hp: 0, mp: 0, st: 0, stats: {} };

                      const role = str.substring(0, colonIdx);
                      const data = str.substring(colonIdx + 1);

                      // Regex for Raw Stats + Stamina: H(\d+)M(\d+)St(\d+)_S(\d+)...
                      const match = data.match(/H(\d+)M(\d+)St(\d+)_S(\d+)D(\d+)C(\d+)I(\d+)W(\d+)Ch(\d+)A(\d+)/);
                      
                      let hp = 0, mp = 0, st = 0, stats = { str:0, dex:0, con:0, int:0, wis:0, cha:0, ac:0 };

                      if (match) {
                          hp = parseInt(match[1]);
                          mp = parseInt(match[2]);
                          st = parseInt(match[3]);
                          stats = {
                              str: parseInt(match[4]),
                              dex: parseInt(match[5]),
                              con: parseInt(match[6]),
                              int: parseInt(match[7]),
                              wis: parseInt(match[8]),
                              cha: parseInt(match[9]),
                              ac: parseInt(match[10]),
                          };
                      }

                      return { role, hp, mp, st, stats };
                  };

                  const actor = parseEntity(actorRaw);
                  const allies = alliesRaw.split('+').map(parseEntity).filter(Boolean);
                  const enemies = enemiesRaw.split('+').map(parseEntity).filter(Boolean);

                  if (actor) {
                      Object.entries(actions).forEach(([actionId, value]) => {
                          entries.push({
                              actor,
                              allies,
                              enemies,
                              action: actionId,
                              value: value as number,
                          });
                      });
                  }
              }
          });
          
          return entries.sort((a, b) => b.value - a.value); 
      } catch (e) {
          console.error(e);
          return [];
      }
  };

  return (
    <div className="flex flex-col h-full bg-stone-950 text-stone-200 overflow-hidden">
      
      {/* Header */}
      <div className="p-3 md:p-4 border-b border-stone-800 bg-stone-900 flex justify-between items-center shadow-lg z-10 shrink-0">
        <button onClick={onBack} className="flex items-center gap-2 text-stone-400 hover:text-white transition-colors">
          <ArrowLeft size={18} /> <span className="hidden md:inline">Back</span>
        </button>
        <h2 className="text-base md:text-lg font-serif font-bold text-purple-400 tracking-widest uppercase flex items-center gap-2">
            <Cpu size={18} /> Sim<span className="hidden md:inline">ulation</span>
        </h2>
        <div className="w-8"></div>
      </div>

      <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
          
          {/* SETUP PANEL */}
          <div className="w-full md:w-80 shrink-0 border-b md:border-b-0 md:border-r border-stone-800 bg-stone-900/50 flex flex-col max-h-[40vh] md:max-h-full">
              <div className="p-4 border-b border-stone-800">
                  <div className="flex justify-between items-center mb-2">
                      <label className="text-xs font-bold text-stone-500 uppercase">Epochs</label>
                      <span className="text-xs font-mono text-purple-400">{epochs}</span>
                  </div>
                  <div className="flex items-center gap-2">
                      <input 
                        type="range" min="10" max="1000" step="10"
                        value={epochs} 
                        onChange={e => setEpochs(parseInt(e.target.value))} 
                        className="flex-1 h-2 bg-stone-700 rounded-lg appearance-none cursor-pointer accent-purple-500"
                      />
                      <button 
                        onClick={runSim} 
                        disabled={isRunning || teamA.length === 0 || teamB.length === 0}
                        className={`px-4 py-2 rounded-lg font-bold uppercase text-xs tracking-wider transition-all shadow-lg flex items-center gap-2
                            ${isRunning ? 'bg-yellow-900/50 text-yellow-500' : 'bg-green-700 text-white'}
                        `}
                      >
                          {isRunning ? '...' : <Play size={12}/>} Run
                      </button>
                  </div>
                  {isRunning && (
                      <div className="mt-2 h-1 w-full bg-stone-800 rounded-full overflow-hidden">
                          <div className="h-full bg-purple-500 transition-all duration-100" style={{ width: `${progress}%` }}></div>
                      </div>
                  )}
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                  {/* Team A Selection */}
                  <div className="bg-stone-950/50 border border-blue-900/30 rounded-lg p-2">
                      <div className="flex justify-between items-center mb-2">
                          <h3 className="text-blue-400 font-bold uppercase text-xs flex items-center gap-1"><Shield size={12}/> Team A</h3>
                          <select 
                            onChange={e => {
                                const agent = availableAgents.find(a => a.id === e.target.value);
                                if (agent) addToTeam(agent, 'A');
                                e.target.value = "";
                            }}
                            className="bg-stone-900 border border-stone-800 rounded text-[10px] text-stone-400 w-24"
                          >
                              <option value="">+ Add</option>
                              {availableAgents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                          </select>
                      </div>
                      <div className="space-y-1">
                          {teamA.map((a, i) => (
                              <div key={i} className="flex justify-between items-center bg-stone-900 px-2 py-1 rounded text-[10px]">
                                  <span className="truncate max-w-[100px]">{a.name}</span>
                                  <button onClick={() => removeFromTeam(i, 'A')} className="text-stone-600 hover:text-red-400">x</button>
                              </div>
                          ))}
                      </div>
                  </div>

                  {/* Team B Selection */}
                  <div className="bg-stone-950/50 border border-red-900/30 rounded-lg p-2">
                      <div className="flex justify-between items-center mb-2">
                          <h3 className="text-red-400 font-bold uppercase text-xs flex items-center gap-1"><Sword size={12}/> Team B</h3>
                          <select 
                            onChange={e => {
                                const agent = availableAgents.find(a => a.id === e.target.value);
                                if (agent) addToTeam(agent, 'B');
                                e.target.value = "";
                            }}
                            className="bg-stone-900 border border-stone-800 rounded text-[10px] text-stone-400 w-24"
                          >
                              <option value="">+ Add</option>
                              {availableAgents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                          </select>
                      </div>
                      <div className="space-y-1">
                          {teamB.map((a, i) => (
                              <div key={i} className="flex justify-between items-center bg-stone-900 px-2 py-1 rounded text-[10px]">
                                  <span className="truncate max-w-[100px]">{a.name}</span>
                                  <button onClick={() => removeFromTeam(i, 'B')} className="text-stone-600 hover:text-red-400">x</button>
                              </div>
                          ))}
                      </div>
                  </div>
              </div>
          </div>

          {/* RESULTS PANEL */}
          <div className="flex-1 flex flex-col bg-stone-950 relative min-h-0">
              {!results ? (
                  <div className="absolute inset-0 flex items-center justify-center text-stone-700 font-bold uppercase tracking-widest flex-col gap-4">
                      <Cpu size={48} className="opacity-20" />
                      <div className="text-xs">Ready to Simulate</div>
                  </div>
              ) : (
                  <>
                    <div className="flex bg-stone-900 border-b border-stone-800 shrink-0">
                        <button onClick={() => setActiveTab('QTABLE')} className={`flex-1 py-3 text-[10px] md:text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 ${activeTab === 'QTABLE' ? 'bg-stone-800 text-white border-b-2 border-purple-500' : 'text-stone-500'}`}>
                            <Database size={14} /> Brain
                        </button>
                        <button onClick={() => setActiveTab('LOGS')} className={`flex-1 py-3 text-[10px] md:text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 ${activeTab === 'LOGS' ? 'bg-stone-800 text-white border-b-2 border-purple-500' : 'text-stone-500'}`}>
                            <ScrollText size={14} /> Logs
                        </button>
                        <button onClick={() => setActiveTab('STATE')} className={`flex-1 py-3 text-[10px] md:text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 ${activeTab === 'STATE' ? 'bg-stone-800 text-white border-b-2 border-purple-500' : 'text-stone-500'}`}>
                            <Activity size={14} /> Result
                        </button>
                    </div>

                    <div className="flex-1 overflow-y-auto p-4 custom-scrollbar bg-black/20">
                        
                        {activeTab === 'LOGS' && (
                            <div className="font-mono text-[10px] md:text-xs space-y-1 text-stone-300">
                                {results.lastEpochLogs.map((log: string, i: number) => (
                                    <div key={i} className={`p-1 border-b border-stone-800/50 ${log.includes('damage') ? 'text-red-300' : log.includes('healed') ? 'text-green-300' : ''}`}>
                                        {log}
                                    </div>
                                ))}
                            </div>
                        )}

                        {activeTab === 'STATE' && (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <h3 className="md:col-span-2 text-center text-xs font-bold uppercase text-stone-500 mb-2">Winner: {results.winner === 'DRAW' ? 'Draw' : `Team ${results.winner}`}</h3>
                                {results.finalAgents.map((agent: Agent, i: number) => (
                                    <div key={i} className={`p-3 rounded-lg border flex gap-3 items-center ${agent.stats.hp > 0 ? 'bg-stone-900 border-stone-700' : 'bg-red-900/10 border-red-900/30 grayscale'}`}>
                                        <div className="w-10 h-10 rounded overflow-hidden bg-black shrink-0">
                                            <img src={assetService.getAvatarUrl(agent.icon)} className="w-full h-full object-cover" />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="font-bold text-xs truncate text-stone-300">{agent.name}</div>
                                            <div className="w-full h-1.5 bg-stone-950 rounded-full mt-1">
                                                <div className={`h-full rounded-full ${agent.stats.hp > 0 ? 'bg-green-500' : 'bg-red-800'}`} style={{ width: `${(Math.max(0, agent.stats.hp)/agent.stats.maxHp)*100}%` }}></div>
                                            </div>
                                        </div>
                                        <div className="text-xs font-mono font-bold text-stone-500">{agent.stats.hp} HP</div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {activeTab === 'QTABLE' && (
                            <div className="space-y-4 pb-10">
                                <div className="flex justify-between items-center mb-4 border-b border-stone-800 pb-2">
                                    <div className="text-xs text-stone-500 uppercase font-bold">Learned Strategies</div>
                                    <button onClick={exportQTable} className="text-xs flex items-center gap-2 bg-stone-800 px-3 py-1 rounded hover:text-white transition-colors"><Download size={12}/> Export</button>
                                </div>
                                
                                {(() => {
                                    const allEntries = parseQTable(results.qTableSnapshot);
                                    if (allEntries.length === 0) return <div className="text-stone-600 text-center py-4">No data yet.</div>;
                                    
                                    // Limit for performance
                                    const best = allEntries.slice(0, 50); 
                                    
                                    const Row = ({ entry }: any) => (
                                        <div className="flex flex-col bg-stone-950/50 p-3 rounded-lg border border-stone-800 mb-2 gap-3 shadow-sm">
                                            
                                            {/* ACTION & SCORE */}
                                            <div className="flex justify-between items-center border-b border-stone-800/50 pb-2">
                                                <div className="flex items-center gap-2">
                                                    <Zap size={14} className="text-yellow-500" />
                                                    <span className="text-sm font-bold text-yellow-100 uppercase tracking-wide">{entry.action}</span>
                                                </div>
                                                <span className={`text-xs font-mono font-bold px-2 py-0.5 rounded ${entry.value > 0 ? 'bg-green-900/20 text-green-400' : 'bg-red-900/20 text-red-400'}`}>
                                                    Q: {entry.value.toFixed(2)}
                                                </span>
                                            </div>

                                            {/* VISUAL STATE REPRESENTATION */}
                                            <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
                                                {/* 1. ACTOR */}
                                                <div className="flex flex-col gap-1 items-center">
                                                    <span className="text-[9px] font-bold text-blue-400 uppercase tracking-widest">Actor</span>
                                                    <SimAgentCard data={entry.actor} type="ACTOR" availableAgents={availableAgents} />
                                                </div>

                                                {/* DIVIDER */}
                                                <div className="w-px bg-stone-800 mx-1"></div>

                                                {/* 2. ENEMIES */}
                                                <div className="flex flex-col gap-1 items-center">
                                                    <span className="text-[9px] font-bold text-red-400 uppercase tracking-widest">Enemies</span>
                                                    <div className="flex gap-1">
                                                        {entry.enemies.length === 0 ? <span className="text-stone-700 text-[10px] italic">None</span> : 
                                                            entry.enemies.map((e: any, i: number) => (
                                                                <SimAgentCard key={`e-${i}`} data={e} type="ENEMY" availableAgents={availableAgents} />
                                                            ))
                                                        }
                                                    </div>
                                                </div>

                                                {/* DIVIDER */}
                                                <div className="w-px bg-stone-800 mx-1"></div>

                                                {/* 3. ALLIES */}
                                                <div className="flex flex-col gap-1 items-center">
                                                    <span className="text-[9px] font-bold text-green-400 uppercase tracking-widest">Allies</span>
                                                    <div className="flex gap-1">
                                                        {entry.allies.length === 0 ? <span className="text-stone-700 text-[10px] italic">None</span> : 
                                                            entry.allies.map((a: any, i: number) => (
                                                                <SimAgentCard key={`a-${i}`} data={a} type="ALLY" availableAgents={availableAgents} />
                                                            ))
                                                        }
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    );

                                    return (
                                        <div className="space-y-4">
                                            {best.map((e, i) => <Row key={i} entry={e} />)}
                                        </div>
                                    );
                                })()}
                            </div>
                        )}

                    </div>
                  </>
              )}
          </div>

      </div>
    </div>
  );
};
