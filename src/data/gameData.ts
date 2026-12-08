import {
  BiomeConfig,
  BiomeType,
  CharacterDef,
  CharacterId,
  UpgradeDef,
  UpgradeId,
} from '../types/game';

export const LANE_WIDTH = 2.65;
export const LANE_X = [-LANE_WIDTH, 0, LANE_WIDTH] as const;
export const TRACK_WIDTH = 8.8;

export const CHARACTERS: CharacterDef[] = [
  {
    id: 'kira',
    name: 'Kira Vance',
    title: 'Relic Hunter',
    bio: 'A fearless expeditionist who mapped the sunken valleys of Aurelia and stole the Solar Idol from its altar.',
    cost: 0,
    headStyle: 'fedora',
    accentStyle: 'scarf',
    skins: [
      {
        id: 'expedition',
        name: 'Expedition Khaki',
        cost: 0,
        palette: {
          skin: 0xd9a07b,
          primary: 0x9c8259,
          secondary: 0x3b332b,
          accent: 0xb91c1c,
          headgear: 0x5c4028,
          boots: 0x2c1d13,
          metal: 0xd99b26,
        },
      },
      {
        id: 'shadow',
        name: 'Temple Shadow',
        cost: 220,
        palette: {
          skin: 0xd9a07b,
          primary: 0x1e2629,
          secondary: 0x111618,
          accent: 0x10b981,
          headgear: 0x171d20,
          boots: 0x0b0e10,
          metal: 0xf59e0b,
        },
      },
    ],
  },
  {
    id: 'tariq',
    name: 'Tariq Al-Mansoor',
    title: 'Dune Cartographer',
    bio: 'A master navigator of lost sandstone empires who reads ancient traps at a dead sprint.',
    cost: 350,
    headStyle: 'hood',
    accentStyle: 'cape',
    skins: [
      {
        id: 'nomad',
        name: 'Indigo Nomad',
        cost: 0,
        palette: {
          skin: 0xba7d52,
          primary: 0xd6c7a9,
          secondary: 0x2b3648,
          accent: 0x1d4ed8,
          headgear: 0x1e3a5f,
          boots: 0x452c1b,
          metal: 0xeab308,
        },
      },
      {
        id: 'sovereign',
        name: 'Solar Sovereign',
        cost: 300,
        palette: {
          skin: 0xba7d52,
          primary: 0x2a1f1b,
          secondary: 0x1a1412,
          accent: 0xdc2626,
          headgear: 0xb45309,
          boots: 0x261810,
          metal: 0xfbbf24,
        },
      },
    ],
  },
  {
    id: 'mina',
    name: 'Mina Sato',
    title: 'Acrobat Archaeologist',
    bio: 'Trained in free-climbing cliffside sanctuaries, Mina clears shattered bridges and stone gates effortlessly.',
    cost: 650,
    headStyle: 'ponytail',
    accentStyle: 'wraps',
    skins: [
      {
        id: 'jade',
        name: 'Jade Scout',
        cost: 0,
        palette: {
          skin: 0xe6b89c,
          primary: 0x165b4c,
          secondary: 0x1e2426,
          accent: 0x34d399,
          headgear: 0x1a181b,
          boots: 0x1c1917,
          metal: 0xd4af37,
        },
      },
      {
        id: 'phoenix',
        name: 'Crimson Phoenix',
        cost: 400,
        palette: {
          skin: 0xe6b89c,
          primary: 0x991b1b,
          secondary: 0x1c1917,
          accent: 0xf59e0b,
          headgear: 0x181519,
          boots: 0x291512,
          metal: 0xfde047,
        },
      },
    ],
  },
];

export const UPGRADES: UpgradeDef[] = [
  {
    id: 'magnet',
    name: 'Coin Magnet',
    description: 'Extends the magnetic field duration that pulls coins from every lane.',
    maxLevel: 5,
    baseCost: 120,
    costStep: 110,
    effectLabel: (level) => `${8 + level * 2.5}s duration`,
  },
  {
    id: 'shield',
    name: 'Aegis Ward',
    description: 'Extends protective barrier time and increases shockwave clearance.',
    maxLevel: 5,
    baseCost: 150,
    costStep: 130,
    effectLabel: (level) => `${9 + level * 2.5}s shield`,
  },
  {
    id: 'boost',
    name: 'Solar Surge',
    description: 'Prolongs invincible high-speed sprint bursts that smash obstacles.',
    maxLevel: 5,
    baseCost: 160,
    costStep: 140,
    effectLabel: (level) => `${5.5 + level * 1.3}s surge`,
  },
  {
    id: 'multiplier',
    name: 'Idol Multiplier',
    description: 'Extends the 2x score multiplier window for massive high scores.',
    maxLevel: 5,
    baseCost: 140,
    costStep: 120,
    effectLabel: (level) => `${10 + level * 3}s bonus`,
  },
  {
    id: 'coinValue',
    name: 'Golden Greed',
    description: 'Increases score earned per coin and raises gold coin spawn density.',
    maxLevel: 5,
    baseCost: 180,
    costStep: 160,
    effectLabel: (level) => `+${level * 25}% coin score`,
  },
];

export interface DailyRewardTier {
  day: number;
  coins: number;
  label: string;
}

export const DAILY_REWARDS: DailyRewardTier[] = [
  { day: 1, coins: 100, label: 'Explorer Ration' },
  { day: 2, coins: 175, label: 'Bronze Relics' },
  { day: 3, coins: 250, label: 'Jade Pouch' },
  { day: 4, coins: 350, label: 'Sun Idol Cache' },
  { day: 5, coins: 500, label: 'Temple Vault' },
  { day: 6, coins: 700, label: 'Guardian Tribute' },
  { day: 7, coins: 1000, label: 'Aurelia Crown' },
];

export const BIOMES: Record<BiomeType, BiomeConfig> = {
  [BiomeType.TEMPLE_JUNGLE]: {
    id: BiomeType.TEMPLE_JUNGLE,
    name: 'Sunlit Jungle Ruins',
    subtitle: 'Outer Sanctuary of Aurelia',
    skyColor: 0x3b6e6c,
    fogColor: 0x345e5b,
    fogDensity: 0.0115,
    sunColor: 0xffe4b5,
    sunIntensity: 2.35,
    hemiSky: 0x8fd3c8,
    hemiGround: 0x2d3b22,
    hemiIntensity: 1.05,
    pathTint: 0xcab897,
    accentColor: 0x2d6a4f,
  },
  [BiomeType.WATERFALL_BRIDGES]: {
    id: BiomeType.WATERFALL_BRIDGES,
    name: 'Emerald Cascades',
    subtitle: 'Ancient River Crossing',
    skyColor: 0x2d6370,
    fogColor: 0x295965,
    fogDensity: 0.012,
    sunColor: 0xdff6ff,
    sunIntensity: 2.15,
    hemiSky: 0x93e1e8,
    hemiGround: 0x1e4038,
    hemiIntensity: 1.15,
    pathTint: 0x9c7651,
    accentColor: 0x0ea5a0,
  },
  [BiomeType.OBSIDIAN_CAVERNS]: {
    id: BiomeType.OBSIDIAN_CAVERNS,
    name: 'Obsidian Caverns',
    subtitle: 'Sunken Underworld Tunnels',
    skyColor: 0x121820,
    fogColor: 0x151c24,
    fogDensity: 0.0155,
    sunColor: 0xffb36b,
    sunIntensity: 1.55,
    hemiSky: 0x3a5d7c,
    hemiGround: 0x2c1b12,
    hemiIntensity: 0.95,
    pathTint: 0x525d68,
    accentColor: 0x14b8a6,
  },
  [BiomeType.GOLDEN_CITADEL]: {
    id: BiomeType.GOLDEN_CITADEL,
    name: 'Golden Citadel',
    subtitle: 'Inner Solar Causeway',
    skyColor: 0x805136,
    fogColor: 0x6e432c,
    fogDensity: 0.011,
    sunColor: 0xffc66d,
    sunIntensity: 2.55,
    hemiSky: 0xffd59e,
    hemiGround: 0x4b2e1b,
    hemiIntensity: 1.1,
    pathTint: 0xdfbd7c,
    accentColor: 0xf59e0b,
  },
};

export const BIOME_ORDER: BiomeType[] = [
  BiomeType.TEMPLE_JUNGLE,
  BiomeType.WATERFALL_BRIDGES,
  BiomeType.OBSIDIAN_CAVERNS,
  BiomeType.GOLDEN_CITADEL,
];

export function getCharacterDef(id: CharacterId): CharacterDef {
  return CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0];
}

export function getSkinDef(characterId: CharacterId, skinId: string) {
  const char = getCharacterDef(characterId);
  return char.skins.find((s) => s.id === skinId) ?? char.skins[0];
}

export function getUpgradeCost(id: UpgradeId, currentLevel: number): number {
  const def = UPGRADES.find((u) => u.id === id)!;
  return def.baseCost + currentLevel * def.costStep;
}

export function getPowerUpDuration(id: UpgradeId, level: number): number {
  switch (id) {
    case 'magnet':
      return 8 + level * 2.5;
    case 'shield':
      return 9 + level * 2.5;
    case 'boost':
      return 5.5 + level * 1.3;
    case 'multiplier':
      return 10 + level * 3;
    default:
      return 8;
  }
}
