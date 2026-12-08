import React from 'react';
import { Coins, Flame, Magnet, Shield, Sparkles, X } from 'lucide-react';
import { SaveData, UpgradeId } from '../types/game';
import { getUpgradeCost, UPGRADES } from '../data/gameData';

interface ShopModalProps {
  save: SaveData;
  onBuyUpgrade: (id: UpgradeId) => void;
  onClose: () => void;
}

const UPGRADE_ICONS: Record<UpgradeId, React.ComponentType<{ className?: string }>> = {
  magnet: Magnet,
  shield: Shield,
  boost: Flame,
  multiplier: Sparkles,
  coinValue: Coins,
};

export const ShopModal: React.FC<ShopModalProps> = ({ save, onBuyUpgrade, onClose }) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#060908]/84 p-4">
      <div className="w-full max-w-2xl max-h-[88vh] flex flex-col bg-[#0f1413] border border-[#d4af37]/30 rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-white/10">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#fef7e6] tracking-wider">
              Relic Upgrades
            </h2>
            <p className="text-xs text-[#a8a296] mt-0.5">
              Strengthen your expedition relics using temple coins
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 text-sm font-mono-num font-bold text-amber-300">
              <Coins className="w-4 h-4 text-amber-400" />
              ∞ Unlimited
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close shop"
              className="flex items-center justify-center w-9 h-9 rounded-lg bg-white/8 hover:bg-white/15 text-[#e6dfd3] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Upgrade List */}
        <div className="overflow-y-auto p-5 sm:p-6 divide-y divide-white/10">
          {UPGRADES.map((up) => {
            const level = save.upgrades[up.id] ?? 0;
            const maxed = level >= up.maxLevel;
            const cost = getUpgradeCost(up.id, level);
            const Icon = UPGRADE_ICONS[up.id];

            return (
              <div
                key={up.id}
                className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="flex items-center justify-center w-11 h-11 rounded-xl bg-amber-500/12 border border-amber-400/25 text-amber-300 shrink-0 mt-0.5">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h3 className="text-base font-semibold text-[#fef7e6]">{up.name}</h3>
                      <span className="text-xs text-amber-300/90 font-mono-num">
                        Lv. {level}/{up.maxLevel} · {up.effectLabel(level)}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-[#b2aca0] mt-1">{up.description}</p>

                    {/* Level Progression Bars */}
                    <div className="flex items-center gap-1.5 mt-2.5">
                      {Array.from({ length: up.maxLevel }).map((_, i) => (
                        <div
                          key={i}
                          className={`h-1.5 w-8 rounded-full ${
                            i < level ? 'bg-amber-400' : 'bg-white/12'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <div className="shrink-0">
                  {maxed ? (
                    <span className="inline-block px-4 py-2 text-xs font-semibold text-emerald-400">
                      Max Level
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onBuyUpgrade(up.id)}
                      className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#140e04] font-semibold text-xs sm:text-sm transition-colors cursor-pointer whitespace-nowrap min-w-[116px]"
                    >
                      <Coins className="w-3.5 h-3.5" />
                      <span className="font-mono-num">{cost}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
