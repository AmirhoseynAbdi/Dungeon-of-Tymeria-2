
import React, { useState, useEffect } from 'react';
import { ItemDefinition, ItemType, ItemRarity, EquipmentSlot, DamageType, Attribute } from '../../types';
import { StatStepper } from './shared/StatStepper';
import { SlotPaperDoll } from './shared/SlotPaperDoll';
import { Upload, Save, ArrowLeft, Shield, Swords, Sparkles, Dices, Ban } from 'lucide-react';

interface ItemEditorProps {
  onBack: () => void;
}

const ITEM_TYPES: ItemType[] = ['WEAPON', 'ARMOR', 'ACCESSORY', 'CONSUMABLE', 'RESOURCE', 'QUEST', 'LUXURY'];
const RARITIES: ItemRarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
const DAMAGE_TYPES: DamageType[] = ['slashing', 'piercing', 'bludgeoning', 'fire', 'ice', 'lightning', 'poison', 'force', 'radiant', 'necrotic'];
const ATTRIBUTES: Attribute[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
const DIE_TYPES = ['d4', 'd6', 'd8', 'd10', 'd12', 'd20'];

export const ItemEditor: React.FC<ItemEditorProps> = ({ onBack }) => {
  const [item, setItem] = useState<ItemDefinition>({
    id: '',
    name: '',
    type: 'RESOURCE',
    description: '',
    stackable: true,
    value: 10,
    icon: 'default_item.png',
    rarity: 'common',
    bonuses: {},
    effect: {},
    buff: { duration: 3 }
  });

  // Local state for complex inputs
  const [diceCount, setDiceCount] = useState(1);
  const [diceFace, setDiceFace] = useState('d6');
  const [diceMod, setDiceMod] = useState(0);

  const [previewImage, setPreviewImage] = useState<string | null>(null);

  // Parse existing dice string when loading an item
  useEffect(() => {
    if (item.damageDice) {
        const parts = item.damageDice.split('d');
        if (parts.length === 2) {
            setDiceCount(parseInt(parts[0]) || 1);
            const rest = parts[1].split('+');
            setDiceFace('d' + parseInt(rest[0]));
            if (rest.length > 1) setDiceMod(parseInt(rest[1]) || 0);
        }
    }
  }, []);

  // Update item dice string when components change
  useEffect(() => {
      if (item.type === 'WEAPON') {
          const modStr = diceMod > 0 ? `+${diceMod}` : '';
          const diceStr = `${diceCount}${diceFace}${modStr}`;
          if (item.damageDice !== diceStr) {
              setItem(prev => ({ ...prev, damageDice: diceStr }));
          }
      }
  }, [diceCount, diceFace, diceMod, item.type]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = reader.result as string;
        setPreviewImage(result);
        setItem(prev => ({ ...prev, icon: result }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSave = () => {
    if (!item.id || !item.name) {
      alert("ID and Name are required.");
      return;
    }

    const cleanItem = { ...item };
    if (Object.keys(cleanItem.bonuses || {}).length === 0) delete cleanItem.bonuses;
    if (Object.keys(cleanItem.effect || {}).length === 0) delete cleanItem.effect;
    
    // Clean up empty buff
    if (!cleanItem.buff?.attribute && !cleanItem.buff?.specialEffect) delete cleanItem.buff;
    
    // Ensure stackable logic
    if (['WEAPON', 'ARMOR', 'ACCESSORY'].includes(cleanItem.type)) cleanItem.stackable = false;

    try {
      const existingData = localStorage.getItem('dungeon_mods');
      const mods = existingData ? JSON.parse(existingData) : { agents: [], items: [] };
      if (!mods.items) mods.items = [];

      const idx = mods.items.findIndex((i: ItemDefinition) => i.id === cleanItem.id);
      if (idx >= 0) {
        mods.items[idx] = cleanItem;
      } else {
        mods.items.push(cleanItem);
      }

      localStorage.setItem('dungeon_mods', JSON.stringify(mods));
      alert(`Item "${cleanItem.name}" saved!`);
      onBack();
    } catch (e) {
      console.error(e);
      alert("Failed to save.");
    }
  };

  const updateBonus = (stat: string, val: number) => {
    const newBonuses = { ...item.bonuses };
    if (val === 0) {
        // @ts-ignore
        delete newBonuses[stat];
    } else {
        // @ts-ignore
        newBonuses[stat] = val;
    }
    setItem({ ...item, bonuses: newBonuses });
  };

  const isGear = ['WEAPON', 'ARMOR', 'ACCESSORY'].includes(item.type);
  const isWeapon = item.type === 'WEAPON';
  const isConsumable = item.type === 'CONSUMABLE';

  return (
    <div className="flex flex-col h-full bg-stone-900 text-stone-200 overflow-hidden">
      {/* Header */}
      <div className="p-4 border-b border-stone-700 bg-stone-800 flex justify-between items-center shadow-md z-10">
        <button onClick={onBack} className="flex items-center gap-2 text-stone-400 hover:text-white transition-colors">
          <ArrowLeft size={18} /> Back
        </button>
        <h2 className="text-lg font-serif font-bold text-rpg-gold tracking-widest uppercase">Item Forge</h2>
        <button 
          onClick={handleSave}
          className="bg-blue-700 hover:bg-blue-600 text-white px-4 py-2 rounded flex items-center gap-2 font-bold text-xs uppercase tracking-wider shadow-lg transition-all"
        >
          <Save size={16} /> Save Item
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-8">
        
        {/* SECTION 1: BASICS */}
        <div className="grid grid-cols-1 md:grid-cols-[150px_1fr] gap-6">
           {/* Icon */}
           <div className="flex flex-col gap-2">
            <label className="text-xs font-bold text-stone-500 uppercase">Icon</label>
            <div className="relative w-36 h-36 bg-stone-950 border-2 border-dashed border-stone-700 rounded-xl flex flex-col items-center justify-center overflow-hidden hover:border-rpg-gold transition-colors group cursor-pointer">
              {previewImage ? (
                <img src={previewImage} className="w-full h-full object-cover" alt="Preview" />
              ) : (
                <div className="text-stone-600 group-hover:text-rpg-gold flex flex-col items-center">
                  <Upload size={24} className="mb-1" />
                  <span className="text-[10px] uppercase font-bold">Upload</span>
                </div>
              )}
              <input type="file" accept="image/*" onChange={handleImageUpload} className="absolute inset-0 opacity-0 cursor-pointer" />
            </div>
          </div>

          {/* Fields */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 content-start">
             <div className="col-span-2">
                <label className="block text-xs font-bold text-stone-500 uppercase mb-1">ID</label>
                <input type="text" value={item.id} onChange={e => setItem({...item, id: e.target.value})} className="w-full bg-stone-950 border border-stone-700 rounded p-2 text-sm font-mono" placeholder="item_rusty_sword" />
             </div>
             <div className="col-span-2">
                <label className="block text-xs font-bold text-stone-500 uppercase mb-1">Name</label>
                <input type="text" value={item.name} onChange={e => setItem({...item, name: e.target.value})} className="w-full bg-stone-950 border border-stone-700 rounded p-2 text-sm font-bold text-white" placeholder="Rusty Sword" />
             </div>
             
             <div>
                <label className="block text-xs font-bold text-stone-500 uppercase mb-1">Type</label>
                <select 
                    value={item.type} 
                    onChange={e => {
                        const newType = e.target.value as ItemType;
                        setItem({
                            ...item, 
                            type: newType,
                            // Reset slot if invalid for new type
                            equipSlot: undefined 
                        })
                    }} 
                    className="w-full bg-stone-950 border border-stone-700 rounded p-2 text-sm text-stone-300"
                >
                   {ITEM_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
             </div>
             <div>
                <label className="block text-xs font-bold text-stone-500 uppercase mb-1">Rarity</label>
                <select value={item.rarity} onChange={e => setItem({...item, rarity: e.target.value as ItemRarity})} className="w-full bg-stone-950 border border-stone-700 rounded p-2 text-sm text-stone-300 capitalize">
                   {RARITIES.map(r => <option key={r} value={r}>{r}</option>)}
                </select>
             </div>
             <div>
                <label className="block text-xs font-bold text-stone-500 uppercase mb-1">Value (Gold)</label>
                <input type="number" value={item.value} onChange={e => setItem({...item, value: parseInt(e.target.value)})} className="w-full bg-stone-950 border border-stone-700 rounded p-2 text-sm text-yellow-500 font-mono" />
             </div>
             <div className="flex items-center gap-2 pt-6">
                <input type="checkbox" checked={item.stackable} onChange={e => setItem({...item, stackable: e.target.checked})} className="w-4 h-4 bg-stone-900 border-stone-700 rounded" />
                <label className="text-xs font-bold text-stone-400 uppercase">Stackable</label>
             </div>

             <div className="col-span-4">
                <label className="block text-xs font-bold text-stone-500 uppercase mb-1">Description</label>
                <textarea value={item.description} onChange={e => setItem({...item, description: e.target.value})} className="w-full bg-stone-950 border border-stone-700 rounded p-2 text-sm text-stone-400 h-20 resize-none" />
             </div>
          </div>
        </div>

        {/* SECTION 2: GEAR STATS (If Weapon/Armor/Accessory) */}
        {isGear && (
            <div className="bg-stone-800/50 p-6 rounded-xl border border-stone-700 animate-in fade-in">
                <div className="flex items-center gap-2 mb-6 border-b border-stone-700 pb-2">
                    <Shield size={20} className="text-rpg-gold" />
                    <h3 className="text-rpg-gold font-serif font-bold tracking-wider">Equipment Stats</h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-[250px_1fr] gap-8">
                    {/* VISUAL SLOT PICKER */}
                    <div className="flex flex-col items-center border-r border-stone-700 pr-4">
                        <SlotPaperDoll 
                            itemType={item.type} 
                            selectedSlot={item.equipSlot} 
                            onSelect={(slot) => setItem({...item, equipSlot: slot})} 
                        />
                        
                        {isWeapon && (
                            <label className="flex items-center gap-2 mt-4 cursor-pointer p-2 rounded bg-red-900/20 border border-red-900/50">
                                <input type="checkbox" checked={item.isTwoHanded || false} onChange={e => setItem({...item, isTwoHanded: e.target.checked})} className="w-4 h-4 bg-stone-950 border-stone-700" />
                                <span className="text-xs font-bold text-red-400 uppercase flex items-center gap-1"><Ban size={12}/> Two-Handed</span>
                            </label>
                        )}
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-stone-500 uppercase mb-4 text-center">Passive Bonuses</label>
                        <div className="grid grid-cols-3 gap-4">
                            <StatStepper label="STR" value={item.bonuses?.str || 0} onChange={v => updateBonus('str', v)} min={-5} max={10} />
                            <StatStepper label="DEX" value={item.bonuses?.dex || 0} onChange={v => updateBonus('dex', v)} min={-5} max={10} />
                            <StatStepper label="INT" value={item.bonuses?.int || 0} onChange={v => updateBonus('int', v)} min={-5} max={10} />
                            
                            <StatStepper label="AC" value={item.bonuses?.ac || 0} onChange={v => updateBonus('ac', v)} min={-5} max={10} />
                            <StatStepper label="HP" value={item.bonuses?.maxHp || 0} onChange={v => updateBonus('maxHp', v)} min={-50} max={100} />
                            
                            {/* Damage Bonus Control */}
                            <StatStepper label="FLAT DMG" value={item.bonuses?.damage || 0} onChange={v => updateBonus('damage', v)} min={0} max={10} />
                        </div>
                    </div>
                </div>
            </div>
        )}

        {/* SECTION 3: WEAPON DETAILS */}
        {isWeapon && (
            <div className="bg-stone-800/50 p-6 rounded-xl border border-stone-700 animate-in fade-in">
                <div className="flex items-center gap-2 mb-6 border-b border-stone-700 pb-2">
                    <Swords size={20} className="text-red-400" />
                    <h3 className="text-red-400 font-serif font-bold tracking-wider">Weapon Properties</h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    <div>
                        <div className="flex items-center gap-2 mb-1">
                            <Dices size={14} className="text-stone-500"/>
                            <label className="block text-xs font-bold text-stone-500 uppercase">Damage Dice</label>
                        </div>
                        <div className="flex items-center gap-2 bg-stone-950 border border-stone-700 rounded p-2">
                            {/* Dice Count */}
                            <input 
                                type="number" 
                                min={1}
                                max={10}
                                value={diceCount}
                                onChange={(e) => setDiceCount(Math.max(1, parseInt(e.target.value) || 1))}
                                className="w-12 bg-transparent text-center font-bold text-white outline-none border-r border-stone-700 pr-2"
                            />
                            
                            {/* Dice Face */}
                            <select 
                                value={diceFace}
                                onChange={(e) => setDiceFace(e.target.value)}
                                className="bg-transparent text-stone-300 font-bold outline-none text-center"
                            >
                                {DIE_TYPES.map(d => <option key={d} value={d}>{d}</option>)}
                            </select>

                            <span className="text-stone-500 font-bold">+</span>

                            {/* Modifier */}
                            <input 
                                type="number" 
                                value={diceMod}
                                onChange={(e) => setDiceMod(parseInt(e.target.value) || 0)}
                                className="w-12 bg-transparent text-center font-bold text-blue-300 outline-none border-l border-stone-700 pl-2"
                            />
                        </div>
                        <div className="text-center text-[10px] text-stone-600 mt-1 uppercase tracking-wider font-mono">
                            Result: {item.damageDice}
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-stone-500 uppercase mb-1">Damage Type</label>
                        <select 
                            value={item.damageType || 'slashing'} 
                            onChange={e => setItem({...item, damageType: e.target.value as DamageType})}
                            className="w-full bg-stone-950 border border-stone-700 rounded p-3 text-sm capitalize text-stone-300"
                        >
                            {DAMAGE_TYPES.map(d => <option key={d} value={d}>{d}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-stone-500 uppercase mb-1">Scaling Attribute</label>
                        <select 
                            value={item.attackAttribute || 'str'} 
                            onChange={e => setItem({...item, attackAttribute: e.target.value as Attribute, damageAttribute: e.target.value as Attribute})}
                            className="w-full bg-stone-950 border border-stone-700 rounded p-3 text-sm uppercase text-stone-300"
                        >
                            {ATTRIBUTES.map(a => <option key={a} value={a}>{a}</option>)}
                        </select>
                    </div>
                </div>
            </div>
        )}

        {/* SECTION 4: CONSUMABLE EFFECTS */}
        {isConsumable && (
            <div className="bg-stone-800/50 p-6 rounded-xl border border-stone-700 animate-in fade-in">
                <div className="flex items-center gap-2 mb-6 border-b border-stone-700 pb-2">
                    <Sparkles size={20} className="text-blue-400" />
                    <h3 className="text-blue-400 font-serif font-bold tracking-wider">Effects</h3>
                </div>

                <div className="flex items-center gap-2 mb-4">
                    <input type="checkbox" checked={item.consumeOnUse || true} onChange={e => setItem({...item, consumeOnUse: e.target.checked})} className="w-4 h-4 rounded bg-stone-900 border-stone-700" />
                    <label className="text-xs font-bold uppercase text-stone-400">Consumed on Use</label>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div>
                        <h4 className="text-xs font-bold text-stone-500 uppercase mb-3">Instant Restore</h4>
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-[10px] uppercase font-bold text-stone-600 mb-1">Heal HP</label>
                                <input type="number" value={item.effect?.hp || 0} onChange={e => setItem({...item, effect: {...item.effect, hp: parseInt(e.target.value)}})} className="w-full bg-stone-950 border border-stone-700 rounded p-2 text-green-400 font-bold" />
                            </div>
                            <div>
                                <label className="block text-[10px] uppercase font-bold text-stone-600 mb-1">Restore Mana</label>
                                <input type="number" value={item.effect?.mana || 0} onChange={e => setItem({...item, effect: {...item.effect, mana: parseInt(e.target.value)}})} className="w-full bg-stone-950 border border-stone-700 rounded p-2 text-blue-400 font-bold" />
                            </div>
                        </div>
                    </div>

                    <div>
                        <h4 className="text-xs font-bold text-stone-500 uppercase mb-3">Temporary Buff</h4>
                        <div className="grid grid-cols-3 gap-2">
                            <div>
                                <label className="block text-[9px] uppercase font-bold text-stone-500 mb-1">Stat</label>
                                <select 
                                    value={item.buff?.attribute || ''} 
                                    onChange={e => setItem({...item, buff: {...item.buff, attribute: e.target.value as any, duration: item.buff?.duration || 3}})}
                                    className="w-full bg-stone-950 border border-stone-700 rounded p-2 text-xs uppercase text-stone-300"
                                >
                                    <option value="">None</option>
                                    {ATTRIBUTES.map(a => <option key={a} value={a}>{a}</option>)}
                                    <option value="ac">AC</option>
                                    <option value="maxHp">Max HP</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-[9px] uppercase font-bold text-stone-500 mb-1">Amount</label>
                                <input 
                                    type="number" 
                                    value={item.buff?.amount || 0}
                                    onChange={e => setItem({...item, buff: {...item.buff, amount: parseInt(e.target.value)}})}
                                    className="w-full bg-stone-950 border border-stone-700 rounded p-2 text-xs font-bold text-white text-center" 
                                />
                            </div>
                            <div>
                                <label className="block text-[9px] uppercase font-bold text-stone-500 mb-1">Duration (Turns)</label>
                                <input 
                                    type="number" 
                                    value={item.buff?.duration || 3}
                                    onChange={e => setItem({...item, buff: {...item.buff, duration: parseInt(e.target.value)}})}
                                    className="w-full bg-stone-950 border border-stone-700 rounded p-2 text-xs text-center" 
                                />
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        )}

      </div>
    </div>
  );
};
