# Narrative Quests Module & Campaign Engine

This plan introduces a complete **Quests Module** to the RPG engine, enabling designers and players to experience multi-step narrative storylines launched directly from location card decks, played through a dedicated **Quest Theater**, tracked via a minimalist **Quest Journal**, and authored or managed inside the **Realm Editor**.

## User Review & Critical Decisions

> [!IMPORTANT]
> The following architectural and gameplay decisions incorporate your confirmed preferences from the clarification phase:

- **Confirmed Decision 1 — Dedicated Quest Theater**: Accepting a **Quest Starter Card** from the location deck opens a dedicated **Quest Theater** modal that plays through the ordered sequence of custom **Quest Cards** one after another, showing the featured NPC or Location for each step alongside step objectives and narrative choices.
- **Confirmed Decision 2 — Rich Step Mechanics & Branching**: Individual **Quest Cards** support 1 to 4 directional swipe/button options, attribute D20 skill checks, inline combat encounters, gold/XP/item rewards, and either sequential progression to the next step or branching to a specific step index.
- **Confirmed Decision 3 — Minimalist HUD Quest Journal**: A compact **Quests** button in the minimalist HUD allows players to inspect active quests, pause and resume the Quest Theater at any step, and review completed quest lore.

---

## 1. Overview & Core Concept

- **What It Does**:
  1. **Quest Starter Cards in the Location Deck**: Quests evaluate world, location, and player conditions (e.g., current location, minimum level, faction, stability/blight, or completion of a prerequisite quest). When conditions are met, the **Quest Starter Card** is shuffled into the location deck with two primary choices: **Accept Quest** (Swipe Right) and **Refuse / Later** (Swipe Left).
  2. **Sequential Quest Cards & Quest Theater**: Accepting a quest launches the **Quest Theater**, presenting the quest's authored sequence of independent **Quest Cards**. Each Quest Card displays its own custom title, narrative prose, step objective banner, and featured NPC or Location context (independent of the standard location deck cards), with 1 to 4 designer-defined options.
  3. **Built-in 10-Step Campaign ("The Farmer's Missing Wife")**: Pre-loaded with a complete 10-step narrative questline where the player helps Farmer Harlan at the Imperial Harveststead find his kidnapped wife Elspeth—following clues from a ransacked wagon to a hidden bandit camp, freeing prisoners, tracking a ruthless slave trader, infiltrating Lord Vane's corrupt estate, unlocking the cellar cages, and returning Elspeth safely home.
  4. **Quest Editor & Master Entity Registry Integration**: Adds a full **Quests** category to the **Realm Editor** and **Master Entity & Card Registry** so users can view, create, reorder, edit, and remove quests, starter cards, conditions, and multi-step quest cards.

- **Target Audience / Persona**: Tabletop RPG storytellers, dungeon masters, modders, and card-RPG players who want structured narrative campaigns layered on top of open-world deck exploration.
- **Key Value**: Transforms emergent location card swiping into authored, multi-chapter D&D-style adventures without cluttering the core card stage.

---

## 2. User Experience & Visual Design

### Key User Flows

1. **Encountering a Quest Starter Card**:
   - While exploring a location deck (such as *Imperial Harveststead* or *The Crossroads*), when a quest's trigger conditions are satisfied and the quest is not yet completed, its **Quest Starter Card** appears in the deck with a distinctive golden **Quest Available** header ribbon.
   - Swiping Right (**Accept Quest**) registers the quest as active and opens the **Quest Theater** at Step 1. Swiping Left (**Refuse**) dismisses the card for the current shuffle so the player can accept it later.
2. **Playing Through the Quest Theater**:
   - The **Quest Theater** renders a focused, atmospheric card stage displaying:
     - **Quest Progress Header**: Quest title, current step counter (`Step 3 of 10`), and a clear **Step Objective** callout.
     - **Context Banner**: Displays the NPC or Location the player is currently interacting with on this step.
     - **Interactive Quest Card**: Supports the same tactile swipe and button controls as regular cards, adapting dynamically whether the step has 1 option (e.g., *Continue down the trail*), 2 options, or up to 4 branching/skill-check choices.
     - **Pause & Resume**: Players can minimize the Quest Theater at any time (or automatically transition into combat when a step triggers a fight) and resume seamlessly from the HUD **Quest Journal**.
3. **Authoring & Managing Quests in the Realm Editor**:
   - In the **Realm Editor Dashboard** and **Master Entity Registry**, a new **Quests & Campaigns** section lists all existing quests with step counts and completion conditions.
   - Inside the **Quest Editor**, designers configure the **Quest Starter Card** (title, intro pitch, target location/NPC, entry conditions, completion rewards) and manage an ordered timeline of **Quest Step Cards** (adding, reordering, editing, or deleting steps and their options).

### Visual Identity & Theme

- **Aesthetic Direction**: Dark-fantasy tabletop chronicle matching the existing obsidian and burnished-gold card aesthetic, with warm parchment-amber accents (`#d4af37` / `amber-400`) to distinguish Quest Cards from standard encounters.
- **60-30-10 Color Discipline**:
  - *60% Dominant Canvas*: Deep stone-obsidian (`stone-950` / `#0c0a09`) with atmospheric location backdrop radial vignette.
  - *30% Structural Surfaces*: Charcoal card frames (`stone-900`) with hairline borders (`border-stone-800`).
  - *10% Focal Accent*: Burnished gold (`rpg-gold`) for quest progression pips, objective headers, and primary actions.
- **Typography & Hierarchy**:
  - Display serif (`Cinzel` / `font-serif`) for Quest Titles and Step Headers.
  - High-contrast readable body prose for narrative storytelling and objectives.
  - Tabular numerals (`tabular-nums font-mono`) for step counters (`Step 04 / 10`), D20 difficulty classes (`DC 12`), and reward tallies.
- **Interactive Feedback & Motion**:
  - Smooth compositor-only (`transform`, `opacity`) card transitions ($\le 200\text{ms}$) when advancing from one quest step card to the next.
  - Celebratory **Quest Completed** summary screen at the final step awarding XP, Gold, and any quest items before returning to the location deck.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1: Independent Quest Cards with Embedded NPC/Location Context**
  - *Chosen Approach*: Each Quest Step Card is self-contained inside the Quest definition, carrying its own title, description, objective, portrait/artwork, speaker/location label, and custom options, rather than mutating global NPCs or world events.
  - *Why*: Ensures quest narratives cannot break regular world encounters and gives quest designers total freedom to introduce story-specific characters (like *Farmer Harlan*, *Elspeth*, or *Lord Vane*) and 1-to-4 custom choices per step.
- **Decision 2: Seamless Integration with D20 Skill Checks & Combat**
  - *Chosen Approach*: Quest step options can trigger the existing `D20Roller` for attribute checks (with distinct success and failure step routing or stat effects) and launch `CombatModal` against a specified enemy template before advancing to the next quest step.
  - *Why*: Makes quest steps feel like genuine playable RPG encounters rather than static text slides.
- **Decision 3: Persistent Mod Storage & Live Sync**
  - *Chosen Approach*: Store custom and edited quests in `modService` alongside agents, events, and locations, with full support for adding, editing, and deleting built-in or custom quests.
  - *Why*: Preserves a unified single-source-of-truth architecture across the entire Realm Editor and Entity Manager.

---

## 4. Technical Architecture & Data Strategy

### Architecture & Component Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                        Mod & Quest Registry (modService)                    │
│  ┌─────────────────────────┐  ┌───────────────────────┐  ┌───────────────┐  │
│  │ Static Quest Data       │  │ Custom & Edited Mods  │  │ Player Quest  │  │
│  │ (10-Step Farmer Quest)  │  │ (localStorage)        │  │ State & Flags │  │
│  └────────────┬────────────┘  └───────────┬───────────┘  └───────┬───────┘  │
└───────────────┼───────────────────────────┼──────────────────────┼──────────┘
                └───────────────────────────┼──────────────────────┘
                                            ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                        GameContext & Quest Engine                           │
│  • Evaluates Quest Starter conditions (Location, NPC, Power, Prereq Quest)  │
│  • Injects eligible Quest Starter Cards into Location Deck                  │
│  • Manages Active Quest Step index, Skill Check routing & Combat resume     │
└───────────────┬───────────────────────────┬──────────────────────┬──────────┘
                │                           │                      │
                ▼                           ▼                      ▼
┌───────────────────────────┐ ┌─────────────────────────┐ ┌───────────────────┐
│   Gameplay Card Stage     │ │  Quest Theater & HUD    │ │   Realm Editor    │
│ ┌───────────────────────┐ │ │ ┌─────────────────────┐ │ │ ┌───────────────┐ │
│ │ LocationExplorer      │ │ │ │ QuestTheaterModal   │ │ │ │ QuestEditor   │ │
│ │ • Draws Quest Starter │ │ │ │ • Step 1..N Cards   │ │ │ │ • Starter Cfg │ │
│ │ • Accept / Refuse     │ │ │ │ • NPC/Loc Context   │ │ │ │ • Step List   │ │
│ └───────────────────────┘ │ │ │ • 1-4 Swipe Options │ │ │ │ • Option Edit │ │
│                           │ │ └─────────────────────┘ │ │ └───────────────┘ │
│                           │ │ ┌─────────────────────┐ │ │ ┌───────────────┐ │
│                           │ │ │ QuestJournalModal   │ │ │ │ EntityManager │ │
│                           │ │ │ • Active & Done     │ │ │ │ • Quests Tab  │ │
│                           │ │ └─────────────────────┘ │ │ └───────────────┘ │
└───────────────────────────┘ └─────────────────────────┘ └───────────────────┘
```

### Data Model & State

- **`QuestCondition`**: Evaluates whether a Quest Starter Card can appear:
  - `LOCATION_ID` (must be at a specific map node, or any location)
  - `COMPLETED_QUEST_ID` (requires a previous quest to be completed)
  - `MIN_LEVEL` / `MIN_POWER`
  - `MIN_LOCATION_STABILITY` / `MAX_LOCATION_BLIGHT`
  - `HAS_ITEM` / `HAS_FACTION`
- **`QuestStarterCard`**:
  - `title`, `description`, `npcName`, `locationId`, `icon`, `acceptLabel` (default *"Accept Quest"*), `refuseLabel` (default *"Refuse"*)
- **`QuestStepOption`**:
  - `id`, `label`, `nextStepIndex` (optional override; defaults to `currentStep + 1` or `'COMPLETE'`), `isCheck`, `checkAttribute`, `difficultyClass`, `failureNextStepIndex`, `combatEnemyId`, `effects` (HP, gold, XP, item reward), `resultLog`
- **`QuestStepCard`**:
  - `id`, `stepNumber`, `title`, `objective`, `description`, `interactionType` (`'NPC' | 'LOCATION'`), `targetName` (the NPC or Location featured on the card), `icon`, `options: QuestStepOption[]`
- **`QuestDefinition`**:
  - `id`, `title`, `summary`, `conditions: QuestCondition[]`, `starterCard: QuestStarterCard`, `steps: QuestStepCard[]`, `rewards: { gold: number; xp: number; itemIds?: string[] }`
- **`PlayerQuestProgress`**:
  - Tracked on the game state (`activeQuests: Record<string, { currentStepIndex: number }>`, `completedQuestIds: string[]`, and `activeQuestTheaterId: string | null`).

### The 10-Step Example Campaign: *"The Farmer's Missing Wife"*

1. **Quest Starter Card (Imperial Harveststead / Crossroads)**: *Farmer Harlan's Plea* — Desperate farmer begs for help after raiders abducted his wife Elspeth at dawn (**Accept Quest** / **Refuse**).
2. **Step 1 — The Ransacked Wagon** (*Location: Old Mill Road*): Inspect the overturned grain cart for tracks and Elspeth's torn shawl.
3. **Step 2 — Smoke in the Pines** (*Location: Whispering Woods Edge*): Follow the wheel ruts and scout the outer perimeter of the bandit encampment.
4. **Step 3 — The Bandit Palisade** (*NPC: Iron-Tooth Brigand*): Confront or ambush the camp sentries guarding the cages.
5. **Step 4 — The Camp Prisoners** (*NPC: Captured Wayfarer*): Free theremaining prisoners in the cages and learn that Elspeth was sold an hour ago to a slaver named Varka.
6. **Step 5 — The Slaver's Trail** (*Location: Crossroads Mudflats*): Track Varka's heavy iron wagon across the river ford before nightfall.
7. **Step 6 — Varka the Flesh-Peddler** (*NPC: Varka the Slaver*): Corner the slave trader on the high road and force him to reveal who bought Elspeth.
8. **Step 7 — Gates of the Estate** (*Location: Lord Vane's Manor*): Infiltrate the corrupt nobleman's walled estate through the guardhouse or ivy-covered battlements.
9. **Step 8 — The Cellar Wardens** (*NPC: Manor Warden*): Overcome the estate dungeon keeper and seize the iron cellar key.
10. **Step 9 — Breaking the Chains** (*NPC: Elspeth*): Unlock the cellar cell, free Elspeth from her chains, and escort her out of the manor grounds.
11. **Step 10 — A Tearful Reunion** (*NPC: Farmer Harlan*): Return Elspeth safely to Farmer Harlan at the homestead and claim your reward.
