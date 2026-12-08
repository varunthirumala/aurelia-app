import React from 'react';
import {
  Coins,
  Gift,
  Play,
  Settings,
  ShoppingBag,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { SaveData } from '../types/game';
import { getCharacterDef } from '../data/gameData';

interface MainMenuProps {
  save: SaveData;
  hasDailyReward: boolean;
  onPlay: () => void;
  onOpenCharacters: () => void;
  onOpenShop: () => void;
  onOpenScores: () => void;
  onOpenDaily: () => void;
  onOpenSettings: () => void;
  onToggleMute: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  save,
  hasDailyReward,
  onPlay,
  onOpenCharacters,
  onOpenShop,
  onOpenScores,
  onOpenDaily,
  onOpenSettings,
  onToggleMute,
}) => {
  const activeChar = getCharacterDef(save.selectedCharacter);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-5 sm:p-8">
      {/* Subtle Top Scrim for Title Legibility without blocking 3D scenery */}
      <div className="pointer-events-none fixed inset-x-0 top-0 h-56 bg-gradient-to-b from-[#070a09]/85 via-[#070a09]/40 to-transparent -z-10" />
      <div className="pointer-events-none fixed inset-x-0 bottom-0 h-52 bg-gradient-to-t from-[#070a09]/92 via-[#070a09]/55 to-transparent -z-10" />

      {/* Top Strip: Balances & Audio Toggle */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-4 text-xs sm:text-sm text-[#ddd6c8]">
          <span className="flex items-center gap-1.5 font-mono-num font-bold text-amber-300">
            <Coins className="w-4 h-4 text-amber-400" />
            ∞ Unlimited
          </span>
          <span aria-hidden="true" className="text-white/30">·</span>
          <span>
            Best <strong className="font-mono-num text-white">{save.highScore.toLocaleString()}</strong>
          </span>
          <span aria-hidden="true" className="hidden sm:inline text-white/30">·</span>
          <span className="hidden sm:inline text-[#b8b2a6]">
            Explorer: <strong className="text-[#f4efe6] font-medium">{activeChar.name}</strong>
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={save.settings.audio.muted ? 'Unmute audio' : 'Mute audio'}
          className="pointer-events-auto flex items-center justify-center w-10 h-10 rounded-xl bg-[#0e1312]/90 border border-[#d4af37]/25 text-[#f4efe6] hover:border-amber-400 hover:text-amber-300 transition-colors cursor-pointer"
        >
          {save.settings.audio.muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
        </button>
      </div>

      {/* Sculpted Game Logo & Subtitle (upper-center, keeping explorer visible below) */}
      <div className="flex flex-col items-center text-center mt-2 sm:mt-4 mb-auto">
        <p className="text-xs sm:text-sm tracking-[0.28em] text-amber-300/90 font-semibold uppercase mb-1.5">
          Sanctuary of the Sun Idol
        </p>
        <h1 className="font-display text-4xl sm:text-6xl font-extrabold tracking-wide text-[#fef7e6] drop-shadow-[0_4px_20px_rgba(0,0,0,0.8)] [text-wrap:balance]">
          AURELIA
        </h1>
        <p className="font-display text-base sm:text-xl tracking-[0.22em] text-amber-400 mt-1">
          TEMPLE ESCAPE
        </p>
      </div>

      {/* Bottom Unified Action & Navigation Dock */}
      <div className="pointer-events-auto flex flex-col items-center gap-4 w-full max-w-3xl mx-auto">
        {/* Dominant Single Primary CTA */}
        <button
          type="button"
          onClick={onPlay}
          className="group flex items-center justify-center gap-3 px-10 py-4 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-[#140e04] font-display text-lg sm:text-xl font-bold tracking-wider shadow-[0_10px_30px_rgba(245,158,11,0.38)] transition-all cursor-pointer whitespace-nowrap"
        >
          <Play className="w-6 h-6 fill-current" />
          PLAY NOW
        </button>

        {/* Compact Horizontal Bottom Dock (Zero Side-Panel Clutter) */}
        <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-2.5 bg-[#0c1110]/92 border border-[#d4af37]/25 rounded-2xl p-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={onOpenCharacters}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-[#efe8dc] hover:bg-white/10 hover:text-amber-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Users className="w-4 h-4 text-amber-400" />
            Characters
          </button>

          <button
            type="button"
            onClick={onOpenShop}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-[#efe8dc] hover:bg-white/10 hover:text-amber-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ShoppingBag className="w-4 h-4 text-amber-400" />
            Shop
          </button>

          <button
            type="button"
            onClick={onOpenDaily}
            className="relative flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-[#efe8dc] hover:bg-white/10 hover:text-amber-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Gift className="w-4 h-4 text-emerald-400" />
            Daily Rewards
            {hasDailyReward && (
              <span className="ml-0.5 text-[11px] font-bold text-emerald-400">
                Ready
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenScores}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-[#efe8dc] hover:bg-white/10 hover:text-amber-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Trophy className="w-4 h-4 text-amber-400" />
            High Scores
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-[#efe8dc] hover:bg-white/10 hover:text-amber-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Settings className="w-4 h-4 text-[#b8b2a6]" />
            Settings
          </button>
        </div>
      </div>
    </div>
  );
};
