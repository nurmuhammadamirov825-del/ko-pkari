import * as THREE from 'three';
import {
  createContactShadowTexture,
  createHorseCoatTexture,
  createIkatPatternTexture,
  createSteppeGroundTexture,
  createUloqHideTexture,
  createYurtPatternTexture,
} from './textures';
import type { RiderConfig } from './types';

export const ARENA_RADIUS_X = 52;
export const ARENA_RADIUS_Z = 66;
export const PLAYER_MARRA_Z = -48;
export const RIVAL_MARRA_Z = 48;
export const MARRA_RADIUS = 5.4;

export function terrainHeightAt(x: number, z: number): number {
  const nx = x / ARENA_RADIUS_X;
  const nz = z / ARENA_RADIUS_Z;
  const normDist = Math.sqrt(nx * nx + nz * nz);
  if (normDist <= 1.05) {
    // Subtle micro-undulation inside playfield so terrain feels alive yet clean
    return Math.sin(x * 0.05) * Math.cos(z * 0.04) * 0.06;
  }
  const t = Math.min(1, (normDist - 1.05) / 1.8);
  const hills =
    Math.sin(x * 0.032 + 0.7) * Math.cos(z * 0.028 - 0.4) * 7.5 +
    Math.sin(x * 0.075 - z * 0.06) * 2.8 +
    t * t * 14;
  return hills * t;
}

export interface LegJoints {
  hip: THREE.Group;
  knee: THREE.Group;
}

export interface HorseRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  neckPivot: THREE.Group;
  headGroup: THREE.Group;
  tailPivot: THREE.Group;
  riderTorso: THREE.Group;
  rightArmPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  whipMesh: THREE.Mesh;
  uloqCarryAnchor: THREE.Object3D;
  uloqPullHandAnchor: THREE.Object3D;
  legs: {
    fl: LegJoints;
    fr: LegJoints;
    bl: LegJoints;
    br: LegJoints;
  };
  shadowPlane: THREE.Mesh;
}

export function createHorseAndRiderModel(
  config: RiderConfig,
  anisotropy: number,
  sharedShadowTex?: THREE.Texture,
): HorseRig {
  const root = new THREE.Group();

  const dappled = config.coatColor === 0xc8ccd0;
  const coatTex = createHorseCoatTexture(
    config.coatColor,
    config.coatAccent,
    anisotropy,
    dappled,
  );
  const coatMat = new THREE.MeshStandardMaterial({
    map: coatTex,
    roughness: 0.45,
    metalness: 0.04,
  });

  const darkPointMat = new THREE.MeshStandardMaterial({
    color: config.maneColor,
    roughness: 0.72,
    metalness: 0.02,
  });

  const hoofMat = new THREE.MeshStandardMaterial({
    color: 0x1b1714,
    roughness: 0.85,
    metalness: 0.05,
  });

  const leatherMat = new THREE.MeshStandardMaterial({
    color: config.saddleColor,
    roughness: 0.56,
    metalness: 0.08,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd9a74a,
    roughness: 0.24,
    metalness: 0.86,
  });

  const blanketTex = createIkatPatternTexture(config.choponColor, config.sashColor, anisotropy);
  const blanketMat = new THREE.MeshStandardMaterial({
    map: blanketTex,
    roughness: 0.78,
    metalness: 0.02,
  });

  const choponMat = new THREE.MeshStandardMaterial({
    color: config.choponColor,
    roughness: 0.76,
    metalness: 0.04,
  });

  const sashMat = new THREE.MeshStandardMaterial({
    color: config.sashColor,
    roughness: 0.58,
    metalness: 0.08,
  });

  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xc98c63,
    roughness: 0.65,
    metalness: 0.02,
  });

  const furHatMat = new THREE.MeshStandardMaterial({
    color: config.isPlayer ? 0x2b2019 : 0x3b2f26,
    roughness: 0.92,
    metalness: 0.0,
  });

  // Contact shadow grounding plane
  const shadowTex = sharedShadowTex ?? createContactShadowTexture();
  const shadowGeo = new THREE.PlaneGeometry(2.2, 3.0);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.55,
  });
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.position.y = 0.03;
  root.add(shadowPlane);

  // Body pivot centered at horse barrel height
  const bodyPivot = new THREE.Group();
  bodyPivot.position.set(0, 1.24, 0);
  root.add(bodyPivot);

  // 1. Primary torso barrel
  const barrelGeo = new THREE.CapsuleGeometry(0.36, 0.96, 8, 16);
  barrelGeo.rotateX(Math.PI / 2);
  barrelGeo.scale(0.86, 1.05, 1.0);
  const barrel = new THREE.Mesh(barrelGeo, coatMat);
  barrel.castShadow = true;
  barrel.receiveShadow = true;
  bodyPivot.add(barrel);

  // Chest / shoulder bulge
  const chestGeo = new THREE.SphereGeometry(0.35, 14, 12);
  chestGeo.scale(0.86, 1.02, 1.05);
  const chest = new THREE.Mesh(chestGeo, coatMat);
  chest.position.set(0, -0.02, 0.52);
  chest.castShadow = true;
  bodyPivot.add(chest);

  // Hindquarters / croup
  const croupGeo = new THREE.SphereGeometry(0.36, 14, 12);
  croupGeo.scale(0.92, 1.0, 1.1);
  const croup = new THREE.Mesh(croupGeo, coatMat);
  croup.position.set(0, 0.03, -0.52);
  croup.castShadow = true;
  bodyPivot.add(croup);

  // 2. Saddle blanket (Yopqich) + Carved Saddle (Egar)
  const blanketGeo = new THREE.CylinderGeometry(0.39, 0.41, 0.86, 14, 1, true, -Math.PI * 0.58, Math.PI * 1.16);
  blanketGeo.rotateZ(Math.PI / 2);
  blanketGeo.rotateY(Math.PI / 2);
  const blanket = new THREE.Mesh(blanketGeo, blanketMat);
  blanket.position.set(0, 0.07, 0.02);
  blanket.scale.set(0.96, 1.05, 1.0);
  blanket.castShadow = true;
  bodyPivot.add(blanket);

  const saddleSeatGeo = new THREE.BoxGeometry(0.46, 0.14, 0.56);
  const saddleSeat = new THREE.Mesh(saddleSeatGeo, leatherMat);
  saddleSeat.position.set(0, 0.34, 0.02);
  saddleSeat.castShadow = true;
  bodyPivot.add(saddleSeat);

  // Front pommel (Qosh) & rear cantle
  const pommelGeo = new THREE.TorusGeometry(0.14, 0.045, 8, 12, Math.PI);
  const pommel = new THREE.Mesh(pommelGeo, leatherMat);
  pommel.position.set(0, 0.44, 0.25);
  pommel.rotation.x = 0.2;
  bodyPivot.add(pommel);

  const cantle = new THREE.Mesh(pommelGeo, leatherMat);
  cantle.position.set(0, 0.44, -0.22);
  cantle.rotation.x = -0.28;
  bodyPivot.add(cantle);

  // Brass saddle horn accent
  const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.12, 10), brassMat);
  horn.position.set(0, 0.54, 0.27);
  bodyPivot.add(horn);

  // Stirrup straps & brass stirrups
  for (const side of [-1, 1]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.54, 0.05), leatherMat);
    strap.position.set(side * 0.34, 0.06, 0.08);
    strap.rotation.z = side * -0.1;
    bodyPivot.add(strap);

    const stirrup = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.015, 6, 10), brassMat);
    stirrup.position.set(side * 0.37, -0.21, 0.08);
    stirrup.rotation.y = Math.PI / 2;
    bodyPivot.add(stirrup);
  }

  // 3. Neck, Mane, Head, Bridle
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.14, 0.58);
  neckPivot.rotation.x = 0.62; // graceful arched upright stance
  bodyPivot.add(neckPivot);

  const neckGeo = new THREE.CylinderGeometry(0.14, 0.25, 0.78, 12);
  neckGeo.translate(0, 0.36, 0);
  const neckMesh = new THREE.Mesh(neckGeo, coatMat);
  neckMesh.castShadow = true;
  neckPivot.add(neckMesh);

  // Flowing mane tufts along back edge of neck
  for (let i = 0; i < 5; i++) {
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.22, 6), darkPointMat);
    tuft.position.set(0.03, 0.16 + i * 0.14, -0.17 + i * 0.015);
    tuft.rotation.x = -Math.PI * 0.65;
    tuft.rotation.z = -0.25;
    neckPivot.add(tuft);
  }

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.72, 0.04);
  headGroup.rotation.x = 0.78; // angles head cleanly forward/downward
  neckPivot.add(headGroup);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.155, 12, 10), coatMat);
  cranium.scale.set(0.84, 1.0, 1.2);
  cranium.castShadow = true;
  headGroup.add(cranium);

  const muzzleGeo = new THREE.CylinderGeometry(0.078, 0.125, 0.36, 10);
  const muzzle = new THREE.Mesh(muzzleGeo, coatMat);
  muzzle.position.set(0, 0.24, 0.04);
  muzzle.castShadow = true;
  headGroup.add(muzzle);

  // Ears
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.13, 6), coatMat);
    ear.position.set(side * 0.08, -0.05, -0.1);
    ear.rotation.x = -0.4;
    ear.rotation.z = side * -0.22;
    headGroup.add(ear);

    // Glossy eyes
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.025, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0x110e0c, roughness: 0.12, metalness: 0.1 }),
    );
    eye.position.set(side * 0.115, 0.06, -0.02);
    headGroup.add(eye);
  }

  // Leather bridle & brass bit rings
  const noseband = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.015, 6, 12), leatherMat);
  noseband.position.set(0, 0.26, 0.04);
  noseband.rotation.x = Math.PI / 2;
  headGroup.add(noseband);

  const bitL = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.008, 6, 10), brassMat);
  bitL.position.set(0.095, 0.36, 0.04);
  bitL.rotation.y = Math.PI / 2;
  headGroup.add(bitL);

  const bitR = bitL.clone();
  bitR.position.x = -0.095;
  headGroup.add(bitR);

  // 4. Articulated Tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.16, -0.84);
  tailPivot.rotation.x = -0.35;
  bodyPivot.add(tailPivot);

  const tailDock = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.56, 8), darkPointMat);
  tailDock.position.set(0, -0.26, -0.06);
  tailDock.rotation.x = Math.PI - 0.18;
  tailDock.castShadow = true;
  tailPivot.add(tailDock);

  const tailTip = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.5, 8), darkPointMat);
  tailTip.position.set(0, -0.58, -0.14);
  tailTip.rotation.x = Math.PI - 0.1;
  tailPivot.add(tailTip);

  // 5. Four Articulated Two-Segment Legs
  function makeLeg(xOffset: number, zOffset: number, isFront: boolean): LegJoints {
    const hip = new THREE.Group();
    hip.position.set(xOffset, -0.12, zOffset);
    bodyPivot.add(hip);

    const upperLen = 0.54;
    const upperGeo = new THREE.CylinderGeometry(isFront ? 0.095 : 0.115, 0.068, upperLen, 10);
    upperGeo.translate(0, -upperLen / 2, 0);
    const upperMesh = new THREE.Mesh(upperGeo, coatMat);
    upperMesh.castShadow = true;
    hip.add(upperMesh);

    const knee = new THREE.Group();
    knee.position.set(0, -upperLen + 0.03, 0);
    hip.add(knee);

    const lowerLen = 0.52;
    const lowerGeo = new THREE.CylinderGeometry(0.06, 0.046, lowerLen, 8);
    lowerGeo.translate(0, -lowerLen / 2, 0);
    const lowerMesh = new THREE.Mesh(lowerGeo, darkPointMat);
    lowerMesh.castShadow = true;
    knee.add(lowerMesh);

    const hoofGeo = new THREE.CylinderGeometry(0.052, 0.068, 0.1, 10);
    hoofGeo.translate(0, -lowerLen - 0.03, 0.01);
    const hoof = new THREE.Mesh(hoofGeo, hoofMat);
    hoof.castShadow = true;
    knee.add(hoof);

    return { hip, knee };
  }

  const legs = {
    fl: makeLeg(0.2, 0.52, true),
    fr: makeLeg(-0.2, 0.52, true),
    bl: makeLeg(0.21, -0.56, false),
    br: makeLeg(-0.21, -0.56, false),
  };

  // 6. Mounted Chavandoz (Rider)
  const riderBase = new THREE.Group();
  riderBase.position.set(0, 0.42, 0.02);
  bodyPivot.add(riderBase);

  // Rider thighs & riding boots gripping saddle
  for (const side of [-1, 1]) {
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.34, 4, 8), choponMat);
    thigh.position.set(side * 0.25, -0.14, 0.06);
    thigh.rotation.z = side * 0.42;
    thigh.rotation.x = 0.35;
    thigh.castShadow = true;
    riderBase.add(thigh);

    const boot = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.05, 0.38, 8), hoofMat);
    boot.position.set(side * 0.35, -0.44, 0.12);
    boot.rotation.x = -0.15;
    boot.castShadow = true;
    riderBase.add(boot);
  }

  // Rider articulated torso (leans forward/sideways dynamically)
  const riderTorso = new THREE.Group();
  riderTorso.position.set(0, 0.02, 0);
  riderBase.add(riderTorso);

  // Quilted Chopon coat torso
  const torsoMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.23, 0.58, 12), choponMat);
  torsoMesh.position.set(0, 0.28, 0);
  torsoMesh.scale.set(1.12, 1, 0.85);
  torsoMesh.castShadow = true;
  riderTorso.add(torsoMesh);

  // Traditional Uzbek silk Belbog' (waist sash)
  const sashMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.215, 0.12, 12), sashMat);
  sashMesh.position.set(0, 0.11, 0);
  sashMesh.scale.set(1.14, 1, 0.88);
  riderTorso.add(sashMesh);

  // Neck & Head + Protective Telpak headgear
  const riderHead = new THREE.Mesh(new THREE.SphereGeometry(0.125, 12, 10), skinMat);
  riderHead.position.set(0, 0.69, 0.02);
  riderHead.castShadow = true;
  riderTorso.add(riderHead);

  // Fur-trimmed Telpak / Ko'pkari protective helmet
  const telpakBase = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.165, 0.15, 14), furHatMat);
  telpakBase.position.set(0, 0.77, 0.01);
  telpakBase.castShadow = true;
  riderTorso.add(telpakBase);

  const telpakCrown = new THREE.Mesh(new THREE.SphereGeometry(0.135, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), choponMat);
  telpakCrown.position.set(0, 0.82, 0.01);
  riderTorso.add(telpakCrown);

  // Left arm holding reins
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(0.24, 0.52, 0.02);
  riderTorso.add(leftArmPivot);

  const leftSleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.38, 4, 8), choponMat);
  leftSleeve.position.set(0, -0.18, 0.12);
  leftSleeve.rotation.x = -0.65;
  leftSleeve.castShadow = true;
  leftArmPivot.add(leftSleeve);

  const leftHand = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), skinMat);
  leftHand.position.set(-0.04, -0.32, 0.28);
  leftArmPivot.add(leftHand);

  // Reins (visual leather straps from rider left hand area toward neck)
  const reinMesh = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, 0.55), leatherMat);
  reinMesh.position.set(-0.04, -0.34, 0.52);
  reinMesh.rotation.x = 0.2;
  leftArmPivot.add(reinMesh);

  // Right arm (qamchi whip + uloq grabbing/pulling)
  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(-0.24, 0.52, 0.02);
  riderTorso.add(rightArmPivot);

  const rightSleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.38, 4, 8), choponMat);
  rightSleeve.position.set(0, -0.18, 0.12);
  rightSleeve.rotation.x = -0.65;
  rightSleeve.castShadow = true;
  rightArmPivot.add(rightSleeve);

  const rightHand = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), skinMat);
  rightHand.position.set(0.04, -0.32, 0.28);
  rightArmPivot.add(rightHand);

  // Qamchi (traditional leather whip) held in right hand
  const whipMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.02, 0.58, 6), leatherMat);
  whipMesh.position.set(0.04, -0.16, 0.45);
  whipMesh.rotation.x = Math.PI * 0.32;
  rightArmPivot.add(whipMesh);

  // Anchors for Uloq placement (taqim carry vs outstretched tug-of-war hand)
  const uloqCarryAnchor = new THREE.Object3D();
  uloqCarryAnchor.position.set(-0.36, 0.2, 0.14);
  bodyPivot.add(uloqCarryAnchor);

  const uloqPullHandAnchor = new THREE.Object3D();
  uloqPullHandAnchor.position.set(-0.18, -0.36, 0.26);
  rightArmPivot.add(uloqPullHandAnchor);

  return {
    root,
    bodyPivot,
    neckPivot,
    headGroup,
    tailPivot,
    riderTorso,
    rightArmPivot,
    leftArmPivot,
    whipMesh,
    uloqCarryAnchor,
    uloqPullHandAnchor,
    legs,
    shadowPlane,
  };
}

export interface UloqRig {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  groundRing: THREE.Mesh;
}

export function createUloqModel(anisotropy: number): UloqRig {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const hideTex = createUloqHideTexture(anisotropy);
  const hideMat = new THREE.MeshStandardMaterial({
    map: hideTex,
    roughness: 0.82,
    metalness: 0.02,
  });

  const strapMat = new THREE.MeshStandardMaterial({
    color: 0x6b3e1f,
    roughness: 0.48,
    metalness: 0.08,
  });

  const hoofMat = new THREE.MeshStandardMaterial({
    color: 0x1a1512,
    roughness: 0.85,
  });

  // Main stuffed goatskin sack torso
  const sackGeo = new THREE.CapsuleGeometry(0.21, 0.56, 8, 12);
  sackGeo.rotateZ(Math.PI / 2);
  sackGeo.scale(1.0, 0.82, 0.92);
  const sack = new THREE.Mesh(sackGeo, hideMat);
  sack.castShadow = true;
  sack.receiveShadow = true;
  bodyGroup.add(sack);

  // Leather cinch straps (grip handles for chavandozlar!)
  for (const xPos of [-0.18, 0.18]) {
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.022, 6, 14), strapMat);
    strap.position.set(xPos, 0, 0);
    strap.rotation.y = Math.PI / 2;
    bodyGroup.add(strap);
  }

  // Bound tucked legs & hooves
  const legPositions: [number, number, number][] = [
    [0.24, -0.06, 0.14],
    [0.24, -0.06, -0.14],
    [-0.24, -0.06, 0.14],
    [-0.24, -0.06, -0.14],
  ];
  legPositions.forEach(([lx, ly, lz], idx) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.032, 0.24, 6), hideMat);
    leg.position.set(lx, ly, lz);
    leg.rotation.z = lx > 0 ? -0.9 : 0.9;
    leg.rotation.x = idx % 2 === 0 ? 0.35 : -0.35;
    leg.castShadow = true;
    bodyGroup.add(leg);

    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.06, 6), hoofMat);
    tip.position.set(lx + (lx > 0 ? 0.09 : -0.09), ly - 0.05, lz);
    bodyGroup.add(tip);
  });

  // Ground visibility beacon ring (only visible when Uloq is loose on the field)
  const ringGeo = new THREE.RingGeometry(0.65, 0.92, 28);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xf4c554,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const groundRing = new THREE.Mesh(ringGeo, ringMat);
  groundRing.position.y = -0.14;
  group.add(groundRing);

  return { group, bodyGroup, groundRing };
}

function createMarraGoal(
  zPos: number,
  colorHex: number,
  accentHex: number,
  isPlayer: boolean,
): THREE.Group {
  const goal = new THREE.Group();
  const baseY = terrainHeightAt(0, zPos);
  goal.position.set(0, baseY, zPos);

  // Raised stone/earth Qozon ring
  const ringGeo = new THREE.TorusGeometry(MARRA_RADIUS, 0.32, 10, 42);
  ringGeo.rotateX(Math.PI / 2);
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x6b5c49,
    roughness: 0.88,
    metalness: 0.04,
  });
  const ringMesh = new THREE.Mesh(ringGeo, stoneMat);
  ringMesh.position.y = 0.08;
  ringMesh.receiveShadow = true;
  ringMesh.castShadow = true;
  goal.add(ringMesh);

  // Glowing inner turf boundary ring (zero Z-fighting offset)
  const innerRingGeo = new THREE.RingGeometry(MARRA_RADIUS - 0.55, MARRA_RADIUS - 0.2, 42);
  innerRingGeo.rotateX(-Math.PI / 2);
  const innerRingMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
  innerRing.position.y = 0.06;
  goal.add(innerRing);

  // Four ceremonial wooden poles with fluttering Uzbek banners
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x5c3a21,
    roughness: 0.82,
  });
  const bannerMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.65,
    side: THREE.DoubleSide,
  });
  const finialMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: 0.28,
    metalness: 0.82,
  });

  const angles = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];
  angles.forEach((ang, i) => {
    const px = Math.cos(ang) * (MARRA_RADIUS + 0.55);
    const pz = Math.sin(ang) * (MARRA_RADIUS + 0.55);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 4.4, 8), woodMat);
    pole.position.set(px, 2.2, pz);
    pole.castShadow = true;
    goal.add(pole);

    const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), finialMat);
    finial.position.set(px, 4.55, pz);
    goal.add(finial);

    const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.55, 4, 1), bannerMat);
    banner.position.set(px + (i % 2 === 0 ? 0.65 : -0.65), 3.85, pz);
    banner.rotation.y = isPlayer ? 0.2 : -0.2;
    banner.castShadow = true;
    goal.add(banner);
  });

  return goal;
}

function createYurt(x: number, z: number, anisotropy: number): THREE.Group {
  const yurt = new THREE.Group();
  yurt.position.set(x, terrainHeightAt(x, z), z);

  const feltTex = createYurtPatternTexture(anisotropy);
  const wallMat = new THREE.MeshStandardMaterial({
    map: feltTex,
    roughness: 0.9,
    metalness: 0.0,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0xe6decb,
    roughness: 0.88,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x6b351e,
    roughness: 0.75,
  });

  // Cylindrical kerege wall
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.25, 2.1, 18), wallMat);
  wall.position.y = 1.05;
  wall.castShadow = true;
  wall.receiveShadow = true;
  yurt.add(wall);

  // Conical-domed roof (uyq)
  const roof = new THREE.Mesh(new THREE.ConeGeometry(3.4, 1.85, 18), roofMat);
  roof.position.y = 3.0;
  roof.castShadow = true;
  yurt.add(roof);

  // Tunduk (wooden crown ring)
  const tunduk = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.09, 6, 14), woodMat);
  tunduk.position.y = 3.88;
  tunduk.rotation.x = Math.PI / 2;
  yurt.add(tunduk);

  // Painted wooden door frame facing arena center
  const angleToCenter = Math.atan2(-x, -z);
  yurt.rotation.y = angleToCenter;
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.75, 0.22), woodMat);
  door.position.set(0, 0.88, 3.22);
  yurt.add(door);

  return yurt;
}

export interface CrowdSystem {
  update: (time: number, excitement: number) => void;
}

interface SpectatorAnchor {
  x: number;
  y: number;
  z: number;
  yaw: number;
  phase: number;
  scale: number;
}

export function createArenaEnvironment(scene: THREE.Scene, anisotropy: number): CrowdSystem {
  // 1. Expansive terrain mesh (radius 250m)
  const terrainGeo = new THREE.PlaneGeometry(460, 460, 110, 110);
  terrainGeo.rotateX(-Math.PI / 2);

  const pos = terrainGeo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cArena = new THREE.Color(0xcab68d);
  const cSteppe = new THREE.Color(0xb29e6c);
  const cHill = new THREE.Color(0x8c7b55);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vz = pos.getZ(i);
    const vy = terrainHeightAt(vx, vz);
    pos.setY(i, vy);

    const norm = Math.sqrt((vx / ARENA_RADIUS_X) ** 2 + (vz / ARENA_RADIUS_Z) ** 2);
    if (norm < 1.0) {
      tmpColor.copy(cArena);
    } else if (norm < 1.6) {
      tmpColor.copy(cArena).lerp(cSteppe, (norm - 1.0) / 0.6);
    } else {
      tmpColor.copy(cSteppe).lerp(cHill, Math.min(1, (vy + 1) / 14));
    }
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const groundTex = createSteppeGroundTexture(anisotropy);
  const terrainMat = new THREE.MeshStandardMaterial({
    map: groundTex,
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.0,
  });
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.receiveShadow = true;
  scene.add(terrain);

  // 2. Center Circle (O'rta Doira) & Arena Oval Line
  const centerCircleGeo = new THREE.RingGeometry(4.2, 4.6, 40);
  centerCircleGeo.rotateX(-Math.PI / 2);
  const chalkMat = new THREE.MeshBasicMaterial({
    color: 0xefe6d1,
    transparent: true,
    opacity: 0.62,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const centerCircle = new THREE.Mesh(centerCircleGeo, chalkMat);
  centerCircle.position.y = terrainHeightAt(0, 0) + 0.05;
  scene.add(centerCircle);

  // 3. Two Marra (Qozon) Goal Circles
  const playerGoal = createMarraGoal(PLAYER_MARRA_Z, 0xc8322b, 0xf2c14e, true);
  scene.add(playerGoal);

  const rivalGoal = createMarraGoal(RIVAL_MARRA_Z, 0x1e6091, 0xc0d6df, false);
  scene.add(rivalGoal);

  // 4. Perimeter Wooden Fence Posts around the Arena Oval
  const postCount = 48;
  const postGeo = new THREE.CylinderGeometry(0.11, 0.14, 1.35, 6);
  const postMat = new THREE.MeshStandardMaterial({ color: 0x624328, roughness: 0.86 });
  const postsInstanced = new THREE.InstancedMesh(postGeo, postMat, postCount);
  postsInstanced.castShadow = true;
  postsInstanced.receiveShadow = true;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < postCount; i++) {
    const theta = (i / postCount) * Math.PI * 2;
    const px = Math.cos(theta) * (ARENA_RADIUS_X + 2.5);
    const pz = Math.sin(theta) * (ARENA_RADIUS_Z + 2.5);
    dummy.position.set(px, terrainHeightAt(px, pz) + 0.65, pz);
    dummy.rotation.set((Math.random() - 0.5) * 0.06, theta, (Math.random() - 0.5) * 0.06);
    dummy.scale.setScalar(0.92 + Math.random() * 0.16);
    dummy.updateMatrix();
    postsInstanced.setMatrixAt(i, dummy.matrix);
  }
  postsInstanced.instanceMatrix.needsUpdate = true;
  postsInstanced.computeBoundingSphere();
  scene.add(postsInstanced);

  // 5. Traditional Uzbek Yurts (O'tov) around perimeter
  const yurtCoords: [number, number][] = [
    [-64, -22],
    [-66, 22],
    [64, -22],
    [66, 22],
    [-46, -72],
    [46, 72],
  ];
  yurtCoords.forEach(([yx, yz]) => {
    scene.add(createYurt(yx, yz, anisotropy));
  });

  // 5b. Natural Hill Terraced Spectator Banks (Tabiiy Tepalik Tribunasi)
  const terraceMat = new THREE.MeshStandardMaterial({
    color: 0x99805a,
    roughness: 0.94,
    metalness: 0.0,
  });
  const woodRailMat = new THREE.MeshStandardMaterial({
    color: 0x5c3e24,
    roughness: 0.86,
  });

  const spectatorAnchors: SpectatorAnchor[] = [];
  for (const side of [-1, 1]) {
    // 3 natural stepped hillside tiers along East & West flanks
    for (let tier = 0; tier < 3; tier++) {
      const bankX = side * (ARENA_RADIUS_X + 7.5 + tier * 2.8);
      const bankGeo = new THREE.BoxGeometry(2.6, 0.75 + tier * 0.55, 68 - tier * 4);
      const bank = new THREE.Mesh(bankGeo, terraceMat);
      bank.position.set(bankX, terrainHeightAt(bankX, 0) + (0.35 + tier * 0.45), 0);
      bank.rotation.z = side * -0.06;
      bank.receiveShadow = true;
      bank.castShadow = true;
      scene.add(bank);

      // Populate spectators seated/standing along each terraced hillside row
      const countInRow = 22 - tier * 2;
      for (let k = 0; k < countInRow; k++) {
        const zSpan = 60 - tier * 4;
        const sz = -zSpan * 0.5 + (k / Math.max(1, countInRow - 1)) * zSpan + (Math.random() - 0.5) * 1.1;
        const sx = bankX - side * 0.35 + (Math.random() - 0.5) * 0.6;
        const sy = terrainHeightAt(sx, sz) + 0.72 + tier * 0.72;
        spectatorAnchors.push({
          x: sx,
          y: sy,
          z: sz,
          yaw: Math.atan2(-sx, -sz) + (Math.random() - 0.5) * 0.3,
          phase: Math.random() * Math.PI * 2,
          scale: 0.9 + Math.random() * 0.22,
        });
      }
    }

    // Ceremonial banners along the top crest of the natural hillside tribunes
    for (let f = -2; f <= 2; f++) {
      const fx = side * (ARENA_RADIUS_X + 14.5);
      const fz = f * 15;
      const fy = terrainHeightAt(fx, fz) + 1.5;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 4.2, 6), woodRailMat);
      pole.position.set(fx, fy + 2.1, fz);
      pole.castShadow = true;
      scene.add(pole);

      const flagMat = new THREE.MeshStandardMaterial({
        color: f % 2 === 0 ? 0xc8322b : 0x1e6091,
        roughness: 0.7,
        side: THREE.DoubleSide,
      });
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.65), flagMat);
      flag.position.set(fx - side * 0.7, fy + 3.7, fz);
      scene.add(flag);
    }
  }

  // Spectator clusters gathered around the 6 Yurts (O'tovlar atrofidagi olomon)
  yurtCoords.forEach(([yx, yz]) => {
    const dirToCenter = Math.atan2(-yx, -yz);
    for (let k = 0; k < 10; k++) {
      const spread = (k - 4.5) * 0.24;
      const dist = 4.6 + (k % 2) * 1.15;
      const sx = yx + Math.sin(dirToCenter + spread) * dist;
      const sz = yz + Math.cos(dirToCenter + spread) * dist;
      spectatorAnchors.push({
        x: sx,
        y: terrainHeightAt(sx, sz),
        z: sz,
        yaw: Math.atan2(-sx, -sz) + (Math.random() - 0.5) * 0.25,
        phase: Math.random() * Math.PI * 2,
        scale: 0.9 + Math.random() * 0.2,
      });
    }
  });

  // Instanced Animated 3D Spectators (Chopon body + Head + Hat + Cheering Arm)
  const specCount = spectatorAnchors.length;
  const specBodyGeo = new THREE.CylinderGeometry(0.17, 0.25, 1.08, 7);
  const specBodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
  const specBodies = new THREE.InstancedMesh(specBodyGeo, specBodyMat, specCount);
  specBodies.castShadow = true;

  const specHeadGeo = new THREE.SphereGeometry(0.145, 7, 7);
  const specHeadMat = new THREE.MeshStandardMaterial({ color: 0xc98c63, roughness: 0.7 });
  const specHeads = new THREE.InstancedMesh(specHeadGeo, specHeadMat, specCount);

  const specHatGeo = new THREE.CylinderGeometry(0.14, 0.16, 0.13, 7);
  const specHatMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 });
  const specHats = new THREE.InstancedMesh(specHatGeo, specHatMat, specCount);

  const specArmGeo = new THREE.CapsuleGeometry(0.048, 0.36, 4, 6);
  const specArmMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
  const specArms = new THREE.InstancedMesh(specArmGeo, specArmMat, specCount);

  const choponPalette = [
    0x9e221e, 0x1e4d7b, 0x26634f, 0xc28f34, 0x4b335c, 0x5c4738, 0x2f3b4a, 0xb84a27,
  ];
  const hatPalette = [0x1c1816, 0x3b2b1e, 0x222834, 0x7a5c38];

  const cSpec = new THREE.Color();
  for (let i = 0; i < specCount; i++) {
    cSpec.setHex(choponPalette[i % choponPalette.length]);
    specBodies.setColorAt(i, cSpec);
    specArms.setColorAt(i, cSpec);
    cSpec.setHex(hatPalette[i % hatPalette.length]);
    specHats.setColorAt(i, cSpec);
  }
  if (specBodies.instanceColor) specBodies.instanceColor.needsUpdate = true;
  if (specArms.instanceColor) specArms.instanceColor.needsUpdate = true;
  if (specHats.instanceColor) specHats.instanceColor.needsUpdate = true;
  specBodies.frustumCulled = false;
  specHeads.frustumCulled = false;
  specHats.frustumCulled = false;
  specArms.frustumCulled = false;

  scene.add(specBodies);
  scene.add(specHeads);
  scene.add(specHats);
  scene.add(specArms);

  const updateCrowd = (time: number, excitement: number) => {
    const cheerAmp = 0.04 + excitement * 0.18;
    const waveSpeed = 2.8 + excitement * 5.2;

    for (let i = 0; i < specCount; i++) {
      const a = spectatorAnchors[i];
      const jump = Math.max(0, Math.sin(time * waveSpeed + a.phase)) * cheerAmp;

      // Body
      dummy.position.set(a.x, a.y + 0.54 * a.scale + jump, a.z);
      dummy.rotation.set(0, a.yaw, 0);
      dummy.scale.setScalar(a.scale);
      dummy.updateMatrix();
      specBodies.setMatrixAt(i, dummy.matrix);

      // Head
      dummy.position.set(a.x, a.y + 1.24 * a.scale + jump * 1.15, a.z);
      dummy.updateMatrix();
      specHeads.setMatrixAt(i, dummy.matrix);

      // Hat (Do'ppi / Telpak)
      dummy.position.set(a.x, a.y + 1.36 * a.scale + jump * 1.2, a.z);
      dummy.updateMatrix();
      specHats.setMatrixAt(i, dummy.matrix);

      // Cheering raised right arm
      const armWave = Math.sin(time * (waveSpeed * 1.2) + a.phase) * (0.25 + excitement * 0.55);
      const armX = a.x + Math.cos(a.yaw) * 0.24 * a.scale;
      const armZ = a.z - Math.sin(a.yaw) * 0.24 * a.scale;
      dummy.position.set(armX, a.y + (1.02 + excitement * 0.26) * a.scale + jump, armZ);
      dummy.rotation.set(armWave, a.yaw, -0.35 - excitement * 0.75);
      dummy.updateMatrix();
      specArms.setMatrixAt(i, dummy.matrix);
    }

    specBodies.instanceMatrix.needsUpdate = true;
    specHeads.instanceMatrix.needsUpdate = true;
    specHats.instanceMatrix.needsUpdate = true;
    specArms.instanceMatrix.needsUpdate = true;
  };

  updateCrowd(0, 0.15);

  // 6. Instanced Steppe Boulders & Scrub Trees outside arena
  const rockCount = 70;
  const rockGeo = new THREE.DodecahedronGeometry(1.1, 0);
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x7b6d5b,
    roughness: 0.92,
    metalness: 0.02,
  });
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  rocks.castShadow = true;
  rocks.receiveShadow = true;

  const tmpRockColor = new THREE.Color();
  for (let i = 0; i < rockCount; i++) {
    const angle = (i / rockCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
    const distScale = 1.28 + Math.random() * 1.4;
    const rx = Math.cos(angle) * ARENA_RADIUS_X * distScale;
    const rz = Math.sin(angle) * ARENA_RADIUS_Z * distScale;
    const sc = 0.7 + Math.random() * 1.9;
    dummy.position.set(rx, terrainHeightAt(rx, rz) + sc * 0.35, rz);
    dummy.rotation.set(Math.random() * 2, Math.random() * 3, Math.random() * 2);
    dummy.scale.set(sc * (0.85 + Math.random() * 0.3), sc * 0.7, sc);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
    tmpRockColor.setHSL(0.08, 0.14, 0.38 + (Math.random() - 0.5) * 0.12);
    rocks.setColorAt(i, tmpRockColor);
  }
  rocks.instanceMatrix.needsUpdate = true;
  if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
  rocks.computeBoundingSphere();
  scene.add(rocks);

  // Steppe trees / junipers (composite instanced trunks + foliage crowns)
  const treeCount = 54;
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 2.2, 6);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4f3825, roughness: 0.9 });
  const crownGeo = new THREE.DodecahedronGeometry(1.45, 1);
  const crownMat = new THREE.MeshStandardMaterial({ color: 0x5c6f3e, roughness: 0.86 });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeCount);
  trunks.castShadow = true;
  crowns.castShadow = true;

  for (let i = 0; i < treeCount; i++) {
    const angle = (i / treeCount) * Math.PI * 2 + 0.12;
    const distScale = 1.34 + Math.random() * 1.2;
    const tx = Math.cos(angle) * ARENA_RADIUS_X * distScale;
    const tz = Math.sin(angle) * ARENA_RADIUS_Z * distScale;
    const ty = terrainHeightAt(tx, tz);
    const scale = 0.85 + Math.random() * 0.55;

    dummy.position.set(tx, ty + 1.0 * scale, tz);
    dummy.rotation.set(0, Math.random() * Math.PI, 0);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, ty + 2.55 * scale, tz);
    dummy.scale.set(scale * 1.05, scale * 1.25, scale * 1.05);
    dummy.updateMatrix();
    crowns.setMatrixAt(i, dummy.matrix);

    tmpRockColor.setHSL(0.22 + (Math.random() - 0.5) * 0.04, 0.3, 0.34 + (Math.random() - 0.5) * 0.08);
    crowns.setColorAt(i, tmpRockColor);
  }
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  trunks.computeBoundingSphere();
  crowns.computeBoundingSphere();
  scene.add(trunks);
  scene.add(crowns);

  // 7. Distant mountain silhouette ring around far horizon
  const mtnCount = 26;
  const mtnGeo = new THREE.ConeGeometry(28, 38, 6);
  const mtnMat = new THREE.MeshStandardMaterial({
    color: 0x7c746a,
    roughness: 0.95,
    flatShading: true,
  });
  const mountains = new THREE.InstancedMesh(mtnGeo, mtnMat, mtnCount);
  for (let i = 0; i < mtnCount; i++) {
    const ang = (i / mtnCount) * Math.PI * 2;
    const dist = 195 + Math.random() * 30;
    const mx = Math.cos(ang) * dist;
    const mz = Math.sin(ang) * dist;
    const hScale = 0.8 + Math.random() * 1.3;
    dummy.position.set(mx, 14 * hScale, mz);
    dummy.rotation.set(0, Math.random() * Math.PI, 0);
    dummy.scale.set(1.2 + Math.random() * 0.6, hScale, 1.2 + Math.random() * 0.6);
    dummy.updateMatrix();
    mountains.setMatrixAt(i, dummy.matrix);
  }
  mountains.instanceMatrix.needsUpdate = true;
  mountains.computeBoundingSphere();
  scene.add(mountains);

  return { update: updateCrowd };
}
