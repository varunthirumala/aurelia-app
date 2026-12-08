import React from 'react';
import { Coins, HeartPulse, Home, RotateCcw, Trophy } from 'lucide-react';
import { RunTelemetry } from '../types/game';

interface GameOverScreenProps {
  telemetry: RunTelemetry;
  bestScore: number;
  totalBankCoins: number;
  isNewBest: boolean;
  onRevive: (cost: number) => void;
  onPlayAgain: () => void;
  onMainMenu: () => void;
}

export const GameOverScreen: React.FC<GameOverScreenProps> = ({
  telemetry,
  bestScore,
  isNewBest,
  onRevive,
  onPlayAgain,
  onMainMenu,
}) => {
  const reviveCosts = [50, 120, 250];
  const reviveCost = reviveCosts[Math.min(telemetry.revivesUsed, reviveCosts.length - 1)];

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#070908]/82 p-4">
      <div className="w-full max-w-md bg-[#0f1413] border border-[#d4af37]/30 rounded-2xl p-6 sm:p-7 shadow-2xl">
        <div className="text-center">
          {isNewBest && (
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-400 mb-1.5">
              <Trophy className="w-4 h-4" />
              New Personal Record
            </div>
          )}
          <h2 className="font-display text-3xl font-extrabold text-[#fef7e6] tracking-wider">
            RUN ENDED
          </h2>
          <p className="text-sm text-[#c7a896] mt-1">{telemetry.lastDeathReason}</p>
        </div>

        {/* Clean Unboxed Stats Grid */}
        <div className="mt-6 grid grid-cols-2 gap-y-4 gap-x-6 py-4 border-y border-white/10">
          <div>
            <div className="text-xs text-[#9c968b]">Final Score</div>
            <div className="font-mono-num text-2xl font-bold text-[#fef7e6] mt-0.5">
              {telemetry.score.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#9c968b]">Best Score</div>
            <div className="font-mono-num text-2xl font-bold text-amber-300 mt-0.5">
              {Math.max(bestScore, telemetry.score).toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#9c968b]">Distance</div>
            <div className="font-mono-num text-lg font-semibold text-[#e5dfd2] mt-0.5">
              {telemetry.distance.toLocaleString()} m
            </div>
          </div>
          <div>
            <div className="text-xs text-[#9c968b]">Coins Collected</div>
            <div className="font-mono-num text-lg font-semibold text-amber-300 mt-0.5 flex items-center gap-1.5">
              <Coins className="w-4 h-4 text-amber-400" />
              +{telemetry.coins.toLocaleString()}
            </div>
          </div>
        </div>

        {/* Action Stack */}
        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={() => onRevive(reviveCost)}
            className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <HeartPulse className="w-4 h-4" />
              Revive & Continue
            </span>
            <span className="font-mono-num flex items-center gap-1">
              <Coins className="w-3.5 h-3.5" />
              {reviveCost}
            </span>
          </button>

          <button
            type="button"
            onClick={onPlayAgain}
            className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#140e04] font-display font-bold tracking-wider transition-colors cursor-pointer"
          >
            <RotateCcw className="w-5 h-5" />
            PLAY AGAIN
          </button>

          <button
            type="button"
            onClick={onMainMenu}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-white/6 hover:bg-white/12 text-[#ded8cb] font-medium text-sm transition-colors cursor-pointer"
          >
            <Home className="w-4 h-4 text-[#a8a296]" />
            Main Menu
          </button>
        </div>

        <div className="mt-4 text-center text-xs text-[#9c968b]">
          Vault Balance: <span className="font-mono-num text-amber-300">∞ Unlimited</span>
        </div>
      </div>
    </div>
  );
};
