# Dungeon Agent — Architecture & Engine Documentation

**Dungeon Agent** is a mobile-first, turn-based tactical RPG and multi-agent world simulator built with React 19, TypeScript, Tailwind CSS, and Framer Motion. Every entity in the game—including the player, NPCs, merchants, monsters, and even cities—is modeled under a unified `Agent` architecture that interacts across a node-based graph world.

---

## 1. High-Level Architecture

The application is structured into five distinct layers:

1. **Static Data Layer (`/static/*`)**: Declarative definitions for items, agents, mobs/spawn tables, spells, physical abilities, alchemy recipes, narrative events, actions, and world graph nodes.
2. **Domain Services Layer (`/services/*`)**: Stateless singleton classes encapsulating core RPG mechanics (combat, economy, Q-learning AI, Monte Carlo battle simulation, alchemy, spells/buffs, spawning, pathfinding, and persistence).
3. **State & Hook Layer (`/context/*`)**: A centralized `GameContext` split into four specialized domain hooks:
   - `useTurnLogic`: World simulation ticks, autonomous NPC turns, mob spawns, and node travel.
   - `useCombatLogic`: Initiative queues, turn loops, player/AI action resolution, VFX synchronization, and loot distribution.
   - `useInventoryLogic`: Equipment paper-doll management, derived stat recalculation, item consumption, spellcasting, and alchemy brewing.
   - `useInteractionLogic`: Event modal triggers, condition evaluation, D20 skill checks, and multi-party siege battles.
4. **Presentation & UI Layer (`/components/*`)**: Mobile-first RPG interface with card-swipe/button/hunter controls, synchronized CSS/SVG visual effects (`VFXLayer`), procedural audio (`audioService`), and haptic feedback (`hapticService`).
5. **In-Game Tooling (`/components/editor/*` & `/components/simulation/*`)**:
   - **Realm Editor**: 8 visual editors for creating/modifying Agents, Items, Spells, Abilities, World Nodes, Spawn Tables, Actions, and Events.
   - **Simulation Dashboard**: High-speed headless combat arena for training Reinforcement Learning (`QTable`) models.

---

## 2. Core Data Model (`/types.ts`)

### 2.1 Unified `Agent` Entity
All actors (`PLAYER`, `NPC`, `MONSTER`, `CITY`) share the `Agent` interface:
- **Roles (`AgentRole`)**: `'HERO' | 'MERCHANT' | 'GUARD' | 'VILLAGER' | 'LEADER' | 'BOSS' | 'BLIGHT' | 'ALCHEMIST' | 'FARM' | 'MINE' | 'TEMPLE' | 'TOWER'`
- **Attributes (`Attributes`)**: D&D-inspired `str`, `dex`, `con`, `int`, `wis`, `cha`.
- **Derived & Resource Stats (`CharacterStats`)**:
  - `hp` / `maxHp`: Health points (`10 + Level * 2 + CON * 2 + Gear`, scaled by `1.5x` for Bosses/Cities).
  - `mana` / `maxMana`: Arcane resource (`20 + Level * 2 + INT * 3 + Gear`, `3x` multiplier for non-player casters).
  - `stamina` / `maxStamina`: Physical exertion resource (`floor(STR * 0.5) + Gear`). Regenerates at the start of each combat turn proportional to remaining HP percentage: `floor(maxStamina * 0.5 * (hp / maxHp))`.
  - `concentration` / `maxConcentration`: Action Points (AP) per turn (`1 + floor(WIS / 5)`). Every combat action (attack, spell, ability, item use, or mid-combat gear swap) costs `1` Concentration.
  - `ac`: Armor Class (`10 + floor((DEX - 10) / 2) + Armor Bonuses`).
- **Combat Loadout**: `inventory` (`InventoryItem[]`), `equipment` (7-slot paper doll: `head`, `amulet`, `mainHand`, `body`, `offHand`, `ring`, `legs`), `knownSpells`, `knownAbilities`, `activeBuffs`, `resistances`, and `weaknesses`.

### 2.2 Graph-Based World (`WorldNode`)
The world map is an undirected graph of `WorldNode` locations (`CITY`, `VILLAGE`, `LANDMARK`, `DUNGEON`):
- **Topology**: Positioned at `(x, y)` coordinates and linked via `neighbors: string[]`.
- **Dynamic Metrics**:
  - `stability` (`0–100`): Lower stability increases item prices (risk premium) and raises monster spawn rates.
  - `blightLevel` (`0–100`): Increases the spawn probability of `BLIGHT`-role monsters.
  - `isUnderSiege`: Triggers siege events where the player can side with the defending city/leader or attacking warlord.
- **Economic Profile**: `resources` (raw materials generated each turn), `producedItemTypes` (manufactured goods), and `consumedItemTypes` (local demand sinks).

---

## 3. World Simulation & Living Economy

Whenever the player passes a turn (`handlePassTurn`) or travels between adjacent nodes (`handleTravel`), `useTurnLogic` advances the world by one tick:

1. **City Economy Tick (`economyService.processCityTurn`)**:
   - **Resource Extraction**: Cities generate `5–14` units of each item listed in their node's `resources`.
   - **Consumption Sink**: Cities consume `10%` of items matching `consumedItemTypes` (30% chance per turn for consumables, 5% for other types) and decay excess cheap items (`value < 10`, `quantity > 50`).
   - **Manufacturing & Rare Arrivals**: If a city holds `> 20` raw `RESOURCE` items, it consumes `10` units to craft a non-legendary item matching `producedItemTypes`. Cities also have a `15%` chance each turn to spawn an `uncommon` or `rare` item.

2. **Autonomous Merchant & Alchemist AI (`economyService.processMerchantTurn`)**:
   - **Dynamic Pricing Formula**:
     $$\text{Price} = \lceil \text{BaseValue} \times \left(1 + \frac{100 - \text{Stability}}{200} + \text{DemandBonus}\right) \times \frac{150}{\text{LocalSupply} + 50} \rceil$$
     Producers add a `+500` supply buffer (driving prices down), while consumers add `+0.5` to the multiplier and reduce effective supply by `20` (driving prices up).
   - **Merchant Arbitrage**: At `CITY` nodes, merchants sell items when local prices exceed `1.15x` base value (or when the city consumes that item type) and buy items priced below `0.9x` base value. They then use **Breadth-First Search (BFS)** (`getNextStepTowards`) to pathfind toward cities that consume their highest-value inventory stack.
   - **Alchemist Cycle**: `ALCHEMIST` NPCs roam resource-rich nature nodes to gather herbs, brew potions via `RECIPES` while keeping a reserve threshold of 3 ingredients, travel to cities once they hold `> 15` potions, and return to the wilds when stock drops below `5`.

3. **Dynamic Monster Spawning (`spawnService.processSpawns`)**:
   - Evaluates `MOB_SPAWN_TABLE[node.id]` every turn.
   - Enforces **permadeath/uniqueness** for `BOSS`, `NPC`, `LEADER`, `HERO`, and `MERCHANT` roles (never spawns duplicates if an instance exists dead or alive).
   - **Spawn Probability**:
     $$\text{Chance} = 30 - (\text{Level} \times 2.0) + (100 - \text{Stability}) \times 0.25 + (\text{isBlight} ? \text{BlightLevel} \times 0.5 : 0)$$

---

## 4. Tactical Combat System (`combatService.ts` & `useCombatLogic.ts`)

1. **Initiative & Turn Queue**:
   - At combat start, all participants roll initiative: `1d4 + floor((DEX - 10) / 2) + (DEX * 0.01)` (tie-breaker).
   - Combatants are sorted into `combatState.turnQueue`.

2. **Start-of-Turn Phase**:
   - `spellService.processTurnBuffs` ticks active DoTs/HoTs and intrinsic status effects (`burn`: 3 fire dmg, `poison`: 2 poison dmg, `bleed`: 2 physical dmg, `regen`: +3 HP) and decrements `remainingTurns`, reverting stat modifiers when buffs expire.
   - `statService.startTurn` resets `concentration` to `maxConcentration` and regenerates `stamina`.
   - If the active combatant has the `stun` status effect, their `concentration` is set to `0` and their turn is skipped.

3. **Action Validation & Weapon Tag Requirements**:
   - Abilities can specify `reqTags` (e.g., `['sword']`, `['shield']`, or `['none']` for unarmed) and `reqSlot`. `checkRequirement` disables abilities if the equipped item in that slot lacks the required tag.
   - Two-handed weapons (`isTwoHanded: true`) automatically block the `offHand` slot via `statService.isSlotBlocked`.

4. **Hit & Damage Resolution (`resolveAction`)**:
   - **Attack Roll**: `1d20 + AttributeMod (INT for spells, STR for physical) + floor(Level / 4) + 2`.
   - **Status Penalties**: `blind` applies `-5` to hit; `invisible` on the target imposes a `50%` miss chance.
   - **Natural 1 / Natural 20**: Roll of `1` always misses; roll of `20` always hits and doubles total damage.
   - **Weapon Damage Scaling**: Abilities with `weaponDamageMult` combine base ability dice with the equipped weapon's `damageDice`.
   - **Resistances & Weaknesses**: Target resistances halve damage (`floor(dmg / 2)`); weaknesses double damage (`dmg * 2`).

---

## 5. Reinforcement Learning & Simulation (`qLearningCombatService.ts` & `simulationService.ts`)

Dungeon Agent includes an experimental Q-Learning + Monte Carlo combat AI (toggled via `useRLCombat` in Settings and trained in the **Simulation Dashboard**):

- **Compact State Encoding (`encodeState`)**:
   Encodes the active agent, sorted living allies, and sorted living enemies into a deterministic key:
  `Role:H{ceil(hp/10)}M{ceil(mana/10)}St{floor(stamina)}_S{str}D{dex}C{con}I{int}W{wis}Ch{cha}A{ac}`
- **Action Selection (Boltzmann / Softmax Exploration)**:
  Filters affordable, non-disabled combat actions and samples an action using Softmax probabilities with temperature $\tau = 0.2$:
  $$P(a_i) = \frac{\exp((Q(s, a_i) - \max_a Q(s, a)) / \tau)}{\sum_j \exp((Q(s, a_j) - \max_a Q(s, a)) / \tau)}$$
- **Two Learning Modes**:
  1. **Live TD(0) Q-Learning (`learn`)**: During live gameplay with `useRLCombat` enabled, updates $Q(s, a)$ immediately after each AI turn based on damage dealt (`+2.0 * dmg`), damage taken (`-1.0 * dmg`), enemy kills (`+50`), and self-death (`-100`), with $\alpha = 0.15, \gamma = 0.90$.
  2. **Batch Monte Carlo Training (`finishEpisode` in `simulationService`)**: Runs up to `N` headless battles (`40`-turn cap per battle) yielding every 5 epochs to keep the UI responsive. At the end of each battle, propagates terminal rewards (`+1.0` for winners, `-1.0` for dead losers, `-0.2` for surviving losers) backward through each agent's state-action trajectory:
     $$Q(s_t, a_t) \leftarrow \text{clamp}\left(Q(s_t, a_t) + \alpha (\gamma^{T-t} R - Q(s_t, a_t)), -200, 200\right)$$
  - Persists to `localStorage` (`dungeon_agent_rl_qtable_mc_v9`) and supports merging pre-trained `/assets/rl/brain.json` models.

---

## 6. Narrative Events, Action Engine & Alchemy

- **Priority Event Matcher (`eventService.ts`)**:
  When interacting with an agent or arriving at a location (in `auto` event mode), `EventService` filters `EVENT_DEFINITIONS` against 12 condition types (`AGENT_TYPE`, `AGENT_ROLE`, `HAS_FACTION`, `MIN_POWER`, `MAX_POWER`, `MIN_LOCATION_BLIGHT`, `MAX_LOCATION_BLIGHT`, `MIN_LOCATION_STABILITY`, `MAX_LOCATION_STABILITY`, `HAS_ITEM`, `HAS_QUEST`, `IS_UNDER_SIEGE`) and selects the highest-priority match.
- **Generic Action Executor (`actionService.ts`)**:
  Evaluates gold/item requirements, performs optional D20 attribute checks against a `difficultyClass` (DC), applies deep-path mutations (`ADD`, `SUB`, `SET`, `PUSH`, `REMOVE`) on `PLAYER`, `TARGET`, or `WORLD`, and fires UI system triggers (`COMBAT`, `SIEGE`, `DEFEND`, `TRADE`, `ALCHEMY`, `MAP`, `CLOSE`).
- **Alchemy System (`alchemyService.ts`)**:
  Matches order-independent ingredient combinations against `RECIPES`:
  - **Known Recipe (`recipe_<resultId>` in inventory)**: `100%` brewing success.
  - **Unlearned Recipe (Experimentation)**: Wisdom check with success chance $\text{clamp}(30 + (\text{WIS} - 10) \times 5, 5\%, 95\%)$. Failure produces `sludge`.
  - **Invalid Combination**: Explodes for `1d4` damage and produces `sludge`.
