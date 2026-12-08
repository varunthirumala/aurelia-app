import {
  CharacterId,
  GameSettings,
  HighScoreEntry,
  SaveData,
  UpgradeId,
} from '../types/game';
import { DAILY_REWARDS, getCharacterDef, UPGRADES } from '../data/gameData';

const STORAGE_KEY = 'aurelia_temple_escape_save_v1';
export const UNLIMITED_COINS = 999_999_999;

export function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createDefaultSave(): SaveData {
  return {
    coins: UNLIMITED_COINS,
    highScore: 0,
    highScores: [],
    totalDistance: 0,
    totalRuns: 0,
    totalCoinsCollected: 0,
    unlockedCharacters: ['kira'],
    unlockedSkins: {
      kira: ['expedition'],
      tariq: ['nomad'],
      mina: ['jade'],
    },
    selectedCharacter: 'kira',
    selectedSkins: {
      kira: 'expedition',
      tariq: 'nomad',
      mina: 'jade',
    },
    upgrades: {
      magnet: 0,
      shield: 0,
      boost: 0,
      multiplier: 0,
      coinValue: 0,
    },
    dailyReward: {
      streak: 0,
      lastClaimDate: null,
    },
    settings: {
      audio: {
        muted: false,
        masterVolume: 0.75,
        musicVolume: 0.55,
        sfxVolume: 0.85,
      },
      swipeSensitivity: 1.0,
      reducedShake: false,
    },
  };
}

export function loadSaveData(): SaveData {
  const fallback = createDefaultSave();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      ...fallback,
      ...parsed,
      coins: UNLIMITED_COINS,
      unlockedSkins: {
        ...fallback.unlockedSkins,
        ...(parsed.unlockedSkins ?? {}),
      },
      selectedSkins: {
        ...fallback.selectedSkins,
        ...(parsed.selectedSkins ?? {}),
      },
      upgrades: {
        ...fallback.upgrades,
        ...(parsed.upgrades ?? {}),
      },
      dailyReward: {
        ...fallback.dailyReward,
        ...(parsed.dailyReward ?? {}),
      },
      settings: {
        ...fallback.settings,
        ...(parsed.settings ?? {}),
        audio: {
          ...fallback.settings.audio,
          ...(parsed.settings?.audio ?? {}),
        },
      },
    };
  } catch {
    return fallback;
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota/storage errors in restricted browsers
  }
}

export function canClaimDailyReward(save: SaveData): boolean {
  return save.dailyReward.lastClaimDate !== getTodayKey();
}

export function claimDailyReward(save: SaveData): { save: SaveData; rewardCoins: number } {
  if (!canClaimDailyReward(save)) {
    return { save, rewardCoins: 0 };
  }
  const today = getTodayKey();
  const tierIdx = save.dailyReward.streak % DAILY_REWARDS.length;
  const tier = DAILY_REWARDS[tierIdx];
  const nextSave: SaveData = {
    ...save,
    coins: UNLIMITED_COINS,
    dailyReward: {
      streak: (save.dailyReward.streak + 1) % DAILY_REWARDS.length,
      lastClaimDate: today,
    },
  };
  persistSaveData(nextSave);
  return { save: nextSave, rewardCoins: tier.coins };
}

export function recordRunResult(
  save: SaveData,
  result: {
    score: number;
    distance: number;
    coins: number;
    coinsDelta?: number;
    incrementRuns?: boolean;
    characterId: CharacterId;
  },
): { save: SaveData; isNewBest: boolean } {
  const score = Math.floor(result.score);
  const distance = Math.floor(result.distance);
  const coins = Math.floor(result.coins);
  const coinsDelta = Math.max(0, Math.floor(result.coinsDelta ?? coins));
  const incrementRuns = result.incrementRuns ?? true;
  const isNewBest = score > save.highScore && score > 0;

  const entry: HighScoreEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    score,
    distance,
    coins,
    characterId: result.characterId,
    date: getTodayKey(),
  };

  const highScores = [...save.highScores, entry]
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);

  const nextSave: SaveData = {
    ...save,
    coins: UNLIMITED_COINS,
    highScore: Math.max(save.highScore, score),
    highScores,
    totalDistance: save.totalDistance + (incrementRuns ? distance : 0),
    totalRuns: save.totalRuns + (incrementRuns ? 1 : 0),
    totalCoinsCollected: save.totalCoinsCollected + coinsDelta,
  };
  persistSaveData(nextSave);
  return { save: nextSave, isNewBest };
}

export function purchaseCharacter(save: SaveData, characterId: CharacterId): SaveData | null {
  if (save.unlockedCharacters.includes(characterId)) return save;
  const nextSave: SaveData = {
    ...save,
    coins: UNLIMITED_COINS,
    unlockedCharacters: [...save.unlockedCharacters, characterId],
    selectedCharacter: characterId,
  };
  persistSaveData(nextSave);
  return nextSave;
}

export function purchaseSkin(
  save: SaveData,
  characterId: CharacterId,
  skinId: string,
): SaveData | null {
  const owned = save.unlockedSkins[characterId] ?? [];
  if (owned.includes(skinId)) return save;
  const char = getCharacterDef(characterId);
  const skin = char.skins.find((s) => s.id === skinId);
  if (!skin) return null;
  const nextSave: SaveData = {
    ...save,
    coins: UNLIMITED_COINS,
    unlockedSkins: {
      ...save.unlockedSkins,
      [characterId]: [...owned, skinId],
    },
    selectedSkins: {
      ...save.selectedSkins,
      [characterId]: skinId,
    },
  };
  persistSaveData(nextSave);
  return nextSave;
}

export function purchaseUpgrade(save: SaveData, upgradeId: UpgradeId): SaveData | null {
  const def = UPGRADES.find((u) => u.id === upgradeId);
  if (!def) return null;
  const currentLevel = save.upgrades[upgradeId] ?? 0;
  if (currentLevel >= def.maxLevel) return null;
  const nextSave: SaveData = {
    ...save,
    coins: UNLIMITED_COINS,
    upgrades: {
      ...save.upgrades,
      [upgradeId]: currentLevel + 1,
    },
  };
  persistSaveData(nextSave);
  return nextSave;
}

export function spendCoins(save: SaveData, _amount: number): SaveData {
  const nextSave: SaveData = {
    ...save,
    coins: UNLIMITED_COINS,
  };
  persistSaveData(nextSave);
  return nextSave;
}

export function updateSettings(save: SaveData, settings: GameSettings): SaveData {
  const nextSave: SaveData = {
    ...save,
    settings,
  };
  persistSaveData(nextSave);
  return nextSave;
}

export function resetAllProgress(): SaveData {
  const fresh = createDefaultSave();
  persistSaveData(fresh);
  return fresh;
}
