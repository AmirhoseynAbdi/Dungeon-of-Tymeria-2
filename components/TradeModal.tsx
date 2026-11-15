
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

  const chaFavorPct = Math.max(-12, Math.min(16, Math.floor((player.stats.cha - 10) / 2) * 2));
  const chaSellMult = sellMultiplier * (1 + chaFavorPct / 100);
  const chaBuyMult = buyMultiplier * (1 - chaFavorPct / 100);

  const { playerValue, merchantValue, goldDifference } = economyService.calculateTradeTotals(
      playerOffer, 
      merchantOffer, 
      location, 
      agents, 
      nodes, 
      buyMultiplier, 
      sellMultiplier,
      player.stats.cha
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
      const currentMultiplier = source === 'player' ? chaSellMult : chaBuyMult;

      // Filter here using service for business logic
      const filteredInventory = economyService.filterTradableItems(
          agent, 
          merchant.role, 
          merchant.tradeConfig, 
          source, 
          buyCheck
      );

      return (
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {filteredInventory.map((item, idx) => {
            const def = ITEM_DEFINITIONS[item.itemId];
            if (!def) return null;

            const price = Math.floor(getPrice(item.itemId) * currentMultiplier);

            const stagedForThisRow = Math.min(item.quantity, localStaged[item.itemId] || 0);
            if (localStaged[item.itemId]) {
              localStaged[item.itemId] -= stagedForThisRow;
            }
            const remaining = item.quantity - stagedForThisRow;

            const allowed = true;

            return (
              <button
                key={`${item.itemId}-${idx}`}
                disabled={remaining <= 0 || !allowed}
                onClick={() => addItemToStage(source, item.itemId, item.quantity)}
                className={`w-full flex justify-between items-center p-2.5 rounded-xl border text-left transition-colors ${
                  remaining > 0
                    ? 'bg-[#111316] border-white/8 hover:border-[#d9b664]/50 hover:bg-[#16191e]'
                    : 'bg-[#0b0d0e] border-transparent opacity-35'
                }`}
              >
                <div className="min-w-0 flex-1 pr-2">
                  <div className="font-medium text-xs sm:text-sm text-[#f3efe7] truncate">{def.name}</div>
                  <div className="flex gap-2 items-baseline mt-0.5">
                    <div
                      className={`text-xs font-mono tabular-nums ${
                        currentMultiplier < 1 && source === 'merchant'
                          ? 'text-[#46b978]'
                          : currentMultiplier > 1 && source === 'player'
                          ? 'text-[#46b978]'
                          : 'text-[#d9b664]'
                      }`}
                    >
                      {price} GP
                    </div>
                    {currentMultiplier !== 1.0 && (
                      <div className="text-[10px] font-mono tabular-nums text-stone-500 line-through">
                        {getPrice(item.itemId)}
                      </div>
                    )}
                  </div>
                </div>
                <div className="font-mono tabular-nums text-stone-400 whitespace-nowrap text-xs">
                  {stagedForThisRow > 0 && <span className="text-[#46b978]">+{stagedForThisRow} </span>}
                  x{remaining}
                </div>
              </button>
            );
          })}
        </div>
      );
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 bg-black/80 backdrop-blur-md">
      <div className="w-full max-w-2xl bg-[#111316] rounded-2xl shadow-2xl border border-white/12 flex flex-col h-[90vh] relative overflow-hidden">

        {/* DICE ROLLER OVERLAY */}
        {showDice && (
          <div className="absolute inset-0 z-[150] rounded-2xl overflow-hidden">
            <D20Roller
              attribute="CHA"
              modifier={Math.floor((player.stats.cha - 10) / 2)}
              dc={15}
              onComplete={onHaggleComplete}
            />
          </div>
        )}

        <div className="flex justify-between items-center px-5 py-4 border-b border-white/10 bg-[#16191e]">
          <div>
            <h2 className="text-base sm:text-lg font-serif text-[#f3efe7] font-semibold tracking-tight">
              Trading with {merchant.name}
            </h2>
            <div className="text-[11px] font-mono text-stone-400 tabular-nums">
              Stability {location.stability}%
              {chaFavorPct !== 0 && (
                <span className={`ml-2 ${chaFavorPct > 0 ? 'text-[#46b978]' : 'text-rose-400'}`}>
                  · CHA {chaFavorPct > 0 ? `+${chaFavorPct}%` : `${chaFavorPct}%`} Favor
                </span>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg bg-[#0b0d0e] border border-white/10 text-xs text-stone-300 hover:text-white transition-colors"
          >
            Close
          </button>
        </div>

        <div className="flex-1 flex overflow-hidden bg-[#0b0d0e]">
          <div className="flex-1 border-r border-white/10 flex flex-col min-w-0">
            <div className="px-4 py-2.5 bg-[#111316] border-b border-white/8 text-xs font-medium text-stone-300 flex justify-between items-center">
              <span>Your Bag (<span className="font-mono tabular-nums text-[#d9b664]">{player.gold}g</span>)</span>
              {sellMultiplier !== 1 && (
                <span className={`font-mono text-[10px] ${sellMultiplier > 1 ? 'text-[#46b978]' : 'text-rose-400'}`}>
                  {Math.round(sellMultiplier * 100)}% Val
                </span>
              )}
            </div>
            {renderInventoryList(player, playerStagedCounts, 'player', true)}
          </div>

          <div className="flex-1 flex flex-col min-w-0">
            <div className="px-4 py-2.5 bg-[#111316] border-b border-white/8 text-xs font-medium text-stone-300 flex justify-between items-center">
              <span className="truncate">{merchant.name}&apos;s Wares</span>
              {buyMultiplier !== 1 && (
                <span className={`font-mono text-[10px] ${buyMultiplier < 1 ? 'text-[#46b978]' : 'text-rose-400'}`}>
                  {Math.round(buyMultiplier * 100)}% Cost
                </span>
              )}
            </div>
            {renderInventoryList(merchant, merchantStagedCounts, 'merchant', false)}
          </div>
        </div>

        <div className="p-4 bg-[#16191e] border-t border-white/10 shrink-0">
          <div className="flex justify-between text-xs text-stone-400 mb-3 px-1">
            <div className="w-1/2 pr-2">
              <span className="text-[10px] uppercase tracking-wider font-semibold text-stone-500 mb-1.5 block">Offering</span>
              <div className="flex flex-wrap gap-1">
                {playerOffer.map((i, idx) => (
                  <span
                    key={idx}
                    onClick={() => removeItemFromStage('player', i.itemId)}
                    className="cursor-pointer px-2 py-0.5 rounded-md bg-[#0b0d0e] border border-white/10 hover:border-rose-500/60 text-stone-200 truncate max-w-[110px]"
                  >
                    {ITEM_DEFINITIONS[i.itemId]?.name || 'Unknown'}
                  </span>
                ))}
              </div>
            </div>
            <div className="w-1/2 pl-2 text-right">
              <span className="text-[10px] uppercase tracking-wider font-semibold text-stone-500 mb-1.5 block">Requesting</span>
              <div className="flex flex-wrap gap-1 justify-end">
                {merchantOffer.map((i, idx) => (
                  <span
                    key={idx}
                    onClick={() => removeItemFromStage('merchant', i.itemId)}
                    className="cursor-pointer px-2 py-0.5 rounded-md bg-[#0b0d0e] border border-white/10 hover:border-rose-500/60 text-stone-200 truncate max-w-[110px]"
                  >
                    {ITEM_DEFINITIONS[i.itemId]?.name || 'Unknown'}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between bg-[#111316] border border-white/8 px-4 py-3 rounded-xl">
            <div>
              <div className="text-[10px] text-stone-500 uppercase tracking-wider">Net</div>
              <div className={`text-lg font-bold font-mono tabular-nums ${goldDifference > 0 ? 'text-rose-400' : 'text-[#46b978]'}`}>
                {goldDifference > 0 ? `-${goldDifference} GP` : `+${Math.abs(goldDifference)} GP`}
              </div>
            </div>

            <div className="flex flex-col items-center">
              <button
                onClick={handleHaggleClick}
                disabled={hasHaggled}
                className={`text-xs px-3 py-1.5 rounded-lg mb-1 border font-semibold uppercase tracking-wider transition-colors ${
                  hasHaggled
                    ? 'opacity-45 cursor-not-allowed border-white/8 text-stone-500'
                    : 'border-[#d9b664]/50 text-[#d9b664] hover:bg-[#d9b664] hover:text-[#0b0d0e]'
                }`}
              >
                {hasHaggled ? 'Deal Set' : 'Haggle (CHA)'}
              </button>
              {haggleMessage && (
                <span className={`text-[10px] ${hasHaggled && buyMultiplier < 1 ? 'text-[#46b978]' : 'text-rose-400'}`}>
                  {haggleMessage}
                </span>
              )}
            </div>

            <button
              onClick={handleConfirmTrade}
              disabled={player.gold < goldDifference}
              className={`px-5 py-2 rounded-lg font-semibold text-xs uppercase tracking-wider transition-colors ${
                player.gold < goldDifference
                  ? 'bg-[#16191e] text-stone-500 border border-white/8 cursor-not-allowed'
                  : 'bg-[#d9b664] text-[#0b0d0e] hover:bg-[#e5c77e]'
              }`}
            >
              {player.gold < goldDifference ? 'No Gold' : 'Trade'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
