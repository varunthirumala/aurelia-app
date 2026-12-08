export enum GameState {
  MENU = 'MENU',
  CHARACTER_SELECT = 'CHARACTER_SELECT',
  PLAYING = 'PLAYING',
  PAUSED = 'PAUSED',
  GAME_OVER = 'GAME_OVER',
}

export enum BiomeType {
  TEMPLE_JUNGLE = 'TEMPLE_JUNGLE',
  WATERFALL_BRIDGES = 'WATERFALL_BRIDGES',
  OBSIDIAN_CAVERNS = 'OBSIDIAN_CAVERNS',
  GOLDEN_CITADEL = 'GOLDEN_CITADEL',
}

export enum ObstacleType {
  ROCK = 'ROCK',
  FALLEN_TREE = 'FALLEN_TREE',
  FIRE_TRAP = 'FIRE_TRAP',
  BROKEN_BRIDGE = 'BROKEN_BRIDGE',
  ANCIENT_GATE = 'ANCIENT_GATE',
  SPIKED_BARRIER = 'SPIKED_BARRIER',
  STONE_PILLAR = 'STONE_PILLAR',
  MOVING_OBSTACLE = 'MOVING_OBSTACLE',
  DEEP_GAP = 'DEEP_GAP',
}

export enum PowerUpType {
  MAGNET = 'MAGNET',
  SHIELD = 'SHIELD',
  SPEED_BOOST = 'SPEED_BOOST',
  MULTIPLIER = 'MULTIPLIER',
}

export type CharacterId = 'kira' | 'tariq' | 'mina';

export type UpgradeId = 'magnet' | 'shield' | 'boost' | 'multiplier' | 'coinValue';

export interface CharacterSkin {
  id: string;
  name: string;
  cost: number;
  palette: {
    skin: number;
    primary: number; // jacket / tunic
    secondary: number; // pants / trousers
    accent: number; // scarf / cape / trim
    headgear: number; // hat / hood / hair
    boots: number;
    metal: number;
  };
}

export interface CharacterDef {
  id: CharacterId;
  name: string;
  title: string;
  bio: string;
  cost: number;
  headStyle: 'fedora' | 'hood' | 'ponytail';
  accentStyle: 'scarf' | 'cape' | 'wraps';
  skins: CharacterSkin[];
}

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  description: string;
  maxLevel: number;
  baseCost: number;
  costStep: number;
  effectLabel: (level: number) => string;
}

export interface HighScoreEntry {
  id: string;
  score: number;
  distance: number;
  coins: number;
  characterId: CharacterId;
  date: string;
}

export interface AudioSettings {
  muted: boolean;
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
}

export interface GameSettings {
  audio: AudioSettings;
  swipeSensitivity: number; // 0.6 to 1.5
  reducedShake: boolean;
}

export interface SaveData {
  coins: number;
  highScore: number;
  highScores: HighScoreEntry[];
  totalDistance: number;
  totalRuns: number;
  totalCoinsCollected: number;
  unlockedCharacters: CharacterId[];
  unlockedSkins: Record<CharacterId, string[]>;
  selectedCharacter: CharacterId;
  selectedSkins: Record<CharacterId, string>;
  upgrades: Record<UpgradeId, number>;
  dailyReward: {
    streak: number; // 0..6
    lastClaimDate: string | null; // YYYY-MM-DD
  };
  settings: GameSettings;
}

export interface ActivePowerUpState {
  type: PowerUpType;
  remaining: number;
  duration: number;
}

export interface TurnPromptState {
  active: boolean;
  direction: 'left' | 'right';
  urgency: number; // 0..1
}

export interface RunTelemetry {
  score: number;
  distance: number;
  coins: number;
  speed: number;
  multiplier: number;
  biome: BiomeType;
  activePowerUps: ActivePowerUpState[];
  turnPrompt: TurnPromptState;
  stumbleWarning: boolean;
  revivesUsed: number;
  bannerMessage: string | null;
  lastDeathReason: string;
}

export interface BiomeConfig {
  id: BiomeType;
  name: string;
  subtitle: string;
  skyColor: number;
  fogColor: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  pathTint: number;
  accentColor: number;
}
