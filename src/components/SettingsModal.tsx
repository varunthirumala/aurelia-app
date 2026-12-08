import React, { useState } from 'react';
import { RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
import { GameSettings } from '../types/game';

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onResetProgress: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onChange,
  onResetProgress,
  onClose,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);

  const updateAudio = (patch: Partial<GameSettings['audio']>) => {
    onChange({
      ...settings,
      audio: { ...settings.audio, ...patch },
    });
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#060908]/84 p-4">
      <div className="w-full max-w-md max-h-[88vh] flex flex-col bg-[#0f1413] border border-[#d4af37]/30 rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-white/10">
          <h2 className="font-display text-xl font-bold text-[#fef7e6] tracking-wider">
            Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="flex items-center justify-center w-9 h-9 rounded-lg bg-white/8 hover:bg-white/15 text-[#e6dfd3] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-6 flex flex-col gap-6">
          {/* Audio Section */}
          <div className="flex flex-col gap-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#fef7e6]">Audio</h3>
              <button
                type="button"
                onClick={() => updateAudio({ muted: !settings.audio.muted })}
                className="flex items-center gap-1.5 text-xs font-medium text-amber-300 hover:text-amber-200 cursor-pointer"
              >
                {settings.audio.muted ? (
                  <VolumeX className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
                {settings.audio.muted ? 'Muted' : 'Enabled'}
              </button>
            </div>

            <label className="flex flex-col gap-1.5">
              <div className="flex justify-between text-xs text-[#b5afa2]">
                <span>Master Volume</span>
                <span className="font-mono-num">
                  {Math.round(settings.audio.masterVolume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.audio.masterVolume}
                onChange={(e) =>
                  updateAudio({ masterVolume: parseFloat(e.target.value), muted: false })
                }
                className="temple-slider w-full"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <div className="flex justify-between text-xs text-[#b5afa2]">
                <span>Music Volume</span>
                <span className="font-mono-num">
                  {Math.round(settings.audio.musicVolume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.audio.musicVolume}
                onChange={(e) =>
                  updateAudio({ musicVolume: parseFloat(e.target.value), muted: false })
                }
                className="temple-slider w-full"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <div className="flex justify-between text-xs text-[#b5afa2]">
                <span>Sound Effects</span>
                <span className="font-mono-num">
                  {Math.round(settings.audio.sfxVolume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.audio.sfxVolume}
                onChange={(e) =>
                  updateAudio({ sfxVolume: parseFloat(e.target.value), muted: false })
                }
                className="temple-slider w-full"
              />
            </label>
          </div>

          {/* Controls & Camera */}
          <div className="pt-5 border-t border-white/10 flex flex-col gap-4">
            <h3 className="text-sm font-semibold text-[#fef7e6]">Controls & Camera</h3>

            <label className="flex flex-col gap-1.5">
              <div className="flex justify-between text-xs text-[#b5afa2]">
                <span>Mobile Swipe Sensitivity</span>
                <span className="font-mono-num">{settings.swipeSensitivity.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min={0.6}
                max={1.5}
                step={0.1}
                value={settings.swipeSensitivity}
                onChange={(e) =>
                  onChange({ ...settings, swipeSensitivity: parseFloat(e.target.value) })
                }
                className="temple-slider w-full"
              />
            </label>

            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <span className="text-xs text-[#c7c0b3]">Reduce Camera Impact Shake</span>
              <input
                type="checkbox"
                checked={settings.reducedShake}
                onChange={(e) => onChange({ ...settings, reducedShake: e.target.checked })}
                className="w-4 h-4 accent-amber-500 cursor-pointer"
              />
            </label>

            <div className="text-xs text-[#9c968b] leading-relaxed">
              Desktop: A / D or Arrow Left / Right to switch lanes and take sharp turns · W / Up /
              Space to jump · S / Down to slide or fast-drop · Esc to pause. Mobile: Swipe in any
              direction.
            </div>
          </div>

          {/* Reset Save Data */}
          <div className="pt-5 border-t border-white/10">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="flex items-center gap-2 text-xs font-medium text-red-400 hover:text-red-300 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Saved Progress
              </button>
            ) : (
              <div className="flex flex-col gap-2.5">
                <p className="text-xs text-red-300">
                  Erase all coins, unlocked explorers, upgrades, and high scores?
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onResetProgress();
                      setConfirmReset(false);
                    }}
                    className="px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-xs font-semibold text-white cursor-pointer"
                  >
                    Confirm Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/16 text-xs text-[#e6dfd3] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
