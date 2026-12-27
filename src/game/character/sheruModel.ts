import * as THREE from 'three';
import type { OutfitPalette } from '../types';

export interface CharacterTextureBundle {
  contactShadow: THREE.Texture;
  shirtFabric?: THREE.Texture;
  pantsFabric?: THREE.Texture;
  humanFace?: THREE.Texture;
}

export interface SheruCharacterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  pelvis: THREE.Group;
  chest: THREE.Group;
  head: THREE.Group;
  chainGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftForearm: THREE.Group;
  rightForearm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftShin: THREE.Group;
  rightShin: THREE.Group;
  contactShadow: THREE.Mesh;
  applyOutfit: (palette: OutfitPalette) => void;
  dispose: () => void;
}

/**
 * Upgraded sculpted low-poly adult male character rig for Sheru Bhai (~1.80 m tall).
 *
 * NOTE: Full photorealistic skeletal/mocap GLB human models are not available in this
 * offline environment. This clearly identified temporary procedural model replaces
 * the earlier block-style character with natural human body proportions (~7.5 heads),
 * LatheGeometry/CapsuleGeometry limbs and torso, baked procedural skin/face/fabric
 * textures, aviator sunglasses, swept hair, layered gold chain, and contoured sneakers.
 *
 * Pivot: Bottom-center at y = 0 so feet sit flush on road/sidewalk surfaces.
 */
export function buildSheruCharacterRig(
  contactShadowOrBundle: THREE.Texture | CharacterTextureBundle,
): SheruCharacterRig {
  const bundle: CharacterTextureBundle =
    'isTexture' in contactShadowOrBundle
      ? { contactShadow: contactShadowOrBundle }
      : contactShadowOrBundle;

  const root = new THREE.Group();
  root.name = 'sheru_bhai_sculpted_rig';

  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMats.push(m);
    return m;
  };

  // PBR materials calibrated for warm daylight & RoomEnvironment reflections
  const skinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc28458,
      roughness: 0.62,
      metalness: 0.02,
    }),
  );

  const faceMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: bundle.humanFace ?? null,
      roughness: 0.58,
      metalness: 0.02,
    }),
  );
  if (!bundle.humanFace) {
    faceMat.color.setHex(0xc28458);
  }

  const blackShirtMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1b1e23,
      map: bundle.shirtFabric ?? null,
      roughness: 0.78,
      metalness: 0.06,
    }),
  );

  const shirtTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2c323b,
      roughness: 0.66,
      metalness: 0.1,
    }),
  );

  const blackPantsMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x171a1f,
      map: bundle.pantsFabric ?? null,
      roughness: 0.88,
      metalness: 0.02,
    }),
  );

  const beltMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x161412,
      roughness: 0.38,
      metalness: 0.18,
    }),
  );

  const goldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe6b446,
      roughness: 0.18,
      metalness: 0.94,
    }),
  );

  const sunglassesLensMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0b0d11,
      roughness: 0.08,
      metalness: 0.35,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    }),
  );

  const sunglassesFrameMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd9a83a,
      roughness: 0.22,
      metalness: 0.92,
    }),
  );

  const hairMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x181412,
      roughness: 0.8,
      metalness: 0.06,
    }),
  );

  const shoeUpperMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x16181c,
      roughness: 0.36,
      metalness: 0.16,
    }),
  );

  const shoeSoleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd6d9de,
      roughness: 0.82,
      metalness: 0.04,
    }),
  );

  // Soft radial contact shadow flush on ground
  const contactShadow = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(1.18, 1.18)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: bundle.contactShadow,
        transparent: true,
        depthWrite: false,
        opacity: 0.65,
      }),
    ),
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.02;
  root.add(contactShadow);

  // Main body pivot for squash/stretch, breathing, and run lean
  const bodyPivot = new THREE.Group();
  bodyPivot.name = 'body_pivot';
  root.add(bodyPivot);

  // --- Sculpted Pelvis / Hips & Leather Belt ---
  const pelvis = new THREE.Group();
  pelvis.name = 'pelvis';
  pelvis.position.y = 0.91;
  bodyPivot.add(pelvis);

  const hipProfile = [
    new THREE.Vector2(0.0, -0.09),
    new THREE.Vector2(0.14, -0.08),
    new THREE.Vector2(0.195, -0.02),
    new THREE.Vector2(0.19, 0.06),
    new THREE.Vector2(0.165, 0.11),
    new THREE.Vector2(0.0, 0.11),
  ];
  const pelvisGeo = trackGeo(new THREE.LatheGeometry(hipProfile, 12));
  pelvisGeo.scale(1.06, 1.0, 0.68);
  const pelvisMesh = new THREE.Mesh(pelvisGeo, blackPantsMat);
  pelvisMesh.castShadow = true;
  pelvisMesh.receiveShadow = true;
  pelvis.add(pelvisMesh);

  const beltGeo = trackGeo(new THREE.CylinderGeometry(0.175, 0.18, 0.052, 14));
  beltGeo.scale(1.06, 1, 0.68);
  const belt = new THREE.Mesh(beltGeo, beltMat);
  belt.position.y = 0.085;
  pelvis.add(belt);

  const buckle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.072, 0.056, 0.026)), goldMat);
  buckle.position.set(0, 0.085, 0.125);
  pelvis.add(buckle);

  // --- Natural Athletic Adult Torso (LatheGeometry sculpted taper) ---
  const chest = new THREE.Group();
  chest.name = 'chest';
  chest.position.y = 1.0;
  bodyPivot.add(chest);

  const torsoProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.162, 0.01),
    new THREE.Vector2(0.175, 0.11),
    new THREE.Vector2(0.195, 0.24),
    new THREE.Vector2(0.228, 0.36),
    new THREE.Vector2(0.236, 0.44),
    new THREE.Vector2(0.198, 0.51),
    new THREE.Vector2(0.085, 0.535),
    new THREE.Vector2(0.0, 0.535),
  ];
  const torsoGeo = trackGeo(new THREE.LatheGeometry(torsoProfile, 14));
  torsoGeo.scale(1.05, 1.0, 0.64);
  const torsoMesh = new THREE.Mesh(torsoGeo, blackShirtMat);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  chest.add(torsoMesh);

  // Natural curved chest & trapezius definition
  const pecGeo = trackGeo(new THREE.SphereGeometry(0.095, 10, 8));
  const leftPec = new THREE.Mesh(pecGeo, blackShirtMat);
  leftPec.scale.set(1.15, 0.85, 0.55);
  leftPec.position.set(-0.095, 0.365, 0.115);
  chest.add(leftPec);
  const rightPec = new THREE.Mesh(pecGeo, blackShirtMat);
  rightPec.scale.set(1.15, 0.85, 0.55);
  rightPec.position.set(0.095, 0.365, 0.115);
  chest.add(rightPec);

  // Rounded deltoid shoulders
  const shoulderGeo = trackGeo(new THREE.SphereGeometry(0.098, 10, 8));
  const leftShoulderCap = new THREE.Mesh(shoulderGeo, blackShirtMat);
  leftShoulderCap.position.set(-0.235, 0.455, 0);
  leftShoulderCap.scale.set(1.05, 0.96, 0.95);
  leftShoulderCap.castShadow = true;
  chest.add(leftShoulderCap);

  const rightShoulderCap = new THREE.Mesh(shoulderGeo, blackShirtMat);
  rightShoulderCap.position.set(0.235, 0.455, 0);
  rightShoulderCap.scale.set(1.05, 0.96, 0.95);
  rightShoulderCap.castShadow = true;
  chest.add(rightShoulderCap);

  // Unbuttoned crisp shirt V-collar exposing neck/upper chest skin
  const chestSkin = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.072, 0.15, 8)),
    skinMat,
  );
  chestSkin.rotation.x = Math.PI;
  chestSkin.scale.set(1, 1, 0.42);
  chestSkin.position.set(0, 0.46, 0.132);
  chest.add(chestSkin);

  const collarRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.088, 0.018, 7, 16, Math.PI * 1.45)),
    shirtTrimMat,
  );
  collarRing.position.set(0, 0.515, 0.01);
  collarRing.rotation.x = Math.PI / 2 + 0.16;
  collarRing.rotation.z = Math.PI * 0.78;
  chest.add(collarRing);

  const lapelGeo = trackGeo(new THREE.BoxGeometry(0.048, 0.095, 0.022));
  const leftLapel = new THREE.Mesh(lapelGeo, shirtTrimMat);
  leftLapel.position.set(-0.072, 0.49, 0.11);
  leftLapel.rotation.set(-0.28, 0.25, -0.45);
  chest.add(leftLapel);
  const rightLapel = new THREE.Mesh(lapelGeo, shirtTrimMat);
  rightLapel.position.set(0.072, 0.49, 0.11);
  rightLapel.rotation.set(-0.28, -0.25, 0.45);
  chest.add(rightLapel);

  // --- Signature Layered Gold Link Chains & Pendant ---
  const chainGroup = new THREE.Group();
  chainGroup.name = 'gold_chains';
  chainGroup.position.set(0, 0.51, 0.03);
  chest.add(chainGroup);

  const chainOuter = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.095, 0.011, 7, 20)),
    goldMat,
  );
  chainOuter.position.set(0, -0.045, 0.095);
  chainOuter.rotation.x = 0.56;
  chainOuter.scale.set(0.95, 1.32, 1);
  chainGroup.add(chainOuter);

  const chainInner = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.076, 0.008, 6, 18)),
    goldMat,
  );
  chainInner.position.set(0, -0.02, 0.102);
  chainInner.rotation.x = 0.62;
  chainInner.scale.set(0.95, 1.15, 1);
  chainGroup.add(chainInner);

  const medallion = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.026, 0.026, 0.01, 12)),
    goldMat,
  );
  medallion.rotation.x = Math.PI / 2;
  medallion.position.set(0, -0.155, 0.132);
  chainGroup.add(medallion);

  // --- Natural Neck & Sculpted Adult Male Head ---
  const neckGeo = trackGeo(new THREE.CylinderGeometry(0.056, 0.068, 0.125, 10));
  const neck = new THREE.Mesh(neckGeo, skinMat);
  neck.position.set(0, 0.575, 0.0);
  neck.castShadow = true;
  chest.add(neck);

  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, 0.72, 0.015);
  chest.add(head);

  // Smooth oval cranium mapped with baked human face texture (rotated so u=0.5 faces +Z)
  const skullGeo = trackGeo(new THREE.SphereGeometry(0.118, 16, 14));
  skullGeo.scale(0.88, 1.12, 0.96);
  const skull = new THREE.Mesh(skullGeo, faceMat);
  skull.rotation.y = -Math.PI / 2;
  skull.castShadow = true;
  head.add(skull);

  // Subtle sculpted jaw / chin taper for realistic adult male profile
  const jawGeo = trackGeo(new THREE.SphereGeometry(0.088, 12, 10));
  jawGeo.scale(0.94, 0.78, 0.9);
  const jaw = new THREE.Mesh(jawGeo, skinMat);
  jaw.position.set(0, -0.068, 0.026);
  head.add(jaw);

  // Contoured nose bridge & tip
  const noseGeo = trackGeo(new THREE.CapsuleGeometry(0.014, 0.036, 4, 6));
  const nose = new THREE.Mesh(noseGeo, skinMat);
  nose.position.set(0, -0.008, 0.114);
  nose.rotation.x = -0.22;
  head.add(nose);

  // Natural rounded ears
  const earGeo = trackGeo(new THREE.SphereGeometry(0.026, 7, 6));
  const leftEar = new THREE.Mesh(earGeo, skinMat);
  leftEar.scale.set(0.45, 1.15, 0.72);
  leftEar.position.set(-0.105, 0.0, -0.006);
  head.add(leftEar);
  const rightEar = new THREE.Mesh(earGeo, skinMat);
  rightEar.scale.set(0.45, 1.15, 0.72);
  rightEar.position.set(0.105, 0.0, -0.006);
  head.add(rightEar);

  // Sculpted natural swept-back adult hair (layered rounded forms)
  const hairCapGeo = trackGeo(new THREE.SphereGeometry(0.123, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58));
  hairCapGeo.scale(0.92, 1.05, 0.98);
  const hairCap = new THREE.Mesh(hairCapGeo, hairMat);
  hairCap.position.set(0, 0.022, -0.01);
  hairCap.rotation.x = -0.18;
  hairCap.castShadow = true;
  head.add(hairCap);

  const hairQuiff = new THREE.Mesh(
    trackGeo(new THREE.CapsuleGeometry(0.042, 0.11, 5, 8)),
    hairMat,
  );
  hairQuiff.rotation.z = Math.PI / 2;
  hairQuiff.rotation.y = 0.08;
  hairQuiff.position.set(0, 0.122, 0.056);
  hairQuiff.scale.set(0.85, 0.9, 1.0);
  head.add(hairQuiff);

  const hairBackGeo = trackGeo(new THREE.SphereGeometry(0.108, 12, 8));
  hairBackGeo.scale(0.94, 0.85, 0.65);
  const hairBack = new THREE.Mesh(hairBackGeo, hairMat);
  hairBack.position.set(0, 0.006, -0.068);
  head.add(hairBack);

  const sideburnGeo = trackGeo(new THREE.CapsuleGeometry(0.013, 0.065, 3, 5));
  const leftBurn = new THREE.Mesh(sideburnGeo, hairMat);
  leftBurn.position.set(-0.098, -0.01, 0.036);
  head.add(leftBurn);
  const rightBurn = new THREE.Mesh(sideburnGeo, hairMat);
  rightBurn.position.set(0.098, -0.01, 0.036);
  head.add(rightBurn);

  // Groomed sculpted mustache
  const mustacheGeo = trackGeo(new THREE.CapsuleGeometry(0.014, 0.068, 4, 6));
  mustacheGeo.rotateZ(Math.PI / 2);
  const mustache = new THREE.Mesh(mustacheGeo, hairMat);
  mustache.position.set(0, -0.052, 0.106);
  mustache.scale.set(1, 0.82, 0.72);
  head.add(mustache);

  // Sleek metallic teardrop aviator sunglasses
  const lensGeo = trackGeo(new THREE.CylinderGeometry(0.036, 0.028, 0.014, 12));
  lensGeo.rotateX(Math.PI / 2);
  const rimGeo = trackGeo(new THREE.TorusGeometry(0.034, 0.0042, 6, 14));

  const leftLens = new THREE.Mesh(lensGeo, sunglassesLensMat);
  leftLens.position.set(-0.044, 0.02, 0.112);
  leftLens.scale.set(1.12, 0.86, 1);
  head.add(leftLens);
  const leftRim = new THREE.Mesh(rimGeo, sunglassesFrameMat);
  leftRim.position.set(-0.044, 0.02, 0.116);
  leftRim.scale.set(1.1, 0.84, 1);
  head.add(leftRim);

  const rightLens = new THREE.Mesh(lensGeo, sunglassesLensMat);
  rightLens.position.set(0.044, 0.02, 0.112);
  rightLens.scale.set(1.12, 0.86, 1);
  head.add(rightLens);
  const rightRim = new THREE.Mesh(rimGeo, sunglassesFrameMat);
  rightRim.position.set(0.044, 0.02, 0.116);
  rightRim.scale.set(1.1, 0.84, 1);
  head.add(rightRim);

  const bridge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.024, 0.006, 0.008)), sunglassesFrameMat);
  bridge.position.set(0, 0.036, 0.116);
  head.add(bridge);

  const templeGeo = trackGeo(new THREE.BoxGeometry(0.007, 0.007, 0.125));
  const leftTemple = new THREE.Mesh(templeGeo, sunglassesFrameMat);
  leftTemple.position.set(-0.095, 0.028, 0.056);
  head.add(leftTemple);
  const rightTemple = new THREE.Mesh(templeGeo, sunglassesFrameMat);
  rightTemple.position.set(0.095, 0.028, 0.056);
  head.add(rightTemple);

  // --- Articulated Sculpted Arms (natural human upper arm, elbow, forearm, hand) ---
  const createArm = (side: -1 | 1): { arm: THREE.Group; forearm: THREE.Group } => {
    const arm = new THREE.Group();
    arm.name = side === -1 ? 'left_arm' : 'right_arm';
    arm.position.set(side * 0.255, 0.445, 0);

    // Rolled short sleeve cuff
    const sleeveGeo = trackGeo(new THREE.CylinderGeometry(0.078, 0.068, 0.17, 10));
    const sleeve = new THREE.Mesh(sleeveGeo, blackShirtMat);
    sleeve.position.y = -0.075;
    sleeve.castShadow = true;
    arm.add(sleeve);

    // Upper arm / bicep
    const upperGeo = trackGeo(new THREE.CapsuleGeometry(0.056, 0.16, 6, 10));
    const upperArm = new THREE.Mesh(upperGeo, skinMat);
    upperArm.position.y = -0.185;
    upperArm.castShadow = true;
    arm.add(upperArm);

    // Elbow pivot & tapered forearm
    const forearm = new THREE.Group();
    forearm.position.set(0, -0.285, 0);
    arm.add(forearm);

    const forearmGeo = trackGeo(new THREE.CylinderGeometry(0.052, 0.036, 0.26, 10));
    const forearmMesh = new THREE.Mesh(forearmGeo, skinMat);
    forearmMesh.position.y = -0.125;
    forearmMesh.castShadow = true;
    forearm.add(forearmMesh);

    const elbowCap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.05, 8, 6)), skinMat);
    forearm.add(elbowCap);

    // Gold wristwatch (left) / gold bracelet (right)
    const wristGeo = trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.028, 10));
    const wristAccessory = new THREE.Mesh(wristGeo, goldMat);
    wristAccessory.position.y = -0.235;
    forearm.add(wristAccessory);

    // Sculpted palm & thumb
    const handGeo = trackGeo(new THREE.CapsuleGeometry(0.036, 0.048, 4, 8));
    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.scale.set(0.75, 1.0, 1.05);
    hand.position.set(0, -0.295, 0.008);
    hand.castShadow = true;
    forearm.add(hand);

    chest.add(arm);
    return { arm, forearm };
  };

  const leftArmRig = createArm(-1);
  const rightArmRig = createArm(1);

  // --- Articulated Sculpted Legs (natural adult thigh, knee, calf, contoured shoe) ---
  const createLeg = (side: -1 | 1): { leg: THREE.Group; shin: THREE.Group } => {
    const leg = new THREE.Group();
    leg.name = side === -1 ? 'left_leg' : 'right_leg';
    leg.position.set(side * 0.112, 0.86, 0);

    // Natural tapered trouser thigh
    const thighGeo = trackGeo(new THREE.CylinderGeometry(0.095, 0.072, 0.42, 10));
    const thigh = new THREE.Mesh(thighGeo, blackPantsMat);
    thigh.position.y = -0.2;
    thigh.castShadow = true;
    thigh.receiveShadow = true;
    leg.add(thigh);

    // Knee pivot & calf
    const shin = new THREE.Group();
    shin.position.set(0, -0.415, 0);
    leg.add(shin);

    const kneeCap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.07, 8, 6)), blackPantsMat);
    shin.add(kneeCap);

    const calfGeo = trackGeo(new THREE.CylinderGeometry(0.07, 0.052, 0.36, 10));
    const calf = new THREE.Mesh(calfGeo, blackPantsMat);
    calf.position.y = -0.18;
    calf.castShadow = true;
    shin.add(calf);

    // Contoured sneaker/dress shoe flush at y = 0 (0.86 - 0.415 - 0.445 = 0.00)
    const shoeGroup = new THREE.Group();
    shoeGroup.position.set(0, -0.39, 0.032);
    shin.add(shoeGroup);

    const heelMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.11, 0.075, 0.16)),
      shoeUpperMat,
    );
    heelMesh.position.set(0, -0.002, -0.01);
    heelMesh.castShadow = true;
    shoeGroup.add(heelMesh);

    const toeBox = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.052, 0.08, 4, 8)),
      shoeUpperMat,
    );
    toeBox.rotation.x = Math.PI / 2;
    toeBox.scale.set(1.02, 1.0, 0.68);
    toeBox.position.set(0, -0.01, 0.075);
    toeBox.castShadow = true;
    shoeGroup.add(toeBox);

    const soleMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.118, 0.028, 0.255)),
      shoeSoleMat,
    );
    soleMesh.position.set(0, -0.041, 0.028);
    shoeGroup.add(soleMesh);

    bodyPivot.add(leg);
    return { leg, shin };
  };

  const leftLegRig = createLeg(-1);
  const rightLegRig = createLeg(1);

  return {
    root,
    bodyPivot,
    pelvis,
    chest,
    head,
    chainGroup,
    leftArm: leftArmRig.arm,
    rightArm: rightArmRig.arm,
    leftForearm: leftArmRig.forearm,
    rightForearm: rightArmRig.forearm,
    leftLeg: leftLegRig.leg,
    rightLeg: rightLegRig.leg,
    leftShin: leftLegRig.shin,
    rightShin: rightLegRig.shin,
    contactShadow,
    applyOutfit: (palette: OutfitPalette) => {
      blackShirtMat.color.setHex(palette.shirtHex);
      shirtTrimMat.color.setHex(palette.trimHex);
      blackPantsMat.color.setHex(palette.pantsHex);
      beltMat.color.setHex(palette.beltHex);
      goldMat.color.setHex(palette.goldHex);
      shoeUpperMat.color.setHex(palette.shoeHex);
      shoeSoleMat.color.setHex(palette.soleHex);
      sunglassesLensMat.color.setHex(palette.glassesHex);
    },
    dispose: () => {
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
    },
  };
}
