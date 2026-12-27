import * as THREE from 'three';

export interface PoliceOfficerRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  dispose: () => void;
}

export interface PoliceCruiserRig {
  root: THREE.Group;
  wheels: THREE.Mesh[];
  redBarMat: THREE.MeshStandardMaterial;
  blueBarMat: THREE.MeshStandardMaterial;
  headlightMat: THREE.MeshStandardMaterial;
  brakeMat: THREE.MeshStandardMaterial;
  dispose: () => void;
}

/**
 * Lightweight stylized cartoon police officer NPC (khaki uniform, peaked cap, badge).
 * Pivot sits at ground center (y = 0).
 */
export function buildPoliceOfficerRig(contactShadowTex: THREE.Texture): PoliceOfficerRig {
  const root = new THREE.Group();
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

  const skinMat = m(new THREE.MeshStandardMaterial({ color: 0xc48b63, roughness: 0.78 }));
  const khakiMat = m(new THREE.MeshStandardMaterial({ color: 0xb09662, roughness: 0.85 }));
  const darkPantsMat = m(new THREE.MeshStandardMaterial({ color: 0x7e6a42, roughness: 0.88 }));
  const capNavyMat = m(new THREE.MeshStandardMaterial({ color: 0x1e2c42, roughness: 0.7 }));
  const badgeGoldMat = m(
    new THREE.MeshStandardMaterial({ color: 0xe6b63b, roughness: 0.25, metalness: 0.85 }),
  );
  const beltMat = m(new THREE.MeshStandardMaterial({ color: 0x241d18, roughness: 0.65 }));
  const shadowMat = m(
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    }),
  );

  const shadow = new THREE.Mesh(g(new THREE.PlaneGeometry(1.1, 1.1)), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  root.add(shadow);

  const limbGeo = g(new THREE.BoxGeometry(0.15, 0.58, 0.15));

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.12, 0.64, 0);
  const llMesh = new THREE.Mesh(limbGeo, darkPantsMat);
  llMesh.position.y = -0.29;
  llMesh.castShadow = true;
  leftLeg.add(llMesh);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.12, 0.64, 0);
  const rlMesh = new THREE.Mesh(limbGeo, darkPantsMat);
  rlMesh.position.y = -0.29;
  rlMesh.castShadow = true;
  rightLeg.add(rlMesh);
  bodyGroup.add(leftLeg, rightLeg);

  const torso = new THREE.Mesh(g(new THREE.BoxGeometry(0.46, 0.58, 0.26)), khakiMat);
  torso.position.y = 0.94;
  torso.castShadow = true;
  bodyGroup.add(torso);

  const belt = new THREE.Mesh(g(new THREE.BoxGeometry(0.48, 0.09, 0.28)), beltMat);
  belt.position.y = 0.69;
  bodyGroup.add(belt);

  const buckle = new THREE.Mesh(g(new THREE.BoxGeometry(0.1, 0.09, 0.06)), badgeGoldMat);
  buckle.position.set(0, 0.69, 0.14);
  bodyGroup.add(buckle);

  const chestBadge = new THREE.Mesh(g(new THREE.BoxGeometry(0.08, 0.08, 0.04)), badgeGoldMat);
  chestBadge.position.set(0.12, 1.07, 0.14);
  bodyGroup.add(chestBadge);

  const armGeo = g(new THREE.BoxGeometry(0.13, 0.5, 0.13));
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.31, 1.17, 0);
  const laMesh = new THREE.Mesh(armGeo, khakiMat);
  laMesh.position.y = -0.22;
  leftArm.add(laMesh);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.31, 1.17, 0);
  const raMesh = new THREE.Mesh(armGeo, khakiMat);
  raMesh.position.y = -0.22;
  rightArm.add(raMesh);
  bodyGroup.add(leftArm, rightArm);

  const head = new THREE.Mesh(g(new THREE.SphereGeometry(0.19, 8, 8)), skinMat);
  head.position.y = 1.44;
  head.castShadow = true;
  bodyGroup.add(head);

  // Comic mustache
  const mustache = new THREE.Mesh(g(new THREE.BoxGeometry(0.18, 0.045, 0.06)), beltMat);
  mustache.position.set(0, 1.38, 0.17);
  bodyGroup.add(mustache);

  // Peaked officer cap + brim + badge
  const capTop = new THREE.Mesh(g(new THREE.CylinderGeometry(0.22, 0.19, 0.14, 10)), capNavyMat);
  capTop.position.set(0, 1.61, 0);
  const capBrim = new THREE.Mesh(g(new THREE.BoxGeometry(0.3, 0.035, 0.16)), capNavyMat);
  capBrim.position.set(0, 1.56, 0.16);
  const capBadge = new THREE.Mesh(g(new THREE.BoxGeometry(0.06, 0.06, 0.04)), badgeGoldMat);
  capBadge.position.set(0, 1.62, 0.2);
  bodyGroup.add(capTop, capBrim, capBadge);

  return {
    root,
    bodyGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    dispose: () => {
      geos.forEach((geo) => geo.dispose());
      mats.forEach((mat) => mat.dispose());
    },
  };
}

/**
 * Stylized fictional arcade patrol cruiser (white/navy body, gold stripe, flashing Red/Blue lightbar).
 */
export function buildPoliceCruiserModel(contactShadowTex: THREE.Texture): PoliceCruiserRig {
  const root = new THREE.Group();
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

  const whiteMat = m(new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.36, metalness: 0.28 }));
  const navyMat = m(new THREE.MeshStandardMaterial({ color: 0x1a304d, roughness: 0.42, metalness: 0.35 }));
  const goldMat = m(new THREE.MeshStandardMaterial({ color: 0xe6b43a, roughness: 0.3, metalness: 0.72 }));
  const glassMat = m(new THREE.MeshStandardMaterial({ color: 0x1e2e3d, roughness: 0.14, metalness: 0.68 }));
  const wheelMat = m(new THREE.MeshStandardMaterial({ color: 0x191c20, roughness: 0.9 }));
  const shadowMat = m(
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    }),
  );

  const redBarMat = m(
    new THREE.MeshStandardMaterial({
      color: 0xff3b3b,
      emissive: 0xff1e1e,
      emissiveIntensity: 0.25,
      roughness: 0.2,
    }),
  );
  const blueBarMat = m(
    new THREE.MeshStandardMaterial({
      color: 0x3b8eff,
      emissive: 0x1d72ff,
      emissiveIntensity: 0.25,
      roughness: 0.2,
    }),
  );
  const headlightMat = m(
    new THREE.MeshStandardMaterial({
      color: 0xfff4d4,
      emissive: 0xffe08a,
      emissiveIntensity: 0.4,
      roughness: 0.2,
    }),
  );
  const brakeMat = m(
    new THREE.MeshStandardMaterial({
      color: 0x6b1414,
      emissive: 0xff2828,
      emissiveIntensity: 0.2,
      roughness: 0.25,
    }),
  );

  const shadow = new THREE.Mesh(g(new THREE.PlaneGeometry(2.7, 4.9)), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  // Lower navy chassis + upper white body + comic gold stripe
  const lower = new THREE.Mesh(g(new THREE.BoxGeometry(1.92, 0.48, 4.25)), navyMat);
  lower.position.y = 0.52;
  lower.castShadow = true;
  lower.receiveShadow = true;
  root.add(lower);

  const stripe = new THREE.Mesh(g(new THREE.BoxGeometry(1.95, 0.14, 4.27)), goldMat);
  stripe.position.y = 0.78;
  root.add(stripe);

  const upper = new THREE.Mesh(g(new THREE.BoxGeometry(1.88, 0.24, 4.18)), whiteMat);
  upper.position.y = 0.96;
  upper.castShadow = true;
  root.add(upper);

  // Cabin glass & roof
  const cabin = new THREE.Mesh(g(new THREE.BoxGeometry(1.62, 0.58, 2.25)), glassMat);
  cabin.position.set(0, 1.35, -0.15);
  root.add(cabin);

  const roof = new THREE.Mesh(g(new THREE.BoxGeometry(1.64, 0.14, 2.1)), whiteMat);
  roof.position.set(0, 1.66, -0.15);
  root.add(roof);

  // Iconic fictional arcade lightbar (Red | White | Blue)
  const barBase = new THREE.Mesh(g(new THREE.BoxGeometry(1.18, 0.1, 0.34)), navyMat);
  barBase.position.set(0, 1.76, 0.1);
  const redDome = new THREE.Mesh(g(new THREE.BoxGeometry(0.46, 0.18, 0.26)), redBarMat);
  redDome.position.set(-0.34, 1.85, 0.1);
  const blueDome = new THREE.Mesh(g(new THREE.BoxGeometry(0.46, 0.18, 0.26)), blueBarMat);
  blueDome.position.set(0.34, 1.85, 0.1);
  root.add(barBase, redDome, blueDome);

  // Headlights (+Z front) & brake lights (-Z rear)
  const lightGeo = g(new THREE.BoxGeometry(0.38, 0.16, 0.08));
  const hL = new THREE.Mesh(lightGeo, headlightMat);
  hL.position.set(-0.6, 0.72, 2.14);
  const hR = new THREE.Mesh(lightGeo, headlightMat);
  hR.position.set(0.6, 0.72, 2.14);
  const bL = new THREE.Mesh(lightGeo, brakeMat);
  bL.position.set(-0.6, 0.72, -2.14);
  const bR = new THREE.Mesh(lightGeo, brakeMat);
  bR.position.set(0.6, 0.72, -2.14);
  root.add(hL, hR, bL, bR);

  // Wheels
  const wheelGeo = g(new THREE.CylinderGeometry(0.37, 0.37, 0.26, 10));
  wheelGeo.rotateZ(Math.PI / 2);
  const wheels: THREE.Mesh[] = [];
  const wheelCoords: Array<[number, number]> = [
    [-0.95, 1.28],
    [0.95, 1.28],
    [-0.95, -1.28],
    [0.95, -1.28],
  ];
  wheelCoords.forEach(([wx, wz]) => {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.position.set(wx, 0.37, wz);
    root.add(w);
    wheels.push(w);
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
