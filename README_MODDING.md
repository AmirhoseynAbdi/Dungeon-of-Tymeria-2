# 🏰 Dungeon Agent: Master Modding Guide

Welcome to the **Dungeon Agent** engine. This isn't just a game; it's a dynamic world simulation where every agent has autonomy. This guide covers how to extend the realm using the built-in **Realm Editor** and raw data manipulation.

---

## 🚀 The Three Pillars of the Engine

### 1. The Living Economy (Agent Autonomy)
The world is driven by `Agent` entities with `MERCHANT` or `CITY` roles.
*   **Production**: Cities produce resources based on their `resources` array in `worldData.ts`.
*   **Consumption**: Cities "eat" items defined in `consumedItemTypes`, creating demand.
*   **Trade Logic**: Merchant agents use a BFS pathfinding algorithm to move toward locations where their inventory is most valuable.

### 2. Tactical Combat 2.0
Combat is turn-based and driven by **Concentration (AP)**.
*   **Initiative**: Calculated as `1d4 + DEX Modifier`.
*   **Requirements**: Abilities can have `reqTags` (e.g., `['shield']`). The engine automatically disables actions if the player doesn't have the correct gear equipped in the `reqSlot`.
*   **VFX Engine**: We use a synchronized `VFXLayer` that maps `VFXType` to specific CSS/SVG animations and haptic patterns.

### 3. Reinforcement Learning (The Brain)
The AI uses **Q-Learning (Monte Carlo)** to determine actions.
*   **State Encoding**: The engine compresses the battlefield state (HP/Mana/Stamina/Attributes of all parties) into a unique string key.
*   **Training**: Use the **Simulation Dashboard** in the Main Menu to run high-speed battles. This trains the `brain.json`, which dictates how monsters behave in the main game.

---

## 🛠️ Modding with the Editor

Access the **Editor Dashboard** from the Main Menu.

### 🧪 Alchemy Lab
The alchemy system uses a 3x3 grid. Recipes are defined in `static/recipeData.ts`.
*   **Experimentation**: If a player tries a combination they don't have a "Recipe Item" for, the engine runs a **Wisdom (WIS)** check to see if they successfully discover it or create `Alchemical Sludge`.

### 🗺️ Cartographer (World Editor)
*   **Drag & Drop**: Nodes can be positioned visually.
*   **Connections**: Use the **Link Mode** to tap two nodes and create a bidirectional road.
*   **Stability**: Lower stability in a node increases frontier hazard and monster encounter pressure.

### ⚔️ Item Forge & Spell Scribing
*   **Visual Icons**: Items use filenames (PNG). Spells/Skills use **Emojis** for high-fidelity, resolution-independent color icons.
*   **Paper Doll**: When editing Gear, use the visual doll to assign `equipSlot`. The engine handles 2-handed weapon logic (blocking the off-hand) automatically.

---

## 📂 Content Directory

*   `static/itemData.ts`: Weapon/Armor stats and item values.
*   `static/agentData.ts`: Base stats for every NPC and Monster.
*   `static/eventData.ts`: The "Narrative" logic—conditions and choices.
*   `static/worldData.ts`: Map coordinates and faction control.
*   `static/abilityData.ts`: Physical combat techniques.
*   `static/spellData.ts`: Magical arcane arts.
*   `static/mobData.ts`: Spawning tables.

---

## ⚖️ Balancing Guidelines
*   **Attributes**: 10 is average human. 20 is legendary.
*   **AC (Armor Class)**: Formula is `10 + DEX Mod + Armor`. Most players sit between 12 and 18.
*   **Concentration**: Most agents have 1 or 2. 3+ is for high-level "Boss" speed.

Happy Scribing, Dungeon Master.