import React, { useState, useEffect, useMemo } from 'react';
import { Agent, InventoryItem, ItemDefinition, ItemRarity, ItemType, WorldNode } from '../types';
import {
  economyService,
  TRADE_TYPE_LABELS,
  TRADE_TYPE_ORDER,
  TradeTypeGroup,
} from '../services/economyService';
import { assetService } from '../services/assetService';
import { audioService } from '../services/audioService';
import { D20Roller } from './D20Roller';
import { Coins, Minus, Plus, RotateCcw, X } from 'lucide-react';

function getTradeItemSubtitle(def: ItemDefinition): string {
  const parts: string[] = [];
  if (def.damageDice) parts.push(`${def.damageDice} ${def.damageType || ''}`.trim());
  if (def.bonuses) {
    Object.entries(def.bonuses).forEach(([k, v]) => {
      if (typeof v === 'number' && v !== 0) parts.push(`${v > 0 ? '+' : ''}${v} ${k.toUpperCase()}`);
    });
  }
  if (def.effect) {
    Object.entries(def.effect).forEach(([k, v]) => {
      if (typeof v === 'number' && v !== 0) parts.push(`+${v} ${k.toUpperCase()}`);
    });
  }
  if (parts.length === 0) return TRADE_TYPE_LABELS[def.type] || def.type;
  return parts.slice(0, 3).join(' · ');
}

const RARITY_BORDER: Record<ItemRarity, string> = {
  common: 'border-white/10',
  uncommon: 'border-emerald-500/35',
  rare: 'border-sky-500/40',
  epic: 'border-violet-500/45',
  legendary: 'border-[#d9b664]/65',
};

interface TradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  player: Agent;
  merchant: Agent;
  location: WorldNode;
  agents: Record<string, Agent>; // Needed for global supply calc
  nodes: Record<string, WorldNode>; // Needed for neighbor supply
  onTradeComplete: (p: Agent, m: Agent) => void;
  diceSpeed?: 'normal' | 'quick';
}

export const TradeModal: React.FC<TradeModalProps> = ({
  isOpen,
  onClose,
  player,
  merchant,
  location,
  agents,
  nodes,
  onTradeComplete,
  diceSpeed = 'normal',
}) => {
  const [playerOffer, setPlayerOffer] = useState<{ itemId: string }[]>([]);
  const [merchantOffer, setMerchantOffer] = useState<{ itemId: string }[]>([]);
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<'ALL' | ItemType>('ALL');
  const [mobilePane, setMobilePane] = useState<'PLAYER' | 'MERCHANT'>('MERCHANT');

  // Haggling State
  const [buyMultiplier, setBuyMultiplier] = useState<number>(1.0); // Affects merchant item prices
  const [sellMultiplier, setSellMultiplier] = useState<number>(1.0); // Affects player item prices
  const [hasHaggled, setHasHaggled] = useState<boolean>(false);
  const [haggleMessage, setHaggleMessage] = useState<string>('');
  const [showDice, setShowDice] = useState(false);

  useEffect(() => {
    setPlayerOffer([]);
    setMerchantOffer([]);
    setSelectedTypeFilter('ALL');
    setMobilePane('MERCHANT');
    setBuyMultiplier(1.0);
    setSellMultiplier(1.0);
    setHasHaggled(false);
    setHaggleMessage('');
    setShowDice(false);
  }, [isOpen, merchant.id]);

  useEffect(() => {
    if (!isOpen || showDice) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        audioService.playUiSound('click');
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, showDice, onClose]);

  const playerGroups = useMemo(
    () =>
      economyService.groupAndCategorizeTradableItems(
        player,
        merchant.role,
        merchant.tradeConfig,
        'player',
        true
      ),
    [player, merchant.role, merchant.tradeConfig]
  );

  const merchantGroups = useMemo(
    () =>
      economyService.groupAndCategorizeTradableItems(
        merchant,
        merchant.role,
        merchant.tradeConfig,
        'merchant',
        false
      ),
    [merchant, merchant.role, merchant.tradeConfig]
  );

  const availableTypes = useMemo(() => {
    const present = new Set<ItemType>();
    playerGroups.forEach((g) => present.add(g.type));
    merchantGroups.forEach((g) => present.add(g.type));
    return TRADE_TYPE_ORDER.filter((t) => present.has(t));
  }, [playerGroups, merchantGroups]);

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

  const getBasePrice = (itemId: string) =>
    economyService.calculatePrice(itemId, location, agents, nodes);

  const getSellUnitPrice = (itemId: string) => Math.floor(getBasePrice(itemId) * chaSellMult);
  const getBuyUnitPrice = (itemId: string) => Math.floor(getBasePrice(itemId) * chaBuyMult);

  const groupedPlayerOffer = economyService.groupStagedOfferItems(playerOffer, getSellUnitPrice);
  const groupedMerchantOffer = economyService.groupStagedOfferItems(
    merchantOffer,
    getBuyUnitPrice
  );

  const handleHaggleClick = () => {
    if (hasHaggled) return;
    setShowDice(true);
  };

  const onHaggleComplete = (roll: number, total: number) => {
    setShowDice(false);
    setHasHaggled(true);

    const result = economyService.resolveHaggle(total, roll);

    setBuyMultiplier(result.buyMultiplier);
    setSellMultiplier(result.sellMultiplier);
    setHaggleMessage(result.message);

    if (result.success) audioService.playUiSound('success');
    else audioService.playUiSound('error');
  };

  const handleConfirmTrade = () => {
    const groupItems = (flatList: { itemId: string }[]) => {
      const grouped: InventoryItem[] = [];
      flatList.forEach((i) => {
        const exist = grouped.find((g) => g.itemId === i.itemId);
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
    const countStaged = currentStaged.filter((i) => i.itemId === itemId).length;

    if (countStaged < maxQty) {
      const newItem = { itemId };
      if (source === 'player') setPlayerOffer([...playerOffer, newItem]);
      else setMerchantOffer([...merchantOffer, newItem]);
      audioService.playUiSound('click');
    }
  };

  const removeItemFromStage = (source: 'player' | 'merchant', itemId: string) => {
    const list = source === 'player' ? [...playerOffer] : [...merchantOffer];
    const idx = list.findIndex((i) => i.itemId === itemId);
    if (idx > -1) {
      list.splice(idx, 1);
      if (source === 'player') setPlayerOffer(list);
      else setMerchantOffer(list);
      audioService.playUiSound('click');
    }
  };

  const getRunningStagedCounts = (offerList: { itemId: string }[]) => {
    const counts: Record<string, number> = {};
    offerList.forEach((i) => (counts[i.itemId] = (counts[i.itemId] || 0) + 1));
    return counts;
  };

  const playerStagedCounts = getRunningStagedCounts(playerOffer);
  const merchantStagedCounts = getRunningStagedCounts(merchantOffer);

  const renderGroupedInventoryColumn = (
    groups: TradeTypeGroup[],
    stagedCounts: Record<string, number>,
    source: 'player' | 'merchant'
  ) => {
    const currentMultiplier = source === 'player' ? chaSellMult : chaBuyMult;
    const visibleGroups =
      selectedTypeFilter === 'ALL'
        ? groups
        : groups.filter((g) => g.type === selectedTypeFilter);

    if (visibleGroups.length === 0) {
      return (
        <div className="flex-1 flex items-center justify-center p-6 text-xs text-stone-500 text-center">
          No tradable items in this category.
        </div>
      );
    }

    return (
      <div
        data-testid={`trade-list-${source}`}
        className="flex-1 overflow-y-auto p-3 space-y-4 custom-scrollbar"
      >
        {visibleGroups.map((group) => (
          <div
            key={group.type}
            data-testid={`trade-group-${source}-${group.type.toLowerCase()}`}
            className="space-y-1.5"
          >
            {/* Type Group Header */}
            <div className="flex items-center justify-between px-1.5 py-1 border-b border-white/[0.07]">
              <span className="text-[10px] font-semibold uppercase tracking-widest text-[#d9b664]">
                {group.label}
              </span>
              <span className="text-[10px] font-mono text-stone-500 tabular-nums">
                {group.items.length} {group.items.length === 1 ? 'item' : 'items'}
              </span>
            </div>

            {/* Alphabetically Sorted & Consolidated Items within Type */}
            <div className="space-y-1.5">
              {group.items.map((item) => {
                const basePrice = getBasePrice(item.itemId);
                const price = Math.floor(basePrice * currentMultiplier);
                const stagedCount = stagedCounts[item.itemId] || 0;
                const remaining = Math.max(0, item.totalQuantity - stagedCount);
                const isFavorablePrice =
                  (source === 'merchant' && price < basePrice) ||
                  (source === 'player' && price > basePrice);

                return (
                  <div
                    key={item.itemId}
                    data-testid={`trade-item-${source}-${item.itemId}`}
                    onClick={() => {
                      if (remaining > 0) {
                        addItemToStage(source, item.itemId, item.totalQuantity);
                      }
                    }}
                    className={`w-full flex items-center justify-between gap-2.5 p-2 rounded-xl border transition-colors ${
                      remaining > 0
                        ? 'bg-[#111316] border-white/8 hover:border-[#d9b664]/45 hover:bg-[#16191e] cursor-pointer'
                        : 'bg-[#0b0d0e] border-white/5 opacity-60 cursor-not-allowed'
                    }`}
                  >
                    {/* Clickable Main Area: Icon + Name + Subtitle */}
                    <button
                      type="button"
                      disabled={remaining <= 0}
                      onClick={(e) => {
                        e.stopPropagation();
                        addItemToStage(source, item.itemId, item.totalQuantity);
                      }}
                      aria-label={`${source === 'player' ? 'Offer' : 'Request'} ${item.name} (${price} GP)`}
                      className={`flex items-center gap-2.5 min-w-0 flex-1 text-left ${
                        remaining > 0 ? 'cursor-pointer' : 'cursor-not-allowed'
                      }`}
                    >
                      <div
                        className={`relative w-10 h-10 rounded-xl bg-[#0b0d0e] border ${
                          RARITY_BORDER[item.rarity] || 'border-white/10'
                        } flex items-center justify-center shrink-0`}
                      >
                        <img
                          src={assetService.getItemUrl(item.icon)}
                          alt={item.name}
                          className="w-7 h-7 object-contain"
                        />
                        <span className="absolute -bottom-1 -right-1 text-[9px] font-mono tabular-nums bg-[#16191e] border border-white/15 px-1 rounded text-stone-200">
                          x{remaining}
                        </span>
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="font-medium text-xs sm:text-sm text-[#f3efe7] truncate">
                          {item.name}
                        </div>
                        <div className="text-[10px] font-mono text-stone-400 truncate">
                          {getTradeItemSubtitle(item.def)}
                        </div>
                      </div>
                    </button>

                    {/* Right Area: Price + Add/Remove Controls */}
                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-right">
                        <div
                          className={`text-xs font-mono font-semibold tabular-nums whitespace-nowrap ${
                            isFavorablePrice ? 'text-[#46b978]' : 'text-[#d9b664]'
                          }`}
                        >
                          {price} GP
                        </div>
                        {price !== basePrice ? (
                          <div className="text-[10px] font-mono tabular-nums text-stone-500 line-through">
                            {basePrice} GP
                          </div>
                        ) : (
                          <div className="text-[10px] font-mono tabular-nums text-stone-500">
                            each
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        {stagedCount > 0 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeItemFromStage(source, item.itemId);
                            }}
                            aria-label={`Remove one ${item.name}`}
                            title={`Remove 1 ${item.name} from offer`}
                            className="w-7 h-7 rounded-lg bg-[#16191e] hover:bg-rose-950/60 border border-white/10 hover:border-rose-500/40 text-stone-300 hover:text-rose-200 flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <Minus size={12} />
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={remaining <= 0}
                          onClick={(e) => {
                            e.stopPropagation();
                            addItemToStage(source, item.itemId, item.totalQuantity);
                          }}
                          aria-label={`Add one ${item.name}`}
                          title={`Add 1 ${item.name} (${price} GP)`}
                          className={`h-7 px-2 rounded-lg border text-[11px] font-mono font-semibold flex items-center justify-center gap-0.5 transition-colors ${
                            remaining > 0
                              ? stagedCount > 0
                                ? 'bg-[#46b978]/20 border-[#46b978]/50 text-[#46b978] hover:bg-[#46b978]/30 cursor-pointer'
                                : 'bg-[#16191e] hover:bg-[#d9b664] text-stone-200 hover:text-[#0b0d0e] border-white/12 cursor-pointer'
                              : 'bg-[#0b0d0e] border-white/5 text-stone-600 cursor-not-allowed'
                          }`}
                        >
                          {stagedCount > 0 ? (
                            <span>+{stagedCount}</span>
                          ) : (
                            <Plus size={12} />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    );
  };

  const playerLacksGold = goldDifference > 0 && player.gold < goldDifference;
  const merchantLacksGold = goldDifference < 0 && Math.abs(goldDifference) > merchant.gold;
  const isOfferEmpty = playerOffer.length === 0 && merchantOffer.length === 0;
  const canConfirmTrade = !isOfferEmpty && !playerLacksGold && !merchantLacksGold;

  return (
    <div
      data-testid="trade-modal"
      className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-md"
    >
      <div className="w-full max-w-4xl bg-[#111316] rounded-2xl shadow-2xl border border-white/12 flex flex-col h-[92vh] sm:h-[88vh] relative overflow-hidden">
        {/* DICE ROLLER OVERLAY */}
        {showDice && (
          <div className="absolute inset-0 z-[150] rounded-2xl overflow-hidden">
            <D20Roller
              title="Haggle Prices · CHA Check"
              subtitle={`Bartering with ${merchant.name} (1-20 vs DC 15)`}
              attribute="CHA"
              minRoll={1}
              maxRoll={20}
              rangeLabel="1-20"
              modifier={Math.floor((player.stats.cha - 10) / 2)}
              modifierLabel="CHA Mod"
              dc={15}
              targetLabel="DC"
              rollSpeed={diceSpeed}
              onComplete={onHaggleComplete}
            />
          </div>
        )}

        {/* Header */}
        <div className="flex justify-between items-center px-4 sm:px-5 py-3.5 border-b border-white/10 bg-[#16191e] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={assetService.getAvatarUrl(merchant.icon)}
              alt={merchant.name}
              className="w-10 h-10 rounded-xl object-cover border border-white/15 bg-[#0b0d0e] shrink-0"
            />
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-serif text-[#f3efe7] font-semibold tracking-tight truncate">
                Trading with {merchant.name}
              </h2>
              <div className="text-[11px] font-mono text-stone-400 tabular-nums truncate">
                {location.name} · Stability {location.stability}%
                {chaFavorPct !== 0 && (
                  <span className={`ml-2 ${chaFavorPct > 0 ? 'text-[#46b978]' : 'text-rose-400'}`}>
                    · CHA {chaFavorPct > 0 ? `+${chaFavorPct}%` : `${chaFavorPct}%`} Favor
                  </span>
                )}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Trade"
            className="p-1.5 rounded-lg bg-[#0b0d0e] border border-white/10 text-stone-300 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        {/* Category Filter Bar (Group by Type) */}
        <div className="px-4 py-2 bg-[#111316] border-b border-white/10 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar shrink-0">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="trade-filter-all"
              onClick={() => {
                audioService.playUiSound('click');
                setSelectedTypeFilter('ALL');
              }}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap border transition-colors cursor-pointer ${
                selectedTypeFilter === 'ALL'
                  ? 'bg-[#d9b664] text-[#0b0d0e] border-[#d9b664] font-semibold'
                  : 'bg-[#16191e] text-stone-400 border-white/10 hover:text-stone-200'
              }`}
            >
              All Types
            </button>
            {availableTypes.map((type) => (
              <button
                key={type}
                type="button"
                data-testid={`trade-filter-${type.toLowerCase()}`}
                onClick={() => {
                  audioService.playUiSound('click');
                  setSelectedTypeFilter(type);
                }}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap border transition-colors cursor-pointer ${
                  selectedTypeFilter === type
                    ? 'bg-[#d9b664] text-[#0b0d0e] border-[#d9b664] font-semibold'
                    : 'bg-[#16191e] text-stone-400 border-white/10 hover:text-stone-200'
                }`}
              >
                {TRADE_TYPE_LABELS[type]}
              </button>
            ))}
          </div>

          <span className="hidden md:inline text-[10px] font-mono text-stone-500 whitespace-nowrap shrink-0">
            Grouped by Type &amp; Name
          </span>
        </div>

        {/* Mobile Column Switcher */}
        <div className="sm:hidden grid grid-cols-2 border-b border-white/10 bg-[#111316] shrink-0">
          <button
            type="button"
            onClick={() => setMobilePane('MERCHANT')}
            className={`py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              mobilePane === 'MERCHANT'
                ? 'border-[#d9b664] text-[#d9b664] bg-[#16191e]'
                : 'border-transparent text-stone-400'
            }`}
          >
            {merchant.name} ({merchant.gold}g)
          </button>
          <button
            type="button"
            onClick={() => setMobilePane('PLAYER')}
            className={`py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              mobilePane === 'PLAYER'
                ? 'border-[#d9b664] text-[#d9b664] bg-[#16191e]'
                : 'border-transparent text-stone-400'
            }`}
          >
            Your Bag ({player.gold}g)
          </button>
        </div>

        {/* Two-Column Inventory Lists */}
        <div className="flex-1 flex overflow-hidden bg-[#0b0d0e] min-h-0">
          {/* LEFT: Player Bag */}
          <div
            className={`flex-1 sm:border-r border-white/10 flex-col min-w-0 ${
              mobilePane === 'PLAYER' ? 'flex' : 'hidden sm:flex'
            }`}
          >
            <div className="px-4 py-2.5 bg-[#111316] border-b border-white/8 text-xs font-medium text-stone-300 flex justify-between items-center shrink-0">
              <span className="flex items-center gap-1.5">
                <span>Your Bag</span>
                <span className="text-stone-500">·</span>
                <span className="font-mono tabular-nums text-[#d9b664] flex items-center gap-1">
                  <Coins size={12} />
                  {player.gold}g
                </span>
              </span>
              {sellMultiplier !== 1 && (
                <span
                  className={`font-mono text-[10px] ${
                    sellMultiplier > 1 ? 'text-[#46b978]' : 'text-rose-400'
                  }`}
                >
                  {Math.round(sellMultiplier * 100)}% Sell Rate
                </span>
              )}
            </div>
            {renderGroupedInventoryColumn(playerGroups, playerStagedCounts, 'player')}
          </div>

          {/* RIGHT: Merchant Wares */}
          <div
            className={`flex-1 flex-col min-w-0 ${
              mobilePane === 'MERCHANT' ? 'flex' : 'hidden sm:flex'
            }`}
          >
            <div className="px-4 py-2.5 bg-[#111316] border-b border-white/8 text-xs font-medium text-stone-300 flex justify-between items-center gap-2 shrink-0">
              <span className="flex items-center gap-1.5 truncate">
                <span className="truncate">{merchant.name}&apos;s Wares</span>
                <span className="text-stone-500">·</span>
                <span
                  data-testid="merchant-gold"
                  className="font-mono tabular-nums text-[#d9b664] flex items-center gap-1 shrink-0"
                >
                  <Coins size={12} />
                  {merchant.gold}g
                </span>
              </span>
              {buyMultiplier !== 1 && (
                <span
                  className={`font-mono text-[10px] shrink-0 ${
                    buyMultiplier < 1 ? 'text-[#46b978]' : 'text-rose-400'
                  }`}
                >
                  {Math.round(buyMultiplier * 100)}% Buy Cost
                </span>
              )}
            </div>
            {renderGroupedInventoryColumn(merchantGroups, merchantStagedCounts, 'merchant')}
          </div>
        </div>

        {/* Bottom Staged Offer Tray & Trade Execution */}
        <div className="p-3.5 sm:p-4 bg-[#16191e] border-t border-white/10 shrink-0 space-y-3">
          {/* Grouped Staged Items (With Icons, Names, Quantities & Prices) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {/* Player Offering */}
            <div className="bg-[#111316] border border-white/8 rounded-xl p-2.5">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[10px] uppercase tracking-wider font-semibold text-stone-400">
                  Offering · <span className="font-mono text-[#46b978]">{playerValue} GP</span>
                </span>
                {(playerOffer.length > 0 || merchantOffer.length > 0) && (
                  <button
                    type="button"
                    data-testid="trade-clear-btn"
                    onClick={() => {
                      audioService.playUiSound('click');
                      setPlayerOffer([]);
                      setMerchantOffer([]);
                    }}
                    className="inline-flex items-center gap-1 text-[10px] font-mono text-stone-400 hover:text-rose-300 cursor-pointer"
                  >
                    <RotateCcw size={10} />
                    Clear All
                  </button>
                )}
              </div>

              {groupedPlayerOffer.length === 0 ? (
                <div className="text-[11px] text-stone-500 py-1">
                  Click items in Your Bag to offer them for sale.
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto pr-1">
                  {groupedPlayerOffer.map((g) => (
                    <button
                      key={g.itemId}
                      type="button"
                      data-testid={`staged-offer-player-${g.itemId}`}
                      onClick={() => removeItemFromStage('player', g.itemId)}
                      title={`Click to remove 1 ${g.name} (${g.unitPrice} GP each)`}
                      className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#0b0d0e] border border-white/12 hover:border-rose-500/60 text-stone-200 transition-colors cursor-pointer"
                    >
                      <img
                        src={assetService.getItemUrl(g.icon)}
                        alt={g.name}
                        className="w-4 h-4 object-contain shrink-0"
                      />
                      <span className="text-[11px] font-medium truncate max-w-[110px]">
                        {g.name}
                      </span>
                      {g.quantity > 1 && (
                        <span className="text-[10px] font-mono text-stone-400 tabular-nums">
                          x{g.quantity}
                        </span>
                      )}
                      <span className="text-[10px] font-mono text-[#46b978] tabular-nums">
                        {g.totalPrice}g
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Merchant Requesting */}
            <div className="bg-[#111316] border border-white/8 rounded-xl p-2.5">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[10px] uppercase tracking-wider font-semibold text-stone-400">
                  Requesting · <span className="font-mono text-[#d9b664]">{merchantValue} GP</span>
                </span>
                <span className="text-[10px] font-mono text-stone-500 tabular-nums">
                  {merchantOffer.length} {merchantOffer.length === 1 ? 'unit' : 'units'}
                </span>
              </div>

              {groupedMerchantOffer.length === 0 ? (
                <div className="text-[11px] text-stone-500 py-1">
                  Click items in {merchant.name}&apos;s Wares to buy them.
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto pr-1">
                  {groupedMerchantOffer.map((g) => (
                    <button
                      key={g.itemId}
                      type="button"
                      data-testid={`staged-offer-merchant-${g.itemId}`}
                      onClick={() => removeItemFromStage('merchant', g.itemId)}
                      title={`Click to remove 1 ${g.name} (${g.unitPrice} GP each)`}
                      className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#0b0d0e] border border-white/12 hover:border-rose-500/60 text-stone-200 transition-colors cursor-pointer"
                    >
                      <img
                        src={assetService.getItemUrl(g.icon)}
                        alt={g.name}
                        className="w-4 h-4 object-contain shrink-0"
                      />
                      <span className="text-[11px] font-medium truncate max-w-[110px]">
                        {g.name}
                      </span>
                      {g.quantity > 1 && (
                        <span className="text-[10px] font-mono text-stone-400 tabular-nums">
                          x{g.quantity}
                        </span>
                      )}
                      <span className="text-[10px] font-mono text-[#d9b664] tabular-nums">
                        {g.totalPrice}g
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Net Balance, Haggle & Trade Button Row */}
          <div className="flex items-center justify-between gap-2 bg-[#111316] border border-white/8 px-4 py-2.5 rounded-xl">
            <div>
              <div className="text-[10px] text-stone-500 uppercase tracking-wider">Net Balance</div>
              <div
                className={`text-base sm:text-lg font-bold font-mono tabular-nums ${
                  goldDifference > 0 ? 'text-rose-400' : 'text-[#46b978]'
                }`}
              >
                {goldDifference > 0
                  ? `You Pay ${goldDifference} GP`
                  : goldDifference < 0
                    ? `You Receive +${Math.abs(goldDifference)} GP`
                    : 'Even Trade (0 GP)'}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex flex-col items-center">
                <button
                  type="button"
                  onClick={handleHaggleClick}
                  disabled={hasHaggled}
                  className={`text-xs px-3 py-2 rounded-lg border font-semibold uppercase tracking-wider transition-colors whitespace-nowrap ${
                    hasHaggled
                      ? 'opacity-45 cursor-not-allowed border-white/8 text-stone-500'
                      : 'border-[#d9b664]/50 text-[#d9b664] hover:bg-[#d9b664] hover:text-[#0b0d0e] cursor-pointer'
                  }`}
                >
                  {hasHaggled ? 'Deal Set' : 'Haggle (CHA)'}
                </button>
                {haggleMessage && (
                  <span
                    className={`text-[10px] mt-0.5 ${
                      buyMultiplier < 1 ? 'text-[#46b978]' : 'text-rose-400'
                    }`}
                  >
                    {haggleMessage}
                  </span>
                )}
              </div>

              <button
                type="button"
                data-testid="trade-confirm-btn"
                onClick={handleConfirmTrade}
                disabled={!canConfirmTrade}
                className={`px-5 py-2 rounded-lg font-semibold text-xs uppercase tracking-wider transition-colors whitespace-nowrap ${
                  !canConfirmTrade
                    ? 'bg-[#16191e] text-stone-500 border border-white/8 cursor-not-allowed'
                    : 'bg-[#d9b664] text-[#0b0d0e] hover:bg-[#e5c77e] cursor-pointer'
                }`}
              >
                {playerLacksGold
                  ? 'Not Enough Gold'
                  : merchantLacksGold
                    ? `Max ${merchant.gold}g`
                    : 'Confirm Trade'}
              </button>
            </div>
          </div>

          {merchantLacksGold && (
            <div
              data-testid="merchant-gold-warning"
              className="text-[11px] text-rose-400 text-center"
            >
              {merchant.name} only has {merchant.gold} GP available — request wares or remove items
              from your offer.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
