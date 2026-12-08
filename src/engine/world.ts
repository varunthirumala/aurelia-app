import * as THREE from 'three';
import { BiomeType } from '../types/game';
import { TRACK_WIDTH } from '../data/gameData';
import { ProceduralTexturePack } from './textures';

export const SEGMENT_LENGTH = 20;
export const VISIBLE_SEGMENTS = 14;

export interface TurnJunctionData {
  id: number;
  direction: 'left' | 'right';
  zCenter: number;
  resolved: boolean;
  failed: boolean;
  markerGroup: THREE.Group;
}

export interface TrackSegment {
  group: THREE.Group;
  zStart: number; // near edge (closest to +Z); extends to zStart - SEGMENT_LENGTH
  biome: BiomeType;
  floorMesh: THREE.Mesh;
  jungleDecor: THREE.Group;
  waterfallDecor: THREE.Group;
  cavernDecor: THREE.Group;
  citadelDecor: THREE.Group;
  turnVisual: THREE.Group;
  turnData: TurnJunctionData | null;
}

export class EndlessWorld {
  public readonly root = new THREE.Group();
  public readonly segments: TrackSegment[] = [];

  private readonly riverMesh: THREE.Mesh;
  private readonly floorMats: Record<BiomeType, THREE.MeshStandardMaterial>;
  private readonly stoneMat: THREE.MeshStandardMaterial;
  private readonly darkRockMat: THREE.MeshStandardMaterial;
  private readonly foliageMat: THREE.MeshStandardMaterial;
  private readonly foliageBrightMat: THREE.MeshStandardMaterial;
  private readonly barkMat: THREE.MeshStandardMaterial;
  private readonly woodMat: THREE.MeshStandardMaterial;
  private readonly goldMat: THREE.MeshStandardMaterial;
  private readonly crystalMat: THREE.MeshStandardMaterial;
  private readonly flameMat: THREE.MeshStandardMaterial;
  private readonly waterfallMat: THREE.MeshStandardMaterial;
  private readonly arrowGlowMat: THREE.MeshStandardMaterial;

  private readonly ambientParticles: THREE.Points;
  private readonly ambientPositions: Float32Array;
  private readonly textures: ProceduralTexturePack;

  private nextTurnId = 1;
  private nextTurnZ = -175;
  private sharedGeos: THREE.BufferGeometry[] = [];
  private sharedMats: THREE.Material[] = [];

  constructor(textures: ProceduralTexturePack) {
    this.textures = textures;

    // Biome-specific floor PBR materials
    this.floorMats = {
      [BiomeType.TEMPLE_JUNGLE]: new THREE.MeshStandardMaterial({
        map: textures.templeFloor,
        roughness: 0.84,
        metalness: 0.06,
      }),
      [BiomeType.WATERFALL_BRIDGES]: new THREE.MeshStandardMaterial({
        map: textures.bridgeWood,
        roughness: 0.88,
        metalness: 0.04,
      }),
      [BiomeType.OBSIDIAN_CAVERNS]: new THREE.MeshStandardMaterial({
        map: textures.cavernFloor,
        roughness: 0.65,
        metalness: 0.24,
      }),
      [BiomeType.GOLDEN_CITADEL]: new THREE.MeshStandardMaterial({
        map: textures.citadelFloor,
        roughness: 0.62,
        metalness: 0.32,
      }),
    };

    this.stoneMat = new THREE.MeshStandardMaterial({
      map: textures.stoneWall,
      color: 0xa89f8d,
      roughness: 0.88,
      metalness: 0.06,
    });
    this.darkRockMat = new THREE.MeshStandardMaterial({
      color: 0x353d3d,
      roughness: 0.94,
      metalness: 0.05,
    });
    this.foliageMat = new THREE.MeshStandardMaterial({
      color: 0x1d5c36,
      roughness: 0.86,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    this.foliageBrightMat = new THREE.MeshStandardMaterial({
      color: 0x2f7d46,
      roughness: 0.82,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    this.barkMat = new THREE.MeshStandardMaterial({
      map: textures.bark,
      roughness: 0.92,
    });
    this.woodMat = new THREE.MeshStandardMaterial({
      map: textures.bridgeWood,
      color: 0x8c6239,
      roughness: 0.88,
    });
    this.goldMat = new THREE.MeshStandardMaterial({
      color: 0xeab308,
      roughness: 0.24,
      metalness: 0.9,
    });
    this.crystalMat = new THREE.MeshStandardMaterial({
      color: 0x2dd4bf,
      emissive: 0x0d9488,
      emissiveIntensity: 1.4,
      roughness: 0.16,
      metalness: 0.2,
    });
    this.flameMat = new THREE.MeshStandardMaterial({
      color: 0xffedd5,
      emissive: 0xf97316,
      emissiveIntensity: 2.0,
      roughness: 0.25,
    });
    this.waterfallMat = new THREE.MeshStandardMaterial({
      map: textures.water,
      color: 0x67e8f9,
      emissive: 0x0e7490,
      emissiveIntensity: 0.35,
      roughness: 0.2,
      metalness: 0.1,
      transparent: true,
      opacity: 0.82,
    });
    this.arrowGlowMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.5,
      roughness: 0.2,
      metalness: 0.6,
    });

    this.sharedMats.push(
      ...Object.values(this.floorMats),
      this.stoneMat,
      this.darkRockMat,
      this.foliageMat,
      this.foliageBrightMat,
      this.barkMat,
      this.woodMat,
      this.goldMat,
      this.crystalMat,
      this.flameMat,
      this.waterfallMat,
      this.arrowGlowMat,
    );

    // Expansive continuous flowing river gorge beneath the entire world
    const riverGeo = new THREE.PlaneGeometry(240, 420);
    const riverMat = new THREE.MeshStandardMaterial({
      map: textures.water,
      color: 0x16808c,
      roughness: 0.26,
      metalness: 0.18,
    });
    this.sharedGeos.push(riverGeo);
    this.sharedMats.push(riverMat);
    this.riverMesh = new THREE.Mesh(riverGeo, riverMat);
    this.riverMesh.rotation.x = -Math.PI / 2;
    this.riverMesh.position.set(0, -7.2, -100);
    this.root.add(this.riverMesh);

    // Floating atmospheric golden pollen / cavern fireflies
    const pCount = 160;
    this.ambientPositions = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      this.ambientPositions[i * 3] = (Math.random() - 0.5) * 34;
      this.ambientPositions[i * 3 + 1] = 0.6 + Math.random() * 10;
      this.ambientPositions[i * 3 + 2] = -Math.random() * 160 + 15;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(this.ambientPositions, 3));
    const pMat = new THREE.PointsMaterial({
      size: 0.32,
      map: textures.particleGlow,
      color: 0xffe4a0,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.sharedGeos.push(pGeo);
    this.sharedMats.push(pMat);
    this.ambientParticles = new THREE.Points(pGeo, pMat);
    this.ambientParticles.frustumCulled = false;
    this.root.add(this.ambientParticles);

    // Build reusable pool of track segments
    for (let i = 0; i < VISIBLE_SEGMENTS; i++) {
      const seg = this.createSegment(20 - i * SEGMENT_LENGTH, BiomeType.TEMPLE_JUNGLE);
      this.segments.push(seg);
      this.root.add(seg.group);
    }
  }

  private createPalmTree(sideSign: number, scale = 1): THREE.Group {
    const tree = new THREE.Group();

    // Multi-segment curved trunk
    const t1 = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 2.4, 7), this.barkMat);
    t1.position.y = 1.2;
    t1.rotation.z = sideSign * 0.1;
    const t2 = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 2.5, 7), this.barkMat);
    t2.position.set(-sideSign * 0.25, 3.45, 0);
    t2.rotation.z = sideSign * 0.16;
    const t3 = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 2.0, 7), this.barkMat);
    t3.position.set(-sideSign * 0.58, 5.45, 0);
    t3.rotation.z = sideSign * 0.22;
    tree.add(t1, t2, t3);

    // Crown of 6 arched frond blades
    const crown = new THREE.Group();
    crown.position.set(-sideSign * 0.78, 6.45, 0);
    tree.add(crown);
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const frondGroup = new THREE.Group();
      frondGroup.rotation.y = angle;
      const leaf = new THREE.Mesh(
        new THREE.ConeGeometry(0.65, 3.4, 4),
        i % 2 === 0 ? this.foliageMat : this.foliageBrightMat,
      );
      leaf.scale.set(1, 1, 0.18);
      leaf.rotation.x = Math.PI / 2.6;
      leaf.position.set(0, 0.1, 1.5);
      frondGroup.add(leaf);
      crown.add(frondGroup);
    }

    tree.scale.setScalar(scale);
    return tree;
  }

  private createTempleColumn(height = 5.4, withFlame = false): THREE.Group {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.7, 1.4), this.stoneMat);
    base.position.y = 0.35;
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.95, height, 0.95), this.stoneMat);
    shaft.position.y = 0.7 + height / 2;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.5, 1.35), this.goldMat);
    cap.position.y = 0.7 + height + 0.25;
    g.add(base, shaft, cap);

    if (withFlame) {
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.26, 0.35, 8), this.darkRockMat);
      bowl.position.y = 0.7 + height + 0.65;
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.85, 6), this.flameMat);
      flame.position.y = 0.7 + height + 1.15;
      g.add(bowl, flame);
    }
    return g;
  }

  private createSegment(zStart: number, biome: BiomeType): TrackSegment {
    const group = new THREE.Group();
    group.position.set(0, 0, zStart);

    // Main track deck (extends from z=0 to z=-SEGMENT_LENGTH inside segment local space)
    const floorGeo = new THREE.BoxGeometry(TRACK_WIDTH, 1.2, SEGMENT_LENGTH);
    this.sharedGeos.push(floorGeo);
    const floorMesh = new THREE.Mesh(floorGeo, this.floorMats[biome]);
    floorMesh.position.set(0, -0.6, -SEGMENT_LENGTH / 2);
    floorMesh.receiveShadow = true;
    group.add(floorMesh);

    // Carved stone curbs along left & right edges
    const curbGeo = new THREE.BoxGeometry(0.55, 0.32, SEGMENT_LENGTH);
    this.sharedGeos.push(curbGeo);
    const curbL = new THREE.Mesh(curbGeo, this.stoneMat);
    curbL.position.set(-TRACK_WIDTH / 2 - 0.18, 0.12, -SEGMENT_LENGTH / 2);
    curbL.receiveShadow = true;
    const curbR = new THREE.Mesh(curbGeo, this.stoneMat);
    curbR.position.set(TRACK_WIDTH / 2 + 0.18, 0.12, -SEGMENT_LENGTH / 2);
    curbR.receiveShadow = true;
    group.add(curbL, curbR);

    // Support piers extending down into the river canyon
    [-3.4, 3.4].forEach((px) => {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(1.3, 7.5, 2.2), this.darkRockMat);
      pier.position.set(px, -4.4, -SEGMENT_LENGTH / 2);
      group.add(pier);
    });

    // 1. TEMPLE JUNGLE DECOR
    const jungleDecor = new THREE.Group();
    [-1, 1].forEach((side) => {
      // Natural canyon cliff wall flanking outside the path (never boxy indoor wall)
      const cliff = new THREE.Mesh(new THREE.DodecahedronGeometry(6.8, 0), this.darkRockMat);
      cliff.position.set(side * 15.5, -1.5, -SEGMENT_LENGTH * 0.5);
      cliff.scale.set(1.3, 1.5, 2.2);
      jungleDecor.add(cliff);

      // Stepped jungle ruin block on distant cliff
      const ruin = new THREE.Mesh(new THREE.BoxGeometry(4.2, 5.2, 4.2), this.stoneMat);
      ruin.position.set(side * 12.2, 1.8, -6);
      jungleDecor.add(ruin);

      // Composite palm trees
      const palm1 = this.createPalmTree(side, 0.95 + (side > 0 ? 0.15 : 0));
      palm1.position.set(side * 6.8, -0.4, -4.5);
      const palm2 = this.createPalmTree(side, 1.12);
      palm2.position.set(side * 8.4, -0.8, -14.5);
      jungleDecor.add(palm1, palm2);

      // Lush fern bush cluster along edge
      const fern = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15, 0), this.foliageBrightMat);
      fern.position.set(side * 5.6, 0.35, -10.5);
      fern.scale.set(1.2, 0.65, 1.4);
      jungleDecor.add(fern);

      // Flaming temple pillar
      const col = this.createTempleColumn(3.8, true);
      col.position.set(side * 5.45, 0, -16);
      jungleDecor.add(col);
    });
    group.add(jungleDecor);

    // 2. WATERFALL BRIDGES DECOR
    const waterfallDecor = new THREE.Group();
    [-1, 1].forEach((side) => {
      // Wooden rope bridge posts & top rail
      for (let p = 0; p < 3; p++) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.5, 6), this.woodMat);
        post.position.set(side * (TRACK_WIDTH / 2 + 0.1), 0.72, -3 - p * 7);
        waterfallDecor.add(post);
      }
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, SEGMENT_LENGTH), this.woodMat);
      rail.position.set(side * (TRACK_WIDTH / 2 + 0.1), 1.32, -SEGMENT_LENGTH / 2);
      waterfallDecor.add(rail);

      // Towering waterfall cliff + cascading turquoise water sheet
      const cliff = new THREE.Mesh(new THREE.BoxGeometry(8, 22, 18), this.darkRockMat);
      cliff.position.set(side * 16.5, 4, -SEGMENT_LENGTH / 2);
      waterfallDecor.add(cliff);

      const fallSheet = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 21), this.waterfallMat);
      fallSheet.position.set(side * 12.2, 3.2, -SEGMENT_LENGTH / 2);
      fallSheet.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      waterfallDecor.add(fallSheet);

      // Cliffside lush moss overhang
      const moss = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6, 0), this.foliageMat);
      moss.position.set(side * 12.5, 12.5, -10);
      moss.scale.set(1.2, 0.6, 2.2);
      waterfallDecor.add(moss);
    });
    group.add(waterfallDecor);

    // 3. OBSIDIAN CAVERNS DECOR
    const cavernDecor = new THREE.Group();
    // Vaulted stone cave arch spanning track
    const archL = new THREE.Mesh(new THREE.BoxGeometry(2.6, 9.5, 4.4), this.darkRockMat);
    archL.position.set(-TRACK_WIDTH / 2 - 1.3, 4.2, -10);
    const archR = new THREE.Mesh(new THREE.BoxGeometry(2.6, 9.5, 4.4), this.darkRockMat);
    archR.position.set(TRACK_WIDTH / 2 + 1.3, 4.2, -10);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(TRACK_WIDTH + 6.4, 2.8, SEGMENT_LENGTH + 0.5), this.darkRockMat);
    roof.position.set(0, 9.4, -SEGMENT_LENGTH / 2);
    cavernDecor.add(archL, archR, roof);

    // Stalactites hanging from cave ceiling
    for (let s = -1; s <= 1; s++) {
      const stal = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.2, 6), this.darkRockMat);
      stal.rotation.x = Math.PI;
      stal.position.set(s * 3.1, 7.2, -5 - (s + 1) * 4.5);
      cavernDecor.add(stal);
    }

    // Glowing turquoise cavern crystal clusters & wall torches
    [-1, 1].forEach((side) => {
      const c1 = new THREE.Mesh(new THREE.ConeGeometry(0.42, 2.1, 5), this.crystalMat);
      c1.position.set(side * 5.6, 1.1, -6);
      c1.rotation.z = -side * 0.35;
      const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.45, 5), this.crystalMat);
      c2.position.set(side * 5.3, 0.75, -7.1);
      c2.rotation.z = -side * 0.52;

      const torchPole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 2.8, 6), this.stoneMat);
      torchPole.position.set(side * 4.85, 1.4, -15);
      const torchFlame = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.72, 6), this.flameMat);
      torchFlame.position.set(side * 4.85, 3.05, -15);

      cavernDecor.add(c1, c2, torchPole, torchFlame);
    });
    group.add(cavernDecor);

    // 4. GOLDEN CITADEL DECOR
    const citadelDecor = new THREE.Group();
    [-1, 1].forEach((side) => {
      const col1 = this.createTempleColumn(6.2, true);
      col1.position.set(side * 5.6, 0, -5);
      const col2 = this.createTempleColumn(6.2, false);
      col2.position.set(side * 5.6, 0, -15);
      const beam = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.85, SEGMENT_LENGTH), this.stoneMat);
      beam.position.set(side * 5.6, 7.2, -SEGMENT_LENGTH / 2);
      const goldTrim = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.22, SEGMENT_LENGTH), this.goldMat);
      goldTrim.position.set(side * 5.6, 6.72, -SEGMENT_LENGTH / 2);

      // Sun obelisk monument outside
      const obelisk = new THREE.Mesh(new THREE.ConeGeometry(1.6, 12, 4), this.stoneMat);
      obelisk.position.set(side * 12.8, 5, -10);
      obelisk.rotation.y = Math.PI / 4;
      citadelDecor.add(col1, col2, beam, goldTrim, obelisk);
    });
    // Overhead golden citadel sun arch
    const grandArch = new THREE.Mesh(new THREE.BoxGeometry(TRACK_WIDTH + 3.4, 0.9, 1.3), this.goldMat);
    grandArch.position.set(0, 7.6, -10);
    citadelDecor.add(grandArch);
    group.add(citadelDecor);

    // 5. SHARP TURN JUNCTION VISUAL (toggled visible only on Turn segments)
    const turnVisual = new THREE.Group();
    turnVisual.visible = false;
    // Glowing golden directional chevron floor strips (rotated in configureTurn)
    for (let i = 0; i < 3; i++) {
      const chev = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.08, 0.42), this.arrowGlowMat);
      chev.position.set(0, 0.06, -4 - i * 2.5);
      turnVisual.add(chev);
    }
    // Tall temple corner pillar framing the junction
    const cornerGate = new THREE.Mesh(new THREE.BoxGeometry(TRACK_WIDTH + 2.2, 1.1, 1.1), this.goldMat);
    cornerGate.position.set(0, 5.2, -13);
    const sideBeaconL = this.createTempleColumn(4.2, true);
    sideBeaconL.position.set(-TRACK_WIDTH / 2 - 0.8, 0, -13);
    const sideBeaconR = this.createTempleColumn(4.2, true);
    sideBeaconR.position.set(TRACK_WIDTH / 2 + 0.8, 0, -13);
    turnVisual.add(cornerGate, sideBeaconL, sideBeaconR);
    group.add(turnVisual);

    const seg: TrackSegment = {
      group,
      zStart,
      biome,
      floorMesh,
      jungleDecor,
      waterfallDecor,
      cavernDecor,
      citadelDecor,
      turnVisual,
      turnData: null,
    };

    this.applyBiomeToSegment(seg, biome);
    return seg;
  }

  public applyBiomeToSegment(seg: TrackSegment, biome: BiomeType): void {
    seg.biome = biome;
    seg.floorMesh.material = this.floorMats[biome];
    seg.jungleDecor.visible = biome === BiomeType.TEMPLE_JUNGLE;
    seg.waterfallDecor.visible = biome === BiomeType.WATERFALL_BRIDGES;
    seg.cavernDecor.visible = biome === BiomeType.OBSIDIAN_CAVERNS;
    seg.citadelDecor.visible = biome === BiomeType.GOLDEN_CITADEL;
  }

  public configureSegment(
    seg: TrackSegment,
    zStart: number,
    biome: BiomeType,
    allowTurn: boolean,
  ): TurnJunctionData | null {
    seg.zStart = zStart;
    seg.group.position.set(0, 0, zStart);
    this.applyBiomeToSegment(seg, biome);
    seg.turnData = null;
    seg.turnVisual.visible = false;

    if (allowTurn && zStart <= this.nextTurnZ) {
      const direction: 'left' | 'right' = Math.random() < 0.5 ? 'left' : 'right';
      const turnData: TurnJunctionData = {
        id: this.nextTurnId++,
        direction,
        zCenter: zStart - SEGMENT_LENGTH * 0.55,
        resolved: false,
        failed: false,
        markerGroup: seg.turnVisual,
      };
      seg.turnData = turnData;
      seg.turnVisual.visible = true;

      // Angle the floor chevron markers toward the turn direction
      const dirSign = direction === 'left' ? -1 : 1;
      for (let i = 0; i < 3; i++) {
        const chev = seg.turnVisual.children[i];
        chev.rotation.y = dirSign * 0.45;
        chev.position.x = dirSign * (0.4 + i * 0.55);
      }

      this.nextTurnZ = zStart - (155 + Math.random() * 95);
      return turnData;
    }

    return null;
  }

  public reset(initialBiome: BiomeType): void {
    this.nextTurnZ = -170;
    for (let i = 0; i < this.segments.length; i++) {
      this.configureSegment(this.segments[i], 20 - i * SEGMENT_LENGTH, initialBiome, false);
    }
    this.riverMesh.position.z = -100;
  }

  public update(delta: number, playerZ: number, time: number): void {
    // Keep flowing river centered around the runner
    this.riverMesh.position.z = playerZ - 90;
    this.textures.water.offset.y -= delta * 0.55;

    // Drift atmospheric floating particles around the runner
    const pos = this.ambientParticles.geometry.attributes.position as THREE.BufferAttribute;
    const arr = this.ambientPositions;
    const count = arr.length / 3;
    for (let i = 0; i < count; i++) {
      const idx = i * 3;
      arr[idx + 1] += Math.sin(time * 1.4 + i) * delta * 0.35;
      arr[idx + 2] += delta * 2.5;
      if (arr[idx + 2] > playerZ + 18) {
        arr[idx] = (Math.random() - 0.5) * 34;
        arr[idx + 1] = 0.6 + Math.random() * 9.5;
        arr[idx + 2] = playerZ - 140 - Math.random() * 25;
      }
    }
    pos.needsUpdate = true;
  }

  public dispose(): void {
    this.sharedGeos.forEach((g) => g.dispose());
    this.sharedMats.forEach((m) => m.dispose());
  }
}
