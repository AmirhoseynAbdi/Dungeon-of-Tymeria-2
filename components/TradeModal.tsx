
import React, { useState, useEffect } from 'react';
import { Agent, InventoryItem, WorldNode } from '../types';
import { ITEM_DEFINITIONS } from '../static/itemData';
import { economyService } from '../services/economyService';
import { audioService } from '../services/audioService';
import { D20Roller } from './D20Roller';

interface TradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  player: Agent;
  merchant: Agent;
  location: WorldNode;
  agents: Record<string, Agent>; // Needed for global supply calc
  nodes: Record<string, WorldNode>; // Needed for neighbor supply
  onTradeComplete: (p: Agent, m: Agent) => void;
}

export const TradeModal: React.FC<TradeModalProps> = ({ 
  isOpen, onClose, player, merchant, location, agents, nodes, onTradeComplete 
}) => {
  const [playerOffer, setPlayerOffer] = useState<{itemId: string}[]>([]);
  const [merchantOffer, setMerchantOffer] = useState<{itemId: string}[]>([]);
  
  // Haggling State
  const [buyMultiplier, setBuyMultiplier] = useState<number>(1.0); // Affects merchant item prices
  const [sellMultiplier, setSellMultiplier] = useState<number>(1.0); // Affects player item prices
  const [hasHaggled, setHasHaggled] = useState<boolean>(false);
  const [haggleMessage, setHaggleMessage] = useState<string>('');
  const [showDice, setShowDice] = useState(false);

  useEffect(() => {
    setPlayerOffer([]);
    setMerchantOffer([]);
    setBuyMultiplier(1.0);
    setSellMultiplier(1.0);
    setHasHaggled(false);
    setHaggleMessage('');
    setShowDice(false);
  }, [isOpen, merchant.id]);

  if (!isOpen) return null;

  const { playerValue, merchantValue, goldDifference } = economyService.calculateTradeTotals(
      playerOffer, 
      merchantOffer, 
      location, 
      agents, 
      nodes, 
      buyMultiplier, 
      sellMultiplier
  );

  const getPrice = (itemId: string) => {
    return economyService.calculatePrice(itemId, location, agents, nodes);
  };

  const handleHaggleClick = () => {
    if (hasHaggled) return;
    setShowDice(true);
  };

  const onHaggleComplete = (roll: number, total: number) => {
    setShowDice(false);
    setHasHaggled(true);
    
    const result = economyService.resolveHaggle(total);
    
    setBuyMultiplier(result.buyMultiplier);
    setSellMultiplier(result.sellMultiplier);
    setHaggleMessage(result.message);
    
    if (result.success) audioService.playUiSound('success');
    else audioService.playUiSound('error');
  };

  const handleConfirmTrade = () => {
    const groupItems = (flatList: {itemId: string}[]) => {
      const grouped: InventoryItem[] = [];
      flatList.forEach(i => {
        const exist = grouped.find(g => g.itemId === i.itemId);
        if (exist) exist.quantity++;
        else grouped.push({ itemId: i.itemId, quantity: 1 });
      });
      return grouped;
    };

    const pItems = groupItems(playerOffer);
    const mItems = groupItems(merchantOffer);

    const result = economyService.executeTrade(player, merchant, pItems, mItems, goldDifference);
    
    if (result) {
      audioService.playUiSound('success');
      onTradeComplete(result.updatedPlayer, result.updatedMerchant);
      onClose();
    } else {
      audioService.playUiSound('error');
    }
  };

  const addItemToStage = (source: 'player' | 'merchant', itemId: string, maxQty: number) => {
    const currentStaged = source === 'player' ? playerOffer : merchantOffer;
    const countStaged = currentStaged.filter(i => i.itemId === itemId).length;
    
    if (countStaged < maxQty) { 
       const newItem = { itemId };
       if (source === 'player') setPlayerOffer([...playerOffer, newItem]);
       else setMerchantOffer([...merchantOffer, newItem]);
       audioService.playUiSound('click');
    }
  };

  const removeItemFromStage = (source: 'player' | 'merchant', itemId: string) => {
    const list = source === 'player' ? [...playerOffer] : [...merchantOffer];
    const idx = list.findIndex(i => i.itemId === itemId);
    if (idx > -1) {
      list.splice(idx, 1);
      if (source === 'player') setPlayerOffer(list);
      else setMerchantOffer(list);
    }
  };

  // Helper to track unstackable counts across rows
  const getRunningStagedCounts = (offerList: {itemId: string}[]) => {
      const counts: Record<string, number> = {};
      offerList.forEach(i => counts[i.itemId] = (counts[i.itemId] || 0) + 1);
      return counts;
  };

  const playerStagedCounts = getRunningStagedCounts(playerOffer);
  const merchantStagedCounts = getRunningStagedCounts(merchantOffer);

  const renderInventoryList = (
      agent: Agent, 
      stagedCounts: Record<string, number>, 
      source: 'player' | 'merchant',
      buyCheck: boolean
  ) => {
      // Local mutation for render loop to handle unstackables correctly
      const localStaged = { ...stagedCounts };
      const currentMultiplier = source === 'player' ? sellMultiplier : buyMultiplier;

      // Filter here using service for business logic
      const filteredInventory = economyService.filterTradableItems(
          agent, 
          merchant.role, 
          merchant.tradeConfig, 
          source, 
          buyCheck
      );

      return (
        <div className="flex-1 overflow-y-auto p-2 space-y-2">
            {filteredInventory.map((item, idx) => { // Use idx for unique key if duplicate itemIds exist
                const def = ITEM_DEFINITIONS[item.itemId];
                if (!def) return null; // Safety check

                const price = Math.floor(getPrice(item.itemId) * currentMultiplier);
                
                // Logic: Consume staged count from this specific row
                const stagedForThisRow = Math.min(item.quantity, localStaged[item.itemId] || 0);
                if (localStaged[item.itemId]) {
                    localStaged[item.itemId] -= stagedForThisRow;
                }
                const remaining = item.quantity - stagedForThisRow;

                // For Player Selling to Merchant: Check if Merchant buys it (already filtered by service above mostly)
                // Actually the service filteredInventory handles the visibility.
                // We just need to check if we can click it.
                // Re-check logic here is redundant if service did its job well, but safe.
                const allowed = true; 

                return (
                    <button 
                        key={`${item.itemId}-${idx}`}
                        disabled={remaining <= 0 || !allowed}
                        onClick={() => addItemToStage(source, item.itemId, item.quantity)}
                        className={`w-full flex justify-between items-center p-2 rounded border text-left transition-all 
                            ${remaining > 0 ? 'bg-gray-800 border-gray-700 hover:border-rpg-gold' : 'bg-gray-900 border-transparent opacity-40'}
                        `}
                    >
                        <div className="min-w-0 flex-1 pr-2">
                            <div className="font-bold text-sm truncate">{def.name}</div>
                            <div className="flex gap-2 items-baseline">
                                <div className={`text-xs ${currentMultiplier < 1 && source === 'merchant' ? 'text-green-400' : currentMultiplier > 1 && source === 'player' ? 'text-green-400' : 'text-rpg-gold'}`}>
                                    {price} GP
                                </div>
                                {currentMultiplier !== 1.0 && (
                                    <div className="text-[9px] text-gray-500 line-through">{getPrice(item.itemId)}</div>
                                )}
                            </div>
                        </div>
                        <div className="font-mono text-gray-400 whitespace-nowrap text-xs">
                            {stagedForThisRow > 0 && <span className="text-green-400">+{stagedForThisRow} </span>}
                            x{remaining}
                        </div>
                    </button>
                );
            })}
        </div>
      );
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-2 bg-black/95 backdrop-blur animate-in fade-in duration-200">
      <div className="w-full max-w-2xl bg-rpg-slate rounded-lg shadow-2xl border border-gray-600 flex flex-col h-[90vh] relative">
        
        {/* DICE ROLLER OVERLAY */}
        {showDice && (
            <div className="absolute inset-0 z-[150] rounded-lg overflow-hidden">
                <D20Roller 
                    attribute="CHA" 
                    modifier={Math.floor((player.stats.cha - 10) / 2)} 
                    dc={15} 
                    onComplete={onHaggleComplete} 
                />
            </div>
        )}

        <div className="flex justify-between items-center p-3 border-b border-gray-700 bg-gray-800">
          <div>
            <h2 className="text-rpg-gold font-serif font-bold tracking-widest uppercase">Trading with {merchant.name}</h2>
            <div className="text-xs text-gray-400">Location Stability: {location.stability}%</div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-white">Close</button>
        </div>

        <div className="flex-1 flex overflow-hidden">
          <div className="flex-1 border-r border-gray-700 flex flex-col min-w-0">
             <div className="p-2 bg-gray-900/50 text-center font-bold text-gray-300 text-sm flex justify-between items-center px-4">
                 <span>Your Bag ({player.gold} GP)</span>
                 {sellMultiplier !== 1 && <span className={sellMultiplier > 1 ? 'text-green-400 text-xs' : 'text-red-400 text-xs'}>{Math.round(sellMultiplier * 100)}% Val</span>}
             </div>
             {renderInventoryList(player, playerStagedCounts, 'player', true)}
          </div>

          <div className="flex-1 flex flex-col min-w-0">
             <div className="p-2 bg-gray-900/50 text-center font-bold text-gray-300 text-sm flex justify-between items-center px-4">
                 <span>{merchant.name}'s Wares</span>
                 {buyMultiplier !== 1 && <span className={buyMultiplier < 1 ? 'text-green-400 text-xs' : 'text-red-400 text-xs'}>{Math.round(buyMultiplier * 100)}% Cost</span>}
             </div>
             {renderInventoryList(merchant, merchantStagedCounts, 'merchant', false)}
          </div>
        </div>

        <div className="p-4 bg-gray-900 border-t border-gray-700 shrink-0">
           <div className="flex justify-between text-xs text-gray-400 mb-4 px-2">
              <div className="w-1/2 pr-2">
                 <span className="uppercase font-bold mb-1 block">Offering:</span>
                 <div className="flex flex-wrap gap-1">
                    {playerOffer.map((i, idx) => (
                       <span key={idx} onClick={() => removeItemFromStage('player', i.itemId)} className="cursor-pointer px-2 py-0.5 rounded bg-gray-800 border border-gray-600 hover:bg-red-900 truncate max-w-[100px]">{ITEM_DEFINITIONS[i.itemId]?.name || 'Unknown'}</span>
                    ))}
                 </div>
              </div>
              <div className="w-1/2 pl-2 text-right">
                 <span className="uppercase font-bold mb-1 block">Requesting:</span>
                 <div className="flex flex-wrap gap-1 justify-end">
                    {merchantOffer.map((i, idx) => (
                       <span key={idx} onClick={() => removeItemFromStage('merchant', i.itemId)} className="cursor-pointer px-2 py-0.5 rounded bg-gray-800 border border-gray-600 hover:bg-red-900 truncate max-w-[100px]">{ITEM_DEFINITIONS[i.itemId]?.name || 'Unknown'}</span>
                    ))}
                 </div>
              </div>
           </div>

           <div className="flex items-center justify-between bg-gray-800 p-3 rounded-lg">
              <div className="text-center">
                 <div className="text-xs text-gray-400 uppercase">Net Cost</div>
                 <div className={`text-xl font-bold font-mono ${goldDifference > 0 ? 'text-red-400' : 'text-green-400'}`}>
                    {goldDifference > 0 ? `-${goldDifference} GP` : `+${Math.abs(goldDifference)} GP`}
                 </div>
              </div>

              <div className="flex flex-col items-center">
                  <button 
                    onClick={handleHaggleClick} 
                    disabled={hasHaggled}
                    className={`text-xs px-3 py-1.5 rounded mb-1 border font-bold uppercase tracking-wider transition-all
                        ${hasHaggled 
                            ? 'opacity-50 cursor-not-allowed border-transparent text-gray-500' 
                            : 'border-rpg-gold text-rpg-gold hover:bg-rpg-gold hover:text-black active:scale-95 shadow-lg'}
                    `}
                  >
                     {hasHaggled ? 'Deal Set' : 'Haggle (CHA)'}
                  </button>
                  <span className={`text-[10px] ${hasHaggled && buyMultiplier < 1 ? 'text-green-400' : hasHaggled ? 'text-red-400' : 'text-gray-500'}`}>
                      {haggleMessage}
                  </span>
              </div>

              <button 
                onClick={handleConfirmTrade}
                disabled={player.gold < goldDifference}
                className={`px-6 py-2 rounded font-bold uppercase tracking-wider transition-colors ${player.gold < goldDifference ? 'bg-gray-700 text-gray-500 cursor-not-allowed' : 'bg-rpg-gold text-black hover:bg-white'}`}
              >
                 {player.gold < goldDifference ? 'No Gold' : 'Trade'}
              </button>
           </div>
        </div>

      </div>
    </div>
  );
};
