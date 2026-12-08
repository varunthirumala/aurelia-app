import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ActivePowerUpState,
  BiomeType,
  CharacterId,
  GameSettings,
  GameState,
  ObstacleType,
  PowerUpType,
  RunTelemetry,
  UpgradeId,
} from '../types/game';
import {
  BIOME_ORDER,
  BIOMES,
  getPowerUpDuration,
  LANE_WIDTH,
  LANE_X,
} from '../data/gameData';
import { createProceduralTexturePack, ProceduralTexturePack } from './textures';
import { ExplorerRig, TempleGuardianRig } from './characterMesh';
import {
  CoinInstance,
  ObstacleFactory,
  ObstacleInstance,
  PowerUpInstance,
} from './obstacles';
import { EndlessWorld, SEGMENT_LENGTH, TurnJunctionData } from './world';
import { soundEngine } from '../systems/audio';

interface BurstParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

export interface GameEngineCallbacks {
  onTelemetry: (telemetry: RunTelemetry) => void;
  onGameOver: (telemetry: RunTelemetry) => void;
  onStateChange: (state: GameState) => void;
}

// Pre-allocated scratch helpers (zero GC in render loop)
const _tmpColor = new THREE.Color();
const _tmpSky = new THREE.Color();
const _tmpFog = new THREE.Color();
const _tmpSun = new THREE.Color();
const _tmpHemiSky = new THREE.Color();
const _tmpHemiGround = new THREE.Color();
const _camTarget = new THREE.Vector3();
const _camLook = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class GameEngine {
  private readonly container: HTMLElement;
  private readonly callbacks: GameEngineCallbacks;
  private readonly isSoftwareGl: boolean;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly textures: ProceduralTexturePack;

  // Lighting rig
  private readonly keyLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly runnerTorch: THREE.PointLight;

  // World & Actors
  private readonly worldPivot = new THREE.Group();
  private readonly world: EndlessWorld;
  private readonly obstacleFactory: ObstacleFactory;
  private readonly playerRig: ExplorerRig;
  private readonly guardianRig: TempleGuardianRig;

  // Dynamic Entities
  private obstacles: ObstacleInstance[] = [];
  private coins: CoinInstance[] = [];
  private powerUps: PowerUpInstance[] = [];
  private turnJunctions: TurnJunctionData[] = [];
  private burstParticles: BurstParticle[] = [];
  private burstPoolGeo: THREE.OctahedronGeometry;

  // Lifecycle & loop
  private frameId = 0;
  private disposed = false;
  private lastTimestamp = 0;
  private elapsedTime = 0;
  private telemetryTimer = 0;

  // Game State
  private state: GameState = GameState.MENU;
  private upgrades: Record<UpgradeId, number> = {
    magnet: 0,
    shield: 0,
    boost: 0,
    multiplier: 0,
    coinValue: 0,
  };
  private settings: GameSettings = {
    audio: { muted: false, masterVolume: 0.75, musicVolume: 0.55, sfxVolume: 0.85 },
    swipeSensitivity: 1.0,
    reducedShake: false,
  };

  // Player Physics & Kinesthetics
  private playerLane = 0; // -1, 0, 1
  private playerX = 0;
  private playerY = 0;
  private playerZ = 0;
  private verticalVel = 0;
  private isJumping = false;
  private isSliding = false;
  private slideTimer = 0;
  private laneTilt = 0;
  private runPhase = 0;
  private footstepAccum = 0;

  // Buffered input (for crisp pre-landing jump/slide/turn feel)
  private bufferedAction: 'jump' | 'slide' | 'left' | 'right' | null = null;
  private bufferedTimer = 0;

  // Run Progression & Speed
  private baseSpeed = 19.5;
  private currentSpeed = 19.5;
  private distance = 0;
  private score = 0;
  private runCoins = 0;
  private currentBiome: BiomeType = BiomeType.TEMPLE_JUNGLE;
  private nextSpawnZ = -34;
  private revivesUsed = 0;

  // Power-ups & Combat/Stumble
  private activePowerUps = new Map<PowerUpType, { remaining: number; duration: number }>();
  private invulnerableTimer = 0;
  private stumbleTimer = 0; // >0 means Guardian is right on your heels!
  private guardianOffsetZ = 8.5;

  // Cinematic Camera & Turn Sweep
  private worldTurnRoll = 0;
  private worldTurnYaw = 0;
  private camShake = 0;
  private bannerMessage: string | null = null;
  private bannerTimer = 0;
  private lastDeathReason = '';
  private showcaseAngle = 0;

  // Touch Swipe Tracking
  private touchStartX = 0;
  private touchStartY = 0;
  private touchActive = false;

  // Bound listeners
  private readonly handleResizeBound: () => void;
  private readonly handleKeyDownBound: (e: KeyboardEvent) => void;
  private readonly handleTouchStartBound: (e: TouchEvent) => void;
  private readonly handleTouchMoveBound: (e: TouchEvent) => void;
  private readonly handleTouchEndBound: () => void;
  private readonly handleContextLostBound: (e: Event) => void;

  constructor(
    container: HTMLElement,
    initialCharacter: CharacterId,
    initialSkin: string,
    upgrades: Record<UpgradeId, number>,
    settings: GameSettings,
    callbacks: GameEngineCallbacks,
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.upgrades = { ...upgrades };
    this.settings = settings;
    this.isSoftwareGl = detectSoftwareWebGL();

    // Renderer configured per Three.js studio PBR & software-WebGL standards
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // Scene + Sky + Fog + Mandatory RoomEnvironment reflections
    this.scene = new THREE.Scene();
    const initialBiome = BIOMES[BiomeType.TEMPLE_JUNGLE];
    this.scene.background = new THREE.Color(initialBiome.skyColor);
    this.scene.fog = new THREE.FogExp2(initialBiome.fogColor, initialBiome.fogDensity);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Camera
    const aspect = (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(62, aspect, 0.1, 240);
    this.camera.position.set(0, 4.8, 9.2);

    // 3-Point Warm/Cool Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(
      initialBiome.hemiSky,
      initialBiome.hemiGround,
      initialBiome.hemiIntensity,
    );
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(initialBiome.sunColor, initialBiome.sunIntensity);
    this.keyLight.position.set(16, 28, 14);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    const d = 22;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 75;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.025;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    // Warm runner torch / rim light (illuminates cavern & golden highlights)
    this.runnerTorch = new THREE.PointLight(0xffb454, 2.2, 26, 1.8);
    this.runnerTorch.position.set(0, 3.2, 1.5);
    this.scene.add(this.runnerTorch);

    // Procedural Textures & World Hierarchy
    this.textures = createProceduralTexturePack(this.renderer);
    this.scene.add(this.worldPivot);

    this.world = new EndlessWorld(this.textures);
    this.worldPivot.add(this.world.root);

    this.obstacleFactory = new ObstacleFactory(this.textures);

    this.playerRig = new ExplorerRig(initialCharacter, initialSkin, this.textures, this.isSoftwareGl);
    this.worldPivot.add(this.playerRig.root);

    this.guardianRig = new TempleGuardianRig(this.textures);
    this.guardianRig.root.position.set(0, 0, 10.5);
    this.worldPivot.add(this.guardianRig.root);

    this.burstPoolGeo = new THREE.OctahedronGeometry(0.16, 0);

    // Pre-warm shaders on GPU
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Event bindings
    this.handleResizeBound = this.handleResize.bind(this);
    this.handleKeyDownBound = this.handleKeyDown.bind(this);
    this.handleTouchStartBound = this.handleTouchStart.bind(this);
    this.handleTouchMoveBound = this.handleTouchMove.bind(this);
    this.handleTouchEndBound = this.handleTouchEnd.bind(this);
    this.handleContextLostBound = (e: Event) => e.preventDefault();

    window.addEventListener('resize', this.handleResizeBound);
    window.addEventListener('keydown', this.handleKeyDownBound);
    this.renderer.domElement.addEventListener('touchstart', this.handleTouchStartBound, { passive: true });
    this.renderer.domElement.addEventListener('touchmove', this.handleTouchMoveBound, { passive: false });
    this.renderer.domElement.addEventListener('touchend', this.handleTouchEndBound, { passive: true });
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLostBound);

    this.resetWorldForMenu();
    this.lastTimestamp = performance.now();
    this.scheduleNextFrame();
  }

  public setCharacterAppearance(characterId: CharacterId, skinId: string): void {
    this.playerRig.rebuildAppearance(characterId, skinId);
  }

  public updateUpgrades(upgrades: Record<UpgradeId, number>): void {
    this.upgrades = { ...upgrades };
  }

  public updateSettings(settings: GameSettings): void {
    this.settings = settings;
    soundEngine.applySettings(settings.audio);
  }

  public setGameState(next: GameState): void {
    this.state = next;
    this.callbacks.onStateChange(next);
    if (next === GameState.MENU) {
      soundEngine.setIntensity(0);
      this.resetWorldForMenu();
    } else if (next === GameState.CHARACTER_SELECT) {
      soundEngine.setIntensity(0);
      this.showcaseAngle = 0;
    } else if (next === GameState.PAUSED) {
      soundEngine.setIntensity(0);
    }
  }

  public startNewRun(): void {
    soundEngine.unlock();
    soundEngine.startMusic();
    soundEngine.setIntensity(0.25);

    this.clearDynamicEntities();
    this.playerLane = 0;
    this.playerX = 0;
    this.playerY = 0;
    this.playerZ = 0;
    this.verticalVel = 0;
    this.isJumping = false;
    this.isSliding = false;
    this.slideTimer = 0;
    this.laneTilt = 0;
    this.runPhase = 0;
    this.footstepAccum = 0;
    this.bufferedAction = null;
    this.bufferedTimer = 0;

    this.baseSpeed = 19.5;
    this.currentSpeed = 19.5;
    this.distance = 0;
    this.score = 0;
    this.runCoins = 0;
    this.revivesUsed = 0;
    this.currentBiome = BiomeType.TEMPLE_JUNGLE;
    this.activePowerUps.clear();
    this.invulnerableTimer = 0;
    this.stumbleTimer = 0;
    this.guardianOffsetZ = 6.2; // Starts close for thrilling escape opening!
    this.worldTurnRoll = 0;
    this.worldTurnYaw = 0;
    this.camShake = 0;
    this.lastDeathReason = '';

    this.world.reset(BiomeType.TEMPLE_JUNGLE);
    this.nextSpawnZ = -34;

    // Pre-populate upcoming track with fair introductory coins & obstacles
    this.spawnUntil(this.playerZ - 210);
    this.showBanner('ESCAPE THE TEMPLE OF AURELIA');

    this.state = GameState.PLAYING;
    this.callbacks.onStateChange(GameState.PLAYING);
    this.emitTelemetry();
  }

  public pauseRun(): void {
    if (this.state !== GameState.PLAYING) return;
    this.state = GameState.PAUSED;
    soundEngine.setIntensity(0);
    this.callbacks.onStateChange(GameState.PAUSED);
  }

  public resumeRun(): void {
    if (this.state !== GameState.PAUSED) return;
    this.state = GameState.PLAYING;
    this.lastTimestamp = performance.now();
    this.callbacks.onStateChange(GameState.PLAYING);
  }

  public reviveRun(): void {
    if (this.state !== GameState.GAME_OVER) return;
    this.revivesUsed += 1;
    this.invulnerableTimer = 2.8;
    this.stumbleTimer = 0;
    this.guardianOffsetZ = 10.5;
    this.playerY = 0;
    this.verticalVel = 0;
    this.isJumping = false;
    this.isSliding = false;
    this.slideTimer = 0;

    // Shatter all nearby obstacles within 38m ahead & behind so revival is always safe
    for (const obs of this.obstacles) {
      if (Math.abs(obs.z - this.playerZ) < 38) {
        obs.consumed = true;
        obs.mesh.visible = false;
      }
    }
    for (const tj of this.turnJunctions) {
      if (Math.abs(tj.zCenter - this.playerZ) < 28) {
        tj.resolved = true;
      }
    }

    this.spawnBurst(this.playerX, 1.1, this.playerZ, 0x38bdf8, 22);
    soundEngine.playPowerUp();
    this.showBanner('REVIVED — KEEP RUNNING!');
    this.state = GameState.PLAYING;
    this.lastTimestamp = performance.now();
    this.callbacks.onStateChange(GameState.PLAYING);
    this.emitTelemetry();
  }

  private resetWorldForMenu(): void {
    this.clearDynamicEntities();
    this.playerLane = 0;
    this.playerX = 0;
    this.playerY = 0;
    this.playerZ = 0;
    this.worldTurnRoll = 0;
    this.worldTurnYaw = 0;
    this.currentBiome = BiomeType.TEMPLE_JUNGLE;
    this.world.reset(BiomeType.TEMPLE_JUNGLE);
    this.playerRig.root.position.set(0, 0, 0);
    this.playerRig.root.rotation.set(0, 0, 0);
    this.guardianRig.root.position.set(0, 0, -24);
    this.guardianRig.root.rotation.y = Math.PI;
  }

  private clearDynamicEntities(): void {
    for (const o of this.obstacles) this.worldPivot.remove(o.mesh);
    for (const c of this.coins) this.worldPivot.remove(c.mesh);
    for (const p of this.powerUps) this.worldPivot.remove(p.mesh);
    for (const b of this.burstParticles) {
      this.worldPivot.remove(b.mesh);
      (b.mesh.material as THREE.Material).dispose();
    }
    this.obstacles = [];
    this.coins = [];
    this.powerUps = [];
    this.turnJunctions = [];
    this.burstParticles = [];
  }

  private showBanner(msg: string): void {
    this.bannerMessage = msg;
    this.bannerTimer = 2.4;
  }

  // ===== CONTROLS =====

  public triggerAction(action: 'left' | 'right' | 'jump' | 'slide'): void {
    if (this.state !== GameState.PLAYING) return;
    soundEngine.unlock();

    // Check active sharp turn window first when pressing left/right
    if (action === 'left' || action === 'right') {
      const pendingTurn = this.getActiveTurnJunction();
      if (pendingTurn && pendingTurn.direction === action) {
        this.completeSharpTurn(pendingTurn);
        return;
      }

      const targetLane = THREE.MathUtils.clamp(this.playerLane + (action === 'left' ? -1 : 1), -1, 1);
      if (targetLane !== this.playerLane) {
        this.playerLane = targetLane;
        this.laneTilt = action === 'left' ? -1 : 1;
        soundEngine.playLaneSwitch();
      } else {
        // Grazing the stone wall edge slightly nudges tilt
        this.laneTilt = action === 'left' ? -0.45 : 0.45;
      }
      return;
    }

    if (action === 'jump') {
      if (!this.isJumping || this.playerY < 0.25) {
        this.executeJump();
      } else {
        this.bufferedAction = 'jump';
        this.bufferedTimer = 0.18;
      }
      return;
    }

    if (action === 'slide') {
      if (this.isJumping) {
        // Fast-drop slam into immediate slide!
        this.verticalVel = -34;
        this.bufferedAction = 'slide';
        this.bufferedTimer = 0.32;
      } else {
        this.executeSlide();
      }
    }
  }

  private executeJump(): void {
    this.isJumping = true;
    this.isSliding = false;
    this.slideTimer = 0;
    this.verticalVel = 14.8;
    soundEngine.playJump();
    this.spawnBurst(this.playerX, 0.15, this.playerZ, 0xd6c7a9, 6);
  }

  private executeSlide(): void {
    this.isSliding = true;
    this.slideTimer = 0.68;
    soundEngine.playSlide();
    this.spawnBurst(this.playerX, 0.2, this.playerZ, 0xcab897, 8);
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (this.state === GameState.PLAYING) {
        this.pauseRun();
      } else if (this.state === GameState.PAUSED) {
        this.resumeRun();
      }
      return;
    }
    if (this.state !== GameState.PLAYING) return;

    switch (e.code) {
      case 'ArrowLeft':
      case 'KeyA':
        e.preventDefault();
        this.triggerAction('left');
        break;
      case 'ArrowRight':
      case 'KeyD':
        e.preventDefault();
        this.triggerAction('right');
        break;
      case 'ArrowUp':
      case 'KeyW':
      case 'Space':
        e.preventDefault();
        this.triggerAction('jump');
        break;
      case 'ArrowDown':
      case 'KeyS':
        e.preventDefault();
        this.triggerAction('slide');
        break;
    }
  }

  private handleTouchStart(e: TouchEvent): void {
    if (this.state !== GameState.PLAYING || e.touches.length === 0) return;
    this.touchStartX = e.touches[0].clientX;
    this.touchStartY = e.touches[0].clientY;
    this.touchActive = true;
  }

  private handleTouchMove(e: TouchEvent): void {
    if (!this.touchActive || this.state !== GameState.PLAYING || e.touches.length === 0) return;
    e.preventDefault();
    const dx = e.touches[0].clientX - this.touchStartX;
    const dy = e.touches[0].clientY - this.touchStartY;
    const threshold = 34 / this.settings.swipeSensitivity;

    if (Math.abs(dx) > threshold || Math.abs(dy) > threshold) {
      if (Math.abs(dx) > Math.abs(dy)) {
        this.triggerAction(dx < 0 ? 'left' : 'right');
      } else {
        this.triggerAction(dy < 0 ? 'jump' : 'slide');
      }
      this.touchActive = false;
    }
  }

  private handleTouchEnd(): void {
    this.touchActive = false;
  }

  private handleResize(): void {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  // ===== PROCEDURAL SPAWNING =====

  private getTargetBiomeForDistance(dist: number): BiomeType {
    const idx = Math.floor(dist / 260) % BIOME_ORDER.length;
    return BIOME_ORDER[idx];
  }

  private spawnUntil(targetZ: number): void {
    const difficulty = Math.min(1, this.distance / 1800);

    while (this.nextSpawnZ > targetZ) {
      // Do not place obstacles right on top of a Turn Junction zone
      const nearTurn = this.turnJunctions.some((t) => Math.abs(t.zCenter - this.nextSpawnZ) < 18);
      if (nearTurn) {
        this.nextSpawnZ -= 16;
        continue;
      }

      this.spawnPatternAt(this.nextSpawnZ, difficulty);

      // Spacing tightens gradually with difficulty, always guaranteeing reaction window
      const baseGap = THREE.MathUtils.lerp(22, 14.5, difficulty);
      this.nextSpawnZ -= baseGap + Math.random() * 5.5;
    }
  }

  private spawnPatternAt(z: number, difficulty: number): void {
    const roll = Math.random();

    // 1. Full-track obstacles (Ancient Gate to slide, Fallen Tree to jump, Deep Gap to jump)
    if (roll < 0.34) {
      const fullRoll = Math.random();
      let type: ObstacleType;
      if (fullRoll < 0.36) type = ObstacleType.ANCIENT_GATE;
      else if (fullRoll < 0.72) type = ObstacleType.FALLEN_TREE;
      else type = ObstacleType.DEEP_GAP;

      const obs = this.obstacleFactory.createObstacle(type, 0, z);
      this.obstacles.push(obs);
      this.worldPivot.add(obs.mesh);

      // Coin arc guiding the player's action!
      const coinLane = Math.floor(Math.random() * 3) - 1;
      if (type === ObstacleType.ANCIENT_GATE) {
        // Low coin line underneath gate
        this.spawnCoinLine(coinLane, z + 4.5, 5, 2.2, 0.55);
      } else {
        // Jump arc over fallen tree / deep gap
        this.spawnCoinArc(coinLane, z, 5, 2.15);
      }
      return;
    }

    // 2. Moving Temple Crusher (introduced cleanly after ~60m)
    if (roll < 0.48 && this.distance > 60) {
      const obs = this.obstacleFactory.createObstacle(ObstacleType.MOVING_OBSTACLE, 0, z);
      this.obstacles.push(obs);
      this.worldPivot.add(obs.mesh);
      this.spawnCoinLine(Math.floor(Math.random() * 3) - 1, z - 6, 4, 2.1, 1.0);
      return;
    }

    // 3. Multi-lane combination (always leave at least ONE guaranteed safe or jumpable lane!)
    const lanes = [-1, 0, 1];
    // Shuffle lanes
    for (let i = lanes.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [lanes[i], lanes[j]] = [lanes[j], lanes[i]];
    }

    const obstacleCount = Math.random() < 0.42 + difficulty * 0.36 ? 2 : 1;
    const laneTypes: ObstacleType[] = [
      ObstacleType.ROCK,
      ObstacleType.STONE_PILLAR,
      ObstacleType.FIRE_TRAP,
      ObstacleType.SPIKED_BARRIER,
      ObstacleType.BROKEN_BRIDGE,
    ];

    for (let i = 0; i < obstacleCount; i++) {
      const lane = lanes[i];
      const chosenType = laneTypes[Math.floor(Math.random() * laneTypes.length)];
      const obs = this.obstacleFactory.createObstacle(chosenType, lane, z);
      this.obstacles.push(obs);
      this.worldPivot.add(obs.mesh);
    }

    // Put coins or an occasional power-up in the guaranteed clear lane!
    const safeLane = lanes[2];
    const powerUpChance = 0.13;
    if (Math.random() < powerUpChance) {
      const types = [
        PowerUpType.MAGNET,
        PowerUpType.SHIELD,
        PowerUpType.SPEED_BOOST,
        PowerUpType.MULTIPLIER,
      ];
      const pType = types[Math.floor(Math.random() * types.length)];
      const pu = this.obstacleFactory.createPowerUp(pType, safeLane, z);
      this.powerUps.push(pu);
      this.worldPivot.add(pu.mesh);
    } else {
      const coinCount = 4 + Math.min(3, Math.floor(this.upgrades.coinValue / 2));
      this.spawnCoinLine(safeLane, z + 4, coinCount, 2.25, 1.05);
    }
  }

  private spawnCoinLine(lane: number, startZ: number, count: number, spacing: number, y: number): void {
    for (let i = 0; i < count; i++) {
      const c = this.obstacleFactory.createCoin(lane, y, startZ - i * spacing);
      this.coins.push(c);
      this.worldPivot.add(c.mesh);
    }
  }

  private spawnCoinArc(lane: number, centerZ: number, count: number, peakY: number): void {
    const span = 7.6;
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1); // 0..1
      const z = centerZ + span / 2 - t * span;
      const y = 0.95 + Math.sin(t * Math.PI) * (peakY - 0.7);
      const c = this.obstacleFactory.createCoin(lane, y, z);
      this.coins.push(c);
      this.worldPivot.add(c.mesh);
    }
  }

  private spawnBurst(x: number, y: number, z: number, colorHex: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.95 });
      const mesh = new THREE.Mesh(this.burstPoolGeo, mat);
      mesh.position.set(x, y, z);
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 8,
        2.5 + Math.random() * 6,
        (Math.random() - 0.5) * 8,
      );
      this.worldPivot.add(mesh);
      this.burstParticles.push({ mesh, vel, life: 0.55, maxLife: 0.55 });
    }
  }

  // ===== SHARP TURN MECHANIC =====

  private getActiveTurnJunction(): TurnJunctionData | null {
    for (const tj of this.turnJunctions) {
      if (tj.resolved || tj.failed) continue;
      // Generous turn execution window as player approaches the corner
      const distAhead = this.playerZ - tj.zCenter;
      if (distAhead > -3.5 && distAhead < 18) {
        return tj;
      }
    }
    return null;
  }

  private completeSharpTurn(tj: TurnJunctionData): void {
    tj.resolved = true;
    const dirSign = tj.direction === 'left' ? -1 : 1;
    // Dramatic banked camera & world corner sweep that settles smoothly
    this.worldTurnRoll = dirSign * 0.28;
    this.worldTurnYaw = dirSign * 0.36;
    this.score += 150 * this.getCurrentMultiplier();
    soundEngine.playTurnSuccess();
    this.spawnBurst(this.playerX, 1.2, this.playerZ - 1, 0xfbbf24, 16);
    this.showBanner(`SHARP ${tj.direction.toUpperCase()} TURN! +${150 * this.getCurrentMultiplier()}`);
  }

  private getCurrentMultiplier(): number {
    return this.activePowerUps.has(PowerUpType.MULTIPLIER) ? 2 : 1;
  }

  // ===== POWER-UPS & COLLISIONS =====

  private activatePowerUp(type: PowerUpType): void {
    const upgradeKey: UpgradeId =
      type === PowerUpType.MAGNET
        ? 'magnet'
        : type === PowerUpType.SHIELD
          ? 'shield'
          : type === PowerUpType.SPEED_BOOST
            ? 'boost'
            : 'multiplier';
    const duration = getPowerUpDuration(upgradeKey, this.upgrades[upgradeKey] ?? 0);
    this.activePowerUps.set(type, { remaining: duration, duration });
    soundEngine.playPowerUp();
    this.spawnBurst(this.playerX, 1.2, this.playerZ, 0xfde047, 16);

    const names: Record<PowerUpType, string> = {
      [PowerUpType.MAGNET]: 'COIN MAGNET ACTIVE',
      [PowerUpType.SHIELD]: 'AEGIS SHIELD ACTIVE',
      [PowerUpType.SPEED_BOOST]: 'SOLAR SURGE BOOST!',
      [PowerUpType.MULTIPLIER]: '2X SCORE MULTIPLIER',
    };
    this.showBanner(names[type]);
  }

  private handleObstacleHit(obs: ObstacleInstance): void {
    if (this.invulnerableTimer > 0) return;

    // Speed Boost smashes right through obstacles!
    if (this.activePowerUps.has(PowerUpType.SPEED_BOOST)) {
      obs.consumed = true;
      obs.mesh.visible = false;
      this.camShake = 0.25;
      this.score += 75 * this.getCurrentMultiplier();
      this.spawnBurst(obs.mesh.position.x, 1.1, obs.z, 0xf59e0b, 18);
      soundEngine.playShieldBreak();
      return;
    }

    // Shield absorbs one fatal collision!
    if (this.activePowerUps.has(PowerUpType.SHIELD)) {
      this.activePowerUps.delete(PowerUpType.SHIELD);
      this.invulnerableTimer = 1.6;
      obs.consumed = true;
      obs.mesh.visible = false;
      this.camShake = 0.42;
      this.spawnBurst(this.playerX, 1.2, this.playerZ, 0x38bdf8, 24);
      soundEngine.playShieldBreak();
      this.showBanner('SHIELD ABSORBED IMPACT!');
      return;
    }

    // Grazing low/side hit triggers a Stumble once if Guardian isn't already close; fatal gaps/direct blocks end run
    const isStumbleable =
      obs.hitBehavior !== 'gap' &&
      this.stumbleTimer <= 0 &&
      Math.abs(this.playerX - obs.mesh.position.x) > obs.width * 0.34;

    if (isStumbleable) {
      obs.consumed = true;
      this.stumbleTimer = 4.8;
      this.invulnerableTimer = 0.7;
      this.camShake = 0.38;
      soundEngine.playStumble();
      this.showBanner('STUMBLED! THE GUARDIAN CLOSES IN!');
      return;
    }

    // Fatal crash!
    const reasonMap: Record<ObstacleType, string> = {
      [ObstacleType.ROCK]: 'Crushed by Temple Boulder',
      [ObstacleType.FALLEN_TREE]: 'Tripped on Fallen Tree',
      [ObstacleType.FIRE_TRAP]: 'Scorched by Fire Trap',
      [ObstacleType.BROKEN_BRIDGE]: 'Fell Through Broken Bridge',
      [ObstacleType.ANCIENT_GATE]: 'Struck Ancient Stone Gate',
      [ObstacleType.SPIKED_BARRIER]: 'Impaled on Spiked Barrier',
      [ObstacleType.STONE_PILLAR]: 'Slammed into Stone Pillar',
      [ObstacleType.MOVING_OBSTACLE]: 'Crushed by Moving Temple Gear',
      [ObstacleType.DEEP_GAP]: 'Fell into Abyssal Chasm',
    };
    this.triggerGameOver(reasonMap[obs.type] ?? 'Caught by the Temple Guardian');
  }

  private triggerGameOver(reason: string): void {
    this.lastDeathReason = reason;
    this.state = GameState.GAME_OVER;
    this.camShake = 0.65;
    soundEngine.playCrash();
    soundEngine.setIntensity(0);
    this.spawnBurst(this.playerX, 1.0, this.playerZ, 0xff5a1f, 24);
    const snapshot = this.buildTelemetry();
    this.callbacks.onStateChange(GameState.GAME_OVER);
    this.callbacks.onGameOver(snapshot);
  }

  // ===== MAIN UPDATE LOOP =====

  private tick(now: number): void {
    if (this.disposed) return;

    const rawDelta = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    const delta = Math.min(0.05, Math.max(0.001, rawDelta));
    this.elapsedTime += delta;

    if (this.state === GameState.PLAYING) {
      this.updateGameplay(delta);
    } else if (this.state === GameState.MENU) {
      this.updateMenuScene(delta);
    } else if (this.state === GameState.CHARACTER_SELECT) {
      this.updateCharacterShowcase(delta);
    } else if (this.state === GameState.GAME_OVER) {
      this.updateGameOverScene(delta);
    }

    this.updateBurstParticles(delta);
    this.updateAtmosphere(delta);

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick(performance.now()));
    } else {
      this.frameId = requestAnimationFrame((ts) => this.tick(ts));
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateMenuScene(delta: number): void {
    this.world.update(delta, 0, this.elapsedTime);
    this.playerRig.update(
      {
        mode: 'idle',
        runPhase: 0,
        jumpVelocity: 0,
        laneTilt: 0,
        time: this.elapsedTime,
        activePowerUps: new Set(),
        invulnerableBlink: false,
      },
      delta,
      0,
    );
    this.guardianRig.update(0, this.elapsedTime, false);

    // Cinematic sweeping camera around the sunlit sanctuary bridge
    const orbit = Math.sin(this.elapsedTime * 0.24) * 3.8;
    _camTarget.set(2.4 + orbit, 3.2 + Math.sin(this.elapsedTime * 0.4) * 0.35, 6.2);
    _camLook.set(0, 1.45, -3.5);
    this.camera.position.lerp(_camTarget, 1 - Math.exp(-3.2 * delta));
    this.camera.lookAt(_camLook);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 54, 4, delta);
    this.camera.updateProjectionMatrix();

    this.keyLight.position.set(14, 26, 12);
    this.keyLight.target.position.set(0, 0, -4);
    this.runnerTorch.position.set(0, 3.0, 2.0);
  }

  private updateCharacterShowcase(delta: number): void {
    this.world.update(delta, 0, this.elapsedTime);
    this.showcaseAngle += delta * 0.55;
    this.playerRig.root.position.set(0, 0, 0);
    // Rotate character to face camera with slow turntable sway
    this.playerRig.root.rotation.y = Math.PI + Math.sin(this.showcaseAngle) * 0.55;
    this.playerRig.update(
      {
        mode: 'idle',
        runPhase: 0,
        jumpVelocity: 0,
        laneTilt: 0,
        time: this.elapsedTime,
        activePowerUps: new Set(),
        invulnerableBlink: false,
      },
      delta,
      0,
    );

    _camTarget.set(0.35, 1.65, 3.85);
    _camLook.set(0, 1.15, 0);
    this.camera.position.lerp(_camTarget, 1 - Math.exp(-6 * delta));
    this.camera.lookAt(_camLook);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 44, 6, delta);
    this.camera.updateProjectionMatrix();
  }

  private updateGameOverScene(delta: number): void {
    this.world.update(delta, this.playerZ, this.elapsedTime);
    this.playerRig.update(
      {
        mode: 'fall',
        runPhase: this.runPhase,
        jumpVelocity: 0,
        laneTilt: 0,
        time: this.elapsedTime,
        activePowerUps: new Set(),
        invulnerableBlink: false,
      },
      delta,
      this.playerY,
    );

    // Guardian closes in dramatically over fallen explorer
    this.guardianOffsetZ = THREE.MathUtils.damp(this.guardianOffsetZ, 2.4, 5, delta);
    this.guardianRig.root.position.set(this.playerX, 0, this.playerZ + this.guardianOffsetZ);
    this.guardianRig.root.rotation.y = 0;
    this.guardianRig.update(this.runPhase, this.elapsedTime, false);

    this.camShake = Math.max(0, this.camShake - delta * 2.2);
    const sx = this.settings.reducedShake ? 0 : (Math.random() - 0.5) * this.camShake;
    const sy = this.settings.reducedShake ? 0 : (Math.random() - 0.5) * this.camShake;
    _camTarget.set(this.playerX + 2.8 + sx, 3.4 + sy, this.playerZ + 6.5);
    _camLook.set(this.playerX, 1.0, this.playerZ);
    this.camera.position.lerp(_camTarget, 1 - Math.exp(-5 * delta));
    this.camera.lookAt(_camLook);
  }

  private updateGameplay(delta: number): void {
    // Update timers
    if (this.invulnerableTimer > 0) this.invulnerableTimer = Math.max(0, this.invulnerableTimer - delta);
    if (this.stumbleTimer > 0) this.stumbleTimer = Math.max(0, this.stumbleTimer - delta);
    if (this.bannerTimer > 0) {
      this.bannerTimer -= delta;
      if (this.bannerTimer <= 0) this.bannerMessage = null;
    }

    // Power-up countdowns
    for (const [type, pState] of this.activePowerUps.entries()) {
      pState.remaining -= delta;
      if (pState.remaining <= 0) {
        this.activePowerUps.delete(type);
      }
    }

    // Dynamic speed progression (smooth asymptotic climb up to 44 m/s!)
    const hasBoost = this.activePowerUps.has(PowerUpType.SPEED_BOOST);
    this.baseSpeed = Math.min(43, 19.5 + this.distance * 0.0115);
    const targetSpeed = hasBoost ? Math.min(56, this.baseSpeed * 1.55) : this.baseSpeed;
    this.currentSpeed = THREE.MathUtils.damp(this.currentSpeed, targetSpeed, 6, delta);

    soundEngine.setIntensity(THREE.MathUtils.clamp((this.currentSpeed - 18) / 26, 0.2, 1));

    // Advance forward along -Z
    const stepZ = this.currentSpeed * delta;
    this.playerZ -= stepZ;
    this.distance += stepZ * 0.55;
    const mult = this.getCurrentMultiplier();
    this.score += stepZ * 1.65 * mult;

    // Biome progression
    const nextBiome = this.getTargetBiomeForDistance(this.distance);
    if (nextBiome !== this.currentBiome) {
      this.currentBiome = nextBiome;
      this.showBanner(`ENTERING ${BIOMES[nextBiome].name.toUpperCase()}`);
    }

    // Lateral lane damping
    const targetX = LANE_X[this.playerLane + 1];
    this.playerX = THREE.MathUtils.damp(this.playerX, targetX, 18, delta);
    this.laneTilt = THREE.MathUtils.damp(this.laneTilt, 0, 10, delta);

    // Vertical Jump & Gravity Physics
    if (this.isJumping) {
      this.verticalVel -= 40.5 * delta;
      this.playerY += this.verticalVel * delta;
      if (this.playerY <= 0) {
        this.playerY = 0;
        this.verticalVel = 0;
        this.isJumping = false;
        this.spawnBurst(this.playerX, 0.1, this.playerZ, 0xcab897, 5);
        soundEngine.playFootstep(this.currentBiome === BiomeType.WATERFALL_BRIDGES);
      }
    }

    // Slide Timer
    if (this.isSliding) {
      this.slideTimer -= delta;
      if (this.slideTimer <= 0) {
        this.isSliding = false;
      }
    }

    // Execute buffered input if ready
    if (this.bufferedAction) {
      this.bufferedTimer -= delta;
      if (this.bufferedTimer <= 0) {
        this.bufferedAction = null;
      } else if (!this.isJumping) {
        const act = this.bufferedAction;
        this.bufferedAction = null;
        if (act === 'jump') this.executeJump();
        else if (act === 'slide') this.executeSlide();
      }
    }

    // Stride animation & footsteps
    this.runPhase += delta * (this.currentSpeed * 0.62);
    if (!this.isJumping && !this.isSliding) {
      this.footstepAccum += delta * (this.currentSpeed * 0.145);
      if (this.footstepAccum >= 1) {
        this.footstepAccum -= 1;
        soundEngine.playFootstep(this.currentBiome === BiomeType.WATERFALL_BRIDGES);
      }
    }

    // Update Explorer Rig transform & pose
    this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerRig.root.rotation.y = 0;
    const mode = this.isJumping
      ? 'jump'
      : this.isSliding
        ? 'slide'
        : this.stumbleTimer > 3.6
          ? 'stumble'
          : 'run';

    this.playerRig.update(
      {
        mode,
        runPhase: this.runPhase,
        jumpVelocity: this.verticalVel,
        laneTilt: this.laneTilt,
        time: this.elapsedTime,
        activePowerUps: new Set(this.activePowerUps.keys()),
        invulnerableBlink: this.invulnerableTimer > 0,
      },
      delta,
      this.playerY,
    );

    // Update Temple Guardian chase distance (surges near at start & on stumble!)
    const desiredGuardianDist = this.stumbleTimer > 0 ? 3.5 : this.distance < 35 ? 5.6 : 11.5;
    this.guardianOffsetZ = THREE.MathUtils.damp(this.guardianOffsetZ, desiredGuardianDist, 2.4, delta);
    this.guardianRig.root.position.set(
      THREE.MathUtils.damp(this.guardianRig.root.position.x, this.playerX, 5, delta),
      0,
      this.playerZ + this.guardianOffsetZ,
    );
    this.guardianRig.root.rotation.y = 0;
    this.guardianRig.update(this.runPhase * 0.9, this.elapsedTime, true);

    // Recycle endless track segments behind player
    this.recycleTrackSegments();
    this.world.update(delta, this.playerZ, this.elapsedTime);

    // Spawn upcoming obstacles, coins, power-ups
    this.spawnUntil(this.playerZ - 215);

    // Check Sharp Turn failure if player passes junction without turning
    for (const tj of this.turnJunctions) {
      if (!tj.resolved && !tj.failed && this.playerZ < tj.zCenter - 3.8) {
        if (this.activePowerUps.has(PowerUpType.SPEED_BOOST)) {
          this.completeSharpTurn(tj);
        } else if (this.activePowerUps.has(PowerUpType.SHIELD)) {
          this.activePowerUps.delete(PowerUpType.SHIELD);
          soundEngine.playShieldBreak();
          this.completeSharpTurn(tj);
          this.showBanner('SHIELD SAVED THE TURN!');
        } else {
          tj.failed = true;
          this.triggerGameOver(`Missed Sharp ${tj.direction === 'left' ? 'Left' : 'Right'} Turn`);
          return;
        }
      }
    }

    // Update & collide Obstacles
    this.updateObstaclesAndCollisions(delta);
    if (this.state !== GameState.PLAYING) return;

    // Update & collect Coins
    this.updateCoins(delta);

    // Update & collect Power-ups
    this.updatePowerUps(delta);

    // Clean up passed entities behind camera
    this.cleanupPassedEntities();

    // Update cinematic chase camera
    this.updateChaseCamera(delta, hasBoost);

    // Emit HUD state at ~20Hz to keep React crisp and lightweight
    this.telemetryTimer += delta;
    if (this.telemetryTimer >= 0.05) {
      this.telemetryTimer = 0;
      this.emitTelemetry();
    }
  }

  private recycleTrackSegments(): void {
    // Find furthest forward (most negative zStart)
    let minZ = Infinity;
    for (const s of this.world.segments) {
      if (s.zStart < minZ) minZ = s.zStart;
    }

    for (const s of this.world.segments) {
      if (s.zStart - SEGMENT_LENGTH > this.playerZ + 22) {
        const newZ = minZ - SEGMENT_LENGTH;
        minZ = newZ;
        const aheadDist = Math.max(0, -newZ * 0.55);
        const segBiome = this.getTargetBiomeForDistance(aheadDist);
        const turn = this.world.configureSegment(s, newZ, segBiome, true);
        if (turn) {
          this.turnJunctions.push(turn);
        }
      }
    }
  }

  private updateObstaclesAndCollisions(delta: number): void {
    const playerHalfW = 0.42;
    const playerHalfD = 0.42;
    const playerMinY = this.playerY;
    const playerMaxY = this.playerY + (this.isSliding ? 0.85 : 1.78);

    for (const obs of this.obstacles) {
      if (obs.consumed) continue;

      // Animate obstacle moving parts (flames flicker, moving gear rolls laterally)
      if (obs.type === ObstacleType.FIRE_TRAP || obs.type === ObstacleType.DEEP_GAP) {
        for (let i = 0; i < obs.animatedParts.length; i++) {
          const part = obs.animatedParts[i];
          part.scale.y = 0.8 + Math.sin(this.elapsedTime * 16 + i * 2.1) * 0.28;
          part.rotation.y += delta * 5;
        }
      } else if (obs.type === ObstacleType.MOVING_OBSTACLE) {
        obs.movePhase += delta * obs.moveSpeed;
        const mx = Math.sin(obs.movePhase) * obs.moveRange;
        obs.mesh.position.x = mx;
        if (obs.animatedParts[0]) {
          obs.animatedParts[0].rotation.z = -obs.movePhase * 2.4;
        }
      }

      // Broadphase Z check
      const dz = Math.abs(this.playerZ - obs.z);
      if (dz > obs.depth * 0.5 + playerHalfD) continue;

      // X overlap check
      const obsX = obs.mesh.position.x;
      const dx = Math.abs(this.playerX - obsX);
      if (dx > obs.width * 0.5 + playerHalfW - 0.16) continue;

      // Special gap / broken bridge check: player falls if on ground over the chasm
      if (obs.hitBehavior === 'gap') {
        if (this.playerY < 0.28) {
          if (this.activePowerUps.has(PowerUpType.SPEED_BOOST)) {
            // Speed boost auto-vaults gaps!
            this.executeJump();
          } else {
            this.handleObstacleHit(obs);
            return;
          }
        }
        continue;
      }

      // Y overlap check (fair forgiving margins for jumps & slides)
      const overlapY = playerMaxY > obs.minY + 0.08 && playerMinY < obs.maxY - 0.12;
      if (overlapY) {
        this.handleObstacleHit(obs);
        return;
      }
    }
  }

  private updateCoins(delta: number): void {
    const hasMagnet = this.activePowerUps.has(PowerUpType.MAGNET);
    const magnetRange = 14.5;
    const mult = this.getCurrentMultiplier();
    const coinScoreBonus = 1 + (this.upgrades.coinValue ?? 0) * 0.25;

    for (const c of this.coins) {
      if (c.collected) continue;
      c.mesh.rotation.y += delta * 3.8;

      const dx = this.playerX - c.x;
      const dy = this.playerY + 1.0 - c.y;
      const dz = this.playerZ - c.z;
      const distSq = dx * dx + dy * dy + dz * dz;

      if (hasMagnet && distSq < magnetRange * magnetRange && c.z < this.playerZ + 4) {
        c.magnetized = true;
      }

      if (c.magnetized) {
        const pull = 1 - Math.exp(-16 * delta);
        c.x += dx * pull;
        c.y += dy * pull;
        c.z += dz * pull;
        c.mesh.position.set(c.x, c.y, c.z);
      }

      if (distSq < 1.55 * 1.55) {
        c.collected = true;
        c.mesh.visible = false;
        this.runCoins += 1;
        this.score += Math.round(15 * coinScoreBonus * mult);
        soundEngine.playCoin();
        this.spawnBurst(c.x, c.y, c.z, 0xfbbf24, 5);
      }
    }
  }

  private updatePowerUps(delta: number): void {
    for (const pu of this.powerUps) {
      if (pu.collected) continue;
      pu.mesh.rotation.y += delta * 2.4;
      pu.mesh.position.y = pu.y + Math.sin(this.elapsedTime * 4 + pu.z) * 0.18;

      const dx = this.playerX - pu.x;
      const dy = this.playerY + 1.0 - pu.mesh.position.y;
      const dz = this.playerZ - pu.z;
      if (dx * dx + dy * dy + dz * dz < 1.85 * 1.85) {
        pu.collected = true;
        pu.mesh.visible = false;
        this.activatePowerUp(pu.type);
      }
    }
  }

  private cleanupPassedEntities(): void {
    const cutoffZ = this.playerZ + 20;

    this.obstacles = this.obstacles.filter((o) => {
      if (o.z > cutoffZ) {
        this.worldPivot.remove(o.mesh);
        return false;
      }
      return true;
    });

    this.coins = this.coins.filter((c) => {
      if (c.collected || c.z > cutoffZ) {
        this.worldPivot.remove(c.mesh);
        return false;
      }
      return true;
    });

    this.powerUps = this.powerUps.filter((p) => {
      if (p.collected || p.z > cutoffZ) {
        this.worldPivot.remove(p.mesh);
        return false;
      }
      return true;
    });

    this.turnJunctions = this.turnJunctions.filter((t) => t.zCenter <= cutoffZ);
  }

  private updateChaseCamera(delta: number, hasBoost: boolean): void {
    // Smoothly settle sharp-turn banking & yaw impulse
    this.worldTurnRoll = THREE.MathUtils.damp(this.worldTurnRoll, 0, 5.2, delta);
    this.worldTurnYaw = THREE.MathUtils.damp(this.worldTurnYaw, 0, 4.8, delta);
    this.camShake = Math.max(0, this.camShake - delta * 2.4);

    const shakeAmp = this.settings.reducedShake ? 0 : this.camShake;
    const sx = (Math.random() - 0.5) * shakeAmp;
    const sy = (Math.random() - 0.5) * shakeAmp;

    const slideOffset = this.isSliding ? -0.65 : 0;
    const targetCamX = this.playerX * 0.68 + this.worldTurnYaw * 4.5 + sx;
    const targetCamY = 4.35 + this.playerY * 0.48 + slideOffset + sy;
    const targetCamZ = this.playerZ + (hasBoost ? 7.8 : 8.6);

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, targetCamX, 10, delta);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, targetCamY, 10, delta);
    this.camera.position.z = targetCamZ;

    _camLook.set(this.playerX * 0.55 - this.worldTurnYaw * 3.5, 1.45 + this.playerY * 0.35, this.playerZ - 14);
    this.camera.lookAt(_camLook);
    this.camera.rotation.z += -this.laneTilt * 0.045 + this.worldTurnRoll;

    // Speed-responsive FOV widening
    const targetFov = hasBoost ? 74 : 60 + Math.min(9, (this.currentSpeed - 19.5) * 0.36);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 5, delta);
    this.camera.updateProjectionMatrix();

    // Keep shadow key light & warm runner torch tracking the runner
    this.keyLight.position.set(this.playerX + 16, 28, this.playerZ + 12);
    this.keyLight.target.position.set(this.playerX, 0, this.playerZ - 12);
    this.keyLight.target.updateMatrixWorld();

    this.runnerTorch.position.set(this.playerX, this.playerY + 2.8, this.playerZ - 1.5);
  }

  private updateAtmosphere(delta: number): void {
    const cfg = BIOMES[this.currentBiome];
    const rate = 1 - Math.exp(-1.6 * delta);

    _tmpSky.setHex(cfg.skyColor);
    (this.scene.background as THREE.Color).lerp(_tmpSky, rate);

    const fog = this.scene.fog as THREE.FogExp2;
    _tmpFog.setHex(cfg.fogColor);
    fog.color.lerp(_tmpFog, rate);
    fog.density = THREE.MathUtils.lerp(fog.density, cfg.fogDensity, rate);

    _tmpSun.setHex(cfg.sunColor);
    this.keyLight.color.lerp(_tmpSun, rate);
    this.keyLight.intensity = THREE.MathUtils.lerp(this.keyLight.intensity, cfg.sunIntensity, rate);

    _tmpHemiSky.setHex(cfg.hemiSky);
    _tmpHemiGround.setHex(cfg.hemiGround);
    this.hemiLight.color.lerp(_tmpHemiSky, rate);
    this.hemiLight.groundColor.lerp(_tmpHemiGround, rate);
    this.hemiLight.intensity = THREE.MathUtils.lerp(this.hemiLight.intensity, cfg.hemiIntensity, rate);

    // Stronger warm torch inside Obsidian Caverns
    const torchTarget = this.currentBiome === BiomeType.OBSIDIAN_CAVERNS ? 4.2 : 1.6;
    this.runnerTorch.intensity = THREE.MathUtils.lerp(this.runnerTorch.intensity, torchTarget, rate);
    _tmpColor.setHex(cfg.accentColor);
  }

  private updateBurstParticles(delta: number): void {
    for (let i = this.burstParticles.length - 1; i >= 0; i--) {
      const p = this.burstParticles[i];
      p.life -= delta;
      if (p.life <= 0) {
        this.worldPivot.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.burstParticles.splice(i, 1);
        continue;
      }
      p.vel.y -= 16 * delta;
      p.mesh.position.addScaledVector(p.vel, delta);
      p.mesh.rotation.x += delta * 8;
      p.mesh.rotation.y += delta * 6;
      const ratio = p.life / p.maxLife;
      p.mesh.scale.setScalar(ratio);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = ratio;
    }
  }

  private buildTelemetry(): RunTelemetry {
    const activePowerUps: ActivePowerUpState[] = [];
    for (const [type, pState] of this.activePowerUps.entries()) {
      activePowerUps.push({
        type,
        remaining: pState.remaining,
        duration: pState.duration,
      });
    }

    const activeTurn = this.getActiveTurnJunction();
    const turnPrompt = activeTurn
      ? {
          active: true,
          direction: activeTurn.direction,
          urgency: THREE.MathUtils.clamp(1 - (this.playerZ - activeTurn.zCenter) / 18, 0, 1),
        }
      : { active: false, direction: 'left' as const, urgency: 0 };

    return {
      score: Math.floor(this.score),
      distance: Math.floor(this.distance),
      coins: this.runCoins,
      speed: Math.round(this.currentSpeed),
      multiplier: this.getCurrentMultiplier(),
      biome: this.currentBiome,
      activePowerUps,
      turnPrompt,
      stumbleWarning: this.stumbleTimer > 0,
      revivesUsed: this.revivesUsed,
      bannerMessage: this.bannerMessage,
      lastDeathReason: this.lastDeathReason,
    };
  }

  private emitTelemetry(): void {
    this.callbacks.onTelemetry(this.buildTelemetry());
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResizeBound);
    window.removeEventListener('keydown', this.handleKeyDownBound);
    this.renderer.domElement.removeEventListener('touchstart', this.handleTouchStartBound);
    this.renderer.domElement.removeEventListener('touchmove', this.handleTouchMoveBound);
    this.renderer.domElement.removeEventListener('touchend', this.handleTouchEndBound);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLostBound);

    this.clearDynamicEntities();
    this.burstPoolGeo.dispose();
    this.playerRig.dispose();
    this.guardianRig.dispose();
    this.obstacleFactory.dispose();
    this.world.dispose();
    this.textures.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
