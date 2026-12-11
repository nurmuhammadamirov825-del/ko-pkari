import * as THREE from 'three';
import {
  createContactShadowTexture,
  createFlagBannerTexture,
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

export interface HorseAppearancePatch {
  coatColor: number;
  coatAccent: number;
  maneColor: number;
  choponColor: number;
  sashColor: number;
  saddleColor: number;
  dappled: boolean;
  hasBlaze: boolean;
  hasSocks: boolean;
  sheen: number;
  clearcoat: number;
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
  updateAppearance: (patch: HorseAppearancePatch) => void;
}

// Sculpted anatomical Lathe profile helpers
function createHorseBarrelGeometry(): THREE.BufferGeometry {
  // Profile along Y from tail (-0.88) to chest (+0.86), then rotated so +Y becomes +Z
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.01, -0.88),
    new THREE.Vector2(0.22, -0.82),
    new THREE.Vector2(0.35, -0.64),
    new THREE.Vector2(0.38, -0.44), // croup
    new THREE.Vector2(0.34, -0.18), // tucked loin/flank
    new THREE.Vector2(0.37, 0.12), // deep ribcage
    new THREE.Vector2(0.39, 0.4), // heart-girth
    new THREE.Vector2(0.36, 0.64), // muscular shoulder
    new THREE.Vector2(0.24, 0.8), // breastbone
    new THREE.Vector2(0.01, 0.86),
  ];
  const geo = new THREE.LatheGeometry(pts, 18);
  geo.rotateX(Math.PI / 2);
  geo.scale(0.84, 1.06, 1.0);
  geo.computeVertexNormals();
  return geo;
}

function createHorseNeckGeometry(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.01, -0.02),
    new THREE.Vector2(0.25, 0.04),
    new THREE.Vector2(0.23, 0.24),
    new THREE.Vector2(0.18, 0.48),
    new THREE.Vector2(0.145, 0.7),
    new THREE.Vector2(0.115, 0.82),
    new THREE.Vector2(0.01, 0.85),
  ];
  const geo = new THREE.LatheGeometry(pts, 14);
  geo.scale(0.78, 1.0, 1.08);
  geo.computeVertexNormals();
  return geo;
}

function createUpperLegGeometry(isFront: boolean): THREE.BufferGeometry {
  const topR = isFront ? 0.115 : 0.14;
  const midR = isFront ? 0.088 : 0.105;
  const botR = isFront ? 0.062 : 0.068;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.01, 0.02),
    new THREE.Vector2(topR, -0.04),
    new THREE.Vector2(midR, -0.24),
    new THREE.Vector2(botR, -0.52),
    new THREE.Vector2(0.01, -0.55),
  ];
  const geo = new THREE.LatheGeometry(pts, 10);
  geo.scale(0.88, 1.0, 1.06);
  geo.computeVertexNormals();
  return geo;
}

function createChoponTorsoGeometry(): THREE.BufferGeometry {
  // Flared Uzbek chopon silhouette from hip hem (-0.18) up to broad shoulders (+0.58)
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.01, -0.18),
    new THREE.Vector2(0.26, -0.16),
    new THREE.Vector2(0.22, 0.02),
    new THREE.Vector2(0.195, 0.14), // sash waist
    new THREE.Vector2(0.22, 0.34), // chest
    new THREE.Vector2(0.225, 0.5), // shoulders
    new THREE.Vector2(0.12, 0.58), // collar base
    new THREE.Vector2(0.01, 0.6),
  ];
  const geo = new THREE.LatheGeometry(pts, 14);
  geo.scale(1.12, 1.0, 0.86);
  geo.computeVertexNormals();
  return geo;
}

export function createHorseAndRiderModel(
  config: RiderConfig,
  anisotropy: number,
  sharedShadowTex?: THREE.Texture,
): HorseRig {
  const root = new THREE.Group();

  let currentCoatTex = createHorseCoatTexture(
    config.coatColor,
    config.coatAccent,
    anisotropy,
    Boolean(config.dappled),
  );
  const coatMat = new THREE.MeshPhysicalMaterial({
    map: currentCoatTex,
    roughness: 0.44,
    metalness: 0.03,
    sheen: config.sheen ?? 0.42,
    sheenRoughness: 0.45,
    sheenColor: new THREE.Color(0xffe6c2),
    clearcoat: config.clearcoat ?? 0.16,
    clearcoatRoughness: 0.42,
  });

  const darkPointMat = new THREE.MeshStandardMaterial({
    color: config.maneColor,
    roughness: 0.72,
    metalness: 0.02,
  });

  const sockMat = new THREE.MeshStandardMaterial({
    color: config.hasSocks ? 0xebe4d8 : config.maneColor,
    roughness: 0.65,
    metalness: 0.02,
  });

  const blazeMat = new THREE.MeshStandardMaterial({
    color: 0xf0eadf,
    roughness: 0.52,
    metalness: 0.01,
  });

  const hoofMat = new THREE.MeshStandardMaterial({
    color: 0x191512,
    roughness: 0.78,
    metalness: 0.06,
  });

  const leatherMat = new THREE.MeshStandardMaterial({
    color: config.saddleColor,
    roughness: 0.5,
    metalness: 0.1,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xdfb154,
    roughness: 0.22,
    metalness: 0.88,
  });

  let currentBlanketTex = createIkatPatternTexture(config.choponColor, config.sashColor, anisotropy);
  const blanketMat = new THREE.MeshStandardMaterial({
    map: currentBlanketTex,
    roughness: 0.76,
    metalness: 0.02,
  });

  const choponMat = new THREE.MeshStandardMaterial({
    color: config.choponColor,
    roughness: 0.74,
    metalness: 0.04,
  });

  const sashMat = new THREE.MeshStandardMaterial({
    color: config.sashColor,
    roughness: 0.52,
    metalness: 0.12,
  });

  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xc98c63,
    roughness: 0.62,
    metalness: 0.02,
  });

  const furHatMat = new THREE.MeshStandardMaterial({
    color: config.isPlayer ? 0x261c16 : 0x382c23,
    roughness: 0.92,
    metalness: 0.0,
  });

  // Contact shadow grounding plane
  const shadowTex = sharedShadowTex ?? createContactShadowTexture();
  const shadowGeo = new THREE.PlaneGeometry(2.35, 3.2);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.56,
  });
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.position.y = 0.03;
  root.add(shadowPlane);

  // Body pivot centered at horse barrel height
  const bodyPivot = new THREE.Group();
  bodyPivot.position.set(0, 1.24, 0);
  root.add(bodyPivot);

  // 1. Sculpted Anatomical Torso, Pectoral Chest, Shoulder Blades, Hindquarters & Dorsal Ridge
  const barrel = new THREE.Mesh(createHorseBarrelGeometry(), coatMat);
  barrel.castShadow = true;
  barrel.receiveShadow = true;
  bodyPivot.add(barrel);

  // Subtle spinal/dorsal ridge along topline
  const dorsal = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.96, 4, 8), coatMat);
  dorsal.rotation.x = Math.PI / 2;
  dorsal.scale.set(0.95, 1.0, 0.72);
  dorsal.position.set(0, 0.28, -0.02);
  bodyPivot.add(dorsal);

  // Muscular shoulder plates, twin pectoral chest bulges & stifle/haunch curves
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), coatMat);
    shoulder.scale.set(0.62, 1.25, 0.95);
    shoulder.position.set(side * 0.17, 0.04, 0.5);
    shoulder.rotation.x = -0.25;
    shoulder.castShadow = true;
    bodyPivot.add(shoulder);

    const pectoral = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), coatMat);
    pectoral.scale.set(0.75, 1.1, 0.95);
    pectoral.position.set(side * 0.125, -0.06, 0.69);
    pectoral.castShadow = true;
    bodyPivot.add(pectoral);

    const haunch = new THREE.Mesh(new THREE.SphereGeometry(0.255, 12, 10), coatMat);
    haunch.scale.set(0.68, 1.24, 1.04);
    haunch.position.set(side * 0.17, 0.05, -0.54);
    haunch.rotation.x = 0.18;
    haunch.castShadow = true;
    bodyPivot.add(haunch);
  }

  // Withers crest transition into neck
  const withers = new THREE.Mesh(new THREE.SphereGeometry(0.23, 12, 10), coatMat);
  withers.scale.set(0.75, 1.05, 1.25);
  withers.position.set(0, 0.25, 0.44);
  bodyPivot.add(withers);

  // Traditional Uzbek Breastcollar (Ko'krakband) with central brass medallion & studs
  const breastCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.29, 0.22, 0.28),
    new THREE.Vector3(-0.24, 0.03, 0.69),
    new THREE.Vector3(0, -0.04, 0.85),
    new THREE.Vector3(0.24, 0.03, 0.69),
    new THREE.Vector3(0.29, 0.22, 0.28),
  ]);
  const breastCollar = new THREE.Mesh(new THREE.TubeGeometry(breastCurve, 18, 0.018, 6, false), leatherMat);
  bodyPivot.add(breastCollar);

  const chestMedallion = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.022, 12), brassMat);
  chestMedallion.rotation.x = Math.PI / 2 - 0.18;
  chestMedallion.position.set(0, -0.04, 0.86);
  bodyPivot.add(chestMedallion);

  for (const side of [-1, 1]) {
    const chestStud = new THREE.Mesh(new THREE.SphereGeometry(0.024, 6, 6), brassMat);
    chestStud.position.set(side * 0.21, 0.02, 0.72);
    bodyPivot.add(chestStud);
  }

  // Leather Crupper (Quyushqon) sweeping from rear cantle to tail dock
  const crupperCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.38, -0.24),
    new THREE.Vector3(0, 0.34, -0.58),
    new THREE.Vector3(0, 0.22, -0.84),
  ]);
  const crupperStrap = new THREE.Mesh(new THREE.TubeGeometry(crupperCurve, 12, 0.014, 6, false), leatherMat);
  bodyPivot.add(crupperStrap);

  // 2. Sculpted Uzbek Ikat Blanket (Yopqich) with Gold Fringe & Carved Egar Saddle
  const blanketGeo = new THREE.CylinderGeometry(
    0.4,
    0.42,
    0.9,
    16,
    1,
    true,
    -Math.PI * 0.6,
    Math.PI * 1.2,
  );
  blanketGeo.rotateZ(Math.PI / 2);
  blanketGeo.rotateY(Math.PI / 2);
  const blanket = new THREE.Mesh(blanketGeo, blanketMat);
  blanket.position.set(0, 0.09, 0.0);
  blanket.scale.set(0.95, 1.05, 1.0);
  blanket.castShadow = true;
  bodyPivot.add(blanket);

  // Gold embroidered lower hem trim along both sides of the saddlecloth
  for (const side of [-1, 1]) {
    const hemTrim = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.045, 0.88), sashMat);
    hemTrim.position.set(side * 0.37, -0.05, 0.0);
    hemTrim.rotation.z = side * 0.34;
    bodyPivot.add(hemTrim);
  }

  // Leather girth strap wrapping underneath belly + brass cinch buckle
  const girth = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.024, 6, 22), leatherMat);
  girth.position.set(0, -0.02, 0.12);
  girth.scale.set(0.84, 1.05, 1.0);
  bodyPivot.add(girth);

  const girthBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.05), brassMat);
  girthBuckle.position.set(0.32, -0.14, 0.12);
  bodyPivot.add(girthBuckle);

  // Extruded carved saddle fender skirts + brass corner studs
  const skirtShape = new THREE.Shape();
  skirtShape.moveTo(-0.26, 0.12);
  skirtShape.quadraticCurveTo(0, 0.18, 0.28, 0.1);
  skirtShape.quadraticCurveTo(0.26, -0.26, 0.04, -0.34);
  skirtShape.quadraticCurveTo(-0.22, -0.28, -0.26, 0.12);
  const skirtGeo = new THREE.ExtrudeGeometry(skirtShape, {
    depth: 0.03,
    bevelEnabled: true,
    bevelSize: 0.012,
    bevelThickness: 0.012,
    bevelSegments: 2,
  });
  for (const side of [-1, 1]) {
    const skirt = new THREE.Mesh(skirtGeo, leatherMat);
    skirt.rotation.y = side * (Math.PI / 2);
    skirt.rotation.x = side * 0.28;
    skirt.position.set(side * 0.31, 0.18, 0.02);
    skirt.castShadow = true;
    bodyPivot.add(skirt);

    const skirtStud = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), brassMat);
    skirtStud.position.set(side * 0.36, 0.05, -0.12);
    bodyPivot.add(skirtStud);
  }

  // Deep contoured saddle seat
  const saddleSeat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.11, 0.52), leatherMat);
  saddleSeat.position.set(0, 0.36, 0.01);
  saddleSeat.castShadow = true;
  bodyPivot.add(saddleSeat);

  // Carved front Qosh pommel, cantle & brass trim
  const pommelGeo = new THREE.TorusGeometry(0.15, 0.046, 8, 14, Math.PI);
  const pommel = new THREE.Mesh(pommelGeo, leatherMat);
  pommel.position.set(0, 0.44, 0.24);
  pommel.rotation.x = 0.24;
  bodyPivot.add(pommel);

  const cantle = new THREE.Mesh(pommelGeo, leatherMat);
  cantle.position.set(0, 0.44, -0.22);
  cantle.rotation.x = -0.32;
  bodyPivot.add(cantle);

  const cantleTrim = new THREE.Mesh(new THREE.TorusGeometry(0.148, 0.014, 6, 12, Math.PI), brassMat);
  cantleTrim.position.set(0, 0.47, -0.23);
  cantleTrim.rotation.x = -0.32;
  bodyPivot.add(cantleTrim);

  const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.048, 0.14, 10), brassMat);
  horn.position.set(0, 0.56, 0.26);
  bodyPivot.add(horn);

  const hornCap = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), brassMat);
  hornCap.position.set(0, 0.63, 0.26);
  bodyPivot.add(hornCap);

  // Stirrup straps & forged D-shaped brass stirrups with foot tread
  for (const side of [-1, 1]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.56, 0.045), leatherMat);
    strap.position.set(side * 0.34, 0.06, 0.08);
    strap.rotation.z = side * -0.09;
    bodyPivot.add(strap);

    const stirrupArch = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.015, 6, 12, Math.PI), brassMat);
    stirrupArch.position.set(side * 0.37, -0.22, 0.08);
    stirrupArch.rotation.y = Math.PI / 2;
    bodyPivot.add(stirrupArch);

    const stirrupTread = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.018, 0.14), brassMat);
    stirrupTread.position.set(side * 0.37, -0.23, 0.08);
    bodyPivot.add(stirrupTread);
  }

  // 3. Sculpted Arched Neck, Multi-Lock Flowing Mane, Detailed Head & Bridle
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.16, 0.56);
  neckPivot.rotation.x = 0.6;
  bodyPivot.add(neckPivot);

  const neckMesh = new THREE.Mesh(createHorseNeckGeometry(), coatMat);
  neckMesh.castShadow = true;
  neckPivot.add(neckMesh);

  // Neck crest ridge
  const crest = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.56, 4, 8), coatMat);
  crest.position.set(0, 0.42, -0.09);
  crest.rotation.x = 0.08;
  neckPivot.add(crest);

  // 10 overlapping sculpted mane locks cascading along neck crest
  for (let i = 0; i < 10; i++) {
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.056, 0.24, 6), darkPointMat);
    tuft.scale.set(0.62, 1.0, 1.28);
    tuft.position.set(0.042, 0.1 + i * 0.08, -0.175 + i * 0.009);
    tuft.rotation.x = -Math.PI * 0.68;
    tuft.rotation.z = -0.34;
    neckPivot.add(tuft);
  }

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.79, 0.03);
  headGroup.rotation.x = 0.82;
  neckPivot.add(headGroup);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), coatMat);
  cranium.scale.set(0.84, 1.04, 1.24);
  cranium.castShadow = true;
  headGroup.add(cranium);

  // Forelock (peshona yoli) falling cleanly between ears onto brow
  const forelock = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.18, 6), darkPointMat);
  forelock.scale.set(0.75, 1.0, 1.2);
  forelock.position.set(0.01, 0.02, -0.125);
  forelock.rotation.x = Math.PI - 0.12;
  headGroup.add(forelock);

  // Cheekbone / jaw muscle curves + sculpted lower mandible
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.092, 10, 8), coatMat);
    cheek.scale.set(0.7, 1.15, 1.05);
    cheek.position.set(side * 0.068, 0.08, 0.06);
    headGroup.add(cheek);

    const brow = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), coatMat);
    brow.scale.set(0.75, 1.3, 0.8);
    brow.position.set(side * 0.105, 0.05, -0.065);
    headGroup.add(brow);
  }

  const lowerJaw = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.095, 0.34, 9), coatMat);
  lowerJaw.position.set(0, 0.24, 0.085);
  lowerJaw.rotation.x = 0.08;
  headGroup.add(lowerJaw);

  // Sculpted nasal bridge & tapered muzzle
  const muzzleGeo = new THREE.CylinderGeometry(0.074, 0.128, 0.39, 12);
  const muzzle = new THREE.Mesh(muzzleGeo, coatMat);
  muzzle.position.set(0, 0.25, 0.035);
  muzzle.castShadow = true;
  headGroup.add(muzzle);

  // Forehead white blaze (Qashqa)
  const blazeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.3, 0.025), blazeMat);
  blazeMesh.position.set(0, 0.18, -0.095);
  blazeMesh.rotation.x = -0.14;
  blazeMesh.visible = Boolean(config.hasBlaze);
  headGroup.add(blazeMesh);

  // Nostrils & velvety muzzle tip
  const muzzleTip = new THREE.Mesh(new THREE.SphereGeometry(0.076, 10, 8), darkPointMat);
  muzzleTip.scale.set(1.05, 0.85, 0.92);
  muzzleTip.position.set(0, 0.44, 0.04);
  headGroup.add(muzzleTip);

  const eyeScleraMat = new THREE.MeshStandardMaterial({ color: 0xebe6dd, roughness: 0.2 });
  const eyePupilMat = new THREE.MeshStandardMaterial({ color: 0x0e0b09, roughness: 0.06, metalness: 0.2 });

  for (const side of [-1, 1]) {
    const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.024, 6, 6), hoofMat);
    nostril.position.set(side * 0.056, 0.42, 0.008);
    headGroup.add(nostril);

    // Alert curved ears + dark inner ear pinna
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.15, 7), coatMat);
    ear.position.set(side * 0.082, -0.06, -0.105);
    ear.rotation.x = -0.35;
    ear.rotation.z = side * -0.22;
    headGroup.add(ear);

    const innerEar = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.11, 6), darkPointMat);
    innerEar.position.set(side * 0.084, -0.055, -0.094);
    innerEar.rotation.x = -0.35;
    innerEar.rotation.z = side * -0.22;
    headGroup.add(innerEar);

    // Expressive equine eye (white sclera rim + glossy dark iris)
    const eyeSclera = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), eyeScleraMat);
    eyeSclera.position.set(side * 0.114, 0.06, -0.026);
    headGroup.add(eyeSclera);

    const eyePupil = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), eyePupilMat);
    eyePupil.position.set(side * 0.123, 0.065, -0.028);
    headGroup.add(eyePupil);

    // Bridle cheek straps + brass rosette
    const cheekStrap = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.34, 0.022), leatherMat);
    cheekStrap.position.set(side * 0.11, 0.18, 0.01);
    cheekStrap.rotation.x = -0.06;
    headGroup.add(cheekStrap);

    const rosette = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.014, 10), brassMat);
    rosette.rotation.z = Math.PI / 2;
    rosette.position.set(side * 0.12, 0.01, -0.06);
    headGroup.add(rosette);
  }

  // Leather browband with brass studs, throatlatch, noseband & brass bit rings
  const browband = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.014, 6, 14), leatherMat);
  browband.position.set(0, 0.0, -0.03);
  browband.rotation.x = Math.PI / 2 - 0.15;
  headGroup.add(browband);

  for (const bx of [-0.04, 0, 0.04]) {
    const browStud = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 6), brassMat);
    browStud.position.set(bx, -0.015, -0.145);
    headGroup.add(browStud);
  }

  const noseband = new THREE.Mesh(new THREE.TorusGeometry(0.104, 0.016, 6, 14), leatherMat);
  noseband.position.set(0, 0.27, 0.035);
  noseband.rotation.x = Math.PI / 2;
  headGroup.add(noseband);

  const bitL = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.008, 6, 10), brassMat);
  bitL.position.set(0.095, 0.37, 0.035);
  bitL.rotation.y = Math.PI / 2;
  headGroup.add(bitL);

  const bitR = bitL.clone();
  bitR.position.x = -0.095;
  headGroup.add(bitR);

  // Curved leather reins sweeping smoothly along neck toward saddle pommel
  for (const side of [-1, 1]) {
    const reinCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.11, 0.56, 0.85),
      new THREE.Vector3(side * 0.16, 0.5, 0.56),
      new THREE.Vector3(side * 0.1, 0.56, 0.25),
    ]);
    const reinGeo = new THREE.TubeGeometry(reinCurve, 12, 0.011, 6, false);
    const reinMesh = new THREE.Mesh(reinGeo, leatherMat);
    bodyPivot.add(reinMesh);
  }

  // 4. Braided Dock & Multi-Strand Flowing Tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.19, -0.84);
  tailPivot.rotation.x = -0.34;
  bodyPivot.add(tailPivot);

  const tailBand = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.018, 6, 10), leatherMat);
  tailBand.rotation.x = Math.PI / 2;
  tailBand.position.set(0, -0.08, -0.02);
  tailPivot.add(tailBand);

  const tailDock = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.48, 8), darkPointMat);
  tailDock.position.set(0, -0.22, -0.05);
  tailDock.rotation.x = Math.PI - 0.18;
  tailDock.castShadow = true;
  tailPivot.add(tailDock);

  for (const [tx, tz, rotZ] of [
    [0, -0.14, 0],
    [-0.045, -0.16, -0.1],
    [0.045, -0.16, 0.1],
  ] as [number, number, number][]) {
    const tailStrand = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.58, 7), darkPointMat);
    tailStrand.scale.set(0.75, 1.0, 1.2);
    tailStrand.position.set(tx, -0.56, tz);
    tailStrand.rotation.x = Math.PI - 0.08;
    tailStrand.rotation.z = rotZ;
    tailPivot.add(tailStrand);
  }

  // 5. Four Articulated Muscular Two-Segment Legs + Fetlock Feathering & Horseshoes
  function makeLeg(xOffset: number, zOffset: number, isFront: boolean): LegJoints {
    const hip = new THREE.Group();
    hip.position.set(xOffset, -0.1, zOffset);
    bodyPivot.add(hip);

    const upperMesh = new THREE.Mesh(createUpperLegGeometry(isFront), coatMat);
    upperMesh.castShadow = true;
    hip.add(upperMesh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.51, 0);
    hip.add(knee);

    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.064, 8, 8), coatMat);
    knee.add(kneeCap);

    const lowerLen = 0.52;
    const lowerGeo = new THREE.CylinderGeometry(0.056, 0.044, lowerLen, 9);
    lowerGeo.translate(0, -lowerLen / 2, 0);
    const lowerMesh = new THREE.Mesh(lowerGeo, isFront ? darkPointMat : sockMat);
    lowerMesh.castShadow = true;
    knee.add(lowerMesh);

    // Fetlock joint & rear feathering tuft (shoch)
    const fetlock = new THREE.Mesh(
      new THREE.SphereGeometry(0.052, 8, 8),
      isFront ? darkPointMat : sockMat,
    );
    fetlock.position.set(0, -lowerLen + 0.04, 0.005);
    knee.add(fetlock);

    const featherTuft = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.14, 6), darkPointMat);
    featherTuft.position.set(0, -lowerLen + 0.01, -0.042);
    featherTuft.rotation.x = Math.PI - 0.25;
    knee.add(featherTuft);

    const hoofGeo = new THREE.CylinderGeometry(0.05, 0.074, 0.11, 10);
    hoofGeo.translate(0, -lowerLen - 0.035, 0.012);
    const hoof = new THREE.Mesh(hoofGeo, hoofMat);
    hoof.castShadow = true;
    knee.add(hoof);

    // Metallic horseshoe rim (Taqa)
    const shoe = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.011, 5, 10), brassMat);
    shoe.rotation.x = Math.PI / 2;
    shoe.position.set(0, -lowerLen - 0.088, 0.012);
    knee.add(shoe);

    return { hip, knee };
  }

  const legs = {
    fl: makeLeg(0.2, 0.52, true),
    fr: makeLeg(-0.2, 0.52, true),
    bl: makeLeg(0.21, -0.55, false),
    br: makeLeg(-0.21, -0.55, false),
  };

  // 6. Detailed Mounted Chavandoz (Rider)
  const riderBase = new THREE.Group();
  riderBase.position.set(0, 0.41, 0.02);
  bodyPivot.add(riderBase);

  const tunicMat = new THREE.MeshStandardMaterial({
    color: 0xefe7d6,
    roughness: 0.78,
  });

  // Rider thighs, padded knee guards & riding boots with cuffs + spurs tucked in stirrups
  for (const side of [-1, 1]) {
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.078, 0.34, 4, 8), choponMat);
    thigh.position.set(side * 0.25, -0.13, 0.06);
    thigh.rotation.z = side * 0.42;
    thigh.rotation.x = 0.35;
    thigh.castShadow = true;
    riderBase.add(thigh);

    const kneePad = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 8), leatherMat);
    kneePad.position.set(side * 0.32, -0.25, 0.15);
    riderBase.add(kneePad);

    const bootCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.062, 0.07, 9), leatherMat);
    bootCuff.position.set(side * 0.34, -0.28, 0.11);
    bootCuff.rotation.x = -0.14;
    riderBase.add(bootCuff);

    const boot = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.048, 0.38, 9), hoofMat);
    boot.position.set(side * 0.35, -0.45, 0.11);
    boot.rotation.x = -0.14;
    boot.castShadow = true;
    riderBase.add(boot);

    const bootToe = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), hoofMat);
    bootToe.scale.set(0.85, 0.7, 1.48);
    bootToe.position.set(side * 0.355, -0.63, 0.16);
    riderBase.add(bootToe);

    const spur = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.05, 6), brassMat);
    spur.rotation.x = Math.PI / 2;
    spur.position.set(side * 0.355, -0.61, 0.04);
    riderBase.add(spur);
  }

  const riderTorso = new THREE.Group();
  riderTorso.position.set(0, 0.02, 0);
  riderBase.add(riderTorso);

  // Flared quilted Chopon coat torso + inner white tunic neck + V-lapels
  const torsoMesh = new THREE.Mesh(createChoponTorsoGeometry(), choponMat);
  torsoMesh.castShadow = true;
  riderTorso.add(torsoMesh);

  const tunicChest = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.2, 8), tunicMat);
  tunicChest.position.set(0, 0.45, 0.11);
  riderTorso.add(tunicChest);

  for (const side of [-1, 1]) {
    const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.34, 0.032), sashMat);
    lapel.position.set(side * 0.058, 0.38, 0.188);
    lapel.rotation.z = side * -0.24;
    lapel.rotation.x = -0.15;
    riderTorso.add(lapel);

    const shoulderPad = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 8), choponMat);
    shoulderPad.scale.set(1.05, 0.85, 0.95);
    shoulderPad.position.set(side * 0.22, 0.49, 0.01);
    riderTorso.add(shoulderPad);
  }

  // Traditional Uzbek silk Belbog' (waist sash) + hanging tails & brass kamar buckle
  const sashMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.218, 0.125, 14), sashMat);
  sashMesh.position.set(0, 0.13, 0);
  sashMesh.scale.set(1.14, 1, 0.88);
  riderTorso.add(sashMesh);

  const kamarBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.068, 0.03), brassMat);
  kamarBuckle.position.set(0, 0.13, 0.195);
  riderTorso.add(kamarBuckle);

  const sashKnot = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 8), sashMat);
  sashKnot.position.set(0.21, 0.12, 0.1);
  riderTorso.add(sashKnot);

  const sashTail = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.24, 0.025), sashMat);
  sashTail.position.set(0.23, 0.0, 0.1);
  sashTail.rotation.z = -0.18;
  riderTorso.add(sashTail);

  // Sculpted Human Head, Detailed Facial Features & Fur-Trimmed Telpak
  const riderNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.078, 0.12, 10), skinMat);
  riderNeck.position.set(0, 0.59, 0.01);
  riderTorso.add(riderNeck);

  const riderHead = new THREE.Mesh(new THREE.SphereGeometry(0.126, 14, 12), skinMat);
  riderHead.scale.set(0.92, 1.08, 1.0);
  riderHead.position.set(0, 0.72, 0.02);
  riderHead.castShadow = true;
  riderTorso.add(riderHead);

  const browRidge = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.024, 0.04), skinMat);
  browRidge.position.set(0, 0.755, 0.12);
  riderTorso.add(browRidge);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.023, 0.062, 6), skinMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 0.715, 0.145);
  riderTorso.add(nose);

  for (const side of [-1, 1]) {
    const rEar = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 6), skinMat);
    rEar.scale.set(0.45, 1.0, 0.75);
    rEar.position.set(side * 0.118, 0.72, 0.01);
    riderTorso.add(rEar);

    const rEyeSclera = new THREE.Mesh(new THREE.SphereGeometry(0.017, 6, 6), eyeScleraMat);
    rEyeSclera.position.set(side * 0.042, 0.738, 0.124);
    riderTorso.add(rEyeSclera);

    const rEyePupil = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 6), eyePupilMat);
    rEyePupil.position.set(side * 0.042, 0.738, 0.134);
    riderTorso.add(rEyePupil);

    const browHair = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.01, 0.014), darkPointMat);
    browHair.position.set(side * 0.042, 0.76, 0.136);
    browHair.rotation.z = side * 0.08;
    riderTorso.add(browHair);
  }

  const mustache = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.018, 0.025), darkPointMat);
  mustache.position.set(0, 0.682, 0.132);
  riderTorso.add(mustache);

  const beard = new THREE.Mesh(
    new THREE.SphereGeometry(0.095, 9, 7, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55),
    darkPointMat,
  );
  beard.scale.set(0.92, 0.9, 0.95);
  beard.position.set(0, 0.675, 0.04);
  riderTorso.add(beard);

  // Shaggy Fur-Trimmed Telpak + Quilted Crown + Leather Chinstrap
  const telpakBase = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.174, 0.165, 16), furHatMat);
  telpakBase.position.set(0, 0.8, 0.01);
  telpakBase.castShadow = true;
  riderTorso.add(telpakBase);

  const telpakBrim = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.026, 7, 16), furHatMat);
  telpakBrim.rotation.x = Math.PI / 2;
  telpakBrim.position.set(0, 0.74, 0.01);
  riderTorso.add(telpakBrim);

  const telpakCrown = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
    choponMat,
  );
  telpakCrown.position.set(0, 0.86, 0.01);
  riderTorso.add(telpakCrown);

  // Two-Segment Articulated Left Arm holding reins
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(0.24, 0.5, 0.02);
  riderTorso.add(leftArmPivot);

  const leftUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.19, 4, 8), choponMat);
  leftUpper.position.set(0.02, -0.1, 0.06);
  leftUpper.rotation.x = -0.45;
  leftUpper.castShadow = true;
  leftArmPivot.add(leftUpper);

  const leftElbow = new THREE.Mesh(new THREE.SphereGeometry(0.056, 8, 8), choponMat);
  leftElbow.position.set(0.02, -0.2, 0.12);
  leftArmPivot.add(leftElbow);

  const leftForearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.19, 4, 8), choponMat);
  leftForearm.position.set(-0.02, -0.26, 0.21);
  leftForearm.rotation.x = -0.95;
  leftForearm.castShadow = true;
  leftArmPivot.add(leftForearm);

  const leftHand = new THREE.Mesh(new THREE.SphereGeometry(0.046, 8, 8), skinMat);
  leftHand.scale.set(0.9, 0.85, 1.25);
  leftHand.position.set(-0.04, -0.32, 0.3);
  leftArmPivot.add(leftHand);

  // Two-Segment Articulated Right Arm (Qamchi whip + Uloq grab/pull)
  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(-0.24, 0.5, 0.02);
  riderTorso.add(rightArmPivot);

  const rightUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.19, 4, 8), choponMat);
  rightUpper.position.set(-0.02, -0.1, 0.06);
  rightUpper.rotation.x = -0.45;
  rightUpper.castShadow = true;
  rightArmPivot.add(rightUpper);

  const rightElbow = new THREE.Mesh(new THREE.SphereGeometry(0.056, 8, 8), choponMat);
  rightElbow.position.set(-0.02, -0.2, 0.12);
  rightArmPivot.add(rightElbow);

  const rightForearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.19, 4, 8), choponMat);
  rightForearm.position.set(0.02, -0.26, 0.21);
  rightForearm.rotation.x = -0.95;
  rightForearm.castShadow = true;
  rightArmPivot.add(rightForearm);

  const rightHand = new THREE.Mesh(new THREE.SphereGeometry(0.046, 8, 8), skinMat);
  rightHand.scale.set(0.9, 0.85, 1.25);
  rightHand.position.set(0.04, -0.32, 0.3);
  rightArmPivot.add(rightHand);

  // Carved Qamchi handle, brass ferrule & tapered leather lash
  const whipMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.022, 0.64, 7), leatherMat);
  whipMesh.position.set(0.04, -0.15, 0.48);
  whipMesh.rotation.x = Math.PI * 0.32;
  rightArmPivot.add(whipMesh);

  const whipFerrule = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.06, 8), brassMat);
  whipFerrule.position.set(0.04, -0.31, 0.31);
  whipFerrule.rotation.x = Math.PI * 0.32;
  rightArmPivot.add(whipFerrule);

  // Anchors for Uloq placement (taqim carry vs outstretched tug-of-war hand)
  const uloqCarryAnchor = new THREE.Object3D();
  uloqCarryAnchor.position.set(-0.36, 0.2, 0.14);
  bodyPivot.add(uloqCarryAnchor);

  const uloqPullHandAnchor = new THREE.Object3D();
  uloqPullHandAnchor.position.set(-0.18, -0.36, 0.26);
  rightArmPivot.add(uloqPullHandAnchor);

  // Live customization updater (zero geometry rebuild, clean texture swap)
  const updateAppearance = (patch: HorseAppearancePatch) => {
    const nextCoatTex = createHorseCoatTexture(
      patch.coatColor,
      patch.coatAccent,
      anisotropy,
      patch.dappled,
    );
    const oldCoatTex = currentCoatTex;
    currentCoatTex = nextCoatTex;
    coatMat.map = nextCoatTex;
    coatMat.sheen = patch.sheen;
    coatMat.clearcoat = patch.clearcoat;
    coatMat.needsUpdate = true;
    oldCoatTex.dispose();

    const nextBlanketTex = createIkatPatternTexture(patch.choponColor, patch.sashColor, anisotropy);
    const oldBlanketTex = currentBlanketTex;
    currentBlanketTex = nextBlanketTex;
    blanketMat.map = nextBlanketTex;
    blanketMat.needsUpdate = true;
    oldBlanketTex.dispose();

    darkPointMat.color.setHex(patch.maneColor);
    sockMat.color.setHex(patch.hasSocks ? 0xebe4d8 : patch.maneColor);
    blazeMesh.visible = patch.hasBlaze;
    choponMat.color.setHex(patch.choponColor);
    sashMat.color.setHex(patch.sashColor);
    leatherMat.color.setHex(patch.saddleColor);
  };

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
    updateAppearance,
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
    roughness: 0.46,
    metalness: 0.1,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd9a74a,
    roughness: 0.28,
    metalness: 0.85,
  });

  const hoofMat = new THREE.MeshStandardMaterial({
    color: 0x1a1512,
    roughness: 0.85,
  });

  // Sculpted stuffed goatskin sack torso
  const sackPts: THREE.Vector2[] = [
    new THREE.Vector2(0.01, -0.44),
    new THREE.Vector2(0.18, -0.34),
    new THREE.Vector2(0.24, -0.12),
    new THREE.Vector2(0.21, 0.12),
    new THREE.Vector2(0.23, 0.3),
    new THREE.Vector2(0.14, 0.43),
    new THREE.Vector2(0.01, 0.46),
  ];
  const sackGeo = new THREE.LatheGeometry(sackPts, 14);
  sackGeo.rotateZ(Math.PI / 2);
  sackGeo.scale(1.0, 0.84, 0.94);
  const sack = new THREE.Mesh(sackGeo, hideMat);
  sack.castShadow = true;
  sack.receiveShadow = true;
  bodyGroup.add(sack);

  // Double leather cinch straps + brass buckles
  for (const xPos of [-0.18, 0.18]) {
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.024, 6, 16), strapMat);
    strap.position.set(xPos, 0, 0);
    strap.rotation.y = Math.PI / 2;
    bodyGroup.add(strap);

    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.055, 0.03), brassMat);
    buckle.position.set(xPos, 0.21, 0);
    bodyGroup.add(buckle);
  }

  // Bound tucked legs & hooves
  const legPositions: [number, number, number][] = [
    [0.24, -0.06, 0.14],
    [0.24, -0.06, -0.14],
    [-0.24, -0.06, 0.14],
    [-0.24, -0.06, -0.14],
  ];
  legPositions.forEach(([lx, ly, lz], idx) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.032, 0.24, 7), hideMat);
    leg.position.set(lx, ly, lz);
    leg.rotation.z = lx > 0 ? -0.9 : 0.9;
    leg.rotation.x = idx % 2 === 0 ? 0.35 : -0.35;
    leg.castShadow = true;
    bodyGroup.add(leg);

    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.06, 7), hoofMat);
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

// Shared wind shader uniform updated each frame so all PBR flags ripple smoothly in the breeze
function createWindFlagMaterial(
  texture: THREE.CanvasTexture,
  windUniform: { value: number },
  phaseOffset: number,
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    map: texture,
    roughness: 0.62,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = windUniform;
    shader.uniforms.uPhase = { value: phaseOffset };
    shader.vertexShader =
      `uniform float uWindTime;\nuniform float uPhase;\n` + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      float pinFactor = clamp(uv.x, 0.0, 1.0);
      float wave = sin(uv.x * 6.5 - uWindTime * 4.4 + uPhase) * 0.18
                 + sin(uv.x * 11.0 - uWindTime * 6.8 + uv.y * 2.4 + uPhase) * 0.06;
      transformed.z += wave * pinFactor * pinFactor;
      transformed.y -= sin(uv.x * 3.0 - uWindTime * 3.1 + uPhase) * 0.05 * pinFactor;
      `,
    );
  };
  return mat;
}

function createMarraGoal(
  zPos: number,
  colorHex: number,
  accentHex: number,
  isPlayer: boolean,
  anisotropy: number,
  windUniform: { value: number },
): THREE.Group {
  const goal = new THREE.Group();
  const baseY = terrainHeightAt(0, zPos);
  goal.position.set(0, baseY, zPos);

  // Raised stone/earth Qozon ring
  const ringGeo = new THREE.TorusGeometry(MARRA_RADIUS, 0.34, 10, 42);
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
    opacity: 0.68,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
  innerRing.position.y = 0.06;
  goal.add(innerRing);

  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x5c3a21,
    roughness: 0.82,
  });
  const finialMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: 0.24,
    metalness: 0.86,
  });

  const bannerTex = createFlagBannerTexture(colorHex, accentHex, anisotropy);
  // Flag geometry pinned along x = 0 so UV.x = 0 at mast, UV.x = 1 at fluttering tip
  const flagGeo = new THREE.PlaneGeometry(1.75, 0.72, 14, 4);
  flagGeo.translate(0.875, 0, 0);

  const angles = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];
  angles.forEach((ang, i) => {
    const px = Math.cos(ang) * (MARRA_RADIUS + 0.55);
    const pz = Math.sin(ang) * (MARRA_RADIUS + 0.55);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.11, 4.7, 8), woodMat);
    pole.position.set(px, 2.35, pz);
    pole.castShadow = true;
    goal.add(pole);

    const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), finialMat);
    finial.position.set(px, 4.88, pz);
    goal.add(finial);

    const flagMat = createWindFlagMaterial(bannerTex, windUniform, i * 1.35 + (isPlayer ? 0 : 2.1));
    const banner = new THREE.Mesh(flagGeo, flagMat);
    banner.position.set(px, 4.18, pz);
    banner.rotation.y = isPlayer ? 0.15 : Math.PI - 0.15;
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
    roughness: 0.74,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xd9a74a,
    roughness: 0.32,
    metalness: 0.75,
  });

  // Stone base plinth
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(3.38, 3.45, 0.22, 20), woodMat);
  plinth.position.y = 0.11;
  plinth.receiveShadow = true;
  yurt.add(plinth);

  // Cylindrical kerege wall
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.25, 2.1, 20), wallMat);
  wall.position.y = 1.22;
  wall.castShadow = true;
  wall.receiveShadow = true;
  yurt.add(wall);

  // Conical-domed roof (uyq)
  const roof = new THREE.Mesh(new THREE.ConeGeometry(3.45, 1.9, 20), roofMat);
  roof.position.y = 3.2;
  roof.castShadow = true;
  yurt.add(roof);

  // Tunduk (wooden crown ring + crossed smoke lattice spokes)
  const tunduk = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.09, 6, 16), woodMat);
  tunduk.position.y = 4.08;
  tunduk.rotation.x = Math.PI / 2;
  yurt.add(tunduk);

  for (let s = 0; s < 3; s++) {
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.05, 6), trimMat);
    spoke.position.y = 4.08;
    spoke.rotation.z = Math.PI / 2;
    spoke.rotation.y = (s * Math.PI) / 3;
    yurt.add(spoke);
  }

  // Painted wooden door frame facing arena center
  const angleToCenter = Math.atan2(-x, -z);
  yurt.rotation.y = angleToCenter;
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.12, 1.82, 0.24), woodMat);
  door.position.set(0, 1.02, 3.22);
  yurt.add(door);

  const doorLintel = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.14, 0.28), trimMat);
  doorLintel.position.set(0, 1.94, 3.24);
  yurt.add(doorLintel);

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
  const windUniform = { value: 0 };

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

  // 2. Center Circle (O'rta Doira)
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

  // 3. Two Marra (Qozon) Goal Circles with Wind-Rippled Banners
  const playerGoal = createMarraGoal(
    PLAYER_MARRA_Z,
    0xc8322b,
    0xf2c14e,
    true,
    anisotropy,
    windUniform,
  );
  scene.add(playerGoal);

  const rivalGoal = createMarraGoal(
    RIVAL_MARRA_Z,
    0x1e6091,
    0xc0d6df,
    false,
    anisotropy,
    windUniform,
  );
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

  // 5b. Natural Hill Terraced Spectator Banks & Wind-Rippled Crest Flags
  const terraceMat = new THREE.MeshStandardMaterial({
    color: 0x99805a,
    roughness: 0.94,
    metalness: 0.0,
  });
  const woodRailMat = new THREE.MeshStandardMaterial({
    color: 0x5c3e24,
    roughness: 0.86,
  });

  const crimsonFlagTex = createFlagBannerTexture(0xc8322b, 0xf2c14e, anisotropy);
  const cobaltFlagTex = createFlagBannerTexture(0x1e6091, 0xe8d59b, anisotropy);
  const crestFlagGeo = new THREE.PlaneGeometry(1.9, 0.78, 14, 4);
  crestFlagGeo.translate(0.95, 0, 0);

  const spectatorAnchors: SpectatorAnchor[] = [];
  for (const side of [-1, 1]) {
    for (let tier = 0; tier < 3; tier++) {
      const bankX = side * (ARENA_RADIUS_X + 7.5 + tier * 2.8);
      const bankGeo = new THREE.BoxGeometry(2.6, 0.75 + tier * 0.55, 68 - tier * 4);
      const bank = new THREE.Mesh(bankGeo, terraceMat);
      bank.position.set(bankX, terrainHeightAt(bankX, 0) + (0.35 + tier * 0.45), 0);
      bank.rotation.z = side * -0.06;
      bank.receiveShadow = true;
      bank.castShadow = true;
      scene.add(bank);

      const countInRow = 22 - tier * 2;
      for (let k = 0; k < countInRow; k++) {
        const zSpan = 60 - tier * 4;
        const sz =
          -zSpan * 0.5 + (k / Math.max(1, countInRow - 1)) * zSpan + (Math.random() - 0.5) * 1.1;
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

    // Ceremonial wind-rippled banners along the top crest of the hillside tribunes
    for (let f = -2; f <= 2; f++) {
      const fx = side * (ARENA_RADIUS_X + 14.5);
      const fz = f * 15;
      const fy = terrainHeightAt(fx, fz) + 1.5;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.095, 4.6, 7), woodRailMat);
      pole.position.set(fx, fy + 2.3, fz);
      pole.castShadow = true;
      scene.add(pole);

      const flagMat = createWindFlagMaterial(
        f % 2 === 0 ? crimsonFlagTex : cobaltFlagTex,
        windUniform,
        (f + 3) * 0.9 + (side > 0 ? 1.4 : 0),
      );
      const flag = new THREE.Mesh(crestFlagGeo, flagMat);
      flag.position.set(fx, fy + 4.1, fz);
      flag.rotation.y = side > 0 ? Math.PI : 0;
      flag.castShadow = true;
      scene.add(flag);
    }
  }

  // Spectator clusters gathered around the 6 Yurts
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

  // Instanced Animated 7-Part 3D Spectators (Chopon + Sash + Shoulders + Head + Hat + Both Arms)
  const specCount = spectatorAnchors.length;
  const specBodyGeo = new THREE.CylinderGeometry(0.18, 0.26, 1.06, 8);
  const specBodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
  const specBodies = new THREE.InstancedMesh(specBodyGeo, specBodyMat, specCount);
  specBodies.castShadow = true;

  const specSashGeo = new THREE.CylinderGeometry(0.205, 0.215, 0.13, 8);
  const specSashMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
  const specSashes = new THREE.InstancedMesh(specSashGeo, specSashMat, specCount);

  const specShoulderGeo = new THREE.CapsuleGeometry(0.115, 0.28, 4, 7);
  specShoulderGeo.rotateZ(Math.PI / 2);
  const specShoulderMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.84 });
  const specShoulders = new THREE.InstancedMesh(specShoulderGeo, specShoulderMat, specCount);
  specShoulders.castShadow = true;

  const specHeadGeo = new THREE.SphereGeometry(0.142, 8, 8);
  const specHeadMat = new THREE.MeshStandardMaterial({ color: 0xc98c63, roughness: 0.68 });
  const specHeads = new THREE.InstancedMesh(specHeadGeo, specHeadMat, specCount);

  const specHatGeo = new THREE.CylinderGeometry(0.125, 0.16, 0.135, 8);
  const specHatMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 });
  const specHats = new THREE.InstancedMesh(specHatGeo, specHatMat, specCount);

  const specArmGeo = new THREE.CapsuleGeometry(0.048, 0.38, 4, 6);
  const specArmMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
  const specArms = new THREE.InstancedMesh(specArmGeo, specArmMat, specCount);
  const specLeftArms = new THREE.InstancedMesh(specArmGeo, specArmMat, specCount);

  const choponPalette = [
    0x9e221e, 0x1e4d7b, 0x26634f, 0xc28f34, 0x4b335c, 0x5c4738, 0x2f3b4a, 0xb84a27,
  ];
  const sashPalette = [0xf2c14e, 0xd8473c, 0xe8e0cf, 0x4ea0d9, 0xd9822b];
  const hatPalette = [0x1c1816, 0x3b2b1e, 0x222834, 0x7a5c38];

  const cSpec = new THREE.Color();
  for (let i = 0; i < specCount; i++) {
    cSpec.setHex(choponPalette[i % choponPalette.length]);
    specBodies.setColorAt(i, cSpec);
    specShoulders.setColorAt(i, cSpec);
    specArms.setColorAt(i, cSpec);
    specLeftArms.setColorAt(i, cSpec);
    cSpec.setHex(sashPalette[i % sashPalette.length]);
    specSashes.setColorAt(i, cSpec);
    cSpec.setHex(hatPalette[i % hatPalette.length]);
    specHats.setColorAt(i, cSpec);
  }
  if (specBodies.instanceColor) specBodies.instanceColor.needsUpdate = true;
  if (specShoulders.instanceColor) specShoulders.instanceColor.needsUpdate = true;
  if (specSashes.instanceColor) specSashes.instanceColor.needsUpdate = true;
  if (specArms.instanceColor) specArms.instanceColor.needsUpdate = true;
  if (specLeftArms.instanceColor) specLeftArms.instanceColor.needsUpdate = true;
  if (specHats.instanceColor) specHats.instanceColor.needsUpdate = true;
  specBodies.frustumCulled = false;
  specSashes.frustumCulled = false;
  specShoulders.frustumCulled = false;
  specHeads.frustumCulled = false;
  specHats.frustumCulled = false;
  specArms.frustumCulled = false;
  specLeftArms.frustumCulled = false;

  scene.add(specBodies);
  scene.add(specSashes);
  scene.add(specShoulders);
  scene.add(specHeads);
  scene.add(specHats);
  scene.add(specArms);
  scene.add(specLeftArms);

  const updateCrowd = (time: number, excitement: number) => {
    windUniform.value = time;

    const cheerAmp = 0.04 + excitement * 0.18;
    const waveSpeed = 2.8 + excitement * 5.2;

    for (let i = 0; i < specCount; i++) {
      const a = spectatorAnchors[i];
      const jump = Math.max(0, Math.sin(time * waveSpeed + a.phase)) * cheerAmp;
      const cosY = Math.cos(a.yaw);
      const sinY = Math.sin(a.yaw);

      dummy.position.set(a.x, a.y + 0.54 * a.scale + jump, a.z);
      dummy.rotation.set(0, a.yaw, 0);
      dummy.scale.setScalar(a.scale);
      dummy.updateMatrix();
      specBodies.setMatrixAt(i, dummy.matrix);

      dummy.position.set(a.x, a.y + 0.64 * a.scale + jump, a.z);
      dummy.updateMatrix();
      specSashes.setMatrixAt(i, dummy.matrix);

      dummy.position.set(a.x, a.y + 0.96 * a.scale + jump * 1.05, a.z);
      dummy.updateMatrix();
      specShoulders.setMatrixAt(i, dummy.matrix);

      dummy.position.set(a.x, a.y + 1.24 * a.scale + jump * 1.15, a.z);
      dummy.updateMatrix();
      specHeads.setMatrixAt(i, dummy.matrix);

      dummy.position.set(a.x, a.y + 1.36 * a.scale + jump * 1.2, a.z);
      dummy.updateMatrix();
      specHats.setMatrixAt(i, dummy.matrix);

      const armWave = Math.sin(time * (waveSpeed * 1.2) + a.phase) * (0.25 + excitement * 0.58);
      dummy.position.set(
        a.x + cosY * 0.25 * a.scale,
        a.y + (1.02 + excitement * 0.26) * a.scale + jump,
        a.z - sinY * 0.25 * a.scale,
      );
      dummy.rotation.set(armWave, a.yaw, -0.35 - excitement * 0.78);
      dummy.updateMatrix();
      specArms.setMatrixAt(i, dummy.matrix);

      dummy.position.set(
        a.x - cosY * 0.25 * a.scale,
        a.y + (0.94 + excitement * 0.18) * a.scale + jump,
        a.z + sinY * 0.25 * a.scale,
      );
      dummy.rotation.set(-armWave * 0.6, a.yaw, 0.25 + excitement * 0.55);
      dummy.updateMatrix();
      specLeftArms.setMatrixAt(i, dummy.matrix);
    }

    specBodies.instanceMatrix.needsUpdate = true;
    specSashes.instanceMatrix.needsUpdate = true;
    specShoulders.instanceMatrix.needsUpdate = true;
    specHeads.instanceMatrix.needsUpdate = true;
    specHats.instanceMatrix.needsUpdate = true;
    specArms.instanceMatrix.needsUpdate = true;
    specLeftArms.instanceMatrix.needsUpdate = true;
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

  // Steppe trees / junipers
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
