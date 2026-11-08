
import { Spell } from '../types';

export const SPELLS: Record<string, Spell> = {
    // --- CANTRIPS (0 Mana) ---
    FIRE_BOLT: {
        id: 'fire_bolt', name: 'Fire Bolt', description: 'Hurl a mote of fire. (Cantrip)', icon: '🔥', 
        costs: { mana: 0 }, 
        damage: '1d10', damageType: 'fire', 
        status: ['burn'], duration: 2, 
        targetType: 'single', vfx: 'fire'
    },
    RAY_OF_FROST: {
        id: 'ray_of_frost', name: 'Ray of Frost', description: 'Numbing cold slows target. (Cantrip)', icon: '❄️', 
        costs: { mana: 0 }, 
        damage: '1d8', damageType: 'cold', 
        effects: { dex: -2 }, duration: 2,
        targetType: 'single', vfx: 'frost_ray'
    },
    SHOCKING_GRASP: {
        id: 'shocking_grasp', name: 'Shocking Grasp', description: 'Electric touch prevents reactions. (Cantrip)', icon: '⚡', 
        costs: { mana: 0 }, 
        damage: '1d8', damageType: 'lightning', 
        duration: 0,
        targetType: 'single', vfx: 'lightning'
    },

    // --- LEVEL 1 (5-10 Mana) ---
    MINOR_HEAL: {
        id: 'minor_heal', name: 'Cure Wounds', description: 'Restores 1d8 + INT health.', icon: '🩹', 
        costs: { mana: 8 },
        effects: { hp: 12 }, duration: 0,
        targetType: 'single', vfx: 'heal'
    },
    MAGE_ARMOR: {
        id: 'mage_armor', name: 'Mage Armor', description: 'Base AC becomes 13 + Dex.', icon: '🛡️', 
        costs: { mana: 10 },
        effects: { ac: 4 }, duration: 8, 
        targetType: 'single', vfx: 'mage_armor'
    },
    MAGIC_MISSILE: {
        id: 'magic_missile', name: 'Magic Missile', description: 'Automatic hits for force damage.', icon: '✨',
        costs: { mana: 10 },
        damage: '3d4+3', damageType: 'force',
        duration: 0,
        targetType: 'single', vfx: 'force'
    },
    SHIELD_OF_FAITH: {
        id: 'shield_of_faith', name: 'Shield of Faith', description: 'Grants +2 AC bonus.', icon: '🙏', 
        costs: { mana: 12 },
        effects: { ac: 2 }, duration: 10,
        targetType: 'single', vfx: 'shield'
    },

    // --- LEVEL 2 (15-20 Mana) ---
    SCORCHING_RAY: {
        id: 'scorching_ray', name: 'Scorching Ray', description: 'Three blasts of intense fire.', icon: '☄️', 
        costs: { mana: 18 },
        damage: '6d6', damageType: 'fire', 
        status: ['burn'], duration: 3,
        targetType: 'single', vfx: 'fire'
    },
    HOLD_PERSON: {
        id: 'hold_person', name: 'Hold Person', description: 'Paralyzes a humanoid target.', icon: '✋', 
        costs: { mana: 25 },
        status: ['stun'], duration: 2,
        targetType: 'single', vfx: 'force'
    },

    // --- LEVEL 3+ (30+ Mana) ---
    FIREBALL: {
        id: 'fireball', name: 'Fireball', description: 'A massive explosion of fire.', icon: '💥',
        costs: { mana: 30 },
        damage: '8d6', damageType: 'fire',
        // Fix: Added missing required property 'duration'
        duration: 0,
        targetType: 'aoe', vfx: 'meteor'
    },
    MASS_CURE: {
        id: 'mass_cure', name: 'Mass Healing Word', description: 'Restores health to all allies.', icon: '💖', 
        costs: { mana: 40 },
        effects: { hp: 20 }, duration: 0,
        targetType: 'aoe', vfx: 'heal'
    },
    CHAIN_LIGHTNING: {
        id: 'chain_lightning', name: 'Chain Lightning', description: 'Lightning arcs through multiple foes.', icon: '🌩️', 
        costs: { mana: 50 },
        damage: '10d8', damageType: 'lightning', 
        duration: 0,
        targetType: 'aoe', vfx: 'chain_lightning'
    },

    // --- UNIQUE / DARK ---
    BLOOD_LANCE: {
        id: 'blood_lance', name: 'Blood Lance', description: 'Sacrifice health for high damage.', icon: '🩸', 
        costs: { mana: 5, hp: 8 }, 
        damage: '4d10', damageType: 'blood',
        duration: 0,
        targetType: 'single', vfx: 'blood_lance'
    },
    TRANSFUSION: {
        id: 'transfusion', name: 'Life Transfusion', description: 'Steal life from the enemy.', icon: '🧛', 
        costs: { mana: 20 },
        damage: '3d8', damageType: 'necrotic', 
        effects: { hp: 12 }, duration: 0,
        targetType: 'single', vfx: 'drain'
    }
};