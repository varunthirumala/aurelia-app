import React from 'react';
import { Coins, Trophy, X } from 'lucide-react';
import { SaveData } from '../types/game';
import { getCharacterDef } from '../data/gameData';

interface HighScoresModalProps {
  save: SaveData;
  onClose: () => void;
}

export const HighScoresModal: React.FC<HighScoresModalProps> = ({ save, onClose }) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#060908]/84 p-4">
      <div className="w-full max-w-xl max-h-[86vh] flex flex-col bg-[#0f1413] border border-[#d4af37]/30 rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <Trophy className="w-5 h-5 text-amber-400" />
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#fef7e6] tracking-wider">
              Hall of Explorers
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close high scores"
            className="flex items-center justify-center w-9 h-9 rounded-lg bg-white/8 hover:bg-white/15 text-[#e6dfd3] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Career Summary Strip */}
        <div className="grid grid-cols-3 gap-4 px-6 py-4 bg-white/[0.03] border-b border-white/10">
          <div>
            <div className="text-xs text-[#9c968b]">Best Score</div>
            <div className="font-mono-num text-lg font-bold text-amber-300 mt-0.5">
              {save.highScore.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#9c968b]">Total Distance</div>
            <div className="font-mono-num text-lg font-bold text-[#fef7e6] mt-0.5">
              {save.totalDistance.toLocaleString()} m
            </div>
          </div>
          <div>
            <div className="text-xs text-[#9c968b]">Total Runs</div>
            <div className="font-mono-num text-lg font-bold text-[#fef7e6] mt-0.5">
              {save.totalRuns.toLocaleString()}
            </div>
          </div>
        </div>

        {/* Leaderboard Table */}
        <div className="overflow-y-auto p-6">
          {save.highScores.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm text-[#c7c0b3]">No recorded runs yet.</p>
              <p className="text-xs text-[#8f897e] mt-1">
                Start your escape through Aurelia to set your first record.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/10">
              {save.highScores.map((entry, idx) => {
                const char = getCharacterDef(entry.characterId);
                return (
                  <div
                    key={entry.id}
                    className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span
                        className={`font-mono-num text-sm font-bold w-6 text-right ${
                          idx === 0
                            ? 'text-amber-400'
                            : idx === 1
                              ? 'text-slate-300'
                              : idx === 2
                                ? 'text-amber-600'
                                : 'text-[#7c776d]'
                        }`}
                      >
                        {idx + 1}.
                      </span>
                      <div className="min-w-0">
                        <div className="font-mono-num text-base font-bold text-[#fef7e6]">
                          {entry.score.toLocaleString()}
                        </div>
                        <div className="text-xs text-[#9c968b] truncate">
                          {char.name} · {entry.distance.toLocaleString()}m · {entry.date}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 font-mono-num text-xs font-semibold text-amber-300 shrink-0">
                      <Coins className="w-3.5 h-3.5 text-amber-400" />
                      {entry.coins}
                    </div>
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
