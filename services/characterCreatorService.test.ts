import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  adjustAttributeAllocation,
  applyOriginWorldImpacts,
  BONUS_ATTRIBUTE_POINTS,
  buildCustomPlayerAgent,
  createDefaultCharacterDraft,
  getRemainingAttributePoints,
  getTotalAttributes,
  MAX_ATTRIBUTE,
  validateCharacterDraft,
} from './characterCreatorService';
import { INITIAL_AGENTS } from '../static/agentData';

describe('characterCreatorService', () => {
  it('enforces point-buy budget and attribute bounds cleanly', () => {
    let draft = createDefaultCharacterDraft('vanguard'); // STR 16 + wayfarer 0 = 16
    assert.equal(getRemainingAttributePoints(draft), BONUS_ATTRIBUTE_POINTS);

    // Can increment STR up to MAX_ATTRIBUTE (18), then blocks further increments
    draft = adjustAttributeAllocation(draft, 'str', 1);
    draft = adjustAttributeAllocation(draft, 'str', 1);
    draft = adjustAttributeAllocation(draft, 'str', 1); // capped at 18
    assert.equal(getTotalAttributes(draft).str, MAX_ATTRIBUTE);
    assert.equal(getRemainingAttributePoints(draft), BONUS_ATTRIBUTE_POINTS - 2);

    // Cannot decrement below 0 allocated
    const unchanged = adjustAttributeAllocation(draft, 'dex', -1);
    assert.equal(unchanged.bonusAllocation.dex, 0);

    // Spend remaining 6 points on CON/WIS
    for (let i = 0; i < 6; i++) {
      draft = adjustAttributeAllocation(draft, i < 3 ? 'con' : 'wis', 1);
    }
    assert.equal(getRemainingAttributePoints(draft), 0);

    // Further increments are ignored when budget is 0
    const blocked = adjustAttributeAllocation(draft, 'cha', 1);
    assert.equal(blocked.bonusAllocation.cha, 0);
  });

  it('validates hero name length and allowed characters', () => {
    const base = createDefaultCharacterDraft('spellblade');
    assert.equal(validateCharacterDraft({ ...base, name: 'A' }).ok, false);
    assert.equal(validateCharacterDraft({ ...base, name: 'A'.repeat(30) }).ok, false);
    assert.equal(validateCharacterDraft({ ...base, name: 'Kaelen<script>' }).ok, false);
    assert.equal(validateCharacterDraft({ ...base, name: "Ser Kaelen O'Connor" }).ok, true);
  });

  it('builds a full playable custom hero agent with derived vitals, class gear, spells, and origin bonuses', () => {
    let draft = createDefaultCharacterDraft('scholar');
    draft = {
      ...draft,
      name: 'Aurelius',
      originId: 'arcane',
      portraitId: 'hero_mage.png',
    };
    draft = adjustAttributeAllocation(draft, 'int', 1);
    draft = adjustAttributeAllocation(draft, 'con', 1);
    draft = adjustAttributeAllocation(draft, 'con', 1);

    const hero = buildCustomPlayerAgent(draft);
    assert.equal(hero.name, 'Aurelius');
    assert.equal(hero.stats.name, 'Aurelius');
    assert.equal(hero.stats.class, 'Arcane Scholar');
    assert.equal(hero.icon, 'hero_mage.png');
    // Scholar base INT 16 + Arcane origin +1 + 1 allocated = 18
    assert.equal(hero.stats.int, 18);
    assert.equal(hero.stats.hp, hero.stats.maxHp);
    assert.equal(hero.stats.mana, hero.stats.maxMana);
    assert.ok(hero.knownSpells.some((s) => s.id === 'mage_armor'));
    assert.ok(hero.inventory.some((i) => i.itemId === 'weathered_notebook'));
    // Scholar 4 minor mana potions + Arcane origin 2 minor mana potions = 6
    const manaPots = hero.inventory.find((i) => i.itemId === 'potion_mana_minor');
    assert.equal(manaPots?.quantity, 6);
    assert.equal(hero.variables?.origin, 'Arcane Initiate');
  });

  it('applies starting origin world impacts to faction standings and NPC relations', () => {
    const draft = {
      ...createDefaultCharacterDraft('spellblade'),
      originId: 'wayfarer' as const,
    };
    const baseAgents = { ...INITIAL_AGENTS };
    const beforeRel = baseAgents['npc_merchant_eldric'].variables?.relation || 0;
    const { agents, factionStandings } = applyOriginWorldImpacts(draft, baseAgents, {
      MERCHANTS: 10,
      KINGDOM: 20,
    });
    assert.equal(factionStandings.MERCHANTS, 18);
    assert.equal(agents['npc_merchant_eldric'].variables?.relation, beforeRel + 8);
  });
});
