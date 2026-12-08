import * as THREE from 'three';
import { ObstacleType, PowerUpType } from '../types/game';
import { LANE_WIDTH, TRACK_WIDTH } from '../data/gameData';
import { ProceduralTexturePack } from './textures';

export interface ObstacleInstance {
  id: number;
  type: ObstacleType;
  mesh: THREE.Group;
  lane: number; // -1, 0, 1 (0 for full-width obstacles)
  z: number;
  width: number;
  depth: number;
  minY: number;
  maxY: number;
  fullWidth: boolean;
  hitBehavior: 'dodge' | 'jump' | 'slide' | 'gap' | 'moving';
  movePhase: number;
  moveSpeed: number;
  moveRange: number;
  consumed: boolean;
  animatedParts: THREE.Object3D[];
}

export interface CoinInstance {
  mesh: THREE.Group;
  lane: number;
  baseX: number;
  x: number;
  y: number;
  z: number;
  collected: boolean;
  magnetized: boolean;
}

export interface PowerUpInstance {
  type: PowerUpType;
  mesh: THREE.Group;
  lane: number;
  x: number;
  y: number;
  z: number;
  collected: boolean;
}

export class ObstacleFactory {
  private readonly stoneMat: THREE.MeshStandardMaterial;
  private readonly darkStoneMat: THREE.MeshStandardMaterial;
  private readonly mossMat: THREE.MeshStandardMaterial;
  private readonly barkMat: THREE.MeshStandardMaterial;
  private readonly woodMat: THREE.MeshStandardMaterial;
  private readonly ironMat: THREE.MeshStandardMaterial;
  private readonly goldMat: THREE.MeshStandardMaterial;
  private readonly fireCoreMat: THREE.MeshStandardMaterial;
  private readonly fireTipMat: THREE.MeshStandardMaterial;
  private readonly coinMat: THREE.MeshStandardMaterial;
  private readonly abyssMat: THREE.MeshBasicMaterial;
  private readonly vineMat: THREE.MeshStandardMaterial;

  private readonly powerUpMaterials: Record<PowerUpType, THREE.MeshStandardMaterial>;
  private readonly sharedGeos: THREE.BufferGeometry[] = [];
  private readonly sharedMats: THREE.Material[] = [];

  private nextId = 1;

  // Shared coin geometry
  private readonly coinGeo: THREE.CylinderGeometry;

  constructor(textures: ProceduralTexturePack) {
    this.stoneMat = new THREE.MeshStandardMaterial({
      map: textures.stoneWall,
      color: 0xb6aa96,
      roughness: 0.88,
      metalness: 0.06,
    });
    this.darkStoneMat = new THREE.MeshStandardMaterial({
      map: textures.stoneWall,
      color: 0x525760,
      roughness: 0.84,
      metalness: 0.14,
    });
    this.mossMat = new THREE.MeshStandardMaterial({
      color: 0x2f6b3e,
      roughness: 0.92,
      metalness: 0.02,
    });
    this.barkMat = new THREE.MeshStandardMaterial({
      map: textures.bark,
      roughness: 0.92,
      metalness: 0.02,
    });
    this.woodMat = new THREE.MeshStandardMaterial({
      map: textures.bridgeWood,
      color: 0x997048,
      roughness: 0.86,
      metalness: 0.04,
    });
    this.ironMat = new THREE.MeshStandardMaterial({
      color: 0x3b4048,
      roughness: 0.34,
      metalness: 0.85,
    });
    this.goldMat = new THREE.MeshStandardMaterial({
      color: 0xeab308,
      roughness: 0.22,
      metalness: 0.92,
    });
    this.fireCoreMat = new THREE.MeshStandardMaterial({
      color: 0xffedd5,
      emissive: 0xff6b00,
      emissiveIntensity: 2.2,
      roughness: 0.2,
    });
    this.fireTipMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf97316,
      emissiveIntensity: 1.8,
      transparent: true,
      opacity: 0.88,
      roughness: 0.3,
    });
    this.coinMat = new THREE.MeshStandardMaterial({
      map: textures.coinFace,
      color: 0xffd54f,
      emissive: 0x92400e,
      emissiveIntensity: 0.28,
      metalness: 0.9,
      roughness: 0.18,
    });
    this.abyssMat = new THREE.MeshBasicMaterial({
      color: 0x05090a,
    });
    this.vineMat = new THREE.MeshStandardMaterial({
      color: 0x245932,
      roughness: 0.9,
      metalness: 0.02,
    });

    this.powerUpMaterials = {
      [PowerUpType.MAGNET]: new THREE.MeshStandardMaterial({
        color: 0xf43f5e,
        emissive: 0xe11d48,
        emissiveIntensity: 0.95,
        metalness: 0.78,
        roughness: 0.18,
      }),
      [PowerUpType.SHIELD]: new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.95,
        metalness: 0.65,
        roughness: 0.14,
      }),
      [PowerUpType.SPEED_BOOST]: new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xd97706,
        emissiveIntensity: 1.1,
        metalness: 0.85,
        roughness: 0.15,
      }),
      [PowerUpType.MULTIPLIER]: new THREE.MeshStandardMaterial({
        color: 0x10b981,
        emissive: 0x059669,
        emissiveIntensity: 0.95,
        metalness: 0.75,
        roughness: 0.18,
      }),
    };

    this.coinGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.11, 18);
    this.coinGeo.rotateX(Math.PI / 2);
    this.sharedGeos.push(this.coinGeo);

    this.sharedMats.push(
      this.stoneMat,
      this.darkStoneMat,
      this.mossMat,
      this.barkMat,
      this.woodMat,
      this.ironMat,
      this.goldMat,
      this.fireCoreMat,
      this.fireTipMat,
      this.coinMat,
      this.abyssMat,
      this.vineMat,
      ...Object.values(this.powerUpMaterials),
    );
  }

  public createObstacle(type: ObstacleType, lane: number, z: number): ObstacleInstance {
    const group = new THREE.Group();
    const animatedParts: THREE.Object3D[] = [];
    const laneX = lane * LANE_WIDTH;

    let width = 1.9;
    let depth = 1.3;
    let minY = 0;
    let maxY = 2.2;
    let fullWidth = false;
    let hitBehavior: ObstacleInstance['hitBehavior'] = 'dodge';
    let moveRange = 0;

    switch (type) {
      case ObstacleType.ROCK: {
        // Multi-faceted temple boulder cluster with moss cap & carved relic fragment
        const main = new THREE.Mesh(new THREE.DodecahedronGeometry(1.05, 0), this.stoneMat);
        main.position.set(0, 0.92, 0);
        main.scale.set(1.02, 1.15, 0.95);
        main.castShadow = true;
        main.receiveShadow = true;

        const sub1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.65, 0), this.darkStoneMat);
        sub1.position.set(-0.65, 0.52, 0.35);
        sub1.castShadow = true;

        const sub2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), this.stoneMat);
        sub2.position.set(0.62, 0.45, -0.22);
        sub2.castShadow = true;

        const mossCap = new THREE.Mesh(new THREE.DodecahedronGeometry(0.7, 0), this.mossMat);
        mossCap.position.set(-0.1, 1.65, 0.05);
        mossCap.scale.set(1.1, 0.35, 0.9);

        group.add(main, sub1, sub2, mossCap);
        width = 1.85;
        depth = 1.65;
        minY = 0;
        maxY = 2.1;
        hitBehavior = 'dodge';
        break;
      }

      case ObstacleType.FALLEN_TREE: {
        // Gnarled fallen mossy tree trunk spanning all lanes or single lane — JUMP OVER!
        fullWidth = true;
        const trunkLen = TRACK_WIDTH - 0.5;
        const trunk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.46, 0.56, trunkLen, 12),
          this.barkMat,
        );
        trunk.rotation.z = Math.PI / 2;
        trunk.position.y = 0.52;
        trunk.castShadow = true;
        trunk.receiveShadow = true;

        // Protruding root knot & mossy branches at sides
        const knotL = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 1.2, 8), this.barkMat);
        knotL.position.set(-3.1, 0.95, 0.15);
        knotL.rotation.z = 0.65;
        const knotR = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 1.0, 8), this.barkMat);
        knotR.position.set(3.2, 0.88, -0.1);
        knotR.rotation.z = -0.55;
        const foliage = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), this.mossMat);
        foliage.position.set(-3.55, 1.35, 0.15);

        group.add(trunk, knotL, knotR, foliage);
        width = TRACK_WIDTH - 0.4;
        depth = 1.05;
        minY = 0;
        maxY = 1.02;
        hitBehavior = 'jump';
        break;
      }

      case ObstacleType.FIRE_TRAP: {
        // Ancient stone fire trench grate shooting flickering flame jets — JUMP OVER or DODGE!
        const grateBase = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.36, 1.3), this.darkStoneMat);
        grateBase.position.y = 0.18;
        grateBase.castShadow = true;
        grateBase.receiveShadow = true;
        group.add(grateBase);

        const trimL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.52, 1.42), this.goldMat);
        trimL.position.set(-1.02, 0.26, 0);
        const trimR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.52, 1.42), this.goldMat);
        trimR.position.set(1.02, 0.26, 0);
        group.add(trimL, trimR);

        // Animated flames
        for (let i = -1; i <= 1; i++) {
          const flameOuter = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.05, 7), this.fireTipMat);
          flameOuter.position.set(i * 0.55, 0.8, 0);
          const flameInner = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.72, 6), this.fireCoreMat);
          flameInner.position.set(i * 0.55, 0.68, 0);
          group.add(flameOuter, flameInner);
          animatedParts.push(flameOuter, flameInner);
        }

        width = 2.05;
        depth = 1.2;
        minY = 0;
        maxY = 1.1;
        hitBehavior = 'jump';
        break;
      }

      case ObstacleType.BROKEN_BRIDGE: {
        // Collapsed lane section revealing splintered planks and dark gorge — JUMP or DODGE!
        const hole = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.14, 3.6), this.abyssMat);
        hole.position.y = 0.04;
        group.add(hole);

        // Splintered front & back wooden beams
        for (let i = -1; i <= 1; i++) {
          const plankF = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 0.65), this.woodMat);
          plankF.position.set(i * 0.72, 0.16, 1.72);
          plankF.rotation.x = 0.28 * (i === 0 ? 1.4 : 0.7);
          const plankB = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 0.65), this.woodMat);
          plankB.position.set(i * 0.72, 0.14, -1.72);
          plankB.rotation.x = -0.3;
          group.add(plankF, plankB);
        }

        // Warning side posts
        const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.9, 6), this.woodMat);
        postL.position.set(-1.12, 0.45, 1.65);
        const postR = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.9, 6), this.woodMat);
        postR.position.set(1.12, 0.45, 1.65);
        group.add(postL, postR);

        width = 2.1;
        depth = 3.2;
        minY = -2;
        maxY = 0.35;
        hitBehavior = 'gap';
        break;
      }

      case ObstacleType.ANCIENT_GATE: {
        // Tall carved stone gateway spanning full track with a low overhead lintel — SLIDE UNDER!
        fullWidth = true;
        const span = TRACK_WIDTH - 0.3;
        const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.9, 3.5, 1.15), this.stoneMat);
        pillarL.position.set(-span / 2 + 0.3, 1.75, 0);
        pillarL.castShadow = true;
        const pillarR = new THREE.Mesh(new THREE.BoxGeometry(0.9, 3.5, 1.15), this.stoneMat);
        pillarR.position.set(span / 2 - 0.3, 1.75, 0);
        pillarR.castShadow = true;

        // Low heavy stone lintel beam (bottom edge at y = 1.18m -> standing player hits, sliding player clears!)
        const lintel = new THREE.Mesh(new THREE.BoxGeometry(span, 1.35, 1.05), this.stoneMat);
        lintel.position.set(0, 1.86, 0);
        lintel.castShadow = true;
        lintel.receiveShadow = true;

        // Gold warning frieze strip along lower edge so players read "SLIDE" immediately
        const warningBar = new THREE.Mesh(new THREE.BoxGeometry(span - 0.6, 0.18, 1.12), this.goldMat);
        warningBar.position.set(0, 1.24, 0);

        // Hanging temple vines & carved sun crest
        const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), this.goldMat);
        crest.position.set(0, 2.75, 0.48);
        group.add(pillarL, pillarR, lintel, warningBar, crest);

        for (let v = -2; v <= 2; v++) {
          const vine = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.36, 0.08), this.vineMat);
          vine.position.set(v * 1.45, 1.05, 0.54);
          group.add(vine);
        }

        width = span;
        depth = 1.1;
        minY = 1.15;
        maxY = 3.2;
        hitBehavior = 'slide';
        break;
      }

      case ObstacleType.SPIKED_BARRIER: {
        // Timber-and-iron spiked war barricade — JUMP OVER or DODGE!
        const beam = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.55, 0.55), this.woodMat);
        beam.position.y = 0.42;
        beam.castShadow = true;
        group.add(beam);

        const legL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 0.9), this.darkStoneMat);
        legL.position.set(-0.95, 0.36, 0);
        const legR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 0.9), this.darkStoneMat);
        legR.position.set(0.95, 0.36, 0);
        group.add(legL, legR);

        // Gleaming metallic spikes across top
        for (let i = -3; i <= 3; i++) {
          const spike = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.52, 6), this.ironMat);
          spike.position.set(i * 0.3, 0.92, 0);
          spike.castShadow = true;
          group.add(spike);
        }

        width = 2.1;
        depth = 0.85;
        minY = 0;
        maxY = 1.08;
        hitBehavior = 'jump';
        break;
      }

      case ObstacleType.STONE_PILLAR: {
        // Tall carved monolith obelisk blocking one lane — DODGE LEFT/RIGHT!
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.45, 1.9), this.darkStoneMat);
        plinth.position.y = 0.22;
        const shaft = new THREE.Mesh(new THREE.BoxGeometry(1.38, 3.1, 1.38), this.stoneMat);
        shaft.position.y = 1.95;
        shaft.castShadow = true;
        shaft.receiveShadow = true;
        const ring = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.22, 1.52), this.goldMat);
        ring.position.y = 2.6;
        const cap = new THREE.Mesh(new THREE.ConeGeometry(1.05, 0.85, 4), this.darkStoneMat);
        cap.rotation.y = Math.PI / 4;
        cap.position.y = 3.92;
        cap.castShadow = true;

        group.add(plinth, shaft, ring, cap);
        width = 1.65;
        depth = 1.65;
        minY = 0;
        maxY = 4.2;
        hitBehavior = 'dodge';
        break;
      }

      case ObstacleType.MOVING_OBSTACLE: {
        // Ancient rolling spiked stone crusher sliding laterally across the track!
        const core = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 1.45, 12), this.darkStoneMat);
        core.rotation.x = Math.PI / 2;
        core.position.y = 1.05;
        core.castShadow = true;

        const goldBand = new THREE.Mesh(new THREE.TorusGeometry(0.94, 0.08, 8, 20), this.goldMat);
        goldBand.position.y = 1.05;

        const crusherHub = new THREE.Group();
        crusherHub.position.y = 1.05;
        for (let i = 0; i < 8; i++) {
          const angle = (i / 8) * Math.PI * 2;
          const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.45, 5), this.ironMat);
          tooth.position.set(Math.cos(angle) * 1.04, Math.sin(angle) * 1.04, 0);
          tooth.rotation.z = angle - Math.PI / 2;
          crusherHub.add(tooth);
        }

        group.add(core, goldBand, crusherHub);
        animatedParts.push(crusherHub);

        width = 1.75;
        depth = 1.45;
        minY = 0;
        maxY = 2.2;
        hitBehavior = 'moving';
        moveRange = LANE_WIDTH * 1.05;
        break;
      }

      case ObstacleType.DEEP_GAP: {
        // Full-width abyssal chasm with carved edge curbs and rising mist glow — MUST JUMP!
        fullWidth = true;
        const gapWidth = TRACK_WIDTH + 0.4;
        const voidMesh = new THREE.Mesh(new THREE.BoxGeometry(gapWidth, 0.16, 4.1), this.abyssMat);
        voidMesh.position.y = 0.04;

        const frontEdge = new THREE.Mesh(new THREE.BoxGeometry(gapWidth, 0.22, 0.42), this.goldMat);
        frontEdge.position.set(0, 0.09, 2.08);
        const backEdge = new THREE.Mesh(new THREE.BoxGeometry(gapWidth, 0.22, 0.42), this.darkStoneMat);
        backEdge.position.set(0, 0.09, -2.08);

        // Glowing warning braziers at left & right edges
        [-gapWidth / 2 + 0.35, gapWidth / 2 - 0.35].forEach((bx) => {
          const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.85, 8), this.darkStoneMat);
          pedestal.position.set(bx, 0.42, 2.08);
          const flame = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.65, 6), this.fireCoreMat);
          flame.position.set(bx, 1.08, 2.08);
          group.add(pedestal, flame);
          animatedParts.push(flame);
        });

        group.add(voidMesh, frontEdge, backEdge);
        width = gapWidth;
        depth = 3.5;
        minY = -2;
        maxY = 0.35;
        hitBehavior = 'gap';
        break;
      }
    }

    group.position.set(fullWidth ? 0 : laneX, 0, z);

    return {
      id: this.nextId++,
      type,
      mesh: group,
      lane: fullWidth ? 0 : lane,
      z,
      width,
      depth,
      minY,
      maxY,
      fullWidth,
      hitBehavior,
      movePhase: Math.random() * Math.PI * 2,
      moveSpeed: 2.1 + Math.random() * 0.9,
      moveRange,
      consumed: false,
      animatedParts,
    };
  }

  public createCoin(lane: number, y: number, z: number): CoinInstance {
    const group = new THREE.Group();
    const coinMesh = new THREE.Mesh(this.coinGeo, this.coinMat);
    coinMesh.castShadow = false;
    group.add(coinMesh);
    const x = lane * LANE_WIDTH;
    group.position.set(x, y, z);

    return {
      mesh: group,
      lane,
      baseX: x,
      x,
      y,
      z,
      collected: false,
      magnetized: false,
    };
  }

  public createPowerUp(type: PowerUpType, lane: number, z: number): PowerUpInstance {
    const group = new THREE.Group();
    const mat = this.powerUpMaterials[type];

    // Outer floating orbital ring + distinctive geometric relic emblem
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.055, 8, 24), this.goldMat);
    group.add(ring);

    if (type === PowerUpType.MAGNET) {
      const horseshoe = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.1, 8, 16, Math.PI), mat);
      horseshoe.position.y = -0.05;
      group.add(horseshoe);
    } else if (type === PowerUpType.SHIELD) {
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), mat);
      group.add(crystal);
    } else if (type === PowerUpType.SPEED_BOOST) {
      const bolt = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.78, 6), mat);
      bolt.rotation.z = -0.35;
      group.add(bolt);
    } else {
      // Score Multiplier star/gem
      const gem1 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), mat);
      const gem2 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), mat);
      gem2.rotation.set(Math.PI / 4, Math.PI / 4, 0);
      group.add(gem1, gem2);
    }

    const x = lane * LANE_WIDTH;
    const y = 1.25;
    group.position.set(x, y, z);

    return {
      type,
      mesh: group,
      lane,
      x,
      y,
      z,
      collected: false,
    };
  }

  public dispose(): void {
    this.sharedGeos.forEach((g) => g.dispose());
    this.sharedMats.forEach((m) => m.dispose());
  }
}
