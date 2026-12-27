import * as THREE from 'three';

export interface PoliceTextureBundle {
  contactShadow: THREE.Texture;
  khakiUniform?: THREE.Texture;
  pantsFabric?: THREE.Texture;
  humanFace?: THREE.Texture;
  policeDecal?: THREE.Texture;
}

export interface PoliceOfficerRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  chest: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftForearm: THREE.Group;
  rightForearm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftShin: THREE.Group;
  rightShin: THREE.Group;
  dispose: () => void;
}

export interface PoliceCruiserRig {
  root: THREE.Group;
  wheels: THREE.Object3D[];
  redBarMat: THREE.MeshStandardMaterial;
  blueBarMat: THREE.MeshStandardMaterial;
  headlightMat: THREE.MeshStandardMaterial;
  brakeMat: THREE.MeshStandardMaterial;
  dispose: () => void;
}

/**
 * Upgraded sculpted low-poly fictional Indian-inspired police officer (~1.78 m tall).
 *
 * NOTE: Full photorealistic skeletal/mocap GLB human models are unavailable offline;
 * this clearly identified temporary procedural model uses natural adult human
 * proportions, articulated elbows/knees, khaki uniform fabric texture, shoulder
 * epaulets, brass Sam Browne belt, peaked inspector cap, and baked facial features.
 */
export function buildPoliceOfficerRig(
  contactShadowOrBundle: THREE.Texture | PoliceTextureBundle,
): PoliceOfficerRig {
  const bundle: PoliceTextureBundle =
    'isTexture' in contactShadowOrBundle
      ? { contactShadow: contactShadowOrBundle }
      : contactShadowOrBundle;

  const root = new THREE.Group();
  root.name = 'police_officer_sculpted_rig';
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const g = <T extends THREE.BufferGeometry>(geo: T): T => {
    geos.push(geo);
    return geo;
  };
  const m = <T extends THREE.Material>(mat: T): T => {
    mats.push(mat);
    return mat;
  };

  const skinMat = m(new THREE.MeshStandardMaterial({ color: 0xbf8358, roughness: 0.64 }));
  const faceMat = m(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: bundle.humanFace ?? null,
      roughness: 0.6,
    }),
  );
  if (!bundle.humanFace) faceMat.color.setHex(0xbf8358);

  const khakiMat = m(
    new THREE.MeshStandardMaterial({
      color: bundle.khakiUniform ? 0xffffff : 0xb49762,
      map: bundle.khakiUniform ?? null,
      roughness: 0.84,
      metalness: 0.04,
    }),
  );
  const khakiPantsMat = m(
    new THREE.MeshStandardMaterial({
      color: 0x8f7648,
      map: bundle.pantsFabric ?? null,
      roughness: 0.88,
      metalness: 0.02,
    }),
  );
  const capNavyMat = m(new THREE.MeshStandardMaterial({ color: 0x18263b, roughness: 0.58 }));
  const capRedBandMat = m(new THREE.MeshStandardMaterial({ color: 0x9e1f22, roughness: 0.62 }));
  const badgeGoldMat = m(
    new THREE.MeshStandardMaterial({ color: 0xe6b63b, roughness: 0.22, metalness: 0.9 }),
  );
  const leatherMat = m(new THREE.MeshStandardMaterial({ color: 0x2c1f16, roughness: 0.48 }));
  const bootMat = m(new THREE.MeshStandardMaterial({ color: 0x141619, roughness: 0.34, metalness: 0.14 }));
  const hairMat = m(new THREE.MeshStandardMaterial({ color: 0x1a1513, roughness: 0.82 }));
  const shadowMat = m(
    new THREE.MeshBasicMaterial({
      map: bundle.contactShadow,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    }),
  );

  const shadow = new THREE.Mesh(g(new THREE.PlaneGeometry(1.16, 1.16)), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.022;
  root.add(shadow);

  // --- Sculpted Pelvis & Leather Belt ---
  const hipGeo = g(new THREE.CylinderGeometry(0.165, 0.18, 0.17, 12));
  hipGeo.scale(1.06, 1, 0.68);
  const pelvisMesh = new THREE.Mesh(hipGeo, khakiPantsMat);
  pelvisMesh.position.y = 0.88;
  pelvisMesh.castShadow = true;
  bodyGroup.add(pelvisMesh);

  const beltGeo = g(new THREE.CylinderGeometry(0.175, 0.18, 0.06, 12));
  beltGeo.scale(1.06, 1, 0.7);
  const belt = new THREE.Mesh(beltGeo, leatherMat);
  belt.position.y = 0.96;
  bodyGroup.add(belt);

  const buckle = new THREE.Mesh(g(new THREE.BoxGeometry(0.072, 0.062, 0.026)), badgeGoldMat);
  buckle.position.set(0, 0.96, 0.125);
  bodyGroup.add(buckle);

  const pouch = new THREE.Mesh(g(new THREE.BoxGeometry(0.07, 0.09, 0.055)), leatherMat);
  pouch.position.set(0.185, 0.93, 0.03);
  bodyGroup.add(pouch);

  // --- Torso / Chest with Khaki Uniform ---
  const chest = new THREE.Group();
  chest.position.y = 0.98;
  bodyGroup.add(chest);

  const torsoProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.162, 0.01),
    new THREE.Vector2(0.175, 0.12),
    new THREE.Vector2(0.205, 0.28),
    new THREE.Vector2(0.228, 0.42),
    new THREE.Vector2(0.195, 0.49),
    new THREE.Vector2(0.08, 0.515),
    new THREE.Vector2(0.0, 0.515),
  ];
  const torsoGeo = g(new THREE.LatheGeometry(torsoProfile, 12));
  torsoGeo.scale(1.06, 1, 0.66);
  const torso = new THREE.Mesh(torsoGeo, khakiMat);
  torso.castShadow = true;
  chest.add(torso);

  // Sam Browne diagonal leather strap across chest (classic Indian inspector uniform silhouette)
  const crossStrap = new THREE.Mesh(g(new THREE.BoxGeometry(0.04, 0.56, 0.022)), leatherMat);
  crossStrap.position.set(0.01, 0.24, 0.145);
  crossStrap.rotation.z = -0.56;
  chest.add(crossStrap);

  // Navy shoulder epaulets with brass star pips
  const epGeo = g(new THREE.BoxGeometry(0.12, 0.025, 0.072));
  const pipGeo = g(new THREE.CylinderGeometry(0.014, 0.014, 0.014, 6));
  [-1, 1].forEach((side) => {
    const ep = new THREE.Mesh(epGeo, capNavyMat);
    ep.position.set(side * 0.18, 0.49, 0);
    ep.rotation.z = -side * 0.18;
    chest.add(ep);
    const pip1 = new THREE.Mesh(pipGeo, badgeGoldMat);
    pip1.position.set(side * 0.155, 0.506, 0);
    const pip2 = new THREE.Mesh(pipGeo, badgeGoldMat);
    pip2.position.set(side * 0.2, 0.498, 0);
    chest.add(pip1, pip2);
  });

  // Brass chest badge & name bar
  const chestBadge = new THREE.Mesh(g(new THREE.CylinderGeometry(0.028, 0.022, 0.015, 6)), badgeGoldMat);
  chestBadge.rotation.x = Math.PI / 2;
  chestBadge.position.set(-0.095, 0.34, 0.145);
  chest.add(chestBadge);

  const nameBar = new THREE.Mesh(g(new THREE.BoxGeometry(0.095, 0.026, 0.014)), leatherMat);
  nameBar.position.set(0.095, 0.365, 0.142);
  chest.add(nameBar);

  // Shirt collar
  const collar = new THREE.Mesh(g(new THREE.CylinderGeometry(0.088, 0.1, 0.055, 10)), khakiMat);
  collar.position.y = 0.51;
  chest.add(collar);

  // Shoulders
  const shGeo = g(new THREE.SphereGeometry(0.092, 9, 8));
  const shL = new THREE.Mesh(shGeo, khakiMat);
  shL.position.set(-0.23, 0.44, 0);
  const shR = new THREE.Mesh(shGeo, khakiMat);
  shR.position.set(0.23, 0.44, 0);
  chest.add(shL, shR);

  // --- Sculpted Head + Baked Face + Handlebar Mustache + Peaked Inspector Cap ---
  const neck = new THREE.Mesh(g(new THREE.CylinderGeometry(0.055, 0.066, 0.115, 10)), skinMat);
  neck.position.y = 0.56;
  chest.add(neck);

  const head = new THREE.Group();
  head.position.set(0, 0.7, 0.015);
  chest.add(head);

  const skullGeo = g(new THREE.SphereGeometry(0.114, 14, 12));
  skullGeo.scale(0.89, 1.1, 0.96);
  const skull = new THREE.Mesh(skullGeo, faceMat);
  skull.rotation.y = -Math.PI / 2;
  skull.castShadow = true;
  head.add(skull);

  const nose = new THREE.Mesh(g(new THREE.CapsuleGeometry(0.014, 0.032, 4, 5)), skinMat);
  nose.position.set(0, -0.008, 0.112);
  nose.rotation.x = -0.22;
  head.add(nose);

  const earGeo = g(new THREE.SphereGeometry(0.025, 6, 5));
  const lEar = new THREE.Mesh(earGeo, skinMat);
  lEar.scale.set(0.45, 1.1, 0.7);
  lEar.position.set(-0.1, 0, -0.005);
  const rEar = new THREE.Mesh(earGeo, skinMat);
  rEar.scale.set(0.45, 1.1, 0.7);
  rEar.position.set(0.1, 0, -0.005);
  head.add(lEar, rEar);

  // Classic proud officer mustache
  const stacheGeo = g(new THREE.CapsuleGeometry(0.015, 0.072, 4, 6));
  stacheGeo.rotateZ(Math.PI / 2);
  const stache = new THREE.Mesh(stacheGeo, hairMat);
  stache.position.set(0, -0.048, 0.104);
  stache.scale.set(1, 0.85, 0.78);
  head.add(stache);

  // Peaked khaki/navy Indian-inspired officer cap
  const capCrown = new THREE.Mesh(g(new THREE.CylinderGeometry(0.132, 0.112, 0.085, 12)), khakiMat);
  capCrown.position.set(0, 0.125, -0.006);
  capCrown.rotation.x = -0.08;
  capCrown.castShadow = true;
  const capBand = new THREE.Mesh(g(new THREE.CylinderGeometry(0.112, 0.11, 0.032, 12)), capRedBandMat);
  capBand.position.set(0, 0.086, 0.0);
  const capBrim = new THREE.Mesh(g(new THREE.CylinderGeometry(0.115, 0.125, 0.016, 12, 1, false, -Math.PI * 0.45, Math.PI * 0.9)), bootMat);
  capBrim.position.set(0, 0.076, 0.068);
  capBrim.rotation.x = 0.22;
  const capBadge = new THREE.Mesh(g(new THREE.CylinderGeometry(0.022, 0.016, 0.014, 6)), badgeGoldMat);
  capBadge.rotation.x = Math.PI / 2;
  capBadge.position.set(0, 0.122, 0.118);
  head.add(capCrown, capBand, capBrim, capBadge);

  // --- Articulated Arms with Elbows ---
  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.245, 0.43, 0);

    const sleeve = new THREE.Mesh(g(new THREE.CylinderGeometry(0.072, 0.062, 0.18, 9)), khakiMat);
    sleeve.position.y = -0.08;
    sleeve.castShadow = true;
    arm.add(sleeve);

    const bicep = new THREE.Mesh(g(new THREE.CapsuleGeometry(0.052, 0.14, 5, 8)), skinMat);
    bicep.position.y = -0.18;
    arm.add(bicep);

    const forearm = new THREE.Group();
    forearm.position.set(0, -0.275, 0);
    arm.add(forearm);

    const fMesh = new THREE.Mesh(g(new THREE.CylinderGeometry(0.048, 0.036, 0.24, 9)), skinMat);
    fMesh.position.y = -0.115;
    fMesh.castShadow = true;
    forearm.add(fMesh);

    const hand = new THREE.Mesh(g(new THREE.CapsuleGeometry(0.034, 0.042, 4, 6)), skinMat);
    hand.position.set(0, -0.27, 0.008);
    forearm.add(hand);

    chest.add(arm);
    return { arm, forearm };
  };

  const leftArmRig = makeArm(-1);
  const rightArmRig = makeArm(1);

  // --- Articulated Legs with Knees & Polished Boots ---
  const makeLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.108, 0.84, 0);

    const thigh = new THREE.Mesh(g(new THREE.CylinderGeometry(0.088, 0.068, 0.4, 9)), khakiPantsMat);
    thigh.position.y = -0.195;
    thigh.castShadow = true;
    leg.add(thigh);

    const shin = new THREE.Group();
    shin.position.set(0, -0.405, 0);
    leg.add(shin);

    const knee = new THREE.Mesh(g(new THREE.SphereGeometry(0.066, 7, 6)), khakiPantsMat);
    shin.add(knee);

    const calf = new THREE.Mesh(g(new THREE.CylinderGeometry(0.066, 0.052, 0.35, 9)), khakiPantsMat);
    calf.position.y = -0.175;
    calf.castShadow = true;
    shin.add(calf);

    const boot = new THREE.Mesh(g(new THREE.BoxGeometry(0.105, 0.09, 0.21)), bootMat);
    boot.position.set(0, -0.39, 0.045);
    boot.castShadow = true;
    shin.add(boot);

    bodyGroup.add(leg);
    return { leg, shin };
  };

  const leftLegRig = makeLeg(-1);
  const rightLegRig = makeLeg(1);

  return {
    root,
    bodyGroup,
    chest,
    head,
    leftArm: leftArmRig.arm,
    rightArm: rightArmRig.arm,
    leftForearm: leftArmRig.forearm,
    rightForearm: rightArmRig.forearm,
    leftLeg: leftLegRig.leg,
    rightLeg: rightLegRig.leg,
    leftShin: leftLegRig.shin,
    rightShin: rightLegRig.shin,
    dispose: () => {
      geos.forEach((geo) => geo.dispose());
      mats.forEach((mat) => mat.dispose());
    },
  };
}

/**
 * Upgraded fictional Indian-inspired Police Patrol SUV ("NAGAR PATROL")
 * featuring clearcoat reflective paint, sculpted hood/roof rails, front bull-bar,
 * door shield decals, spoked alloy rims, and dual-chamber Red/Blue LED lightbar.
 */
export function buildPoliceCruiserModel(
  contactShadowOrBundle: THREE.Texture | PoliceTextureBundle,
): PoliceCruiserRig {
  const bundle: PoliceTextureBundle =
    'isTexture' in contactShadowOrBundle
      ? { contactShadow: contactShadowOrBundle }
      : contactShadowOrBundle;

  const root = new THREE.Group();
  root.name = 'police_patrol_suv';
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const g = <T extends THREE.BufferGeometry>(geo: T): T => {
    geos.push(geo);
    return geo;
  };
  const m = <T extends THREE.Material>(mat: T): T => {
    mats.push(mat);
    return mat;
  };

  const whiteMat = m(
    new THREE.MeshPhysicalMaterial({
      color: 0xf1f4f8,
      roughness: 0.24,
      metalness: 0.25,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14,
    }),
  );
  const navyMat = m(
    new THREE.MeshPhysicalMaterial({
      color: 0x132742,
      roughness: 0.26,
      metalness: 0.45,
      clearcoat: 0.8,
      clearcoatRoughness: 0.16,
    }),
  );
  const goldMat = m(new THREE.MeshStandardMaterial({ color: 0xe6b43a, roughness: 0.24, metalness: 0.82 }));
  const glassMat = m(
    new THREE.MeshPhysicalMaterial({
      color: 0x142230,
      roughness: 0.08,
      metalness: 0.82,
      clearcoat: 1.0,
    }),
  );
  const chromeMat = m(new THREE.MeshStandardMaterial({ color: 0xd9dfe6, roughness: 0.16, metalness: 0.94 }));
  const trimMat = m(new THREE.MeshStandardMaterial({ color: 0x181b20, roughness: 0.72, metalness: 0.15 }));
  const tireMat = m(new THREE.MeshStandardMaterial({ color: 0x15181c, roughness: 0.88 }));

  const decalMat = bundle.policeDecal
    ? m(
        new THREE.MeshStandardMaterial({
          map: bundle.policeDecal,
          transparent: true,
          roughness: 0.34,
          metalness: 0.18,
          polygonOffset: true,
          polygonOffsetFactor: -1,
        }),
      )
    : null;

  const shadowMat = m(
    new THREE.MeshBasicMaterial({
      map: bundle.contactShadow,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    }),
  );

  const redBarMat = m(
    new THREE.MeshStandardMaterial({
      color: 0xff3b3b,
      emissive: 0xff1e1e,
      emissiveIntensity: 0.3,
      roughness: 0.18,
    }),
  );
  const blueBarMat = m(
    new THREE.MeshStandardMaterial({
      color: 0x3b8eff,
      emissive: 0x1d72ff,
      emissiveIntensity: 0.3,
      roughness: 0.18,
    }),
  );
  const headlightMat = m(
    new THREE.MeshStandardMaterial({
      color: 0xfff6dc,
      emissive: 0xffe49e,
      emissiveIntensity: 0.55,
      roughness: 0.18,
    }),
  );
  const brakeMat = m(
    new THREE.MeshStandardMaterial({
      color: 0x7a1616,
      emissive: 0xff2828,
      emissiveIntensity: 0.25,
      roughness: 0.24,
    }),
  );

  const shadow = new THREE.Mesh(g(new THREE.PlaneGeometry(2.78, 5.1)), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  // Lower rocker skirts & wheel flare cladding
  const underTrim = new THREE.Mesh(g(new THREE.BoxGeometry(2.04, 0.22, 4.46)), trimMat);
  underTrim.position.y = 0.42;
  root.add(underTrim);

  // Primary lower navy SUV body
  const lower = new THREE.Mesh(g(new THREE.BoxGeometry(1.96, 0.44, 4.38)), navyMat);
  lower.position.y = 0.66;
  lower.castShadow = true;
  lower.receiveShadow = true;
  root.add(lower);

  // Crisp gold accent pinstripe
  const stripe = new THREE.Mesh(g(new THREE.BoxGeometry(1.98, 0.09, 4.4)), goldMat);
  stripe.position.y = 0.89;
  root.add(stripe);

  // Upper white body beltline & hood
  const upper = new THREE.Mesh(g(new THREE.BoxGeometry(1.9, 0.26, 4.24)), whiteMat);
  upper.position.y = 1.04;
  upper.castShadow = true;
  root.add(upper);

  const hood = new THREE.Mesh(g(new THREE.BoxGeometry(1.78, 0.1, 1.32)), whiteMat);
  hood.position.set(0, 1.18, 1.36);
  hood.rotation.x = 0.08;
  root.add(hood);

  // Side "NAGAR PATROL" decals
  if (decalMat) {
    const decalGeo = g(new THREE.PlaneGeometry(1.95, 0.56));
    const leftDecal = new THREE.Mesh(decalGeo, decalMat);
    leftDecal.position.set(-0.985, 0.72, -0.05);
    leftDecal.rotation.y = -Math.PI / 2;
    const rightDecal = new THREE.Mesh(decalGeo, decalMat);
    rightDecal.position.set(0.985, 0.72, -0.05);
    rightDecal.rotation.y = Math.PI / 2;
    root.add(leftDecal, rightDecal);
  }

  // Tall Patrol SUV cabin greenhouse + white roof + rack rails
  const cabin = new THREE.Mesh(g(new THREE.BoxGeometry(1.72, 0.62, 2.55)), glassMat);
  cabin.position.set(0, 1.44, -0.32);
  cabin.castShadow = true;
  root.add(cabin);

  const roof = new THREE.Mesh(g(new THREE.BoxGeometry(1.7, 0.11, 2.38)), whiteMat);
  roof.position.set(0, 1.79, -0.32);
  roof.castShadow = true;
  root.add(roof);

  const railGeo = g(new THREE.BoxGeometry(0.06, 0.06, 1.9));
  const railL = new THREE.Mesh(railGeo, chromeMat);
  railL.position.set(-0.72, 1.87, -0.45);
  const railR = new THREE.Mesh(railGeo, chromeMat);
  railR.position.set(0.72, 1.87, -0.45);
  root.add(railL, railR);

  // Dual-chamber Red | White | Blue LED patrol lightbar
  const barBase = new THREE.Mesh(g(new THREE.BoxGeometry(1.32, 0.09, 0.34)), trimMat);
  barBase.position.set(0, 1.88, 0.24);
  const redDome = new THREE.Mesh(g(new THREE.BoxGeometry(0.48, 0.16, 0.26)), redBarMat);
  redDome.position.set(-0.4, 1.96, 0.24);
  const midDome = new THREE.Mesh(g(new THREE.BoxGeometry(0.24, 0.16, 0.26)), chromeMat);
  midDome.position.set(0, 1.96, 0.24);
  const blueDome = new THREE.Mesh(g(new THREE.BoxGeometry(0.48, 0.16, 0.26)), blueBarMat);
  blueDome.position.set(0.4, 1.96, 0.24);
  root.add(barBase, redDome, midDome, blueDome);

  // Front chrome bull-bar guard + slatted grille + headlights + fog lamps
  const bullBar = new THREE.Mesh(g(new THREE.BoxGeometry(1.18, 0.32, 0.14)), chromeMat);
  bullBar.position.set(0, 0.62, 2.28);
  const grille = new THREE.Mesh(g(new THREE.BoxGeometry(1.06, 0.26, 0.08)), trimMat);
  grille.position.set(0, 0.86, 2.21);
  root.add(bullBar, grille);

  const mirrorGeo = g(new THREE.BoxGeometry(0.24, 0.14, 0.14));
  const mL = new THREE.Mesh(mirrorGeo, navyMat);
  mL.position.set(-1.02, 1.24, 0.62);
  const mR = new THREE.Mesh(mirrorGeo, navyMat);
  mR.position.set(1.02, 1.24, 0.62);
  root.add(mL, mR);

  // Rear spare wheel mounted on SUV tailgate
  const spareTire = new THREE.Mesh(g(new THREE.CylinderGeometry(0.36, 0.36, 0.22, 12)), tireMat);
  spareTire.rotation.x = Math.PI / 2;
  spareTire.position.set(0, 1.0, -2.26);
  const spareHub = new THREE.Mesh(g(new THREE.CylinderGeometry(0.22, 0.22, 0.24, 10)), whiteMat);
  spareHub.rotation.x = Math.PI / 2;
  spareHub.position.set(0, 1.0, -2.26);
  root.add(spareTire, spareHub);

  // Headlights (+Z front) & brake lights (-Z rear)
  const lightGeo = g(new THREE.BoxGeometry(0.36, 0.16, 0.08));
  const hL = new THREE.Mesh(lightGeo, headlightMat);
  hL.position.set(-0.68, 0.9, 2.21);
  const hR = new THREE.Mesh(lightGeo, headlightMat);
  hR.position.set(0.68, 0.9, 2.21);
  const bL = new THREE.Mesh(lightGeo, brakeMat);
  bL.position.set(-0.68, 0.88, -2.21);
  const bR = new THREE.Mesh(lightGeo, brakeMat);
  bR.position.set(0.68, 0.88, -2.21);
  root.add(hL, hR, bL, bR);

  // Spoked SUV alloy wheels
  const wheelGeo = g(new THREE.CylinderGeometry(0.4, 0.4, 0.3, 14));
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = g(new THREE.CylinderGeometry(0.23, 0.23, 0.32, 10));
  rimGeo.rotateZ(Math.PI / 2);
  const spokeGeo = g(new THREE.BoxGeometry(0.33, 0.36, 0.07));
  const wheels: THREE.Object3D[] = [];
  const wheelCoords: Array<[number, number]> = [
    [-0.98, 1.32],
    [0.98, 1.32],
    [-0.98, -1.32],
    [0.98, -1.32],
  ];
  wheelCoords.forEach(([wx, wz]) => {
    const spin = new THREE.Group();
    spin.position.set(wx, 0.4, wz);
    const tire = new THREE.Mesh(wheelGeo, tireMat);
    tire.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, chromeMat);
    const spoke = new THREE.Mesh(spokeGeo, trimMat);
    spin.add(tire, rim, spoke);
    root.add(spin);
    wheels.push(spin);
  });

  return {
    root,
    wheels,
    redBarMat,
    blueBarMat,
    headlightMat,
    brakeMat,
    dispose: () => {
      geos.forEach((geo) => geo.dispose());
      mats.forEach((mat) => mat.dispose());
    },
  };
}
