import { Agent, EquipmentSlot, ItemDefinition, ItemRarity } from '../types';

export type InventoryCategoryFilter = 'ALL' | 'GEAR' | 'CONSUMABLES' | 'LORE' | 'MATERIALS';

export type InventoryTileGroupId =
  | 'weapons'
  | 'armor'
  | 'accessories'
  | 'consumables'
  | 'lore'
  | 'materials';

export interface InventoryTileEntry {
  key: string;
  itemId: string;
  def: ItemDefinition;
  quantity: number;
  isEquipped: boolean;
  equippedSlot?: EquipmentSlot;
  groupId: InventoryTileGroupId;
}

export interface InventoryTileGroup {
  id: InventoryTileGroupId;
  label: string;
  items: InventoryTileEntry[];
}

export interface EquipmentComparisonRow {
  key: string;
  label: string;
  equippedDisplay: string;
  candidateDisplay: string;
  deltaDisplay: string;
  sentiment: 'better' | 'worse' | 'equal' | 'neutral';
}

export interface EquipmentComparisonResult {
  targetSlot: EquipmentSlot;
  slotLabel: string;
  equippedDef: ItemDefinition | null;
  candidateDef: ItemDefinition;
  isSameItem: boolean;
  replacesOffHandDueToTwoHanded: boolean;
  offHandDef: ItemDefinition | null;
  rows: EquipmentComparisonRow[];
  verdict: 'upgrade' | 'downgrade' | 'sidegrade' | 'empty_slot' | 'same';
}

const RARITY_RANK: Record<ItemRarity, number> = {
  legendary: 5,
  epic: 4,
  rare: 3,
  uncommon: 2,
  common: 1,
};

export const SLOT_LABELS: Record<EquipmentSlot, string> = {
  head: 'Head',
  body: 'Armor',
  mainHand: 'Main Hand',
  offHand: 'Off Hand',
  legs: 'Legs',
  amulet: 'Amulet',
  ring: 'Ring',
};

const GROUP_ORDER: Array<{ id: InventoryTileGroupId; label: string }> = [
  { id: 'weapons', label: 'Weapons' },
  { id: 'armor', label: 'Armor & Shields' },
  { id: 'accessories', label: 'Accessories' },
  { id: 'consumables', label: 'Consumables & Tonics' },
  { id: 'lore', label: 'Lore & Scrolls' },
  { id: 'materials', label: 'Materials & Relics' },
];

const STAT_DISPLAY_ORDER: Array<{ key: string; label: string }> = [
  { key: 'ac', label: 'AC' },
  { key: 'damage', label: 'Bonus DMG' },
  { key: 'maxHp', label: 'Max HP' },
  { key: 'hp', label: 'HP' },
  { key: 'maxMana', label: 'Max Mana' },
  { key: 'mana', label: 'Mana' },
  { key: 'maxStamina', label: 'Max Stamina' },
  { key: 'stamina', label: 'Stamina' },
  { key: 'str', label: 'STR' },
  { key: 'dex', label: 'DEX' },
  { key: 'con', label: 'CON' },
  { key: 'int', label: 'INT' },
  { key: 'wis', label: 'WIS' },
  { key: 'cha', label: 'CHA' },
];

export function isLoreItemDefinition(def?: ItemDefinition | null): boolean {
  if (!def) return false;
  return def.type === 'LORE' || Boolean(def.loreText) || Boolean(def.loreImage);
}

export function classifyItemGroup(def: ItemDefinition): InventoryTileGroupId {
  if (isLoreItemDefinition(def)) return 'lore';
  if (def.type === 'WEAPON') return 'weapons';
  if (def.type === 'ARMOR') return 'armor';
  if (def.type === 'ACCESSORY') return 'accessories';
  if (def.type === 'CONSUMABLE') return 'consumables';
  if (def.equipSlot) {
    if (def.equipSlot === 'mainHand') return 'weapons';
    if (def.equipSlot === 'amulet' || def.equipSlot === 'ring') return 'accessories';
    return 'armor';
  }
  return 'materials';
}

export function groupMatchesFilter(
  groupId: InventoryTileGroupId,
  filter: InventoryCategoryFilter
): boolean {
  if (filter === 'ALL') return true;
  if (filter === 'GEAR') {
    return groupId === 'weapons' || groupId === 'armor' || groupId === 'accessories';
  }
  if (filter === 'CONSUMABLES') return groupId === 'consumables';
  if (filter === 'LORE') return groupId === 'lore';
  if (filter === 'MATERIALS') return groupId === 'materials';
  return true;
}

/**
 * Parses a standard RPG dice string (e.g., "1d6", "2d8+4", "1d4-1") into its expected average value.
 */
export function parseDiceAverage(dice?: string): number {
  if (!dice) return 0;
  const cleaned = dice.replace(/\s+/g, '').toLowerCase();
  const match = cleaned.match(/^(\d+)d(\d+)([+-]\d+)?$/);
  if (match) {
    const count = parseInt(match[1], 10);
    const sides = parseInt(match[2], 10);
    const mod = match[3] ? parseInt(match[3], 10) : 0;
    return count * ((sides + 1) / 2) + mod;
  }
  const flat = Number(cleaned);
  return Number.isFinite(flat) ? flat : 0;
}

/**
 * Returns clean human-readable property lines for any item definition.
 */
export function formatItemStatLines(def: ItemDefinition): string[] {
  const lines: string[] = [];
  if (def.damageDice) {
    lines.push(
      `DMG ${def.damageDice}${def.damageType ? ` (${def.damageType})` : ''}${def.isTwoHanded ? ' · Two-Handed' : ''}`
    );
  }
  if (def.bonuses) {
    Object.entries(def.bonuses).forEach(([k, v]) => {
      if (typeof v === 'number' && v !== 0) {
        const label = STAT_DISPLAY_ORDER.find((s) => s.key === k)?.label || k.toUpperCase();
        lines.push(`${v > 0 ? '+' : ''}${v} ${label}`);
      }
    });
  }
  if (def.effect) {
    Object.entries(def.effect).forEach(([k, v]) => {
      if (typeof v === 'number' && v !== 0) {
        const label = STAT_DISPLAY_ORDER.find((s) => s.key === k)?.label || k.toUpperCase();
        lines.push(`Restores ${v > 0 ? '+' : ''}${v} ${label}`);
      }
    });
  }
  if (def.buff) {
    if (def.buff.attribute && typeof def.buff.amount === 'number') {
      lines.push(
        `Buff: ${def.buff.amount > 0 ? '+' : ''}${def.buff.amount} ${String(def.buff.attribute).toUpperCase()} (${def.buff.duration}t)`
      );
    } else if (def.buff.specialEffect) {
      lines.push(`Effect: ${def.buff.specialEffect} (${def.buff.duration}t)`);
    }
  }
  if (def.teachesSpellId) {
    lines.push('Teaches an arcane spell upon use');
  }
  return lines;
}

/**
 * Aggregates duplicate bag entries of the same itemId into clean stacks,
 * pairs them with equipped items, and organizes tiles into cohesive category groups.
 */
export function buildGroupedInventoryTiles(
  agent: Pick<Agent, 'equipment' | 'inventory'>,
  itemDefs: Record<string, ItemDefinition>,
  filter: InventoryCategoryFilter = 'ALL'
): InventoryTileGroup[] {
  const buckets: Record<InventoryTileGroupId, InventoryTileEntry[]> = {
    weapons: [],
    armor: [],
    accessories: [],
    consumables: [],
    lore: [],
    materials: [],
  };

  // 1. Add equipped items as dedicated equipped tiles
  const equipmentEntries = Object.entries(agent.equipment || {}) as Array<
    [EquipmentSlot, string | undefined]
  >;
  for (const [slot, itemId] of equipmentEntries) {
    if (!itemId) continue;
    const def = itemDefs[itemId];
    if (!def) continue;
    const groupId = classifyItemGroup(def);
    if (!groupMatchesFilter(groupId, filter)) continue;
    buckets[groupId].push({
      key: `equipped:${slot}:${itemId}`,
      itemId,
      def,
      quantity: 1,
      isEquipped: true,
      equippedSlot: slot,
      groupId,
    });
  }

  // 2. Group identical bag items together by itemId (sum quantities)
  const bagQuantities = new Map<string, number>();
  for (const invItem of agent.inventory || []) {
    if (!invItem || !invItem.itemId || invItem.quantity <= 0) continue;
    bagQuantities.set(invItem.itemId, (bagQuantities.get(invItem.itemId) || 0) + invItem.quantity);
  }

  for (const [itemId, totalQty] of bagQuantities.entries()) {
    const def = itemDefs[itemId];
    if (!def) continue;
    const groupId = classifyItemGroup(def);
    if (!groupMatchesFilter(groupId, filter)) continue;
    buckets[groupId].push({
      key: `bag:${itemId}`,
      itemId,
      def,
      quantity: totalQty,
      isEquipped: false,
      groupId,
    });
  }

  // 3. Sort each group: Equipped first, then Rarity desc, then Name asc
  const sortEntries = (entries: InventoryTileEntry[]) =>
    entries.sort((a, b) => {
      if (a.isEquipped !== b.isEquipped) return a.isEquipped ? -1 : 1;
      const rarityDiff = (RARITY_RANK[b.def.rarity] || 0) - (RARITY_RANK[a.def.rarity] || 0);
      if (rarityDiff !== 0) return rarityDiff;
      return a.def.name.localeCompare(b.def.name);
    });

  return GROUP_ORDER.map(({ id, label }) => ({
    id,
    label,
    items: sortEntries(buckets[id]),
  })).filter((g) => g.items.length > 0);
}

/**
 * Compares a candidate equippable item against the item currently equipped in its target slot.
 */
export function buildEquipmentComparison(
  candidateDef: ItemDefinition | null | undefined,
  agentEquipment: Partial<Record<EquipmentSlot, string>> | undefined,
  itemDefs: Record<string, ItemDefinition>
): EquipmentComparisonResult | null {
  if (!candidateDef || !candidateDef.equipSlot) return null;

  const targetSlot = candidateDef.equipSlot;
  const equippedId = agentEquipment?.[targetSlot];
  const equippedDef = equippedId ? itemDefs[equippedId] || null : null;
  const isSameItem = Boolean(equippedDef && equippedDef.id === candidateDef.id);

  const offHandId = agentEquipment?.offHand;
  const offHandDef = offHandId ? itemDefs[offHandId] || null : null;
  const replacesOffHandDueToTwoHanded = Boolean(
    targetSlot === 'mainHand' && candidateDef.isTwoHanded && offHandDef
  );

  const rows: EquipmentComparisonRow[] = [];
  let betterCount = 0;
  let worseCount = 0;

  // 1. Damage dice comparison
  if (candidateDef.damageDice || equippedDef?.damageDice) {
    const eqAvg = parseDiceAverage(equippedDef?.damageDice);
    const candAvg = parseDiceAverage(candidateDef.damageDice);
    const diff = Number((candAvg - eqAvg).toFixed(1));
    const sentiment: EquipmentComparisonRow['sentiment'] =
      diff > 0 ? 'better' : diff < 0 ? 'worse' : 'equal';
    if (sentiment === 'better') betterCount++;
    if (sentiment === 'worse') worseCount++;

    rows.push({
      key: 'damageDice',
      label: 'Damage',
      equippedDisplay: equippedDef?.damageDice || '—',
      candidateDisplay: candidateDef.damageDice || '—',
      deltaDisplay: diff === 0 ? '=' : `${diff > 0 ? '+' : ''}${diff} avg`,
      sentiment,
    });
  }

  // 2. Numeric stat bonuses comparison (also accounting for lost off-hand bonuses if swapping to 2H)
  const eqBonuses: Record<string, number> = {};
  if (equippedDef?.bonuses) {
    Object.entries(equippedDef.bonuses).forEach(([k, v]) => {
      if (typeof v === 'number') eqBonuses[k] = (eqBonuses[k] || 0) + v;
    });
  }
  if (replacesOffHandDueToTwoHanded && offHandDef?.bonuses) {
    Object.entries(offHandDef.bonuses).forEach(([k, v]) => {
      if (typeof v === 'number') eqBonuses[k] = (eqBonuses[k] || 0) + v;
    });
  }

  const candBonuses: Record<string, number> = {};
  if (candidateDef.bonuses) {
    Object.entries(candidateDef.bonuses).forEach(([k, v]) => {
      if (typeof v === 'number') candBonuses[k] = v;
    });
  }

  const statKeys = new Set<string>([...Object.keys(eqBonuses), ...Object.keys(candBonuses)]);
  const orderedKeys = [
    ...STAT_DISPLAY_ORDER.map((s) => s.key).filter((k) => statKeys.has(k)),
    ...Array.from(statKeys).filter((k) => !STAT_DISPLAY_ORDER.some((s) => s.key === k)),
  ];

  for (const key of orderedKeys) {
    const eqVal = eqBonuses[key] || 0;
    const candVal = candBonuses[key] || 0;
    if (eqVal === 0 && candVal === 0) continue;
    const diff = candVal - eqVal;
    const sentiment: EquipmentComparisonRow['sentiment'] =
      diff > 0 ? 'better' : diff < 0 ? 'worse' : 'equal';
    if (sentiment === 'better') betterCount++;
    if (sentiment === 'worse') worseCount++;

    const label = STAT_DISPLAY_ORDER.find((s) => s.key === key)?.label || key.toUpperCase();
    rows.push({
      key,
      label,
      equippedDisplay: eqVal === 0 ? '0' : `${eqVal > 0 ? '+' : ''}${eqVal}`,
      candidateDisplay: candVal === 0 ? '0' : `${candVal > 0 ? '+' : ''}${candVal}`,
      deltaDisplay: diff === 0 ? '=' : `${diff > 0 ? '+' : ''}${diff}`,
      sentiment,
    });
  }

  // 3. Value row (informational)
  const eqValue = equippedDef?.value || 0;
  const candValue = candidateDef.value || 0;
  const valDiff = candValue - eqValue;
  rows.push({
    key: 'value',
    label: 'Value',
    equippedDisplay: equippedDef ? `${eqValue}g` : '—',
    candidateDisplay: `${candValue}g`,
    deltaDisplay: valDiff === 0 ? '=' : `${valDiff > 0 ? '+' : ''}${valDiff}g`,
    sentiment: 'neutral',
  });

  let verdict: EquipmentComparisonResult['verdict'];
  if (isSameItem) {
    verdict = 'same';
  } else if (!equippedDef) {
    verdict = 'empty_slot';
  } else if (betterCount > 0 && worseCount === 0) {
    verdict = 'upgrade';
  } else if (worseCount > 0 && betterCount === 0) {
    verdict = 'downgrade';
  } else {
    verdict = 'sidegrade';
  }

  return {
    targetSlot,
    slotLabel: SLOT_LABELS[targetSlot] || targetSlot,
    equippedDef,
    candidateDef,
    isSameItem,
    replacesOffHandDueToTwoHanded,
    offHandDef,
    rows,
    verdict,
  };
}
