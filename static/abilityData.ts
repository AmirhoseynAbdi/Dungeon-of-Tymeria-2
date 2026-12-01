import { Ability } from '../types';

export const ABILITIES: Record<string, Ability> = {
    // --- COMMON (0-1 Stamina) ---
    'quick_slash': {
        id: 'quick_slash', name: 'Quick Slash', description: 'Swift strike with your weapon.',
        icon: 'sword_heavy', rarity: 'common',
        costs: { stamina: 1 },
        targetType: 'single',
        damage: '1d6+2', damageType: 'slashing', vfx: 'dagger_slash',
        duration: 0,
        cooldown: 1,
        reqTags: ['melee'],
        weaponDamageMult: 0.4
    },
    'second_wind': {
        id: 'second_wind', name: 'Second Wind', description: 'Catch your breath, restoring 12 HP and 3 Stamina.',
        icon: 'eye', rarity: 'common',
        costs: {},
        targetType: 'self',
        effects: { hp: 12, stamina: 3 }, duration: 0,
        cooldown: 3,
        vfx: 'heal'
    },
    'kick': {
        id: 'kick', name: 'Spartan Kick', description: 'Forceful knockback strike.',
        icon: 'foot_boot', rarity: 'common', 
        costs: { stamina: 1 },
        targetType: 'single', 
        damage: '1d6+2', damageType: 'bludgeoning', vfx: 'blunt',
        status: ['knockback'], duration: 0,
        cooldown: 1,
        reqTags: [] 
    },
    'bite': {
        id: 'bite', name: 'Vicious Bite', description: 'Tear into the foe.',
        icon: 'tooth', rarity: 'common', 
        costs: { stamina: 1 },
        targetType: 'single', 
        damage: '1d6+1', damageType: 'piercing', vfx: 'dagger_slash',
        duration: 0,
        cooldown: 1,
        reqTags: [] 
    },
    'lunge': {
        id: 'lunge', name: 'Feral Lunge', description: 'Predatory leap with fangs bared.',
        icon: 'tooth', rarity: 'common',
        costs: { stamina: 1 },
        targetType: 'single',
        damage: '1d6', damageType: 'piercing', vfx: 'dagger_slash',
        duration: 0,
        cooldown: 1,
        reqTags: []
    },
    'focus': {
        id: 'focus', name: 'Focused Breath', description: 'Steady your stance and recover 10 HP & 3 Stamina.',
        icon: 'eye', rarity: 'common', 
        costs: {}, 
        targetType: 'self', 
        effects: { hp: 10, stamina: 3 }, duration: 0,
        cooldown: 3,
        vfx: 'buff'
    },

    // --- UNCOMMON (2 Stamina) ---
    'dirty_strike': {
        id: 'dirty_strike', name: 'Dirty Strike', description: 'Low cut that distracts and briefly blinds the target.',
        icon: 'dagger_blood', rarity: 'uncommon',
        costs: { stamina: 2 },
        targetType: 'single',
        damage: '1d4+1', damageType: 'piercing', vfx: 'dagger_slash',
        status: ['blind'], duration: 1,
        cooldown: 2,
        reqTags: []
    },
    'venom_bite': {
        id: 'venom_bite', name: 'Venomous Bite', description: 'Injects corrosive cavern venom over 2 turns.',
        icon: 'tooth', rarity: 'uncommon',
        costs: { stamina: 2 },
        targetType: 'single',
        damage: '1d6', damageType: 'poison', vfx: 'poison',
        status: ['poison'], duration: 2,
        cooldown: 2,
        reqTags: []
    },
    'heavy_blow': {
        id: 'heavy_blow', name: 'Heavy Blow', description: 'Crushing overhead strike.',
        icon: 'sword_heavy', rarity: 'uncommon',
        costs: { stamina: 2 },
        targetType: 'single',
        damage: '1d10', damageType: 'bludgeoning', vfx: 'hammer_smash',
        duration: 0,
        cooldown: 2,
        reqTags: []
    },
    'power_strike': {
        id: 'power_strike', name: 'Great Strike', description: 'Heavy blow with active weapon.',
        icon: 'sword_heavy', rarity: 'uncommon', 
        costs: { stamina: 2 },
        targetType: 'single', 
        damage: '2d6', damageType: 'physical', vfx: 'greatsword_swing',
        duration: 0,
        cooldown: 2,
        reqTags: ['melee'],
        weaponDamageMult: 1.0 
    },
    'shield_bash': {
        id: 'shield_bash', name: 'Shield Bash', description: 'Concussive strike that stuns.',
        icon: 'shield', rarity: 'uncommon',
        costs: { stamina: 2 },
        targetType: 'single',
        damage: '1d8+2', damageType: 'bludgeoning', vfx: 'blunt',
        status: ['stun'], duration: 1,
        cooldown: 2,
        reqTags: ['shield'], reqSlot: 'offHand',
        weaponDamageMult: 0.2
    },

    // --- RARE (3+ Stamina) ---
    'cleave': {
        id: 'cleave', name: 'Cleave', description: 'Arcing swing hitting all foes.',
        icon: 'axe_swing', rarity: 'rare', 
        costs: { stamina: 3 },
        targetType: 'aoe', 
        damage: '1d10', damageType: 'slashing', vfx: 'greatsword_swing',
        duration: 0,
        cooldown: 3,
        reqTags: ['melee'],
        weaponDamageMult: 0.8
    },
    'assassinate': {
        id: 'assassinate', name: 'Assassinate', description: 'Lethal dagger strike from shadows.',
        icon: 'dagger_blood', rarity: 'epic', 
        costs: { stamina: 4 },
        targetType: 'single', 
        damage: '6d6', damageType: 'piercing', vfx: 'blood_lance',
        duration: 0,
        cooldown: 4,
        reqTags: ['dagger'],
        weaponDamageMult: 1.5 
    }
};
