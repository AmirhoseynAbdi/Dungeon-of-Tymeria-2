
import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { FlaskConical, ArrowRight, HelpCircle, X, BookOpen, Beaker } from 'lucide-react';
import { Agent, InventoryItem, Recipe } from '../types';
import { ITEM_DEFINITIONS } from '../static/itemData';
import { RECIPES } from '../static/recipeData';
import { assetService } from '../services/assetService';
import { audioService } from '../services/audioService';
import { alchemyService } from '../services/alchemyService';

interface AlchemyModalProps {
  isOpen: boolean;
  onClose: () => void;
  player: Agent;
  onBrew: (ingredients: string[]) => void;
}

const MotionImg = motion.img as any;

export const AlchemyModal: React.FC<AlchemyModalProps> = ({ 
    isOpen, onClose, player, onBrew 
}) => {
  const [activeTab, setActiveTab] = useState<'LAB' | 'RECIPES'>('LAB');
  const [slots, setSlots] = useState<(string | null)[]>(Array(9).fill(null)); // 3x3 Grid
  const [isBrewing, setIsBrewing] = useState(false);
  const [brewedResult, setBrewedResult] = useState<string | null>(null);
  
  // Predict Result
  const activeIngredients = slots.filter(s => s !== null) as string[];
  const predictionId = activeIngredients.length > 0 ? alchemyService.getPrediction(activeIngredients) : null;

  // Reset when modal opens/closes
  useEffect(() => {
      if (isOpen) {
          setSlots(Array(9).fill(null));
          setBrewedResult(null);
          setIsBrewing(false);
      }
  }, [isOpen]);

  // Clear brewed result if inputs change after a brew
  useEffect(() => {
      if (brewedResult && !isBrewing) {
          setBrewedResult(null); 
      }
  }, [slots]);

  const getAvailableCount = (itemId: string) => {
      const total = player.inventory.find(i => i.itemId === itemId)?.quantity || 0;
      const used = slots.filter(s => s === itemId).length;
      return total - used;
  };

  const handleClose = () => {
    audioService.playUiSound('click');
    onClose();
  };

  const addToSlot = (itemId: string) => {
      if (getAvailableCount(itemId) <= 0) return;

      const emptyIndex = slots.findIndex(s => s === null);
      if (emptyIndex !== -1) {
          audioService.playUiSound('click');
          const newSlots = [...slots];
          newSlots[emptyIndex] = itemId;
          setSlots(newSlots);
      }
  };

  const removeFromSlot = (index: number) => {
      if (slots[index]) {
          audioService.playUiSound('click');
          const newSlots = [...slots];
          newSlots[index] = null;
          setSlots(newSlots);
      }
  };

  const handleBrewClick = () => {
      if (activeIngredients.length === 0) return;

      setIsBrewing(true);
      audioService.playUiSound('click'); 
      audioService.playSpellSound('buff');

      setTimeout(() => {
          onBrew(activeIngredients);
          setIsBrewing(false);
          
          // Re-check logic here purely for UI display of result
          const res = alchemyService.processAlchemy(activeIngredients, player);
          setBrewedResult(res.resultItemId);
          
          setSlots(Array(9).fill(null));
      }, 1500);
  };

  const handleAutoFill = (recipe: Recipe) => {
      const result = alchemyService.generateAutoFill(recipe, player);
      
      if (result) {
          setSlots(result);
          setActiveTab('LAB');
          audioService.playUiSound('equip');
      } else {
          audioService.playUiSound('error');
      }
  };

  if (!isOpen) return null;

  const validIngredients = alchemyService.getValidIngredients(player);

  return (
    <div className="fixed inset-0 z-[160] flex items-center justify-center p-4 bg-black/90 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-lg bg-stone-950 rounded-xl shadow-2xl border border-stone-700 flex flex-col h-[85vh] overflow-hidden">
        
        {/* Header Tabs */}
        <div className="flex border-b border-stone-800 bg-stone-900">
            <button 
                onClick={() => setActiveTab('LAB')}
                className={`flex-1 py-3 flex items-center justify-center gap-2 text-sm font-bold uppercase tracking-wider transition-colors ${activeTab === 'LAB' ? 'bg-stone-800 text-stone-200 border-b-2 border-rpg-gold' : 'text-stone-500 hover:text-stone-300'}`}
            >
                <Beaker size={16} /> Laboratory
            </button>
            <button 
                onClick={() => setActiveTab('RECIPES')}
                className={`flex-1 py-3 flex items-center justify-center gap-2 text-sm font-bold uppercase tracking-wider transition-colors ${activeTab === 'RECIPES' ? 'bg-stone-800 text-stone-200 border-b-2 border-rpg-gold' : 'text-stone-500 hover:text-stone-300'}`}
            >
                <BookOpen size={16} /> Recipes
            </button>
            <button onClick={handleClose} className="p-3 text-stone-500 hover:text-stone-200 bg-stone-900 border-l border-stone-800"><X size={20} /></button>
        </div>

        <div className="flex-1 overflow-y-auto bg-stone-950">
            
            {/* --- TAB: LAB --- */}
            {activeTab === 'LAB' && (
                <div className="p-4 flex flex-col items-center h-full">
                    
                    {/* Top Work Area */}
                    <div className="w-full bg-stone-900/50 rounded-xl p-4 border border-stone-800 mb-4 flex items-center justify-between gap-4">
                        
                        {/* 3x3 Input Grid */}
                        <div className="grid grid-cols-3 gap-2">
                            {slots.map((itemId, idx) => {
                                const def = itemId ? ITEM_DEFINITIONS[itemId] : null;
                                return (
                                    <div 
                                        key={idx} 
                                        onClick={() => removeFromSlot(idx)}
                                        className={`
                                            w-14 h-14 rounded-lg border flex items-center justify-center cursor-pointer relative transition-all shadow-inner
                                            ${def ? 'bg-stone-800 border-stone-600' : 'bg-stone-950 border-stone-800 border-dashed'}
                                        `}
                                    >
                                        {def && <img src={assetService.getItemUrl(def.icon)} className="w-9 h-9" />}
                                    </div>
                                );
                            })}
                        </div>

                        {/* Action Arrow */}
                        <div className="flex flex-col items-center gap-2">
                            <button 
                                onClick={handleBrewClick}
                                disabled={isBrewing || activeIngredients.length === 0}
                                className={`
                                    w-14 h-14 rounded-full flex items-center justify-center border-4 transition-all shadow-lg
                                    ${isBrewing 
                                        ? 'bg-yellow-900 border-yellow-600 animate-pulse' 
                                        : activeIngredients.length > 0 
                                            ? 'bg-stone-700 border-rpg-gold hover:bg-stone-600 hover:scale-105 active:scale-95' 
                                            : 'bg-stone-900 border-stone-800 opacity-50 cursor-not-allowed'}
                                `}
                            >
                                <ArrowRight size={24} className={isBrewing ? 'text-yellow-400' : 'text-stone-300'} />
                            </button>
                            <span className="text-[10px] uppercase font-bold text-stone-500">{isBrewing ? 'Brewing...' : 'Brew'}</span>
                        </div>

                        {/* Result Output */}
                        <div className={`
                            w-24 h-24 rounded-xl border-2 flex items-center justify-center relative overflow-hidden transition-all
                            ${brewedResult 
                                ? 'bg-green-900/20 border-green-500/50 shadow-[0_0_20px_rgba(34,197,94,0.2)]' 
                                : predictionId 
                                    ? 'bg-blue-900/10 border-blue-500/30'
                                    : 'bg-stone-900 border-stone-800'}
                        `}>
                            {brewedResult ? (
                                <MotionImg 
                                    initial={{ scale: 0.5, opacity: 0 }}
                                    animate={{ scale: 1, opacity: 1 }}
                                    src={assetService.getItemUrl(ITEM_DEFINITIONS[brewedResult]?.icon)} 
                                    className="w-16 h-16 drop-shadow-lg" 
                                />
                            ) : predictionId ? (
                                <div className="opacity-40 grayscale flex flex-col items-center">
                                    <img src={assetService.getItemUrl(ITEM_DEFINITIONS[predictionId]?.icon)} className="w-12 h-12 mb-1" />
                                    <span className="text-[9px] uppercase font-bold text-blue-300">Preview</span>
                                </div>
                            ) : (
                                <HelpCircle size={32} className="text-stone-800" />
                            )}
                        </div>
                    </div>

                    {/* Inventory Selection */}
                    <div className="w-full flex-1 overflow-hidden flex flex-col">
                        <h3 className="text-stone-500 font-bold uppercase tracking-widest text-xs mb-2 px-1">Ingredients</h3>
                        <div className="flex-1 overflow-y-auto p-1">
                            <div className="grid grid-cols-4 gap-2"> 
                                {validIngredients.map((item, idx) => {
                                    const def = ITEM_DEFINITIONS[item.itemId];
                                    const count = getAvailableCount(item.itemId);
                                    const isDisabled = count <= 0;

                                    return (
                                        <button 
                                            key={idx}
                                            onClick={() => addToSlot(item.itemId)}
                                            disabled={isDisabled}
                                            className={`
                                                flex flex-col items-center bg-stone-900 border border-stone-800 rounded-lg p-2 transition-all
                                                ${isDisabled ? 'opacity-30 cursor-not-allowed' : 'hover:border-stone-600 active:bg-stone-800'}
                                            `}
                                        >
                                            <div className="relative">
                                                <img src={assetService.getItemUrl(def.icon)} className="w-10 h-10 mb-1" />
                                                <span className="absolute -bottom-1 -right-1 text-[9px] font-mono bg-black/80 px-1.5 rounded-full border border-stone-700 text-stone-300">{count}</span>
                                            </div>
                                            <span className="text-[9px] text-stone-400 font-bold truncate w-full text-center mt-1">{def.name}</span>
                                        </button>
                                    );
                                })}
                            </div>
                            {validIngredients.length === 0 && (
                                <div className="text-center text-stone-600 text-sm italic py-10">Empty Pockets</div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* --- TAB: RECIPES --- */}
            {activeTab === 'RECIPES' && (
                <div className="p-4 space-y-3">
                    {RECIPES.map((recipe, idx) => {
                        const resultDef = ITEM_DEFINITIONS[recipe.result];
                        
                        // Check if player has the ingredients
                        const missingIngredients = recipe.ingredients.filter(reqId => {
                            const inBag = player.inventory.find(i => i.itemId === reqId)?.quantity || 0;
                            return inBag < 1;
                        });
                        const canMake = missingIngredients.length === 0;

                        return (
                            <div key={idx} className="bg-stone-900 border border-stone-800 rounded-lg p-3 flex items-center justify-between group hover:border-stone-600 transition-colors">
                                <div className="flex items-center gap-3">
                                    <div className="w-12 h-12 bg-stone-950 rounded border border-stone-800 flex items-center justify-center shrink-0">
                                        <img src={assetService.getItemUrl(resultDef.icon)} className="w-8 h-8" />
                                    </div>
                                    <div>
                                        <div className="font-bold text-stone-200 text-sm">{resultDef.name}</div>
                                        <div className="flex gap-1 mt-1">
                                            {recipe.ingredients.map((ing, i) => (
                                                <div key={i} className="w-5 h-5 bg-stone-800 rounded-full flex items-center justify-center border border-stone-700" title={ITEM_DEFINITIONS[ing]?.name}>
                                                    <img src={assetService.getItemUrl(ITEM_DEFINITIONS[ing]?.icon)} className="w-3 h-3" />
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                                <button 
                                    onClick={() => handleAutoFill(recipe)}
                                    disabled={!canMake}
                                    className={`
                                        px-3 py-1.5 rounded text-xs font-bold uppercase tracking-wide border transition-all
                                        ${canMake ? 'bg-stone-800 text-rpg-gold border-stone-600 hover:bg-stone-700' : 'bg-transparent text-stone-600 border-stone-800 cursor-not-allowed'}
                                    `}
                                >
                                    {canMake ? 'Fill' : 'Missing'}
                                </button>
                            </div>
                        );
                    })}
                </div>
            )}

        </div>
      </div>
    </div>
  );
};
