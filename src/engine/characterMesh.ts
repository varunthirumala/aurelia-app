import * as THREE from 'three';
import { CharacterId, PowerUpType } from '../types/game';
import { getCharacterDef, getSkinDef } from '../data/gameData';
import { ProceduralTexturePack } from './textures';

export interface PlayerVisualState {
  mode: 'idle' | 'run' | 'jump' | 'slide' | 'stumble' | 'fall';
  runPhase: number;
  jumpVelocity: number;
  laneTilt: number;
  time: number;
  activePowerUps: Set<PowerUpType>;
  invulnerableBlink: boolean;
}

/**
 * Composite 14+ part articulated explorer rig with unique character silhouette,
 * skin palettes, smooth animation blending, and attached power-up visual auras.
 */
export class ExplorerRig {
  public readonly root = new THREE.Group();
  private readonly bodyPivot = new THREE.Group();
  private readonly torsoGroup = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly leftArm = new THREE.Group();
  private readonly leftForearm = new THREE.Group();
  private readonly rightArm = new THREE.Group();
  private readonly rightForearm = new THREE.Group();
  private readonly leftLeg = new THREE.Group();
  private readonly leftShin = new THREE.Group();
  private readonly rightLeg = new THREE.Group();
  private readonly rightShin = new THREE.Group();
  private readonly flowingAccent = new THREE.Group();
  private readonly contactShadow: THREE.Mesh;

  // Power-up visual aura meshes
  private readonly shieldDome: THREE.Mesh;
  private readonly magnetRings: THREE.Group;
  private readonly boostAura: THREE.Group;
  private readonly multiplierHalo: THREE.Mesh;

  private materialsToDispose: THREE.Material[] = [];
  private geometriesToDispose: THREE.BufferGeometry[] = [];

  constructor(
    characterId: CharacterId,
    skinId: string,
    textures: ProceduralTexturePack,
    isSoftwareGl: boolean,
  ) {
    // Contact shadow plane directly at y = 0.03
    const shadowGeo = new THREE.PlaneGeometry(1.5, 1.5);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    });
    this.contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.contactShadow.rotation.x = -Math.PI / 2;
    this.contactShadow.position.y = 0.03;
    this.root.add(this.contactShadow);
    this.geometriesToDispose.push(shadowGeo);
    this.materialsToDispose.push(shadowMat);

    this.root.add(this.bodyPivot);

    // Build character parts
    this.buildCharacter(characterId, skinId);

    // Shield dome aura
    const shieldGeo = new THREE.SphereGeometry(1.22, 24, 18);
    const shieldMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.5,
      roughness: 0.12,
      metalness: 0.1,
      transparent: true,
      opacity: isSoftwareGl ? 0.26 : 0.28,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.shieldDome = new THREE.Mesh(shieldGeo, shieldMat);
    this.shieldDome.position.y = 1.05;
    this.shieldDome.renderOrder = 10;
    this.shieldDome.visible = false;
    this.root.add(this.shieldDome);
    this.geometriesToDispose.push(shieldGeo);
    this.materialsToDispose.push(shieldMat);

    // Magnet orbiting rings
    this.magnetRings = new THREE.Group();
    this.magnetRings.position.y = 1.05;
    const ringGeo = new THREE.TorusGeometry(0.95, 0.035, 10, 32);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xe11d48,
      emissiveIntensity: 0.9,
      metalness: 0.85,
      roughness: 0.2,
    });
    const r1 = new THREE.Mesh(ringGeo, ringMat);
    const r2 = new THREE.Mesh(ringGeo, ringMat);
    r1.rotation.x = Math.PI / 3;
    r2.rotation.x = -Math.PI / 3;
    r2.rotation.y = Math.PI / 2;
    this.magnetRings.add(r1, r2);
    this.magnetRings.visible = false;
    this.root.add(this.magnetRings);
    this.geometriesToDispose.push(ringGeo);
    this.materialsToDispose.push(ringMat);

    // Speed boost trailing fire-gold chevrons
    this.boostAura = new THREE.Group();
    const trailGeo = new THREE.ConeGeometry(0.75, 2.2, 12, 1, true);
    const trailMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const cone = new THREE.Mesh(trailGeo, trailMat);
    cone.rotation.x = Math.PI / 2;
    cone.position.set(0, 1.0, 0.9);
    this.boostAura.add(cone);
    this.boostAura.visible = false;
    this.root.add(this.boostAura);
    this.geometriesToDispose.push(trailGeo);
    this.materialsToDispose.push(trailMat);

    // Multiplier radiant crown halo
    const haloGeo = new THREE.TorusGeometry(0.42, 0.04, 10, 24);
    const haloMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xeab308,
      emissiveIntensity: 1.1,
      metalness: 0.92,
      roughness: 0.14,
    });
    this.multiplierHalo = new THREE.Mesh(haloGeo, haloMat);
    this.multiplierHalo.rotation.x = Math.PI / 2;
    this.multiplierHalo.position.y = 2.22;
    this.multiplierHalo.visible = false;
    this.root.add(this.multiplierHalo);
    this.geometriesToDispose.push(haloGeo);
    this.materialsToDispose.push(haloMat);
  }

  public rebuildAppearance(characterId: CharacterId, skinId: string): void {
    this.clearBodyHierarchy();
    this.buildCharacter(characterId, skinId);
  }

  private clearBodyHierarchy(): void {
    const groups = [
      this.bodyPivot,
      this.torsoGroup,
      this.headGroup,
      this.leftArm,
      this.leftForearm,
      this.rightArm,
      this.rightForearm,
      this.leftLeg,
      this.leftShin,
      this.rightLeg,
      this.rightShin,
      this.flowingAccent,
    ];
    for (const g of groups) {
      while (g.children.length > 0) {
        g.remove(g.children[0]);
      }
      g.position.set(0, 0, 0);
      g.rotation.set(0, 0, 0);
    }
  }

  private trackMesh(geo: THREE.BufferGeometry, mat: THREE.Material, cast = true): THREE.Mesh {
    this.geometriesToDispose.push(geo);
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = cast;
    m.receiveShadow = true;
    return m;
  }

  private buildCharacter(characterId: CharacterId, skinId: string): void {
    const def = getCharacterDef(characterId);
    const skin = getSkinDef(characterId, skinId);
    const p = skin.palette;

    const skinMat = new THREE.MeshStandardMaterial({ color: p.skin, roughness: 0.65, metalness: 0.02 });
    const primaryMat = new THREE.MeshStandardMaterial({ color: p.primary, roughness: 0.78, metalness: 0.05 });
    const secondaryMat = new THREE.MeshStandardMaterial({ color: p.secondary, roughness: 0.82, metalness: 0.05 });
    const accentMat = new THREE.MeshStandardMaterial({ color: p.accent, roughness: 0.62, metalness: 0.08 });
    const headgearMat = new THREE.MeshStandardMaterial({ color: p.headgear, roughness: 0.72, metalness: 0.06 });
    const bootMat = new THREE.MeshStandardMaterial({ color: p.boots, roughness: 0.55, metalness: 0.15 });
    const metalMat = new THREE.MeshStandardMaterial({ color: p.metal, roughness: 0.22, metalness: 0.9 });
    const leatherMat = new THREE.MeshStandardMaterial({ color: 0x4a2e1b, roughness: 0.6, metalness: 0.12 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.2, metalness: 0.1 });

    this.materialsToDispose.push(
      skinMat,
      primaryMat,
      secondaryMat,
      accentMat,
      headgearMat,
      bootMat,
      metalMat,
      leatherMat,
      eyeMat,
    );

    // Pelvis / Hips (pivot y = 0.92 above ground)
    const pelvis = this.trackMesh(new THREE.BoxGeometry(0.46, 0.22, 0.28), secondaryMat);
    pelvis.position.y = 0.92;
    this.bodyPivot.add(pelvis);

    // Belt + Gold Buckle
    const belt = this.trackMesh(new THREE.BoxGeometry(0.49, 0.09, 0.31), leatherMat);
    belt.position.y = 1.02;
    this.bodyPivot.add(belt);
    const buckle = this.trackMesh(new THREE.BoxGeometry(0.11, 0.09, 0.04), metalMat);
    buckle.position.set(0, 1.02, -0.16);
    this.bodyPivot.add(buckle);

    // Torso Group (pivots from waist y = 1.02)
    this.torsoGroup.position.set(0, 1.02, 0);
    this.bodyPivot.add(this.torsoGroup);

    // Chest + tapered shoulders
    const chest = this.trackMesh(new THREE.BoxGeometry(0.52, 0.56, 0.3), primaryMat);
    chest.position.y = 0.29;
    this.torsoGroup.add(chest);

    // Diagonal satchel strap & utility chest trim
    const strap = this.trackMesh(new THREE.BoxGeometry(0.55, 0.08, 0.33), leatherMat);
    strap.position.set(0, 0.3, 0);
    strap.rotation.z = 0.45;
    this.torsoGroup.add(strap);

    // Shoulder pads / collar detail
    const collar = this.trackMesh(new THREE.CylinderGeometry(0.2, 0.24, 0.11, 10), accentMat);
    collar.position.set(0, 0.57, 0);
    this.torsoGroup.add(collar);

    // Expedition Backpack + Rolled Rope + Golden Idol Relic glow on back (+Z faces camera!)
    const pack = this.trackMesh(new THREE.BoxGeometry(0.38, 0.42, 0.2), leatherMat);
    pack.position.set(0, 0.31, 0.23);
    this.torsoGroup.add(pack);
    const packClasp = this.trackMesh(new THREE.BoxGeometry(0.14, 0.08, 0.05), metalMat);
    packClasp.position.set(0, 0.34, 0.34);
    this.torsoGroup.add(packClasp);
    const bedroll = this.trackMesh(new THREE.CylinderGeometry(0.08, 0.08, 0.42, 10), accentMat);
    bedroll.rotation.z = Math.PI / 2;
    bedroll.position.set(0, 0.55, 0.23);
    this.torsoGroup.add(bedroll);

    // Flowing Scarf / Cape / Ribbon trailing behind (+Z)
    this.flowingAccent.position.set(0, 0.52, 0.26);
    this.torsoGroup.add(this.flowingAccent);
    if (def.accentStyle === 'cape') {
      const cape = this.trackMesh(new THREE.BoxGeometry(0.52, 0.72, 0.05), accentMat);
      cape.position.set(0, -0.34, 0.08);
      this.flowingAccent.add(cape);
    } else if (def.accentStyle === 'scarf') {
      const tail1 = this.trackMesh(new THREE.BoxGeometry(0.14, 0.48, 0.04), accentMat);
      tail1.position.set(0.11, -0.22, 0.08);
      tail1.rotation.z = 0.12;
      const tail2 = this.trackMesh(new THREE.BoxGeometry(0.12, 0.38, 0.04), accentMat);
      tail2.position.set(-0.08, -0.18, 0.09);
      tail2.rotation.z = -0.14;
      this.flowingAccent.add(tail1, tail2);
    } else {
      // Acrobat twin sash ribbons
      const rib1 = this.trackMesh(new THREE.BoxGeometry(0.09, 0.55, 0.03), accentMat);
      rib1.position.set(0.14, -0.26, 0.07);
      const rib2 = this.trackMesh(new THREE.BoxGeometry(0.09, 0.55, 0.03), accentMat);
      rib2.position.set(-0.14, -0.26, 0.07);
      this.flowingAccent.add(rib1, rib2);
    }

    // Head Group
    this.headGroup.position.set(0, 0.62, 0);
    this.torsoGroup.add(this.headGroup);

    const neck = this.trackMesh(new THREE.CylinderGeometry(0.09, 0.1, 0.1, 8), skinMat);
    neck.position.y = 0.03;
    this.headGroup.add(neck);

    const head = this.trackMesh(new THREE.BoxGeometry(0.32, 0.34, 0.32), skinMat);
    head.position.y = 0.22;
    this.headGroup.add(head);

    // Facial eyes (facing -Z forward, visible in character select!)
    const leftEye = this.trackMesh(new THREE.BoxGeometry(0.05, 0.04, 0.03), eyeMat, false);
    leftEye.position.set(-0.075, 0.24, -0.16);
    const rightEye = this.trackMesh(new THREE.BoxGeometry(0.05, 0.04, 0.03), eyeMat, false);
    rightEye.position.set(0.075, 0.24, -0.16);
    this.headGroup.add(leftEye, rightEye);

    // Distinct Headgear Silhouette per character
    if (def.headStyle === 'fedora') {
      const brim = this.trackMesh(new THREE.CylinderGeometry(0.34, 0.36, 0.04, 16), headgearMat);
      brim.position.y = 0.37;
      const crown = this.trackMesh(new THREE.CylinderGeometry(0.18, 0.21, 0.18, 12), headgearMat);
      crown.position.y = 0.46;
      const hatBand = this.trackMesh(new THREE.CylinderGeometry(0.205, 0.215, 0.05, 12), accentMat);
      hatBand.position.y = 0.4;
      this.headGroup.add(brim, crown, hatBand);
    } else if (def.headStyle === 'hood') {
      const hoodOuter = this.trackMesh(new THREE.BoxGeometry(0.39, 0.39, 0.38), headgearMat);
      hoodOuter.position.set(0, 0.24, 0.03);
      const wrapBand = this.trackMesh(new THREE.TorusGeometry(0.2, 0.045, 8, 16), metalMat);
      wrapBand.rotation.x = Math.PI / 2;
      wrapBand.position.y = 0.38;
      this.headGroup.add(hoodOuter, wrapBand);
    } else {
      // Hair cap + headband + ponytail
      const hair = this.trackMesh(new THREE.BoxGeometry(0.35, 0.18, 0.35), headgearMat);
      hair.position.set(0, 0.34, 0.01);
      const headband = this.trackMesh(new THREE.BoxGeometry(0.36, 0.06, 0.36), accentMat);
      headband.position.y = 0.31;
      const ponytail = this.trackMesh(new THREE.ConeGeometry(0.09, 0.36, 8), headgearMat);
      ponytail.position.set(0, 0.24, 0.24);
      ponytail.rotation.x = 0.85;
      this.headGroup.add(hair, headband, ponytail);
    }

    // Left Arm + Forearm
    this.leftArm.position.set(-0.34, 0.5, 0);
    this.torsoGroup.add(this.leftArm);
    const lUpper = this.trackMesh(new THREE.BoxGeometry(0.15, 0.32, 0.15), primaryMat);
    lUpper.position.y = -0.14;
    this.leftArm.add(lUpper);
    this.leftForearm.position.set(0, -0.3, 0);
    this.leftArm.add(this.leftForearm);
    const lLower = this.trackMesh(new THREE.BoxGeometry(0.13, 0.28, 0.13), skinMat);
    lLower.position.y = -0.13;
    const lBracer = this.trackMesh(new THREE.BoxGeometry(0.145, 0.11, 0.145), leatherMat);
    lBracer.position.y = -0.17;
    this.leftForearm.add(lLower, lBracer);

    // Right Arm + Forearm
    this.rightArm.position.set(0.34, 0.5, 0);
    this.torsoGroup.add(this.rightArm);
    const rUpper = this.trackMesh(new THREE.BoxGeometry(0.15, 0.32, 0.15), primaryMat);
    rUpper.position.y = -0.14;
    this.rightArm.add(rUpper);
    this.rightForearm.position.set(0, -0.3, 0);
    this.rightArm.add(this.rightForearm);
    const rLower = this.trackMesh(new THREE.BoxGeometry(0.13, 0.28, 0.13), skinMat);
    rLower.position.y = -0.13;
    const rBracer = this.trackMesh(new THREE.BoxGeometry(0.145, 0.11, 0.145), leatherMat);
    rBracer.position.y = -0.17;
    this.rightForearm.add(rLower, rBracer);

    // Left Leg + Shin + Boot
    this.leftLeg.position.set(-0.14, 0.86, 0);
    this.bodyPivot.add(this.leftLeg);
    const lThigh = this.trackMesh(new THREE.BoxGeometry(0.19, 0.42, 0.2), secondaryMat);
    lThigh.position.y = -0.2;
    this.leftLeg.add(lThigh);
    this.leftShin.position.set(0, -0.42, 0);
    this.leftLeg.add(this.leftShin);
    const lCalf = this.trackMesh(new THREE.BoxGeometry(0.16, 0.36, 0.17), bootMat);
    lCalf.position.y = -0.18;
    const lFoot = this.trackMesh(new THREE.BoxGeometry(0.17, 0.12, 0.29), bootMat);
    lFoot.position.set(0, -0.38, -0.05);
    this.leftShin.add(lCalf, lFoot);

    // Right Leg + Shin + Boot
    this.rightLeg.position.set(0.14, 0.86, 0);
    this.bodyPivot.add(this.rightLeg);
    const rThigh = this.trackMesh(new THREE.BoxGeometry(0.19, 0.42, 0.2), secondaryMat);
    rThigh.position.y = -0.2;
    this.rightLeg.add(rThigh);
    this.rightShin.position.set(0, -0.42, 0);
    this.rightLeg.add(this.rightShin);
    const rCalf = this.trackMesh(new THREE.BoxGeometry(0.16, 0.36, 0.17), bootMat);
    rCalf.position.y = -0.18;
    const rFoot = this.trackMesh(new THREE.BoxGeometry(0.17, 0.12, 0.29), bootMat);
    rFoot.position.set(0, -0.38, -0.05);
    this.rightShin.add(rCalf, rFoot);
  }

  public update(state: PlayerVisualState, delta: number, playerY: number): void {
    const damp = (cur: number, target: number, lambda: number) =>
      THREE.MathUtils.damp(cur, target, lambda, delta);

    // Keep contact shadow locked to floor y = 0.03 and shrink subtly when jumping
    this.contactShadow.position.y = Math.max(0.03, 0.03 - playerY);
    const shadowScale = THREE.MathUtils.clamp(1 - playerY * 0.22, 0.35, 1.1);
    this.contactShadow.scale.setScalar(shadowScale);

    // Blink on post-revive / post-shield brief invulnerability
    this.bodyPivot.visible = !state.invulnerableBlink || Math.floor(state.time * 18) % 2 === 0;

    // Target pose variables
    let bodyY = 0;
    let bodyRotX = 0;
    let bodyRotZ = -state.laneTilt * 0.32;
    let torsoRotX = 0;
    let lLegX = 0;
    let lShinX = 0;
    let rLegX = 0;
    let rShinX = 0;
    let lArmX = 0;
    let lForeX = 0;
    let rArmX = 0;
    let rForeX = 0;

    if (state.mode === 'idle') {
      const breath = Math.sin(state.time * 2.4);
      bodyY = breath * 0.025;
      torsoRotX = 0.04 + breath * 0.02;
      lArmX = 0.08 + breath * 0.04;
      rArmX = -0.08 - breath * 0.04;
      lForeX = -0.25;
      rForeX = -0.25;
      lLegX = 0.06;
      rLegX = -0.06;
      this.flowingAccent.rotation.x = 0.12 + Math.sin(state.time * 3.2) * 0.08;
    } else if (state.mode === 'run' || state.mode === 'stumble') {
      const s = Math.sin(state.runPhase);
      const c = Math.cos(state.runPhase);
      bodyY = Math.abs(c) * 0.13;
      torsoRotX = 0.22 + (state.mode === 'stumble' ? Math.sin(state.time * 28) * 0.14 : 0);
      bodyRotZ += state.mode === 'stumble' ? Math.sin(state.time * 24) * 0.24 : 0;

      lLegX = s * 0.95;
      lShinX = Math.max(0, -c * 1.15);
      rLegX = -s * 0.95;
      rShinX = Math.max(0, c * 1.15);

      lArmX = -s * 0.85;
      lForeX = -0.75 - Math.max(0, s * 0.45);
      rArmX = s * 0.85;
      rForeX = -0.75 - Math.max(0, -s * 0.45);

      this.flowingAccent.rotation.x = 0.65 + Math.sin(state.time * 15) * 0.22;
    } else if (state.mode === 'jump') {
      const rising = state.jumpVelocity > 0;
      bodyY = 0.08;
      torsoRotX = rising ? 0.15 : 0.3;
      lLegX = rising ? -0.75 : -0.35;
      lShinX = rising ? 1.15 : 0.6;
      rLegX = rising ? 0.45 : -0.55;
      rShinX = rising ? 0.7 : 0.85;
      lArmX = rising ? -1.45 : -0.95;
      rArmX = rising ? -1.35 : -0.85;
      lForeX = -0.4;
      rForeX = -0.4;
      this.flowingAccent.rotation.x = 0.95 + Math.sin(state.time * 18) * 0.16;
    } else if (state.mode === 'slide') {
      // Athletic low baseball slide (passes cleanly beneath Ancient Gates)
      bodyY = -0.56;
      bodyRotX = -1.12;
      torsoRotX = 0.18;
      lLegX = 0.25;
      lShinX = 0.15;
      rLegX = -0.35;
      rShinX = 1.25;
      lArmX = 0.55;
      rArmX = -0.95;
      lForeX = -0.4;
      rForeX = -0.5;
      this.flowingAccent.rotation.x = 1.25;
    } else if (state.mode === 'fall') {
      bodyY = -0.42;
      bodyRotX = 1.32;
      lArmX = -1.1;
      rArmX = -0.9;
      lLegX = 0.35;
      rLegX = -0.25;
    }

    const blendRate = state.mode === 'slide' ? 22 : 16;
    this.bodyPivot.position.y = damp(this.bodyPivot.position.y, bodyY, blendRate);
    this.bodyPivot.rotation.x = damp(this.bodyPivot.rotation.x, bodyRotX, blendRate);
    this.bodyPivot.rotation.z = damp(this.bodyPivot.rotation.z, bodyRotZ, 14);
    this.torsoGroup.rotation.x = damp(this.torsoGroup.rotation.x, torsoRotX, blendRate);

    this.leftLeg.rotation.x = damp(this.leftLeg.rotation.x, lLegX, blendRate);
    this.leftShin.rotation.x = damp(this.leftShin.rotation.x, lShinX, blendRate);
    this.rightLeg.rotation.x = damp(this.rightLeg.rotation.x, rLegX, blendRate);
    this.rightShin.rotation.x = damp(this.rightShin.rotation.x, rShinX, blendRate);

    this.leftArm.rotation.x = damp(this.leftArm.rotation.x, lArmX, blendRate);
    this.leftForearm.rotation.x = damp(this.leftForearm.rotation.x, lForeX, blendRate);
    this.rightArm.rotation.x = damp(this.rightArm.rotation.x, rArmX, blendRate);
    this.rightForearm.rotation.x = damp(this.rightForearm.rotation.x, rForeX, blendRate);

    // Power-up visual auras
    const hasShield = state.activePowerUps.has(PowerUpType.SHIELD);
    this.shieldDome.visible = hasShield;
    if (hasShield) {
      this.shieldDome.rotation.y += delta * 1.4;
      const pulse = 1 + Math.sin(state.time * 6) * 0.03;
      this.shieldDome.scale.setScalar(pulse);
    }

    const hasMagnet = state.activePowerUps.has(PowerUpType.MAGNET);
    this.magnetRings.visible = hasMagnet;
    if (hasMagnet) {
      this.magnetRings.rotation.y += delta * 4.2;
      this.magnetRings.rotation.z += delta * 2.1;
    }

    const hasBoost = state.activePowerUps.has(PowerUpType.SPEED_BOOST);
    this.boostAura.visible = hasBoost;
    if (hasBoost) {
      this.boostAura.rotation.z += delta * 9;
      this.boostAura.scale.setScalar(1 + Math.sin(state.time * 20) * 0.08);
    }

    const hasMult = state.activePowerUps.has(PowerUpType.MULTIPLIER);
    this.multiplierHalo.visible = hasMult;
    if (hasMult) {
      this.multiplierHalo.position.y = 2.22 + Math.sin(state.time * 5) * 0.08;
      this.multiplierHalo.rotation.z += delta * 3.5;
    }
  }

  public dispose(): void {
    this.geometriesToDispose.forEach((g) => g.dispose());
    this.materialsToDispose.forEach((m) => m.dispose());
  }
}

/**
 * Kael'thar — The Ancient Obsidian Jaguar-Golem Temple Guardian chasing behind the explorer.
 * Composite 12+ part menacing stone-and-magma beast with animated prowling gallop.
 */
export class TempleGuardianRig {
  public readonly root = new THREE.Group();
  private readonly torso = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly frontLeft = new THREE.Group();
  private readonly frontRight = new THREE.Group();
  private readonly backLeft = new THREE.Group();
  private readonly backRight = new THREE.Group();
  private readonly tail = new THREE.Group();

  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];

  constructor(textures: ProceduralTexturePack) {
    const obsidianMat = new THREE.MeshStandardMaterial({
      color: 0x1b1e24,
      roughness: 0.72,
      metalness: 0.25,
    });
    const carvedStoneMat = new THREE.MeshStandardMaterial({
      color: 0x30363f,
      roughness: 0.85,
      metalness: 0.1,
    });
    const magmaMat = new THREE.MeshStandardMaterial({
      color: 0xff5a1f,
      emissive: 0xff3d00,
      emissiveIntensity: 1.9,
      roughness: 0.2,
      metalness: 0.1,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xd99b26,
      roughness: 0.28,
      metalness: 0.88,
    });
    const shadowMat = new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    });
    this.materials.push(obsidianMat, carvedStoneMat, magmaMat, goldMat, shadowMat);

    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D, cast = true) => {
      this.geometries.push(geo);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = cast;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };

    const shadow = add(new THREE.PlaneGeometry(3.2, 3.8), shadowMat, this.root, false);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.04;

    this.torso.position.y = 1.45;
    this.root.add(this.torso);

    // Massive hunched predator body
    const chest = add(new THREE.BoxGeometry(1.45, 1.05, 1.45), obsidianMat, this.torso);
    chest.position.set(0, 0.1, -0.35);

    const hindquarters = add(new THREE.BoxGeometry(1.15, 0.85, 1.2), obsidianMat, this.torso);
    hindquarters.position.set(0, -0.02, 0.78);

    // Glowing magma rib cracks along spine
    for (let i = 0; i < 4; i++) {
      const ridge = add(new THREE.ConeGeometry(0.18, 0.45, 5), magmaMat, this.torso, false);
      ridge.position.set(0, 0.68 - i * 0.06, -0.75 + i * 0.55);
      ridge.rotation.x = -0.35;
    }

    // Ornate carved temple shoulder armor
    const shoulderL = add(new THREE.BoxGeometry(0.45, 0.65, 0.75), carvedStoneMat, this.torso);
    shoulderL.position.set(-0.78, 0.22, -0.45);
    const shoulderR = add(new THREE.BoxGeometry(0.45, 0.65, 0.75), carvedStoneMat, this.torso);
    shoulderR.position.set(0.78, 0.22, -0.45);

    // Head & Jaguar Mask
    this.head.position.set(0, 0.35, -1.15);
    this.torso.add(this.head);

    const skull = add(new THREE.BoxGeometry(0.95, 0.78, 0.92), obsidianMat, this.head);
    skull.position.set(0, 0.08, -0.2);

    const crown = add(new THREE.BoxGeometry(1.15, 0.22, 0.28), goldMat, this.head);
    crown.position.set(0, 0.48, -0.22);

    // Glowing blazing eyes
    const eyeL = add(new THREE.BoxGeometry(0.22, 0.11, 0.08), magmaMat, this.head, false);
    eyeL.position.set(-0.26, 0.16, -0.66);
    const eyeR = add(new THREE.BoxGeometry(0.22, 0.11, 0.08), magmaMat, this.head, false);
    eyeR.position.set(0.26, 0.16, -0.66);

    // Stone fangs
    const fangL = add(new THREE.ConeGeometry(0.08, 0.32, 5), goldMat, this.head);
    fangL.rotation.x = Math.PI;
    fangL.position.set(-0.24, -0.32, -0.58);
    const fangR = add(new THREE.ConeGeometry(0.08, 0.32, 5), goldMat, this.head);
    fangR.rotation.x = Math.PI;
    fangR.position.set(0.24, -0.32, -0.58);

    // Articulated limbs
    const makeLimb = (group: THREE.Group, x: number, z: number, height: number) => {
      group.position.set(x, 1.3, z);
      this.root.add(group);
      const upper = add(new THREE.BoxGeometry(0.38, height * 0.55, 0.42), obsidianMat, group);
      upper.position.y = -height * 0.26;
      const paw = add(new THREE.BoxGeometry(0.42, height * 0.45, 0.52), carvedStoneMat, group);
      paw.position.set(0, -height * 0.72, -0.06);
      const claw = add(new THREE.BoxGeometry(0.36, 0.09, 0.12), magmaMat, group, false);
      claw.position.set(0, -height * 0.92, -0.3);
    };

    makeLimb(this.frontLeft, -0.78, -0.62, 1.32);
    makeLimb(this.frontRight, 0.78, -0.62, 1.32);
    makeLimb(this.backLeft, -0.66, 0.85, 1.25);
    makeLimb(this.backRight, 0.66, 0.85, 1.25);

    // Whipping stone tail
    this.tail.position.set(0, 0.18, 1.38);
    this.torso.add(this.tail);
    const tailSeg = add(new THREE.BoxGeometry(0.2, 0.2, 1.15), obsidianMat, this.tail);
    tailSeg.position.set(0, 0.12, 0.55);
    const tailTip = add(new THREE.OctahedronGeometry(0.24, 0), magmaMat, this.tail, false);
    tailTip.position.set(0, 0.18, 1.16);
  }

  public update(phase: number, time: number, chasing: boolean): void {
    if (!chasing) {
      this.torso.position.y = 1.45 + Math.sin(time * 2.1) * 0.08;
      this.head.rotation.x = Math.sin(time * 1.4) * 0.08;
      this.tail.rotation.y = Math.sin(time * 2.5) * 0.28;
      return;
    }

    const gallop = Math.sin(phase);
    const gallopOff = Math.cos(phase);
    this.torso.position.y = 1.42 + Math.abs(gallopOff) * 0.28;
    this.torso.rotation.x = gallop * 0.16;
    this.head.rotation.x = -gallop * 0.12;

    this.frontLeft.rotation.x = gallop * 0.85;
    this.frontRight.rotation.x = (gallop * 0.82) + 0.22;
    this.backLeft.rotation.x = -gallop * 0.85;
    this.backRight.rotation.x = (-gallop * 0.82) - 0.22;
    this.tail.rotation.y = Math.sin(time * 9) * 0.35;
  }

  public dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
  }
}
