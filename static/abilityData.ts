
import { Ability } from '../types';

export const ABILITIES: Record<string, Ability> = {
    // --- COMMON (1 Stamina) ---
    'kick': {
        id: 'kick', name: 'Spartan Kick', description: 'Forceful knockback strike.',
        icon: 'foot_boot', rarity: 'common', 
        costs: { stamina: 1 },
        targetType: 'single', 
        damage: '1d4+2', damageType: 'bludgeoning', vfx: 'blunt',
        status: ['knockback'], duration: 0,
        reqTags: [] 
    },
    'bite': {
        id: 'bite', name: 'Vicious Bite', description: 'Tear into the foe.',
        icon: 'tooth', rarity: 'common', 
        costs: { stamina: 1 },
        targetType: 'single', 
        damage: '1d6+str', damageType: 'piercing', vfx: 'dagger_slash',
        duration: 0,
        reqTags: [] 
    },
    'focus': {
        id: 'focus', name: 'Second Wind', description: 'Heal slightly and regain focus.',
        icon: 'eye', rarity: 'common', 
        costs: {}, 
        targetType: 'self', 
        effects: { hp: 5, stamina: 3 }, duration: 0,
        vfx: 'buff'
    },

    // --- UNCOMMON (2 Stamina) ---
    'power_strike': {
        id: 'power_strike', name: 'Great Strike', description: 'Heavy blow with active weapon.',
        icon: 'sword_heavy', rarity: 'uncommon', 
        costs: { stamina: 2 },
        targetType: 'single', 
        damage: '2d6', damageType: 'physical', vfx: 'greatsword_swing',
        duration: 0,
        reqTags: ['melee'],
        weaponDamageMult: 1.0 
    },
    'shield_bash': {
        id: 'shield_bash', name: 'Shield Bash', description: 'Concussive strike that stuns.',
        icon: 'shield', rarity: 'uncommon',
        costs: { stamina: 2 },
        targetType: 'single',
        damage: '1d8', damageType: 'bludgeoning', vfx: 'blunt',
        status: ['stun'], duration: 1,
        reqTags: ['shield'], reqSlot: 'offHand',
        weaponDamageMult: 0.2
    },

    // --- RARE (3 Stamina) ---
    'cleave': {
        id: 'cleave', name: 'Cleave', description: 'Arcing swing hitting all foes.',
        icon: 'axe_swing', rarity: 'rare', 
        costs: { stamina: 3 },
        targetType: 'aoe', 
        damage: '1d10', damageType: 'slashing', vfx: 'greatsword_swing',
        duration: 0,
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
        reqTags: ['dagger'],
        weaponDamageMult: 1.5 
    }
};
