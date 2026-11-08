
import { Ability, Spell } from '../types';

// Map Skill IDs or Tags to Emojis for consistent "Detailed/Colored" look
export const getSkillIcon = (ability: Ability): string => {
    // 1. If explicit icon is provided and looks like an emoji (short, no underscores)
    // We assume editor inputs valid emojis. 
    // Legacy static data has "foot_boot" etc, we skip those if they are longer than 5 chars or contain _
    if (ability.icon && ability.icon.length < 10 && !ability.icon.includes('_')) {
        return ability.icon;
    }

    const id = ability.id.toLowerCase();
    
    // Specific ID overrides (Fallbacks for static data)
    if (id.includes('kick')) return '🦶';
    if (id.includes('bite')) return '🦷';
    if (id.includes('focus')) return '🧿';
    if (id.includes('power_strike')) return '⚔️';
    if (id.includes('shield_bash')) return '🛡️';
    if (id.includes('acid_spit')) return '🤢';
    if (id.includes('shout')) return '🗣️';
    if (id.includes('cleave')) return '🪓';
    if (id.includes('wail')) return '👻';
    if (id.includes('branch')) return '🪵';
    if (id.includes('whirlwind')) return '🌪️';
    if (id.includes('assassinate')) return '🗡️';
    if (id.includes('limit_break')) return '💥';

    // Tag based fallbacks
    const tags = ability.reqTags || [];
    if (tags.includes('bow') || tags.includes('ranged')) return '🏹';
    if (tags.includes('shield')) return '🛡️';
    if (tags.includes('dagger')) return '🗡️';
    if (tags.includes('fire')) return '🔥';
    if (tags.includes('poison')) return '🧪';
    
    return '✊'; // Default Combat/Strength
};

export const getSpellIcon = (spell: Spell): string => {
    // Spells already have beautiful emojis in their data definition
    return spell.icon || '✨';
};
