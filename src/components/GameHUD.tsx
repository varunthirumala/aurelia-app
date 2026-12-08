import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Coins,
  Flame,
  Magnet,
  Pause,
  Shield,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { PowerUpType, RunTelemetry } from '../types/game';
import { BIOMES } from '../data/gameData';

interface GameHUDProps {
  telemetry: RunTelemetry;
  highScore: number;
  muted: boolean;
  onPause: () => void;
  onToggleMute: () => void;
  onMobileAction: (action: 'left' | 'right' | 'jump' | 'slide') => void;
}

const POWERUP_META: Record<
  PowerUpType,
  { label: string; barColor: string; textColor: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  [PowerUpType.MAGNET]: {
    label: 'Magnet',
    barColor: 'bg-rose-500',
    textColor: 'text-rose-300',
    Icon: Magnet,
  },
  [PowerUpType.SHIELD]: {
    label: 'Aegis Shield',
    barColor: 'bg-sky-400',
    textColor: 'text-sky-300',
    Icon: Shield,
  },
  [PowerUpType.SPEED_BOOST]: {
    label: 'Solar Surge',
    barColor: 'bg-amber-400',
    textColor: 'text-amber-300',
    Icon: Flame,
  },
  [PowerUpType.MULTIPLIER]: {
    label: '2x Score',
    barColor: 'bg-emerald-400',
    textColor: 'text-emerald-300',
    Icon: Sparkles,
  },
};

export const GameHUD: React.FC<GameHUDProps> = ({
  telemetry,
  highScore,
  muted,
  onPause,
  onToggleMute,
  onMobileAction,
}) => {
  const biomeCfg = BIOMES[telemetry.biome];

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-6">
      {/* Top Bar: Score/Distance Left, Coins & Pause Right */}
      <div className="flex items-start justify-between gap-4">
        {/* Left Telemetry Cluster */}
        <div className="bg-[#0b0f0e]/85 border border-[#d4af37]/25 rounded-xl px-4 py-2.5 min-w-[168px]">
          <div className="flex items-baseline gap-2.5">
            <span className="font-mono-num text-2xl sm:text-3xl font-bold tracking-tight text-[#fef7e6]">
              {telemetry.score.toLocaleString()}
            </span>
            {telemetry.multiplier > 1 && (
              <span className="font-mono-num text-xs font-bold text-emerald-400">
                {telemetry.multiplier}x
              </span>
            )}
          </div>
          <div className="mt-0.5 flex items-center gap-2 text-xs text-[#b8b2a6]">
            <span className="font-mono-num">{telemetry.distance.toLocaleString()}m</span>
            <span aria-hidden="true">·</span>
            <span className="truncate max-w-[140px]">{biomeCfg.name}</span>
          </div>
          {highScore > 0 && telemetry.score > highScore && (
            <div className="mt-1 text-[11px] font-semibold text-amber-400">
              New Best Run
            </div>
          )}
        </div>

        {/* Right Coins + Actions */}
        <div className="pointer-events-auto flex items-center gap-2.5">
          <div className="flex items-center gap-2 bg-[#0b0f0e]/85 border border-[#d4af37]/25 rounded-xl px-3.5 py-2.5">
            <Coins className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="font-mono-num text-base sm:text-lg font-bold text-amber-200">
              {telemetry.coins.toLocaleString()}
            </span>
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="flex items-center justify-center w-11 h-11 rounded-xl bg-[#0b0f0e]/85 border border-white/15 text-[#e6dfd3] hover:border-amber-400/50 hover:text-amber-300 transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
          </button>

          <button
            type="button"
            onClick={onPause}
            aria-label="Pause game"
            className="flex items-center justify-center w-11 h-11 rounded-xl bg-[#0b0f0e]/85 border border-white/15 text-[#e6dfd3] hover:border-amber-400/50 hover:text-amber-300 transition-colors cursor-pointer"
          >
            <Pause className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Center-Top Non-Blocking Event Banners & Sharp Turn Cue */}
      <div className="flex flex-col items-center gap-3 my-auto -mt-12">
        {telemetry.turnPrompt.active && (
          <button
            type="button"
            onClick={() => onMobileAction(telemetry.turnPrompt.direction)}
            className="pointer-events-auto flex items-center gap-3 px-6 py-3 rounded-xl bg-[#181207]/95 border-2 border-amber-400 text-amber-100 shadow-lg cursor-pointer"
          >
            {telemetry.turnPrompt.direction === 'left' ? (
              <>
                <ArrowLeft className="w-6 h-6 text-amber-400" />
                <span className="font-display text-lg font-bold tracking-wider whitespace-nowrap">
                  TURN LEFT
                </span>
              </>
            ) : (
              <>
                <span className="font-display text-lg font-bold tracking-wider whitespace-nowrap">
                  TURN RIGHT
                </span>
                <ArrowRight className="w-6 h-6 text-amber-400" />
              </>
            )}
          </button>
        )}

        {telemetry.bannerMessage && !telemetry.turnPrompt.active && (
          <div className="bg-[#0b0f0e]/88 border border-[#d4af37]/35 px-5 py-2 rounded-lg text-center">
            <span className="font-display text-sm sm:text-base font-semibold tracking-wider text-amber-200">
              {telemetry.bannerMessage}
            </span>
          </div>
        )}

        {telemetry.stumbleWarning && (
          <div className="bg-red-950/90 border border-red-500/50 px-4 py-1.5 rounded-lg">
            <span className="text-xs font-semibold tracking-wide text-red-200">
              Guardian Right Behind You — Stay Clean
            </span>
          </div>
        )}
      </div>

      {/* Bottom Dock: Active Power-Up Timers & Subtle Controls Reminder */}
      <div className="flex flex-col items-center gap-2.5">
        {telemetry.activePowerUps.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {telemetry.activePowerUps.map((pu) => {
              const meta = POWERUP_META[pu.type];
              const Icon = meta.Icon;
              const pct = Math.max(0, Math.min(100, (pu.remaining / pu.duration) * 100));
              return (
                <div
                  key={pu.type}
                  className="bg-[#0b0f0e]/90 border border-white/15 rounded-lg px-3 py-2 min-w-[132px]"
                >
                  <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                    <span className={`flex items-center gap-1.5 font-semibold ${meta.textColor}`}>
                      <Icon className="w-3.5 h-3.5" />
                      {meta.label}
                    </span>
                    <span className="font-mono-num text-[#d6d0c4]">
                      {pu.remaining.toFixed(1)}s
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${meta.barColor}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="hidden sm:flex items-center gap-3 text-[11px] text-[#d6d0c4]/75 bg-[#0b0f0e]/70 px-3.5 py-1 rounded-lg border border-white/10">
          <span>A / D or Arrows: Move & Turn</span>
          <span aria-hidden="true">·</span>
          <span>W / Space: Jump</span>
          <span aria-hidden="true">·</span>
          <span>S / Down: Slide</span>
          <span aria-hidden="true">·</span>
          <span>Esc: Pause</span>
        </div>
      </div>
    </div>
  );
};
