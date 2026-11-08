
import { 
  MONSTER_ORC_CHIEF, 
  MONSTER_SPECTER, 
  MONSTER_GOBLIN, 
  MONSTER_WOLF, 
  MONSTER_BANDIT,
  BLIGHT_CRAWLER,
  BLIGHT_HORROR,
  BOSS_NECROMANCER,
  BOSS_WARLORD 
} from './agentData';

// Map Location ID -> Array of Template Agent IDs
export const MOB_SPAWN_TABLE: Record<string, string[]> = {
  'whispering_woods': [MONSTER_WOLF.id, MONSTER_GOBLIN.id, MONSTER_ORC_CHIEF.id],
  'miners_path': [MONSTER_GOBLIN.id, MONSTER_SPECTER.id, BLIGHT_CRAWLER.id, BOSS_NECROMANCER.id],
  'highpass': [MONSTER_BANDIT.id, MONSTER_WOLF.id, BOSS_WARLORD.id],
  'ironhold': [BLIGHT_CRAWLER.id], // Spawns outside
  'eldoria': [MONSTER_WOLF.id, BLIGHT_HORROR.id],
  'silverlake': [MONSTER_GOBLIN.id],
  'crossroads': [MONSTER_BANDIT.id],
  'farm_fields': [MONSTER_WOLF.id]
};

// Map Template ID to the actual object for cloning
export const MOB_TEMPLATES = {
  [MONSTER_ORC_CHIEF.id]: MONSTER_ORC_CHIEF,
  [MONSTER_SPECTER.id]: MONSTER_SPECTER,
  [MONSTER_GOBLIN.id]: MONSTER_GOBLIN,
  [MONSTER_WOLF.id]: MONSTER_WOLF,
  [MONSTER_BANDIT.id]: MONSTER_BANDIT,
  [BLIGHT_CRAWLER.id]: BLIGHT_CRAWLER,
  [BLIGHT_HORROR.id]: BLIGHT_HORROR,
  [BOSS_NECROMANCER.id]: BOSS_NECROMANCER,
  [BOSS_WARLORD.id]: BOSS_WARLORD
};
