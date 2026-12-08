import React from 'react';
import { Home, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { AudioSettings } from '../types/game';

interface PauseMenuProps {
  audio: AudioSettings;
  onResume: () => void;
  onRestart: () => void;
  onMainMenu: () => void;
  onChangeAudio: (next: AudioSettings) => void;
}

export const PauseMenu: React.FC<PauseMenuProps> = ({
  audio,
  onResume,
  onRestart,
  onMainMenu,
  onChangeAudio,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#060908]/80 p-4">
      <div className="w-full max-w-sm bg-[#0f1413] border border-[#d4af37]/30 rounded-2xl p-6 shadow-2xl">
        <h2 className="font-display text-2xl font-bold text-center text-[#fef7e6] tracking-wider">
          PAUSED
        </h2>
        <p className="text-xs text-center text-[#a8a296] mt-1">
          The Guardian waits in the shadows
        </p>

        {/* Primary Controls */}
        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full flex items-center justify-center gap-2.5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#140e04] font-display font-bold tracking-wider transition-colors cursor-pointer"
          >
            <Play className="w-5 h-5 fill-current" />
            RESUME
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="w-full flex items-center justify-center gap-2.5 py-3 rounded-xl bg-white/10 hover:bg-white/16 text-[#f4efe6] font-medium text-sm transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 text-amber-400" />
            Restart Run
          </button>

          <button
            type="button"
            onClick={onMainMenu}
            className="w-full flex items-center justify-center gap-2.5 py-3 rounded-xl bg-white/5 hover:bg-white/12 text-[#d6cfc2] font-medium text-sm transition-colors cursor-pointer"
          >
            <Home className="w-4 h-4 text-[#a8a296]" />
            Main Menu
          </button>
        </div>

        {/* Quick Sound Controls */}
        <div className="mt-6 pt-5 border-t border-white/10 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#c9c2b5]">Audio</span>
            <button
              type="button"
              onClick={() => onChangeAudio({ ...audio, muted: !audio.muted })}
              className="flex items-center gap-1.5 text-xs font-medium text-amber-300 hover:text-amber-200 cursor-pointer"
            >
              {audio.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              {audio.muted ? 'Muted' : 'Sound On'}
            </button>
          </div>

          <label className="flex flex-col gap-1.5">
            <div className="flex justify-between text-xs text-[#a8a296]">
              <span>Music</span>
              <span className="font-mono-num">{Math.round(audio.musicVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={audio.musicVolume}
              onChange={(e) =>
                onChangeAudio({ ...audio, musicVolume: parseFloat(e.target.value), muted: false })
              }
              className="temple-slider w-full"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <div className="flex justify-between text-xs text-[#a8a296]">
              <span>Sound Effects</span>
              <span className="font-mono-num">{Math.round(audio.sfxVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={audio.sfxVolume}
              onChange={(e) =>
                onChangeAudio({ ...audio, sfxVolume: parseFloat(e.target.value), muted: false })
              }
              className="temple-slider w-full"
            />
          </label>
        </div>
      </div>
    </div>
  );
};
