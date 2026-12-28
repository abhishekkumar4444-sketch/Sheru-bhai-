import * as THREE from 'three';

export type NpcHairStyle = 'short' | 'parted' | 'bun' | 'ponytail' | 'cap';

export interface NpcSharedAssets {
  headGeo: THREE.SphereGeometry;
  neckGeo: THREE.CylinderGeometry;
  noseGeo: THREE.ConeGeometry;
  eyeGeo: THREE.SphereGeometry;
  browGeo: THREE.CapsuleGeometry;
  torsoGeo: THREE.LatheGeometry;
  hipGeo: THREE.SphereGeometry;
  shoulderGeo: THREE.SphereGeometry;
  armGeo: THREE.CapsuleGeometry;
  handGeo: THREE.SphereGeometry;
  legGeo: THREE.CapsuleGeometry;
  shoeGeo: THREE.CapsuleGeometry;
  hairCapGeo: THREE.SphereGeometry;
  hairBackGeo: THREE.SphereGeometry;
  capBrimGeo: THREE.CylinderGeometry;
  glassesRimGeo: THREE.BoxGeometry;
  shadowGeo: THREE.PlaneGeometry;
  ringGeo: THREE.RingGeometry;
  shadowMat: THREE.MeshBasicMaterial;
  shoeMat: THREE.MeshStandardMaterial;
  eyeWhiteMat: THREE.MeshStandardMaterial;
  pupilMat: THREE.MeshStandardMaterial;
  glassesMat: THREE.MeshStandardMaterial;
  soleMat: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export interface NpcRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  interactRing: THREE.Mesh;
  dispose: () => void;
}

/**
 * Shared sculpted humanoid buffers reused across all civilian NPCs so silhouettes
 * read semi-realistic (no blocky cube bodies) while staying ultra-light on Android GPUs.
 */
export function createNpcSharedAssets(contactShadowTex: THREE.Texture): NpcSharedAssets {
  const headGeo = new THREE.SphereGeometry(0.145, 12, 10);
  headGeo.scale(0.92, 1.08, 0.96);

  const neckGeo = new THREE.CylinderGeometry(0.056, 0.068, 0.14, 10);
  const noseGeo = new THREE.ConeGeometry(0.022, 0.055, 6);
  const eyeGeo = new THREE.SphereGeometry(0.017, 6, 6);
  const browGeo = new THREE.CapsuleGeometry(0.008, 0.036, 3, 5);
  browGeo.rotateZ(Math.PI / 2);

  // Tapered athletic torso sculpted via LatheGeometry (no rectangular box torso)
  const torsoPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.145, 0.02),
    new THREE.Vector2(0.165, 0.14),
    new THREE.Vector2(0.155, 0.28),
    new THREE.Vector2(0.205, 0.44),
    new THREE.Vector2(0.195, 0.52),
    new THREE.Vector2(0.105, 0.56),
    new THREE.Vector2(0.0, 0.56),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 12);
  torsoGeo.scale(1.06, 1.0, 0.72);

  const hipGeo = new THREE.SphereGeometry(0.155, 10, 8);
  hipGeo.scale(1.12, 0.65, 0.78);

  const shoulderGeo = new THREE.SphereGeometry(0.072, 8, 6);
  const armGeo = new THREE.CapsuleGeometry(0.052, 0.36, 4, 8);
  const handGeo = new THREE.SphereGeometry(0.044, 7, 6);
  handGeo.scale(0.85, 1.12, 0.72);

  const legGeo = new THREE.CapsuleGeometry(0.068, 0.48, 4, 8);
  const shoeGeo = new THREE.CapsuleGeometry(0.056, 0.11, 4, 7);
  shoeGeo.rotateX(Math.PI / 2);
  shoeGeo.scale(1.0, 0.74, 1.05);

  const hairCapGeo = new THREE.SphereGeometry(0.152, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58);
  hairCapGeo.scale(0.95, 1.05, 1.0);
  const hairBackGeo = new THREE.SphereGeometry(0.088, 9, 8);
  const capBrimGeo = new THREE.CylinderGeometry(0.155, 0.165, 0.022, 12, 1, false, -Math.PI * 0.4, Math.PI * 0.8);
  const glassesRimGeo = new THREE.BoxGeometry(0.165, 0.036, 0.025);

  const shadowGeo = new THREE.PlaneGeometry(0.95, 0.95);
  shadowGeo.rotateX(-Math.PI / 2);
  const ringGeo = new THREE.RingGeometry(0.48, 0.6, 18);
  ringGeo.rotateX(-Math.PI / 2);

  const shadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: 0.46,
    depthWrite: false,
  });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.82 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0xd9d6cf, roughness: 0.9 });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.25 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x1a1412, roughness: 0.2 });
  const glassesMat = new THREE.MeshStandardMaterial({
    color: 0x14161a,
    roughness: 0.14,
    metalness: 0.75,
  });

  return {
    headGeo,
    neckGeo,
    noseGeo,
    eyeGeo,
    browGeo,
    torsoGeo,
    hipGeo,
    shoulderGeo,
    armGeo,
    handGeo,
    legGeo,
    shoeGeo,
    hairCapGeo,
    hairBackGeo,
    capBrimGeo,
    glassesRimGeo,
    shadowGeo,
    ringGeo,
    shadowMat,
    shoeMat,
    eyeWhiteMat,
    pupilMat,
    glassesMat,
    soleMat,
    dispose: () => {
      headGeo.dispose();
      neckGeo.dispose();
      noseGeo.dispose();
      eyeGeo.dispose();
      browGeo.dispose();
      torsoGeo.dispose();
      hipGeo.dispose();
      shoulderGeo.dispose();
      armGeo.dispose();
      handGeo.dispose();
      legGeo.dispose();
      shoeGeo.dispose();
      hairCapGeo.dispose();
      hairBackGeo.dispose();
      capBrimGeo.dispose();
      glassesRimGeo.dispose();
      shadowGeo.dispose();
      ringGeo.dispose();
      shadowMat.dispose();
      shoeMat.dispose();
      soleMat.dispose();
      eyeWhiteMat.dispose();
      pupilMat.dispose();
      glassesMat.dispose();
    },
  };
}

export interface NpcPalette {
  skin: number;
  shirt: number;
  pants: number;
  hair: number;
  hairStyle?: NpcHairStyle;
  hasGlasses?: boolean;
  scarfColor?: number;
}

/**
 * Semi-realistic sculpted humanoid NPC using shared Lathe/Capsule/Sphere geometry buffers.
 * Pivot sits flush at bottom-center (y = 0).
 */
export function buildNpcRig(assets: NpcSharedAssets, palette: NpcPalette): NpcRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const skinMat = new THREE.MeshStandardMaterial({ color: palette.skin, roughness: 0.68 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: palette.shirt, roughness: 0.84 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: palette.pants, roughness: 0.88 });
  const hairMat = new THREE.MeshStandardMaterial({ color: palette.hair, roughness: 0.86 });
  const beltMat = new THREE.MeshStandardMaterial({ color: 0x221b17, roughness: 0.55, metalness: 0.25 });
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
  });
  const scarfMat =
    palette.scarfColor !== undefined
      ? new THREE.MeshStandardMaterial({ color: palette.scarfColor, roughness: 0.88 })
      : null;

  // Ground contact shadow
  const shadow = new THREE.Mesh(assets.shadowGeo, assets.shadowMat);
  shadow.position.y = 0.025;
  root.add(shadow);

  // Subtle golden ground ring shown only when player stands close enough to talk
  const interactRing = new THREE.Mesh(assets.ringGeo, ringMat);
  interactRing.position.y = 0.04;
  interactRing.visible = false;
  root.add(interactRing);

  // Pelvis / hips
  const hips = new THREE.Mesh(assets.hipGeo, pantsMat);
  hips.position.y = 0.72;
  hips.castShadow = true;
  bodyGroup.add(hips);

  // Belt band
  const belt = new THREE.Mesh(assets.hipGeo, beltMat);
  belt.scale.set(1.03, 0.24, 1.03);
  belt.position.y = 0.79;
  bodyGroup.add(belt);

  // Legs (pivoted at hip y = 0.72) with sculpted sneakers
  const makeLeg = (side: -1 | 1): THREE.Group => {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * 0.1, 0.72, 0);

    const legMesh = new THREE.Mesh(assets.legGeo, pantsMat);
    legMesh.position.y = -0.32;
    legMesh.castShadow = true;

    const shoe = new THREE.Mesh(assets.shoeGeo, assets.shoeMat);
    shoe.position.set(0, -0.65, 0.055);
    shoe.castShadow = true;

    const sole = new THREE.Mesh(assets.shoeGeo, assets.soleMat);
    sole.scale.set(1.02, 0.36, 1.02);
    sole.position.set(0, -0.69, 0.055);

    legPivot.add(legMesh, shoe, sole);
    return legPivot;
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  bodyGroup.add(leftLeg, rightLeg);

  // Sculpted tapered torso
  const torso = new THREE.Mesh(assets.torsoGeo, shirtMat);
  torso.position.y = 0.75;
  torso.castShadow = true;
  bodyGroup.add(torso);

  // Optional draped dupatta / scarf accent around neck
  if (scarfMat) {
    const scarf = new THREE.Mesh(assets.shoulderGeo, scarfMat);
    scarf.scale.set(2.45, 0.62, 1.75);
    scarf.position.set(0, 1.29, 0.01);
    bodyGroup.add(scarf);
  }

  // Arms (pivoted at shoulder y = 1.24) with shoulder cap, sleeve, forearm & hand
  const makeArm = (side: -1 | 1): THREE.Group => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 0.225, 1.24, 0);

    const cap = new THREE.Mesh(assets.shoulderGeo, shirtMat);
    const upper = new THREE.Mesh(assets.armGeo, shirtMat);
    upper.scale.set(1.05, 0.56, 1.05);
    upper.position.y = -0.14;
    upper.castShadow = true;

    const forearm = new THREE.Mesh(assets.armGeo, skinMat);
    forearm.scale.set(0.84, 0.58, 0.84);
    forearm.position.y = -0.34;

    const hand = new THREE.Mesh(assets.handGeo, skinMat);
    hand.position.y = -0.5;

    armPivot.add(cap, upper, forearm, hand);
    return armPivot;
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  bodyGroup.add(leftArm, rightArm);

  // Neck & sculpted head
  const neck = new THREE.Mesh(assets.neckGeo, skinMat);
  neck.position.y = 1.35;
  bodyGroup.add(neck);

  const head = new THREE.Mesh(assets.headGeo, skinMat);
  head.position.y = 1.5;
  head.castShadow = true;
  bodyGroup.add(head);

  // Facial features (eyes, brows, nose bridge)
  const nose = new THREE.Mesh(assets.noseGeo, skinMat);
  nose.position.set(0, 1.495, 0.145);
  nose.rotation.x = Math.PI * 0.56;
  bodyGroup.add(nose);

  [-0.048, 0.048].forEach((ex) => {
    const eye = new THREE.Mesh(assets.eyeGeo, assets.eyeWhiteMat);
    eye.position.set(ex, 1.52, 0.125);
    const pupil = new THREE.Mesh(assets.eyeGeo, assets.pupilMat);
    pupil.scale.setScalar(0.55);
    pupil.position.set(ex, 1.52, 0.136);
    const brow = new THREE.Mesh(assets.browGeo, hairMat);
    brow.position.set(ex, 1.548, 0.128);
    bodyGroup.add(eye, pupil, brow);
  });

  if (palette.hasGlasses) {
    const shades = new THREE.Mesh(assets.glassesRimGeo, assets.glassesMat);
    shades.position.set(0, 1.52, 0.14);
    bodyGroup.add(shades);
  }

  // Hair styles (no blocky boxes)
  const hairStyle = palette.hairStyle ?? 'short';
  const hairCap = new THREE.Mesh(assets.hairCapGeo, hairMat);
  hairCap.position.set(0, 1.535, -0.012);
  hairCap.rotation.x = -0.18;
  bodyGroup.add(hairCap);

  if (hairStyle === 'bun') {
    const bun = new THREE.Mesh(assets.hairBackGeo, hairMat);
    bun.position.set(0, 1.54, -0.155);
    bodyGroup.add(bun);
  } else if (hairStyle === 'ponytail') {
    const tail = new THREE.Mesh(assets.hairBackGeo, hairMat);
    tail.scale.set(0.65, 1.45, 0.65);
    tail.position.set(0, 1.44, -0.155);
    tail.rotation.x = 0.25;
    bodyGroup.add(tail);
  } else if (hairStyle === 'cap') {
    const capTop = new THREE.Mesh(assets.hairCapGeo, shirtMat);
    capTop.scale.set(1.06, 1.05, 1.06);
    capTop.position.set(0, 1.55, -0.005);
    const brim = new THREE.Mesh(assets.capBrimGeo, shirtMat);
    brim.position.set(0, 1.555, 0.085);
    brim.rotation.x = 0.08;
    bodyGroup.add(capTop, brim);
  } else if (hairStyle === 'parted') {
    const wave = new THREE.Mesh(assets.hairBackGeo, hairMat);
    wave.scale.set(1.1, 0.45, 0.72);
    wave.position.set(0.03, 1.625, 0.06);
    bodyGroup.add(wave);
  }

  return {
    root,
    bodyGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    interactRing,
    dispose: () => {
      skinMat.dispose();
      shirtMat.dispose();
      pantsMat.dispose();
      hairMat.dispose();
      beltMat.dispose();
      ringMat.dispose();
      scarfMat?.dispose();
    },
  };
}
