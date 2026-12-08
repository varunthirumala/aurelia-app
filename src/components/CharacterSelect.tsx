import React, { useState } from 'react';
import { ArrowLeft, Check, Coins, Lock, Play } from 'lucide-react';
import { CharacterId, SaveData } from '../types/game';
import { CHARACTERS, getCharacterDef } from '../data/gameData';

interface CharacterSelectProps {
  save: SaveData;
  onPreview: (characterId: CharacterId, skinId: string) => void;
  onSelectCharacter: (characterId: CharacterId, skinId: string) => void;
  onUnlockCharacter: (characterId: CharacterId) => void;
  onUnlockSkin: (characterId: CharacterId, skinId: string) => void;
  onBack: () => void;
  onPlay: () => void;
}

export const CharacterSelect: React.FC<CharacterSelectProps> = ({
  save,
  onPreview,
  onSelectCharacter,
  onUnlockCharacter,
  onUnlockSkin,
  onBack,
  onPlay,
}) => {
  const [viewedCharId, setViewedCharId] = useState<CharacterId>(save.selectedCharacter);
  const [viewedSkinId, setViewedSkinId] = useState<string>(
    save.selectedSkins[save.selectedCharacter] ?? getCharacterDef(save.selectedCharacter).skins[0].id,
  );

  const charDef = getCharacterDef(viewedCharId);
  const skinDef = charDef.skins.find((s) => s.id === viewedSkinId) ?? charDef.skins[0];

  const isCharUnlocked = save.unlockedCharacters.includes(viewedCharId);
  const ownedSkins = save.unlockedSkins[viewedCharId] ?? [];
  const isSkinUnlocked = ownedSkins.includes(skinDef.id);
  const isEquipped =
    save.selectedCharacter === viewedCharId && save.selectedSkins[viewedCharId] === skinDef.id;

  const handleChooseChar = (id: CharacterId) => {
    const def = getCharacterDef(id);
    const defaultSkin = save.selectedSkins[id] ?? def.skins[0].id;
    setViewedCharId(id);
    setViewedSkinId(defaultSkin);
    onPreview(id, defaultSkin);
  };

  const handleChooseSkin = (skinId: string) => {
    setViewedSkinId(skinId);
    onPreview(viewedCharId, skinId);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-5 sm:p-7">
      <div className="pointer-events-none fixed inset-x-0 bottom-0 h-80 bg-gradient-to-t from-[#070a09]/95 via-[#070a09]/65 to-transparent -z-10" />

      {/* Top Header */}
      <div className="pointer-events-auto flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0d1211]/90 border border-white/15 text-sm font-medium text-[#f4efe6] hover:border-amber-400/50 hover:text-amber-300 transition-colors cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>

        <h2 className="font-display text-lg sm:text-2xl font-bold tracking-wider text-[#fef7e6]">
          Explorers
        </h2>

        <div className="flex items-center gap-2 bg-[#0d1211]/90 border border-[#d4af37]/30 rounded-xl px-4 py-2">
          <Coins className="w-4 h-4 text-amber-400" />
          <span className="font-mono-num text-sm sm:text-base font-bold text-amber-200">
            ∞
          </span>
        </div>
      </div>

      {/* Bottom Unified Showcase Dock (Central 3D explorer stays 100% visible!) */}
      <div className="pointer-events-auto w-full max-w-4xl mx-auto bg-[#0d1211]/94 border border-[#d4af37]/25 rounded-2xl p-4 sm:p-5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
          {/* Explorer Tabs */}
          <div className="md:col-span-4 flex md:flex-col gap-2">
            {CHARACTERS.map((c) => {
              const unlocked = save.unlockedCharacters.includes(c.id);
              const active = viewedCharId === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => handleChooseChar(c.id)}
                  className={`flex-1 flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-amber-500/18 border-amber-400 text-[#fef7e6]'
                      : 'bg-white/5 border-white/10 text-[#c9c2b5] hover:bg-white/10'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">{c.name}</div>
                    <div className="text-xs text-[#a59f93] truncate">{c.title}</div>
                  </div>
                  {!unlocked && <Lock className="w-4 h-4 text-amber-400/80 shrink-0" />}
                  {unlocked && save.selectedCharacter === c.id && (
                    <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Selected Explorer Bio + Costume Switcher */}
          <div className="md:col-span-5 flex flex-col gap-3">
            <div>
              <h3 className="font-display text-xl font-bold text-[#fef7e6]">{charDef.name}</h3>
              <p className="text-xs text-amber-300/90 mt-0.5">{charDef.title}</p>
              <p className="text-sm text-[#c7c0b3] mt-2 leading-relaxed">{charDef.bio}</p>
            </div>

            <div className="pt-2 border-t border-white/10">
              <div className="text-xs text-[#a59f93] mb-2">Costume</div>
              <div className="flex flex-wrap gap-2">
                {charDef.skins.map((s) => {
                  const owned = ownedSkins.includes(s.id);
                  const selected = skinDef.id === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => handleChooseSkin(s.id)}
                      className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                        selected
                          ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                          : 'bg-white/5 border-white/10 text-[#d0c9bc] hover:bg-white/10'
                      }`}
                    >
                      <span>{s.name}</span>
                      {!owned && (
                        <span className="font-mono-num text-amber-400">{s.cost}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Action CTA Column */}
          <div className="md:col-span-3 flex flex-col gap-2.5">
            {!isCharUnlocked ? (
              <button
                type="button"
                onClick={() => onUnlockCharacter(viewedCharId)}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#140e04] font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
              >
                <Coins className="w-4 h-4" />
                Unlock ({charDef.cost})
              </button>
            ) : !isSkinUnlocked ? (
              <button
                type="button"
                onClick={() => onUnlockSkin(viewedCharId, skinDef.id)}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#140e04] font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
              >
                <Coins className="w-4 h-4" />
                Unlock Skin ({skinDef.cost})
              </button>
            ) : isEquipped ? (
              <button
                type="button"
                onClick={onPlay}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#140e04] font-display font-bold text-sm tracking-wider transition-colors cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                RUN NOW
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onSelectCharacter(viewedCharId, skinDef.id)}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#051a12] font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
              >
                <Check className="w-4 h-4" />
                Equip Explorer
              </button>
            )}

            <button
              type="button"
              onClick={onBack}
              className="w-full px-4 py-2.5 rounded-xl bg-white/8 hover:bg-white/14 text-sm text-[#e6dfd3] transition-colors cursor-pointer whitespace-nowrap"
            >
              Return to Menu
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
