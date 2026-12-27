import * as THREE from 'three';

export interface SheruCharacterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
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
  dispose: () => void;
}

/**
 * Stylized, muscular 3D cartoon rig for Sheru Bhai.
 * Outfit: Fitted black shirt, black trousers, layered gleaming gold chains,
 * glossy black sunglasses, black sneakers/shoes, bold mustache.
 * Pivot: Bottom-center at y = 0 so feet sit flush on ground/sidewalk.
 * Geometry budget: Optimized low-poly primitives (~28 meshes total) for smooth Android FPS.
 */
export function buildSheruCharacterRig(contactShadowTexture: THREE.Texture): SheruCharacterRig {
  const root = new THREE.Group();
  root.name = 'sheru_bhai_rig';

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

  // Calibrated PBR materials: subtle charcoal tone separation so black-on-black outfit reads clearly in sunlight
  const skinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc98a5b,
      roughness: 0.64,
      metalness: 0.0,
    }),
  );

  const blackShirtMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1b1e23,
      roughness: 0.72,
      metalness: 0.08,
    }),
  );

  const shirtTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2a2f36,
      roughness: 0.62,
      metalness: 0.14,
    }),
  );

  const blackPantsMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x16181c,
      roughness: 0.88,
      metalness: 0.02,
    }),
  );

  const beltMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x121214,
      roughness: 0.36,
      metalness: 0.25,
    }),
  );

  const goldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe6b446,
      roughness: 0.18,
      metalness: 0.94,
    }),
  );

  const sunglassesFrameMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0d0f12,
      roughness: 0.12,
      metalness: 0.82,
    }),
  );

  const hairMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x181513,
      roughness: 0.84,
      metalness: 0.05,
    }),
  );

  const shoeUpperMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x121417,
      roughness: 0.38,
      metalness: 0.18,
    }),
  );

  const shoeSoleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2a2d33,
      roughness: 0.78,
      metalness: 0.05,
    }),
  );

  // Soft radial contact shadow flush on the ground
  const contactShadow = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(1.38, 1.38)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: contactShadowTexture,
        transparent: true,
        depthWrite: false,
        opacity: 0.68,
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

  // --- Pelvis / Hips & Belt ---
  const pelvis = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.5, 0.22, 0.3)), blackPantsMat);
  pelvis.position.y = 0.92;
  pelvis.castShadow = true;
  bodyPivot.add(pelvis);

  const belt = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.53, 0.07, 0.32)), beltMat);
  belt.position.y = 1.01;
  bodyPivot.add(belt);

  const buckle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.085, 0.045)), goldMat);
  buckle.position.set(0, 1.01, 0.16);
  bodyPivot.add(buckle);

  // --- Muscular V-Taper Chest & Torso ---
  const chest = new THREE.Group();
  chest.name = 'chest';
  chest.position.y = 1.03;
  bodyPivot.add(chest);

  // Tapered abdomen / waist
  const waist = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.27, 0.23, 0.24, 8)), blackShirtMat);
  waist.scale.set(1.06, 1, 0.68);
  waist.position.y = 0.11;
  waist.castShadow = true;
  chest.add(waist);

  // Broad muscular upper torso (classic cartoon hero V-taper)
  const upperTorso = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 0.42, 0.36)), blackShirtMat);
  upperTorso.position.y = 0.38;
  upperTorso.castShadow = true;
  chest.add(upperTorso);

  // Sculpted chest pec pads for stylized strong silhouette
  const pecGeo = trackGeo(new THREE.BoxGeometry(0.26, 0.21, 0.12));
  const leftPec = new THREE.Mesh(pecGeo, blackShirtMat);
  leftPec.position.set(-0.145, 0.41, 0.165);
  leftPec.rotation.y = 0.14;
  chest.add(leftPec);

  const rightPec = new THREE.Mesh(pecGeo, blackShirtMat);
  rightPec.position.set(0.145, 0.41, 0.165);
  rightPec.rotation.y = -0.14;
  chest.add(rightPec);

  // Broad deltoid shoulders capping the torso
  const shoulderGeo = trackGeo(new THREE.SphereGeometry(0.165, 10, 8));
  const leftShoulderCap = new THREE.Mesh(shoulderGeo, blackShirtMat);
  leftShoulderCap.position.set(-0.37, 0.49, 0);
  leftShoulderCap.scale.set(1.05, 0.9, 1.0);
  leftShoulderCap.castShadow = true;
  chest.add(leftShoulderCap);

  const rightShoulderCap = new THREE.Mesh(shoulderGeo, blackShirtMat);
  rightShoulderCap.position.set(0.37, 0.49, 0);
  rightShoulderCap.scale.set(1.05, 0.9, 1.0);
  rightShoulderCap.castShadow = true;
  chest.add(rightShoulderCap);

  // Subtle unbuttoned V-neck collar showing strong chest skin
  const vNeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.13, 0.18, 0.05)), skinMat);
  vNeck.position.set(0, 0.49, 0.195);
  chest.add(vNeck);

  const collarLeft = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.14, 0.09)), shirtTrimMat);
  collarLeft.position.set(-0.105, 0.56, 0.13);
  collarLeft.rotation.z = -0.4;
  chest.add(collarLeft);

  const collarRight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.14, 0.09)), shirtTrimMat);
  collarRight.position.set(0.105, 0.56, 0.13);
  collarRight.rotation.z = 0.4;
  chest.add(collarRight);

  const backCollar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.09, 0.14)), shirtTrimMat);
  backCollar.position.set(0, 0.59, -0.09);
  chest.add(backCollar);

  // --- Signature Layered Gold Chains & Medallion ---
  const chainGroup = new THREE.Group();
  chainGroup.name = 'gold_chains';
  chainGroup.position.set(0, 0.55, 0.08);
  chest.add(chainGroup);

  const chainOuter = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.145, 0.022, 7, 18)), goldMat);
  chainOuter.position.set(0, -0.04, 0.1);
  chainOuter.rotation.x = 0.52;
  chainOuter.scale.set(1.05, 1.35, 1);
  chainGroup.add(chainOuter);

  const chainInner = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.105, 0.017, 7, 16)), goldMat);
  chainInner.position.set(0, -0.01, 0.115);
  chainInner.rotation.x = 0.58;
  chainInner.scale.set(1.02, 1.15, 1);
  chainGroup.add(chainInner);

  const medallion = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.046, 0.046, 0.018, 10)), goldMat);
  medallion.rotation.x = Math.PI / 2;
  medallion.position.set(0, -0.2, 0.165);
  chainGroup.add(medallion);

  // --- Thick Neck & Stylized Strong Cartoon Head ---
  const neck = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.095, 0.115, 0.16, 8)), skinMat);
  neck.position.y = 0.65;
  chest.add(neck);

  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, 0.85, 0.01);
  chest.add(head);

  // Stylized sculpted square-jawed head
  const skull = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.31, 0.34, 0.3)), skinMat);
  skull.castShadow = true;
  head.add(skull);

  const jaw = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.12, 0.25)), skinMat);
  jaw.position.set(0, -0.14, 0.025);
  head.add(jaw);

  // Nose & ears
  const nose = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.055, 0.08, 0.06)), skinMat);
  nose.position.set(0, -0.01, 0.165);
  head.add(nose);

  const earGeo = trackGeo(new THREE.BoxGeometry(0.05, 0.095, 0.06));
  const leftEar = new THREE.Mesh(earGeo, skinMat);
  leftEar.position.set(-0.17, 0.01, -0.01);
  head.add(leftEar);
  const rightEar = new THREE.Mesh(earGeo, skinMat);
  rightEar.position.set(0.17, 0.01, -0.01);
  head.add(rightEar);

  // Stylized voluminous swept-back hair
  const hairTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.335, 0.11, 0.335)), hairMat);
  hairTop.position.set(0, 0.165, -0.01);
  hairTop.castShadow = true;
  head.add(hairTop);

  const hairFrontWave = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.31, 0.085, 0.12)), hairMat);
  hairFrontWave.position.set(0, 0.2, 0.12);
  hairFrontWave.rotation.x = -0.22;
  head.add(hairFrontWave);

  const hairBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.325, 0.24, 0.12)), hairMat);
  hairBack.position.set(0, 0.03, -0.115);
  head.add(hairBack);

  const sideburnGeo = trackGeo(new THREE.BoxGeometry(0.035, 0.14, 0.07));
  const leftBurn = new THREE.Mesh(sideburnGeo, hairMat);
  leftBurn.position.set(-0.155, -0.01, 0.06);
  head.add(leftBurn);
  const rightBurn = new THREE.Mesh(sideburnGeo, hairMat);
  rightBurn.position.set(0.155, -0.01, 0.06);
  head.add(rightBurn);

  // Bold expressive eyebrows & iconic thick mustache
  const browGeo = trackGeo(new THREE.BoxGeometry(0.105, 0.028, 0.03));
  const leftBrow = new THREE.Mesh(browGeo, hairMat);
  leftBrow.position.set(-0.072, 0.088, 0.15);
  leftBrow.rotation.z = -0.12;
  head.add(leftBrow);

  const rightBrow = new THREE.Mesh(browGeo, hairMat);
  rightBrow.position.set(0.072, 0.088, 0.15);
  rightBrow.rotation.z = 0.12;
  head.add(rightBrow);

  const mustacheCenter = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.15, 0.045, 0.04)), hairMat);
  mustacheCenter.position.set(0, -0.082, 0.155);
  head.add(mustacheCenter);

  const mustacheLeft = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.065, 0.032, 0.035)), hairMat);
  mustacheLeft.position.set(-0.082, -0.095, 0.145);
  mustacheLeft.rotation.z = 0.35;
  head.add(mustacheLeft);

  const mustacheRight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.065, 0.032, 0.035)), hairMat);
  mustacheRight.position.set(0.082, -0.095, 0.145);
  mustacheRight.rotation.z = -0.35;
  head.add(mustacheRight);

  // Glossy black aviator sunglasses with subtle gold bridge bar
  const lensGeo = trackGeo(new THREE.BoxGeometry(0.118, 0.078, 0.038));
  const leftLens = new THREE.Mesh(lensGeo, sunglassesFrameMat);
  leftLens.position.set(-0.072, 0.032, 0.16);
  head.add(leftLens);

  const rightLens = new THREE.Mesh(lensGeo, sunglassesFrameMat);
  rightLens.position.set(0.072, 0.032, 0.16);
  head.add(rightLens);

  const glassBridge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.055, 0.018, 0.028)), goldMat);
  glassBridge.position.set(0, 0.052, 0.168);
  head.add(glassBridge);

  const templeGeo = trackGeo(new THREE.BoxGeometry(0.025, 0.024, 0.18));
  const leftTemple = new THREE.Mesh(templeGeo, sunglassesFrameMat);
  leftTemple.position.set(-0.146, 0.045, 0.07);
  head.add(leftTemple);
  const rightTemple = new THREE.Mesh(templeGeo, sunglassesFrameMat);
  rightTemple.position.set(0.146, 0.045, 0.07);
  head.add(rightTemple);

  // --- Articulated Muscular Arms (shoulder -> upper arm -> elbow -> forearm -> fist) ---
  const createArm = (side: -1 | 1): { arm: THREE.Group; forearm: THREE.Group } => {
    const arm = new THREE.Group();
    arm.name = side === -1 ? 'left_arm' : 'right_arm';
    arm.position.set(side * 0.425, 0.47, 0);

    // Tight rolled black short sleeve cuff
    const sleeve = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.125, 0.112, 0.22, 8)), blackShirtMat);
    sleeve.position.y = -0.09;
    sleeve.castShadow = true;
    arm.add(sleeve);

    // Thick muscular bicep
    const bicep = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.105, 0.092, 0.24, 8)), skinMat);
    bicep.position.y = -0.25;
    bicep.castShadow = true;
    arm.add(bicep);

    // Elbow pivot & forearm
    const forearm = new THREE.Group();
    forearm.position.set(0, -0.34, 0);
    arm.add(forearm);

    const forearmMesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.092, 0.072, 0.28, 8)), skinMat);
    forearmMesh.position.y = -0.14;
    forearmMesh.castShadow = true;
    forearm.add(forearmMesh);

    // Gold wristwatch on left wrist / gold bracelet on right wrist
    const wristAccessory = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.078, 0.078, 0.045, 8)), goldMat);
    wristAccessory.position.y = -0.26;
    forearm.add(wristAccessory);

    // Strong hand/fist
    const fist = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.125, 0.12)), skinMat);
    fist.position.set(0, -0.34, 0.01);
    fist.castShadow = true;
    forearm.add(fist);

    chest.add(arm);
    return { arm, forearm };
  };

  const leftArmRig = createArm(-1);
  const rightArmRig = createArm(1);

  // --- Articulated Athletic Legs (hip -> thigh -> knee -> shin -> black sneaker) ---
  const createLeg = (side: -1 | 1): { leg: THREE.Group; shin: THREE.Group } => {
    const leg = new THREE.Group();
    leg.name = side === -1 ? 'left_leg' : 'right_leg';
    leg.position.set(side * 0.15, 0.87, 0);

    // Muscular black-trouser thigh
    const thigh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.225, 0.44, 0.235)), blackPantsMat);
    thigh.position.y = -0.21;
    thigh.castShadow = true;
    leg.add(thigh);

    // Knee pivot & shin
    const shin = new THREE.Group();
    shin.position.set(0, -0.43, 0);
    leg.add(shin);

    const calf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.19, 0.34, 0.2)), blackPantsMat);
    calf.position.y = -0.17;
    calf.castShadow = true;
    shin.add(calf);

    // Bold black sneaker/shoe (sits flush at root y = 0 when straight)
    const shoeUpper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.205, 0.11, 0.31)), shoeUpperMat);
    shoeUpper.position.set(0, -0.365, 0.055);
    shoeUpper.castShadow = true;
    shin.add(shoeUpper);

    const shoeSole = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.215, 0.045, 0.325)), shoeSoleMat);
    shoeSole.position.set(0, -0.422, 0.055);
    shin.add(shoeSole);

    // Subtle ankle accent
    const shoeTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.21, 0.025, 0.09)), goldMat);
    shoeTrim.position.set(0, -0.39, -0.055);
    shin.add(shoeTrim);

    bodyPivot.add(leg);
    return { leg, shin };
  };

  const leftLegRig = createLeg(-1);
  const rightLegRig = createLeg(1);

  return {
    root,
    bodyPivot,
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
    dispose: () => {
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
    },
  };
}
