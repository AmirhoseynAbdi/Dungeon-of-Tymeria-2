
import { Agent, WorldNode } from '../types';
import { MOB_SPAWN_TABLE, MOB_TEMPLATES } from '../static/mobData';

class SpawnService {

  public processSpawns(
    currentNode: WorldNode, 
    agents: Record<string, Agent>
  ): { updatedAgents: Record<string, Agent>, updatedNode: WorldNode, logs: string[] } {
    
    const logs: string[] = [];
    const updatedAgents = { ...agents };
    const updatedNode = { ...currentNode };

    // 1. Get Candidates for this location
    const candidates = MOB_SPAWN_TABLE[currentNode.id];
    
    if (!candidates || candidates.length === 0) {
        return { updatedAgents, updatedNode, logs };
    }

    // 2. Iterate candidates
    candidates.forEach((templateId: string) => {
       const template = MOB_TEMPLATES[templateId];
       if (!template) return;

       // CHECK: Unique Boss/Agent Logic
       // Strictly unique roles. Removed GUARD and VILLAGER to allow generics.
       const uniqueRoles = ['BOSS', 'NPC', 'LEADER', 'HERO', 'MERCHANT'];
       const isUniqueEntity = uniqueRoles.includes(template.role);

       if (isUniqueEntity) {
           // Search for existing entity by Name OR ID prefix
           const existingEntity = Object.values(updatedAgents).find(a => 
               (a.name === template.name && a.role === template.role) || 
               a.id === template.id || 
               a.id.startsWith(`${template.id}_`)
           );
           
           // If entity exists (Dead or Alive), do not spawn again.
           // This enforces permadeath for bosses/unique NPCs.
           if (existingEntity) {
               return; 
           }
       }

       // 3. Calculate Spawn Chance
       const baseChance = 30; // Lowered base slightly to account for more mobs
       
       // Modifiers
       const levelMod = template.level * 2.0; // Harder monsters spawn less
       const stabilityMod = (100 - currentNode.stability) * 0.25; // Chaos increases spawn for everyone
       
       // Blight Modifier: ONLY applies to 'BLIGHT' role monsters
       let blightMod = 0;
       if (template.role === 'BLIGHT') {
           blightMod = currentNode.blightLevel * 0.5; // Stronger influence
       }

       const totalChance = baseChance - levelMod + stabilityMod + blightMod;
       
       // 4. Roll
       const roll = Math.random() * 100;

       if (roll < totalChance) {
          // SPAWN!
          
          // Generate unique ID
          const uniqueId = `${template.id}_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
          
          // Clone
          const newMob: Agent = JSON.parse(JSON.stringify(template));
          newMob.id = uniqueId;
          newMob.locationId = currentNode.id;
          
          // Inject
          updatedAgents[uniqueId] = newMob;
          // Prevent ID duplication in node list just in case
          if (!updatedNode.presentAgentIds.includes(uniqueId)) {
              updatedNode.presentAgentIds = [...updatedNode.presentAgentIds, uniqueId];
          }

          logs.push(`A ${newMob.name} has appeared in ${currentNode.name}!`);
       }
    });

    return { updatedAgents, updatedNode, logs };
  }
}

export const spawnService = new SpawnService();
