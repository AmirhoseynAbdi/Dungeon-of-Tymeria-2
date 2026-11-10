
import { Ability, Spell } from '../types';

// Map Skill IDs or Tags to Emojis for consistent "Detailed/Colored" look
export const getSkillIcon = (ability: Ability): string => {
    // Only return ability.icon directly if it contains non-ASCII emoji characters
    if (ability.icon && !/^[a-zA-Z0-9_.-]+$/.test(ability.icon)) {
        return ability.icon;
    }

    const id = `${ability.id} ${ability.icon || ''}`.toLowerCase();
    
    // Specific ID overrides (Fallbacks for static data)
    if (id.includes('shield')) return '🛡️';
    if (id.includes('kick')) return '🦶';
    if (id.includes('bite')) return '🦷';
    if (id.includes('focus')) return '🧿';
    if (id.includes('power_strike') || id.includes('sword')) return '⚔️';
    if (id.includes('acid_spit') || id.includes('poison')) return '🧪';
    if (id.includes('shout')) return '🗣️';
    if (id.includes('cleave') || id.includes('axe')) return '🪓';
    if (id.includes('wail')) return '👻';
    if (id.includes('branch')) return '🪵';
    if (id.includes('whirlwind')) return '🌪️';
    if (id.includes('assassinate') || id.includes('dagger')) return '🗡️';
    if (id.includes('limit_break')) return '💥';

    // Tag based fallbacks
    const tags = ability.reqTags || [];
    if (tags.includes('bow') || tags.includes('ranged')) return '🏹';
    if (tags.includes('shield')) return '🛡️';
    if (tags.includes('dagger')) return '🗡️';
    if (tags.includes('fire')) return '🔥';
    if (tags.includes('poison')) return '🧪';
    
    return '⚔️';
};

export const getSpellIcon = (spell: Spell): string => {
    if (spell.icon && !/^[a-zA-Z0-9_.-]+$/.test(spell.icon)) {
        return spell.icon;
    }
    const lower = `${spell.id} ${spell.name} ${spell.damageType || ''}`.toLowerCase();
    if (lower.includes('fire') || lower.includes('meteor') || lower.includes('scorch')) return '🔥';
    if (lower.includes('ice') || lower.includes('frost') || lower.includes('blizzard') || lower.includes('cold')) return '❄️';
    if (lower.includes('heal') || lower.includes('mend') || lower.includes('cure')) return '💚';
    if (lower.includes('shield') || lower.includes('armor') || lower.includes('ward')) return '🛡️';
    if (lower.includes('lightning') || lower.includes('shock') || lower.includes('thunder')) return '⚡';
    if (lower.includes('poison') || lower.includes('acid') || lower.includes('venom')) return '☠️';
    return '✨';
};
