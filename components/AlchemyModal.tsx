
import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { FlaskConical, ArrowRight, HelpCircle, X, BookOpen, Beaker } from 'lucide-react';
import { Agent, InventoryItem, Recipe } from '../types';
import { ITEM_DEFINITIONS } from '../static/itemData';
import { RECIPES } from '../static/recipeData';
import { assetService } from '../services/assetService';
import { audioService } from '../services/audioService';
import { alchemyService } from '../services/alchemyService';
import { D20Roller } from './D20Roller';

interface AlchemyModalProps {
  isOpen: boolean;
  onClose: () => void;
  player: Agent;
  onBrew: (ingredients: string[]) => void;
  diceSpeed?: 'normal' | 'quick';
}

const MotionImg = motion.img as any;

export const AlchemyModal: React.FC<AlchemyModalProps> = ({ 
    isOpen, onClose, player, onBrew, diceSpeed = 'normal' 
}) => {
  const [activeTab, setActiveTab] = useState<'LAB' | 'RECIPES'>('LAB');
  const [slots, setSlots] = useState<(string | null)[]>(Array(9).fill(null)); // 3x3 Grid
  const [isBrewing, setIsBrewing] = useState(false);
  const [brewedResult, setBrewedResult] = useState<string | null>(null);
  const [alchemyRollConfig, setAlchemyRollConfig] = useState<any | null>(null);
  
  // Predict Result
  const activeIngredients = slots.filter(s => s !== null) as string[];
  const predictionId = activeIngredients.length > 0 ? alchemyService.getPrediction(activeIngredients) : null;

  // Reset when modal opens/closes
  useEffect(() => {
      if (isOpen) {
          setSlots(Array(9).fill(null));
          setBrewedResult(null);
          setIsBrewing(false);
          setAlchemyRollConfig(null);
      }
  }, [isOpen]);

  useEffect(() => {
      if (!isOpen || alchemyRollConfig) return;
      const onKeyDown = (e: KeyboardEvent) => {
          if (e.key === 'Escape') {
              e.preventDefault();
              audioService.playUiSound('click');
              onClose();
          }
      };
      window.addEventListener('keydown', onKeyDown);
      return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, alchemyRollConfig, onClose]);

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

  const finishBrewExecution = (ingredientsToBrew: string[]) => {
      onBrew(ingredientsToBrew);
      setIsBrewing(false);
      const res = alchemyService.processAlchemy(ingredientsToBrew, player);
      setBrewedResult(res.resultItemId);
      setSlots(Array(9).fill(null));
  };

  const handleBrewClick = () => {
      if (activeIngredients.length === 0) return;

      setIsBrewing(true);
      audioService.playUiSound('click'); 
      audioService.playSpellSound('buff');

      const ingredientsSnapshot = [...activeIngredients];
      const predictedResultId = alchemyService.getPrediction(ingredientsSnapshot);
      const hasRecipeScroll = predictedResultId
        ? player.inventory.some(i => i.itemId === `recipe_${predictedResultId}`)
        : false;

      if (!predictedResultId) {
          setAlchemyRollConfig({
              title: 'Unstable Mixture · Reaction Roll',
              subtitle: 'Unknown Ingredient Combination (1-4)',
              attribute: 'WIS',
              minRoll: 1,
              maxRoll: 4,
              rangeLabel: '1-4',
              modifier: 0,
              onComplete: () => {
                  setAlchemyRollConfig(null);
                  finishBrewExecution(ingredientsSnapshot);
              }
          });
          return;
      }

      if (!hasRecipeScroll) {
          const wisBonus = Math.max(0, (player.stats.wis - 10) * 5);
          setAlchemyRollConfig({
              title: 'Experimental Brew · Discovery Roll',
              subtitle: 'Brewing without Recipe Scroll (1-100)',
              attribute: 'WIS',
              minRoll: 1,
              maxRoll: 100,
              rangeLabel: '1-100',
              modifier: wisBonus,
              modifierLabel: 'WIS Bonus',
              dc: 70,
              targetLabel: 'Target',
              onComplete: () => {
                  setAlchemyRollConfig(null);
                  finishBrewExecution(ingredientsSnapshot);
              }
          });
          return;
      }

      setTimeout(() => {
          finishBrewExecution(ingredientsSnapshot);
      }, diceSpeed === 'quick' ? 350 : 750);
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

  const resultPreviewId = brewedResult || predictionId;
  const resultPreviewDef = resultPreviewId ? ITEM_DEFINITIONS[resultPreviewId] : null;

  return (
    <div className="fixed inset-0 z-[160] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
      {alchemyRollConfig && <D20Roller {...alchemyRollConfig} rollSpeed={diceSpeed} />}
      <div className="relative w-full max-w-lg bg-[#111316] rounded-2xl shadow-2xl border border-white/12 flex flex-col h-[85vh] overflow-hidden">

        {/* Header Tabs */}
        <div className="flex border-b border-white/10 bg-[#16191e]">
          <button
            onClick={() => setActiveTab('LAB')}
            className={`flex-1 py-3.5 flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-wider transition-colors ${
              activeTab === 'LAB'
                ? 'bg-[#111316] text-[#f3efe7] border-b-2 border-[#d9b664]'
                : 'text-stone-400 hover:text-stone-200'
            }`}
          >
            <Beaker size={15} /> Laboratory
          </button>
          <button
            onClick={() => setActiveTab('RECIPES')}
            className={`flex-1 py-3.5 flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-wider transition-colors ${
              activeTab === 'RECIPES'
                ? 'bg-[#111316] text-[#f3efe7] border-b-2 border-[#d9b664]'
                : 'text-stone-400 hover:text-stone-200'
            }`}
          >
            <BookOpen size={15} /> Recipes
          </button>
          <button
            onClick={handleClose}
            aria-label="Close Alchemy"
            className="px-4 text-stone-400 hover:text-white border-l border-white/10 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto bg-[#0b0d0e]">

          {/* --- TAB: LAB --- */}
          {activeTab === 'LAB' && (
            <div className="p-4 sm:p-5 flex flex-col items-center h-full">

              {/* Top Work Area */}
              <div className="w-full bg-[#111316] rounded-xl p-4 border border-white/8 mb-5 flex items-center justify-between gap-4">

                {/* 3x3 Input Grid */}
                <div className="grid grid-cols-3 gap-2">
                  {slots.map((itemId, idx) => {
                    const def = itemId ? ITEM_DEFINITIONS[itemId] : null;
                    return (
                      <div
                        key={idx}
                        onClick={() => removeFromSlot(idx)}
                        className={`w-13 h-13 sm:w-14 sm:h-14 rounded-xl border flex items-center justify-center cursor-pointer relative transition-colors ${
                          def
                            ? 'bg-[#16191e] border-white/20 hover:border-rose-400/50'
                            : 'bg-[#0b0d0e] border-white/8 border-dashed'
                        }`}
                      >
                        {def && <img src={assetService.getItemUrl(def.icon)} className="w-8 h-8 object-contain" />}
                      </div>
                    );
                  })}
                </div>

                {/* Action Arrow */}
                <div className="flex flex-col items-center gap-2">
                  <button
                    onClick={handleBrewClick}
                    disabled={isBrewing || activeIngredients.length === 0}
                    className={`w-12 h-12 rounded-full flex items-center justify-center border transition-colors ${
                      isBrewing
                        ? 'bg-amber-950/60 border-[#d9b664] text-[#d9b664]'
                        : activeIngredients.length > 0
                        ? 'bg-[#d9b664] border-[#d9b664] text-[#0b0d0e] hover:bg-[#e5c77e] active:scale-95'
                        : 'bg-[#16191e] border-white/10 text-stone-600 cursor-not-allowed'
                    }`}
                  >
                    <ArrowRight size={20} />
                  </button>
                  <span className="text-[10px] uppercase font-medium tracking-wider text-stone-500">
                    {isBrewing ? 'Brewing' : 'Brew'}
                  </span>
                </div>

                {/* Result Output */}
                <div className="flex flex-col items-center gap-1.5 min-w-[96px] max-w-[125px]">
                  <div
                    className={`w-22 h-22 sm:w-24 sm:h-24 rounded-xl border flex items-center justify-center relative overflow-hidden transition-colors ${
                      brewedResult
                        ? 'bg-emerald-950/25 border-emerald-500/50'
                        : predictionId
                        ? 'bg-sky-950/20 border-sky-500/35'
                        : 'bg-[#0b0d0e] border-white/8'
                    }`}
                  >
                    {brewedResult ? (
                      <MotionImg
                        initial={{ scale: 0.5, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        src={assetService.getItemUrl(ITEM_DEFINITIONS[brewedResult]?.icon)}
                        className="w-14 h-14 object-contain"
                      />
                    ) : predictionId ? (
                      <div className="opacity-70 flex flex-col items-center">
                        <img src={assetService.getItemUrl(ITEM_DEFINITIONS[predictionId]?.icon)} className="w-11 h-11 mb-1 object-contain" />
                        <span className="text-[9px] uppercase font-semibold text-sky-300">Preview</span>
                      </div>
                    ) : (
                      <HelpCircle size={26} className="text-stone-700" />
                    )}
                  </div>
                  {resultPreviewDef && (
                    <div className="text-center w-full">
                      <div className={`text-[11px] font-medium truncate ${brewedResult ? 'text-emerald-300' : 'text-sky-300'}`}>
                        {resultPreviewDef.name}
                      </div>
                      <div className="text-[10px] text-stone-400 line-clamp-2 leading-tight">
                        {resultPreviewDef.description}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Inventory Selection */}
              <div className="w-full flex-1 overflow-hidden flex flex-col">
                <h3 className="text-stone-500 font-semibold uppercase tracking-widest text-[10px] mb-2.5 px-1">
                  Ingredients
                </h3>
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
                          className={`flex flex-col items-center bg-[#111316] border border-white/8 rounded-xl p-2 transition-colors ${
                            isDisabled ? 'opacity-30 cursor-not-allowed' : 'hover:border-white/25 hover:bg-[#16191e]'
                          }`}
                        >
                          <div className="relative">
                            <img src={assetService.getItemUrl(def.icon)} className="w-10 h-10 mb-1 object-contain" />
                            <span className="absolute -bottom-1 -right-1 text-[9px] font-mono tabular-nums bg-[#0b0d0e] px-1.5 rounded border border-white/10 text-stone-300">
                              {count}
                            </span>
                          </div>
                          <span className="text-[10px] text-stone-300 font-medium truncate w-full text-center mt-1">
                            {def.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  {validIngredients.length === 0 && (
                    <div className="text-center text-stone-500 text-xs py-10">No ingredients carried.</div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* --- TAB: RECIPES --- */}
          {activeTab === 'RECIPES' && (
            <div className="p-4 space-y-2.5">
              {RECIPES.map((recipe, idx) => {
                const resultDef = ITEM_DEFINITIONS[recipe.result];
                const requiredCounts: Record<string, number> = {};
                recipe.ingredients.forEach((ing) => {
                  requiredCounts[ing] = (requiredCounts[ing] || 0) + 1;
                });
                const ingredientRequirements = Object.entries(requiredCounts).map(([ingId, needQty]) => {
                  const ownedQty = player.inventory.find((i) => i.itemId === ingId)?.quantity || 0;
                  return {
                    id: ingId,
                    name: ITEM_DEFINITIONS[ingId]?.name || ingId,
                    needQty,
                    ownedQty,
                    satisfied: ownedQty >= needQty,
                  };
                });
                const canMake = ingredientRequirements.every((req) => req.satisfied);

                return (
                  <div
                    key={idx}
                    data-testid={`alchemy-recipe-${recipe.result}`}
                    className="bg-[#111316] border border-white/8 rounded-xl p-3 flex items-center justify-between gap-3 hover:border-white/20 transition-colors"
                  >
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <div className="w-11 h-11 bg-[#0b0d0e] rounded-xl border border-white/8 flex items-center justify-center shrink-0 mt-0.5">
                        <img src={assetService.getItemUrl(resultDef.icon)} className="w-8 h-8 object-contain" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-[#f3efe7] text-sm truncate">{resultDef.name}</div>
                        <div className="text-[11px] text-stone-400 line-clamp-1 mb-1">
                          {resultDef.description}
                        </div>
                        <div className="flex flex-wrap gap-x-2.5 gap-y-1 text-[11px] font-mono tabular-nums">
                          {ingredientRequirements.map((req) => (
                            <span
                              key={req.id}
                              className={req.satisfied ? 'text-emerald-300' : 'text-rose-400'}
                            >
                              {req.name} ({req.ownedQty}/{req.needQty})
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleAutoFill(recipe)}
                      disabled={!canMake}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wide border transition-colors shrink-0 whitespace-nowrap ${
                        canMake
                          ? 'bg-[#16191e] text-[#d9b664] border-[#d9b664]/45 hover:bg-[#d9b664] hover:text-[#0b0d0e] cursor-pointer'
                          : 'bg-transparent text-stone-600 border-white/8 cursor-not-allowed'
                      }`}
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
