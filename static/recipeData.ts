
import { Recipe } from '../types';

export const RECIPES: Recipe[] = [
    // --- HEALING ---
    {
        ingredients: ['red_herb', 'spring_water'],
        result: 'potion_heal_minor'
    },
    {
        ingredients: ['red_herb', 'distilled_alcohol', 'empty_vial'],
        result: 'potion_heal'
    },
    {
        ingredients: ['troll_blood', 'distilled_alcohol', 'empty_vial'],
        result: 'potion_heal_greater'
    },
    {
        ingredients: ['troll_blood', 'dragon_scale', 'angel_feather'],
        result: 'potion_heal_superior'
    },

    // --- MANA ---
    {
        ingredients: ['blue_herb', 'spring_water'],
        result: 'potion_mana_minor'
    },
    {
        ingredients: ['blue_herb', 'crystalline_dust', 'empty_vial'],
        result: 'potion_mana'
    },
    {
        ingredients: ['crystalline_dust', 'ectoplasm', 'distilled_alcohol'],
        result: 'potion_mana_greater'
    },

    // --- UTILITY / BUFFS ---
    {
        ingredients: ['obsidian_shard', 'monster_viscera', 'empty_vial'],
        result: 'potion_stoneskin'
    },
    {
        ingredients: ['monster_viscera', 'distilled_alcohol', 'magma_heart'],
        result: 'potion_strength'
    },
    {
        ingredients: ['spider_silk', 'blue_herb', 'empty_vial'],
        result: 'potion_speed'
    },
    {
        ingredients: ['ectoplasm', 'crystalline_dust', 'distilled_alcohol'],
        result: 'potion_invisibility'
    },

    // --- OFFENSIVE (THROWABLES) ---
    {
        ingredients: ['distilled_alcohol', 'magma_heart', 'empty_vial'],
        result: 'alchemist_fire'
    },
    {
        ingredients: ['viper_gland', 'sludge', 'empty_vial'],
        result: 'acid_vial'
    },
    {
        ingredients: ['spring_water', 'angel_feather', 'empty_vial'],
        result: 'holy_water'
    },
    {
        ingredients: ['obsidian_shard', 'magma_heart'],
        result: 'thunderstone'
    },
    {
        ingredients: ['lich_dust', 'ectoplasm', 'empty_vial'],
        result: 'void_flask'
    }
];
