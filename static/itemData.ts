
import { ItemDefinition } from '../types';

export const ITEM_DEFINITIONS: Record<string, ItemDefinition> = {
  // --- CURRENCY & BASES ---
  'gold': { id: 'gold', name: 'Gold Coin', type: 'RESOURCE', description: 'Standard currency.', stackable: true, value: 1, icon: 'coin', rarity: 'common', spawnable: false },
  'empty_vial': { id: 'empty_vial', name: 'Glass Vial', type: 'RESOURCE', description: 'Essential for holding liquids.', stackable: true, value: 5, icon: 'vial_empty', rarity: 'common', spawnable: true, spawnChance: 45 },
  'spring_water': { id: 'spring_water', name: 'Spring Water', type: 'RESOURCE', description: 'Base for simple potions.', stackable: true, value: 2, icon: 'water', rarity: 'common', spawnable: true, spawnChance: 55 },
  'distilled_alcohol': { id: 'distilled_alcohol', name: 'Distilled Alcohol', type: 'RESOURCE', description: 'Potent solvent for advanced brewing.', stackable: true, value: 15, icon: 'alcohol', rarity: 'uncommon', spawnable: true, spawnChance: 28 },

  // --- NATURAL MATERIALS & TRADE GOODS ---
  'iron_ingot': { id: 'iron_ingot', name: 'Iron Ingot', type: 'RESOURCE', description: 'Refined iron ready for smithing.', stackable: true, value: 20, icon: 'ingot_iron', rarity: 'common', spawnable: true, spawnChance: 42 },
  'timber_log': { id: 'timber_log', name: 'Timber Log', type: 'RESOURCE', description: 'Seasoned heartwood felled from ancient groves for building and crafting.', stackable: true, value: 8, icon: 'log_wood', rarity: 'common', spawnable: true, spawnChance: 45 },
  'fresh_fish': { id: 'fresh_fish', name: 'River Trout', type: 'RESOURCE', description: 'Fresh-caught silver trout prized by cooks and wayside inns.', stackable: true, value: 10, icon: 'fish', rarity: 'common', spawnable: true, spawnChance: 38 },
  'dwarven_ale': { id: 'dwarven_ale', name: 'Dwarven Ale', type: 'LUXURY', description: 'Strong, frothy, and highly sought after.', stackable: true, value: 30, icon: 'ale', rarity: 'uncommon', spawnable: true, spawnChance: 25 },
  'grain': { id: 'grain', name: 'Sack of Grain', type: 'RESOURCE', description: 'Staple food for the kingdom.', stackable: true, value: 5, icon: 'grain', rarity: 'common', spawnable: true, spawnChance: 50 },
  'elven_silk': { id: 'elven_silk', name: 'Elven Silk', type: 'LUXURY', description: 'Lightweight yet incredibly strong fabric.', stackable: true, value: 80, icon: 'silk_blue', rarity: 'rare', spawnable: true, spawnChance: 14 },
  'mana_crystal': { id: 'mana_crystal', name: 'Mana Crystal', type: 'RESOURCE', description: 'Solidified magical energy.', stackable: true, value: 100, icon: 'crystal_blue', rarity: 'rare', spawnable: true, spawnChance: 15 },
  'moon_petal': { id: 'moon_petal', name: 'Moon Petal', type: 'RESOURCE', description: 'Glows under the moonlight.', stackable: true, value: 40, icon: 'flower_white', rarity: 'uncommon', spawnable: true, spawnChance: 26 },

  // --- MONSTER PARTS ---
  'wolf_pelt': { id: 'wolf_pelt', name: 'Wolf Pelt', description: 'Warm fur from a dire wolf.', icon: 'fur_grey', type: 'RESOURCE', rarity: 'common', value: 15, stackable: true, spawnable: true, spawnChance: 38 },
  'goblin_ear': { id: 'goblin_ear', name: 'Goblin Ear', description: 'Proof of a slain goblin.', icon: 'ear_green', type: 'QUEST', rarity: 'common', value: 5, stackable: true, spawnable: false },
  'bandit_insignia': { id: 'bandit_insignia', name: 'Bandit Insignia', description: 'Stolen crest used by highwaymen.', icon: 'badge_iron', type: 'QUEST', rarity: 'uncommon', value: 25, stackable: true, spawnable: false },
  'orc_tusk': { id: 'orc_tusk', name: 'Orc Tusk', description: 'A massive, yellowed tooth.', icon: 'bone', type: 'RESOURCE', rarity: 'uncommon', value: 40, stackable: true, spawnable: true, spawnChance: 24 },
  'ectoplasm_residue': { id: 'ectoplasm_residue', name: 'Spectral Residue', description: 'Fading ghost matter.', icon: 'dust_blue', type: 'RESOURCE', rarity: 'rare', value: 50, stackable: true, spawnable: true, spawnChance: 16 },
  'boss_trophy': { id: 'boss_trophy', name: 'Warlord Medallion', description: 'Symbol of a conquered leader.', icon: 'medal_gold', type: 'LUXURY', rarity: 'epic', value: 500, stackable: false, spawnable: false, craftableOnly: false },

  // --- HERBS & ORGANICS ---
  'red_herb': { id: 'red_herb', name: 'Bloodroot', description: 'A common healing herb.', icon: 'herb_red', type: 'RESOURCE', rarity: 'common', value: 5, stackable: true, spawnable: true, spawnChance: 55 },
  'blue_herb': { id: 'blue_herb', name: 'Moonbell', description: 'Vibrates with faint mana.', icon: 'herb_blue', type: 'RESOURCE', rarity: 'common', value: 5, stackable: true, spawnable: true, spawnChance: 50 },
  'troll_blood': { id: 'troll_blood', name: 'Troll Blood', description: 'Regenerates rapidly.', icon: 'blood_vial', type: 'RESOURCE', rarity: 'uncommon', value: 25, stackable: true, spawnable: true, spawnChance: 22 },
  'viper_gland': { id: 'viper_gland', name: 'Viper Gland', description: 'Caustic venom sac.', icon: 'gland', type: 'RESOURCE', rarity: 'uncommon', value: 25, stackable: true, spawnable: true, spawnChance: 24 },
  'spider_silk': { id: 'spider_silk', name: 'Spider Silk', description: 'Sticky and strong.', icon: 'silk', type: 'RESOURCE', rarity: 'common', value: 10, stackable: true, spawnable: true, spawnChance: 40 },
  'ectoplasm': { id: 'ectoplasm', name: 'Ectoplasm', description: 'Residue from a ghost.', icon: 'slime_green', type: 'RESOURCE', rarity: 'uncommon', value: 30, stackable: true, spawnable: true, spawnChance: 22 },
  
  // --- RARE REAGENTS ---
  'magma_heart': { id: 'magma_heart', name: 'Magma Heart', description: 'Still warm to the touch.', icon: 'heart_fire', type: 'RESOURCE', rarity: 'rare', value: 100, stackable: true, spawnable: true, spawnChance: 12 },
  'lich_dust': { id: 'lich_dust', name: 'Lich Dust', description: 'Radiates freezing death.', icon: 'dust_purple', type: 'RESOURCE', rarity: 'rare', value: 120, stackable: true, spawnable: true, spawnChance: 10 },
  'angel_feather': { id: 'angel_feather', name: 'Angel Feather', description: 'Burns the unworthy.', icon: 'feather_gold', type: 'RESOURCE', rarity: 'epic', value: 300, stackable: true, spawnable: true, spawnChance: 6 },
  'dragon_scale': { id: 'dragon_scale', name: 'Dragon Scale', description: 'Harder than steel.', icon: 'scale_red', type: 'RESOURCE', rarity: 'epic', value: 400, stackable: true, spawnable: true, spawnChance: 5 },
  'obsidian_shard': { id: 'obsidian_shard', name: 'Obsidian Shard', description: 'Volcanic glass.', icon: 'shard', type: 'RESOURCE', rarity: 'uncommon', value: 15, stackable: true, spawnable: true, spawnChance: 28 },
  'crystalline_dust': { id: 'crystalline_dust', name: 'Crystalline Dust', description: 'Magical residue.', icon: 'dust', type: 'RESOURCE', rarity: 'rare', value: 20, stackable: true, spawnable: true, spawnChance: 16 },
  'monster_viscera': { id: 'monster_viscera', name: 'Monster Viscera', description: 'Organ meat.', icon: 'meat', type: 'RESOURCE', rarity: 'uncommon', value: 10, stackable: true, spawnable: true, spawnChance: 25 },
  'sludge': { id: 'sludge', name: 'Alchemical Sludge', description: 'A failure.', icon: 'potion_sludge', type: 'RESOURCE', rarity: 'common', value: 1, stackable: true, spawnable: false, craftableOnly: true },
  'alchemy_kit': { id: 'alchemy_kit', name: 'Alchemy Kit', description: 'Required for brewing.', icon: 'lab', type: 'RESOURCE', rarity: 'uncommon', value: 50, stackable: false, spawnable: true, spawnChance: 18 },

  // --- HEALING POTIONS ---
  'potion_heal_minor': {
    id: 'potion_heal_minor', name: 'Minor Healing Potion', description: 'Restores 10 HP.', icon: 'potion_red_small', type: 'CONSUMABLE', 
    rarity: 'common', value: 20, stackable: true, consumeOnUse: true, effect: { hp: 10 }, vfx: 'heal', spawnable: true
  },
  'potion_heal': {
    id: 'potion_heal', name: 'Healing Potion', description: 'Restores 28 HP.', icon: 'potion_red', type: 'CONSUMABLE', 
    rarity: 'uncommon', value: 50, stackable: true, consumeOnUse: true, effect: { hp: 28 }, vfx: 'heal', spawnable: true
  },
  'potion_heal_greater': {
    id: 'potion_heal_greater', name: 'Greater Healing Potion', description: 'Restores 100 HP.', icon: 'potion_red_large', type: 'CONSUMABLE', 
    rarity: 'rare', value: 150, stackable: true, consumeOnUse: true, effect: { hp: 100 }, vfx: 'heal', spawnable: true
  },
  'potion_heal_superior': {
    id: 'potion_heal_superior', name: 'Superior Healing Potion', description: 'Restores 999 HP (Full Heal).', icon: 'potion_red_epic', type: 'CONSUMABLE', 
    rarity: 'epic', value: 500, stackable: true, consumeOnUse: true, effect: { hp: 999 }, vfx: 'heal', spawnable: false, craftableOnly: true
  },

  // --- MANA POTIONS ---
  'potion_mana_minor': {
    id: 'potion_mana_minor', name: 'Minor Mana Potion', description: 'Restores 8 MP.', icon: 'potion_blue_small', type: 'CONSUMABLE', 
    rarity: 'common', value: 20, stackable: true, consumeOnUse: true, effect: { mana: 8 }, vfx: 'buff', spawnable: true
  },
  'potion_mana': {
    id: 'potion_mana', name: 'Mana Potion', description: 'Restores 30 MP.', icon: 'potion_blue', type: 'CONSUMABLE', 
    rarity: 'uncommon', value: 60, stackable: true, consumeOnUse: true, effect: { mana: 30 }, vfx: 'buff', spawnable: true
  },
  'potion_mana_greater': {
    id: 'potion_mana_greater', name: 'Greater Mana Potion', description: 'Restores 80 MP.', icon: 'potion_blue_large', type: 'CONSUMABLE', 
    rarity: 'rare', value: 200, stackable: true, consumeOnUse: true, effect: { mana: 80 }, vfx: 'buff', spawnable: false, craftableOnly: true
  },

  // --- BUFF POTIONS ---
  'potion_stoneskin': {
    id: 'potion_stoneskin', name: 'Stoneskin Tonic', description: 'Grants +4 AC for 5 turns.', icon: 'potion_gray', type: 'CONSUMABLE',
    rarity: 'uncommon', value: 80, stackable: true, consumeOnUse: true, buff: { attribute: 'ac', amount: 4, duration: 5 }, vfx: 'stone', spawnable: true
  },
  'potion_strength': {
    id: 'potion_strength', name: 'Elixir of Giant Strength', description: 'Grants +4 STR for 5 turns.', icon: 'potion_gold', type: 'CONSUMABLE',
    rarity: 'rare', value: 120, stackable: true, consumeOnUse: true, buff: { attribute: 'str', amount: 4, duration: 5 }, vfx: 'strength', spawnable: false, craftableOnly: true
  },
  'potion_speed': {
    id: 'potion_speed', name: 'Potion of Speed', description: 'Grants +4 DEX for 5 turns.', icon: 'potion_cyan', type: 'CONSUMABLE',
    rarity: 'uncommon', value: 100, stackable: true, consumeOnUse: true, buff: { attribute: 'dex', amount: 4, duration: 5 }, vfx: 'speed', spawnable: true
  },
  'potion_invisibility': {
    id: 'potion_invisibility', name: 'Potion of Invisibility', description: 'Become invisible for 3 turns. High miss chance for enemies.', icon: 'potion_clear', type: 'CONSUMABLE',
    rarity: 'rare', value: 250, stackable: true, consumeOnUse: true, buff: { specialEffect: 'invisibility', duration: 3 }, vfx: 'invisibility', spawnable: false, craftableOnly: true
  },

  // --- OFFENSIVE (THROWABLES) ---
  'alchemist_fire': {
    id: 'alchemist_fire', name: "Alchemist's Fire", description: 'Throw at enemy. Deals 2d6 Fire damage.', icon: 'flask_fire', type: 'CONSUMABLE',
    rarity: 'common', value: 40, stackable: true, consumeOnUse: true, 
    damageDice: '2d6', damageType: 'fire', vfx: 'fire', attackAttribute: 'dex', spawnable: true
  },
  'acid_vial': {
    id: 'acid_vial', name: "Acid Vial", description: 'Throw at enemy. Deals 2d4 Poison damage.', icon: 'flask_acid', type: 'CONSUMABLE',
    rarity: 'common', value: 30, stackable: true, consumeOnUse: true, 
    damageDice: '2d4', damageType: 'poison', vfx: 'acid', attackAttribute: 'dex', spawnable: true
  },
  'holy_water': {
    id: 'holy_water', name: "Holy Water", description: 'Burns the unholy. Deals 3d6 Radiant damage.', icon: 'flask_holy', type: 'CONSUMABLE',
    rarity: 'uncommon', value: 80, stackable: true, consumeOnUse: true, 
    damageDice: '3d6', damageType: 'radiant', vfx: 'divine_fire', attackAttribute: 'dex', spawnable: true
  },
  'void_flask': {
    id: 'void_flask', name: "Void Flask", description: 'Unleashes pure darkness. 4d8 Necrotic damage.', icon: 'flask_void', type: 'CONSUMABLE',
    rarity: 'epic', value: 600, stackable: true, consumeOnUse: true, 
    damageDice: '4d8', damageType: 'necrotic', vfx: 'necrotic', attackAttribute: 'int', spawnable: false, craftableOnly: true
  },
  'thunderstone': {
    id: 'thunderstone', name: "Thunderstone", description: 'Deals 1d8 damage and Stuns target for 1 turn.', icon: 'stone_blue', type: 'CONSUMABLE',
    rarity: 'rare', value: 150, stackable: true, consumeOnUse: true, 
    damageDice: '1d8', damageType: 'lightning', vfx: 'chain_lightning', attackAttribute: 'dex',
    buff: { specialEffect: 'stun', duration: 1 }, spawnable: false, craftableOnly: true
  },

  // --- QUEST & SPECIAL ---
  'rusty_key': { id: 'rusty_key', name: 'Rusty Key', description: 'Opens basic locks.', icon: 'key', type: 'QUEST', rarity: 'common', value: 5, stackable: true, spawnable: false, craftableOnly: false },
  'cursed_tome': { id: 'cursed_tome', name: 'Cursed Grimoire', description: 'Humming with dark arcane energy.', icon: 'book_evil', type: 'QUEST', rarity: 'epic', value: 0, stackable: false, spawnable: false, craftableOnly: false },

  // --- LORE & NOTEBOOKS ---
  'weathered_notebook': {
    id: 'weathered_notebook',
    name: "Wayfarer's Field Notebook",
    description: 'A leather-bound field journal filled with charcoal sketches, alchemical notes, and road warnings.',
    icon: 'notebook',
    type: 'LORE',
    rarity: 'uncommon',
    value: 15,
    stackable: false,
    spawnable: false,
    craftableOnly: false,
    loreFont: 'handwritten',
    loreImage: 'realm_sketch',
    loreText: `Entry I — The Crossroads at Dusk
I have made camp beside the old milestone where the King's Road splits toward Ironhold and the Whispering Woods. Merchant Eldric warned me over the embers that bandit cutthroats have been ambushing grain wagons along the river bend.

Entry II — Notes on Field Alchemy
Alchemist Elara shared a vital formula before I departed:
• Two sprigs of Bloodroot + Spring Water = Minor Healing Draught.
• Moonbell petals steeped in Spring Water restore arcane focus when mana runs dry.
• Never mix raw Monster Viscera without a stabilizing base unless you enjoy scrubbing Alchemical Sludge from your boots.

Entry III — The Northern Siege
Scouts returning from Frostwind Pass claim Warlord Grok has raised a black banner before the Obsidian Gate. The ancient sun-shrines still shelter weary patrols, and their warm light mends the wounds of any traveler who kneels before the altar.

Entry IV — Gathering & Survival
When coin runs scarce, the realm itself provides. Timber from the Whispering Woods, iron ore from the Deep Vein on Miner's Path, and silver trout from Silverlake Weir can all be gathered and sold to caravan brokers in Alerion or Oakhaven for honest gold.`
  },
  'ancient_chronicle': {
    id: 'ancient_chronicle',
    name: 'Chronicle of the Sun-Crown',
    description: 'An illuminated parchment codex recording the founding pact between Alerion, Ironhold, and Eldoria.',
    icon: 'chronicle',
    type: 'LORE',
    rarity: 'rare',
    value: 75,
    stackable: false,
    spawnable: true,
    spawnChance: 15,
    loreFont: 'serif',
    loreImage: 'sun_seal',
    loreText: `Book I: The Concord of Three Realms
In the third age of the Sun-Crown, High King Alaric's forebears forged an oath with the Forge-Lords of Ironhold and the Star-Weavers of Eldoria. While the dwarven citadels supplied tempered steel and the elven spires wove wards of starlight, the royal capital of Alerion guarded the fertile plains.

Book II: The Iron Horde's First March
Beneath the northern crags, where no sunlight pierces the stone, the Iron Horde first gathered—raiding clans united beneath a ruthless warlord's banner. Only the allied citadels and consecrated Shrines of the Sun could halt their advance across the borderlands.

Book III: The Wayfarer's Mandate
Should the Obsidian Gate ever tremble again, a lone agent bearing the royal seal must rally the settlements, keep the trade roads open, and strike down the Warlord before the citadel walls fall.`
  },
  
  // --- GEAR ---
  'rusty_sword': { 
      id: 'rusty_sword', name: 'Rusty Sword', description: '1d4+1 Slashing.', icon: 'sword', type: 'WEAPON', 
      rarity: 'common', value: 10, stackable: false, damageDice: '1d4+1', damageType: 'slashing', 
      equipSlot: 'mainHand', vfx: 'slash', tags: ['sword', 'melee', 'light'], spawnable: true
  },
  'iron_greatsword': { 
      id: 'iron_greatsword', name: 'Iron Greatsword', description: '2d6 Slashing. Heavy.', icon: 'sword_great', type: 'WEAPON', 
      rarity: 'uncommon', value: 50, stackable: false, damageDice: '2d6', damageType: 'slashing', 
      isTwoHanded: true, equipSlot: 'mainHand', vfx: 'greatsword_swing', tags: ['sword', 'melee', 'heavy', '2h'], spawnable: true
  },
  'warhammer': { 
      id: 'warhammer', name: 'Warhammer', description: '1d8 Bludgeoning.', icon: 'hammer', type: 'WEAPON', 
      rarity: 'uncommon', value: 45, stackable: false, damageDice: '1d8', damageType: 'bludgeoning', 
      equipSlot: 'mainHand', vfx: 'hammer_smash', tags: ['mace', 'hammer', 'melee', 'heavy'], spawnable: true
  },
  'shortbow': { 
      id: 'shortbow', name: 'Shortbow', description: '1d6 Piercing. Ranged.', icon: 'bow', type: 'WEAPON', 
      rarity: 'common', value: 25, stackable: false, damageDice: '1d6', damageType: 'piercing', 
      isTwoHanded: true, equipSlot: 'mainHand', vfx: 'bow_shot', tags: ['bow', 'ranged', '2h'], spawnable: true
  },
  'dagger': { 
      id: 'dagger', name: 'Steel Dagger', description: '1d4 Piercing. Fast.', icon: 'dagger', type: 'WEAPON', 
      rarity: 'common', value: 15, stackable: false, damageDice: '1d4', damageType: 'piercing', 
      equipSlot: 'mainHand', vfx: 'dagger_slash', tags: ['dagger', 'melee', 'light'], spawnable: true
  },
  'leather_armor': { 
      id: 'leather_armor', name: 'Leather Armor', description: '+1 AC.', icon: 'armor_leather', type: 'ARMOR', 
      rarity: 'common', value: 15, stackable: false, bonuses: { ac: 1 }, equipSlot: 'body', tags: ['light_armor'], spawnable: true
  },
  'wooden_shield': { 
      id: 'wooden_shield', name: 'Wooden Shield', description: '+1 AC.', icon: 'shield', type: 'ARMOR', 
      rarity: 'common', value: 10, stackable: false, bonuses: { ac: 1 }, equipSlot: 'offHand', tags: ['shield'], spawnable: true
  },
  'iron_helmet': {
      id: 'iron_helmet', name: 'Wayfarer Iron Helm', description: '+1 AC, +1 WIS. Forged at Ironhold to turn goblin shafts and clear a scout\'s sight.', icon: 'helmet', type: 'ARMOR',
      rarity: 'uncommon', value: 45, stackable: false, bonuses: { ac: 1, wis: 1 }, equipSlot: 'head', tags: ['helmet', 'ironhold', 'intro_relic'], spawnable: true
  },
  'amulet_health': {
      id: 'amulet_health', name: "Warden's Vitality Charm", description: '+5 Max HP, +2 Max MP. Sun-blessed silver ward gifted at the Crossroads shrine.', icon: 'amulet', type: 'ARMOR',
      rarity: 'rare', value: 65, stackable: false, bonuses: { maxHp: 5, maxMana: 2 }, equipSlot: 'amulet', tags: ['amulet', 'sun_crown', 'intro_relic'], spawnable: false
  },
  'frontier_brigandine': {
      id: 'frontier_brigandine', name: 'Sun-Crown Frontier Brigandine', description: '+2 AC. Riveted steel-and-leather vanguard armor worn by royal road wardens.', icon: 'armor_leather', type: 'ARMOR',
      rarity: 'rare', value: 75, stackable: false, bonuses: { ac: 2 }, equipSlot: 'body', tags: ['medium_armor', 'sun_crown', 'intro_relic'], spawnable: true
  },
};
