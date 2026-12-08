import React from 'react';
import { Check, Coins, Gift, X } from 'lucide-react';
import { SaveData } from '../types/game';
import { DAILY_REWARDS } from '../data/gameData';

interface DailyRewardsModalProps {
  save: SaveData;
  canClaim: boolean;
  justClaimedCoins: number | null;
  onClaim: () => void;
  onClose: () => void;
}

export const DailyRewardsModal: React.FC<DailyRewardsModalProps> = ({
  save,
  canClaim,
  justClaimedCoins,
  onClaim,
  onClose,
}) => {
  const currentIdx = save.dailyReward.streak % DAILY_REWARDS.length;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#060908]/84 p-4">
      <div className="w-full max-w-2xl bg-[#0f1413] border border-[#d4af37]/30 rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-white/10">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#fef7e6] tracking-wider">
              Daily Temple Tribute
            </h2>
            <p className="text-xs text-[#a8a296] mt-0.5">
              Return each day to collect escalating coin caches
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close daily rewards"
            className="flex items-center justify-center w-9 h-9 rounded-lg bg-white/8 hover:bg-white/15 text-[#e6dfd3] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          {justClaimedCoins !== null && (
            <div className="mb-5 px-4 py-3 rounded-xl bg-emerald-950/80 border border-emerald-500/40 text-sm text-emerald-200 flex items-center justify-between">
              <span>Daily tribute claimed successfully!</span>
              <span className="font-mono-num font-bold text-amber-300">
                +{justClaimedCoins} coins
              </span>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {DAILY_REWARDS.map((tier, idx) => {
              const isPast = idx < currentIdx;
              const isToday = idx === currentIdx && canClaim;
              const isGrand = idx === DAILY_REWARDS.length - 1;

              return (
                <div
                  key={tier.day}
                  className={`rounded-xl p-3.5 border flex flex-col justify-between gap-2 ${
                    isGrand ? 'col-span-2 sm:col-span-2' : ''
                  } ${
                    isToday
                      ? 'bg-amber-500/15 border-amber-400'
                      : isPast
                        ? 'bg-emerald-950/35 border-emerald-500/30'
                        : 'bg-white/4 border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#a8a296]">Day {tier.day}</span>
                    {isPast && <Check className="w-4 h-4 text-emerald-400" />}
                    {isToday && <Gift className="w-4 h-4 text-amber-400" />}
                  </div>

                  <div>
                    <div className="flex items-center gap-1.5 font-mono-num text-lg font-bold text-amber-300">
                      <Coins className="w-4 h-4 text-amber-400" />
                      {tier.coins}
                    </div>
                    <div className="text-xs text-[#c7c0b3] mt-0.5">{tier.label}</div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-6 flex items-center justify-between gap-4">
            <div className="text-xs text-[#a8a296]">
              {canClaim
                ? `Day ${currentIdx + 1} reward ready to collect`
                : 'Today’s reward has been claimed. Come back tomorrow!'}
            </div>

            {canClaim ? (
              <button
                type="button"
                onClick={onClaim}
                className="px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#140e04] font-display font-bold text-sm tracking-wider transition-colors cursor-pointer whitespace-nowrap"
              >
                CLAIM +{DAILY_REWARDS[currentIdx].coins}
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/16 text-sm text-[#f4efe6] transition-colors cursor-pointer whitespace-nowrap"
              >
                Done
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
