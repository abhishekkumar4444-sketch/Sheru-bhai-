import * as THREE from 'three';

export type VehicleKind = 'car' | 'bike';

export interface VehicleVisualRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  wheels: THREE.Object3D[];
  steerPivots: THREE.Object3D[];
  brakeLightMats: THREE.MeshStandardMaterial[];
  riderSeatLocalPos?: THREE.Vector3;
  applyPaint: (paintHex: number, accentHex: number) => void;
  dispose: () => void;
}

/**
 * Stylized crimson street sedan ("Sheru Sedan").
 * Forward axis is +Z (matches Three.js right-handed character rig conventions).
 * Bottom-center pivot sits flush on road surface (y = 0).
 */
export function buildCarModel(contactShadowTexture: THREE.Texture): VehicleVisualRig {
  const root = new THREE.Group();
  root.name = 'sheru_car';

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  // Materials calibrated for outdoor daylight & RoomEnvironment clearcoat reflections
  const paintMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xb82924,
      roughness: 0.24,
      metalness: 0.65,
      clearcoat: 0.78,
      clearcoatRoughness: 0.16,
    }),
  );
  const trimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1c2026,
      roughness: 0.68,
      metalness: 0.22,
    }),
  );
  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x16222e,
      roughness: 0.08,
      metalness: 0.85,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    }),
  );
  const chromeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd9dfe6,
      roughness: 0.16,
      metalness: 0.94,
    }),
  );
  const tireMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x17191c,
      roughness: 0.86,
      metalness: 0.04,
    }),
  );
  const headlightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff4cf,
      emissive: 0xffdf99,
      emissiveIntensity: 0.65,
      roughness: 0.2,
    }),
  );
  const brakeLightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8d1b1b,
      emissive: 0xff2b2b,
      emissiveIntensity: 0.35,
      roughness: 0.28,
    }),
  );

  // Soft radial contact shadow
  const shadow = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(2.6, 5.1)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: contactShadowTexture,
        transparent: true,
        depthWrite: false,
        opacity: 0.72,
      }),
    ),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  // Primary lower chassis body
  const chassis = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.94, 0.58, 4.35)), paintMat);
  chassis.position.set(0, 0.66, 0);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  bodyPivot.add(chassis);

  // Dark side rocker skirts & underbody bumper lip
  const underTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.0, 0.18, 4.44)), trimMat);
  underTrim.position.set(0, 0.36, 0);
  bodyPivot.add(underTrim);

  // Sculpted hood ridge
  const hood = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.76, 0.12, 1.35)), paintMat);
  hood.position.set(0, 0.99, 1.32);
  hood.rotation.x = 0.06;
  hood.castShadow = true;
  bodyPivot.add(hood);

  // Cabin greenhouse
  const cabin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.68, 0.56, 2.08)), glassMat);
  cabin.position.set(0, 1.21, -0.18);
  cabin.castShadow = true;
  bodyPivot.add(cabin);

  // Painted roof cap
  const roof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.62, 0.09, 1.72)), paintMat);
  roof.position.set(0, 1.51, -0.2);
  roof.castShadow = true;
  bodyPivot.add(roof);

  // Rear deck spoiler lip
  const spoiler = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.68, 0.08, 0.28)), trimMat);
  spoiler.position.set(0, 1.03, -2.02);
  spoiler.castShadow = true;
  bodyPivot.add(spoiler);

  // Front grille & chrome bumper accent
  const grille = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.06, 0.22, 0.08)), trimMat);
  grille.position.set(0, 0.62, 2.18);
  bodyPivot.add(grille);

  const frontBumperBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.76, 0.07, 0.08)), chromeMat);
  frontBumperBar.position.set(0, 0.48, 2.21);
  bodyPivot.add(frontBumperBar);

  // Headlights (+Z front)
  const lightGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.16, 0.08));
  const hlLeft = new THREE.Mesh(lightGeo, headlightMat);
  hlLeft.position.set(-0.68, 0.72, 2.17);
  bodyPivot.add(hlLeft);
  const hlRight = new THREE.Mesh(lightGeo, headlightMat);
  hlRight.position.set(0.68, 0.72, 2.17);
  bodyPivot.add(hlRight);

  // Taillights (-Z rear)
  const tlGeo = trackGeo(new THREE.BoxGeometry(0.46, 0.16, 0.08));
  const tlLeft = new THREE.Mesh(tlGeo, brakeLightMat);
  tlLeft.position.set(-0.66, 0.76, -2.17);
  bodyPivot.add(tlLeft);
  const tlRight = new THREE.Mesh(tlGeo, brakeLightMat);
  tlRight.position.set(0.66, 0.76, -2.17);
  bodyPivot.add(tlRight);

  // Side mirrors
  const mirrorGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.12, 0.14));
  const mirL = new THREE.Mesh(mirrorGeo, paintMat);
  mirL.position.set(-1.01, 1.03, 0.62);
  bodyPivot.add(mirL);
  const mirR = new THREE.Mesh(mirrorGeo, paintMat);
  mirR.position.set(1.01, 1.03, 0.62);
  bodyPivot.add(mirR);

  // Exhaust tips
  const exhaustGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.22, 8));
  exhaustGeo.rotateX(Math.PI / 2);
  const exL = new THREE.Mesh(exhaustGeo, chromeMat);
  exL.position.set(-0.56, 0.31, -2.2);
  bodyPivot.add(exL);
  const exR = new THREE.Mesh(exhaustGeo, chromeMat);
  exR.position.set(0.56, 0.31, -2.2);
  bodyPivot.add(exR);

  // Wheels (front pair pivots for steering)
  const wheelGeo = trackGeo(new THREE.CylinderGeometry(0.38, 0.38, 0.28, 14));
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.3, 10));
  rimGeo.rotateZ(Math.PI / 2);
  const spokeGeo = trackGeo(new THREE.BoxGeometry(0.31, 0.34, 0.07));

  const wheelPositions: Array<{ x: number; z: number; steerable: boolean }> = [
    { x: -0.94, z: 1.35, steerable: true },
    { x: 0.94, z: 1.35, steerable: true },
    { x: -0.94, z: -1.35, steerable: false },
    { x: 0.94, z: -1.35, steerable: false },
  ];

  const wheels: THREE.Object3D[] = [];
  const steerPivots: THREE.Object3D[] = [];

  wheelPositions.forEach((wp) => {
    const steerGroup = new THREE.Group();
    steerGroup.position.set(wp.x, 0.38, wp.z);

    const spinGroup = new THREE.Group();
    const tire = new THREE.Mesh(wheelGeo, tireMat);
    tire.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, chromeMat);
    const spoke = new THREE.Mesh(spokeGeo, trimMat);
    spinGroup.add(tire, rim, spoke);

    steerGroup.add(spinGroup);
    root.add(steerGroup);

    wheels.push(spinGroup);
    if (wp.steerable) steerPivots.push(steerGroup);
  });

  return {
    root,
    bodyPivot,
    wheels,
    steerPivots,
    brakeLightMats: [brakeLightMat],
    applyPaint: (paintHex: number, accentHex: number) => {
      paintMat.color.setHex(paintHex);
      trimMat.color.setHex(accentHex);
    },
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

/**
 * Original boxy luxury SUV ("Sheru Monarch SUV") with tall upright greenhouse,
 * round halo LED headlamps, horizontal grille slats, wide fender flares,
 * side running boards, roof rails, rear spare-wheel cover, and gloss alloy rims.
 * Forward axis is +Z. Bottom-center pivot sits flush on road surface (y = 0).
 */
export function buildLuxurySuvModel(contactShadowTexture: THREE.Texture): VehicleVisualRig {
  const root = new THREE.Group();
  root.name = 'sheru_monarch_suv';

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const paintMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xf4f4f2,
      roughness: 0.2,
      metalness: 0.28,
      clearcoat: 0.92,
      clearcoatRoughness: 0.12,
    }),
  );
  const trimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x16191f,
      roughness: 0.62,
      metalness: 0.28,
    }),
  );
  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x121d27,
      roughness: 0.06,
      metalness: 0.88,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    }),
  );
  const chromeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe3e8ee,
      roughness: 0.14,
      metalness: 0.96,
    }),
  );
  const tireMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x15171b,
      roughness: 0.86,
      metalness: 0.05,
    }),
  );
  const haloMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfff5dc,
      emissiveIntensity: 0.95,
      roughness: 0.15,
    }),
  );
  const brakeLightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8e1919,
      emissive: 0xff2b2b,
      emissiveIntensity: 0.4,
      roughness: 0.25,
    }),
  );

  // Soft radial contact shadow
  const shadow = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(2.85, 5.35)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: contactShadowTexture,
        transparent: true,
        depthWrite: false,
        opacity: 0.76,
      }),
    ),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  // High-clearance lower body & sculpted flat-sided hull
  const lowerHull = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.04, 0.72, 4.56)), paintMat);
  lowerHull.position.set(0, 0.82, 0);
  lowerHull.castShadow = true;
  lowerHull.receiveShadow = true;
  bodyPivot.add(lowerHull);

  // Tall boxy SUV cabin shell + tinted greenhouse wrap
  const greenhouse = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.9, 0.76, 3.0)), glassMat);
  greenhouse.position.set(0, 1.54, -0.58);
  greenhouse.castShadow = true;
  bodyPivot.add(greenhouse);

  // Painted structural pillars framing side glass
  const pillarGeo = trackGeo(new THREE.BoxGeometry(1.96, 0.76, 0.14));
  [-1.96, -0.78, 0.25].forEach((pz) => {
    const pillar = new THREE.Mesh(pillarGeo, paintMat);
    pillar.position.set(0, 1.54, pz);
    bodyPivot.add(pillar);
  });

  // Flat white roof cap + black longitudinal roof rails
  const roofCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.96, 0.11, 3.08)), paintMat);
  roofCap.position.set(0, 1.96, -0.58);
  roofCap.castShadow = true;
  bodyPivot.add(roofCap);

  const railGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.08, 2.55));
  const railL = new THREE.Mesh(railGeo, trimMat);
  railL.position.set(-0.78, 2.05, -0.62);
  const railR = new THREE.Mesh(railGeo, trimMat);
  railR.position.set(0.78, 2.05, -0.62);
  bodyPivot.add(railL, railR);

  // Bold boxy hood with twin power-bulge creases
  const hood = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.88, 0.1, 1.5)), paintMat);
  hood.position.set(0, 1.22, 1.48);
  hood.castShadow = true;
  bodyPivot.add(hood);

  // Side protective trim strip & running boards
  const stripGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.06, 4.1));
  const stripL = new THREE.Mesh(stripGeo, trimMat);
  stripL.position.set(-1.03, 0.96, -0.05);
  const stripR = new THREE.Mesh(stripGeo, trimMat);
  stripR.position.set(1.03, 0.96, -0.05);
  bodyPivot.add(stripL, stripR);

  const boardGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.08, 2.2));
  const boardL = new THREE.Mesh(boardGeo, trimMat);
  boardL.position.set(-1.08, 0.42, -0.05);
  const boardR = new THREE.Mesh(boardGeo, trimMat);
  boardR.position.set(1.08, 0.42, -0.05);
  bodyPivot.add(boardL, boardR);

  // Prominent front bumper & wide air intakes
  const frontBumper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.14, 0.34, 0.28)), paintMat);
  frontBumper.position.set(0, 0.52, 2.22);
  bodyPivot.add(frontBumper);
  const intake = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.78, 0.2, 0.12)), trimMat);
  intake.position.set(0, 0.49, 2.33);
  bodyPivot.add(intake);

  // Black grille cavity with horizontal chrome slats & center emblem ring
  const grille = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.06, 0.36, 0.08)), trimMat);
  grille.position.set(0, 0.94, 2.29);
  bodyPivot.add(grille);

  const slatGeo = trackGeo(new THREE.BoxGeometry(0.98, 0.032, 0.095));
  [-0.09, 0, 0.09].forEach((sy) => {
    const slat = new THREE.Mesh(slatGeo, chromeMat);
    slat.position.set(0, 0.94 + sy, 2.295);
    bodyPivot.add(slat);
  });

  const crestRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.11, 0.02, 6, 16)), chromeMat);
  crestRing.position.set(0, 0.94, 2.35);
  bodyPivot.add(crestRing);

  // Iconic round halo LED headlights
  const hlRingGeo = trackGeo(new THREE.TorusGeometry(0.16, 0.032, 8, 18));
  const hlCoreGeo = trackGeo(new THREE.CircleGeometry(0.135, 16));
  [-0.76, 0.76].forEach((hx) => {
    const ring = new THREE.Mesh(hlRingGeo, haloMat);
    ring.position.set(hx, 0.94, 2.31);
    const core = new THREE.Mesh(hlCoreGeo, haloMat);
    core.position.set(hx, 0.94, 2.3);
    bodyPivot.add(ring, core);
  });

  // Hood corner turn-signal pods
  const podGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.08, 0.2));
  const podL = new THREE.Mesh(podGeo, haloMat);
  podL.position.set(-0.84, 1.29, 1.98);
  const podR = new THREE.Mesh(podGeo, haloMat);
  podR.position.set(0.84, 1.29, 1.98);
  bodyPivot.add(podL, podR);

  // Rear bumper & crisp horizontal taillights
  const rearBumper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.14, 0.28, 0.24)), trimMat);
  rearBumper.position.set(0, 0.5, -2.26);
  bodyPivot.add(rearBumper);

  const tlGeo = trackGeo(new THREE.BoxGeometry(0.46, 0.16, 0.08));
  const tlL = new THREE.Mesh(tlGeo, brakeLightMat);
  tlL.position.set(-0.74, 0.88, -2.28);
  const tlR = new THREE.Mesh(tlGeo, brakeLightMat);
  tlR.position.set(0.74, 0.88, -2.28);
  bodyPivot.add(tlL, tlR);

  // Rear-door mounted spare tire cover (signature boxy SUV silhouette)
  const spareCover = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.44, 0.44, 0.24, 18)),
    paintMat,
  );
  spareCover.rotation.x = Math.PI / 2;
  spareCover.position.set(0, 1.18, -2.38);
  spareCover.castShadow = true;
  const spareRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.44, 0.032, 6, 20)),
    chromeMat,
  );
  spareRing.position.set(0, 1.18, -2.5);
  bodyPivot.add(spareCover, spareRing);

  // Side mirrors
  const mirGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.15, 0.18));
  const mirL = new THREE.Mesh(mirGeo, paintMat);
  mirL.position.set(-1.08, 1.32, 0.72);
  const mirR = new THREE.Mesh(mirGeo, paintMat);
  mirR.position.set(1.08, 1.32, 0.72);
  bodyPivot.add(mirL, mirR);

  // Wide fender flares & chunky off-road luxury wheels (gloss black + chrome lip)
  const flareGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.34, 1.06));
  const wheelGeo = trackGeo(new THREE.CylinderGeometry(0.44, 0.44, 0.32, 16));
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = trackGeo(new THREE.CylinderGeometry(0.27, 0.27, 0.34, 12));
  rimGeo.rotateZ(Math.PI / 2);
  const spokeGeo = trackGeo(new THREE.BoxGeometry(0.35, 0.42, 0.08));

  const wheelPositions: Array<{ x: number; z: number; steerable: boolean }> = [
    { x: -1.04, z: 1.42, steerable: true },
    { x: 1.04, z: 1.42, steerable: true },
    { x: -1.04, z: -1.42, steerable: false },
    { x: 1.04, z: -1.42, steerable: false },
  ];

  const wheels: THREE.Object3D[] = [];
  const steerPivots: THREE.Object3D[] = [];

  wheelPositions.forEach((wp) => {
    const flare = new THREE.Mesh(flareGeo, paintMat);
    flare.position.set(wp.x > 0 ? 1.05 : -1.05, 0.78, wp.z);
    bodyPivot.add(flare);

    const steerGroup = new THREE.Group();
    steerGroup.position.set(wp.x, 0.44, wp.z);

    const spinGroup = new THREE.Group();
    const tire = new THREE.Mesh(wheelGeo, tireMat);
    tire.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, chromeMat);
    const spokeA = new THREE.Mesh(spokeGeo, trimMat);
    const spokeB = new THREE.Mesh(spokeGeo, trimMat);
    spokeB.rotation.x = Math.PI / 2;
    spinGroup.add(tire, rim, spokeA, spokeB);

    steerGroup.add(spinGroup);
    root.add(steerGroup);

    wheels.push(spinGroup);
    if (wp.steerable) steerPivots.push(steerGroup);
  });

  return {
    root,
    bodyPivot,
    wheels,
    steerPivots,
    brakeLightMats: [brakeLightMat],
    applyPaint: (paintHex: number, accentHex: number) => {
      paintMat.color.setHex(paintHex);
      trimMat.color.setHex(accentHex);
    },
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

/**
 * Stylized street motorcycle ("Street Bike") in metallic saffron-orange & matte black.
 * Forward axis is +Z. Bottom-center pivot sits flush at y = 0.
 */
export function buildMotorcycleModel(contactShadowTexture: THREE.Texture): VehicleVisualRig {
  const root = new THREE.Group();
  root.name = 'sheru_bike';

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const tankMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xe27229,
      roughness: 0.24,
      metalness: 0.62,
      clearcoat: 0.78,
      clearcoatRoughness: 0.16,
    }),
  );
  const frameMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1a1e24,
      roughness: 0.56,
      metalness: 0.45,
    }),
  );
  const seatMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x16171a,
      roughness: 0.88,
      metalness: 0.02,
    }),
  );
  const chromeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdce2e8,
      roughness: 0.16,
      metalness: 0.94,
    }),
  );
  const tireMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x15171a,
      roughness: 0.86,
      metalness: 0.05,
    }),
  );
  const headlightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff5d6,
      emissive: 0xffe29e,
      emissiveIntensity: 0.72,
      roughness: 0.18,
    }),
  );
  const brakeLightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8d1b1b,
      emissive: 0xff2b2b,
      emissiveIntensity: 0.35,
      roughness: 0.25,
    }),
  );

  // Soft radial contact shadow
  const shadow = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(1.35, 2.7)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: contactShadowTexture,
        transparent: true,
        depthWrite: false,
        opacity: 0.66,
      }),
    ),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  // Engine & lower frame block
  const engine = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 0.46, 0.76)), frameMat);
  engine.position.set(0, 0.52, 0.05);
  engine.castShadow = true;
  bodyPivot.add(engine);

  // Sculpted fuel tank
  const tank = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.28, 0.76)), tankMat);
  tank.position.set(0, 0.92, 0.24);
  tank.rotation.x = -0.14;
  tank.castShadow = true;
  bodyPivot.add(tank);

  // Ribbed black saddle seat
  const seat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.34, 0.14, 0.78)), seatMat);
  seat.position.set(0, 0.79, -0.34);
  seat.castShadow = true;
  bodyPivot.add(seat);

  // Rear sporty tail cowl & taillight
  const tail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.3, 0.15, 0.46)), tankMat);
  tail.position.set(0, 0.9, -0.78);
  tail.rotation.x = 0.22;
  tail.castShadow = true;
  bodyPivot.add(tail);

  const tailLight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.09, 0.07)), brakeLightMat);
  tailLight.position.set(0, 0.92, -1.01);
  bodyPivot.add(tailLight);

  // Chrome side exhaust pipe
  const exhaustGeo = trackGeo(new THREE.CylinderGeometry(0.05, 0.065, 1.05, 8));
  exhaustGeo.rotateX(Math.PI / 2);
  const exhaustR = new THREE.Mesh(exhaustGeo, chromeMat);
  exhaustR.position.set(0.24, 0.36, -0.45);
  exhaustR.rotation.x = -0.1;
  bodyPivot.add(exhaustR);

  // Rear swingarm connecting engine to back wheel
  const swingArm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.1, 0.72)), frameMat);
  swingArm.position.set(0, 0.36, -0.5);
  bodyPivot.add(swingArm);

  // Wheels
  const wheelGeo = trackGeo(new THREE.CylinderGeometry(0.36, 0.36, 0.19, 14));
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = trackGeo(new THREE.CylinderGeometry(0.21, 0.21, 0.21, 10));
  rimGeo.rotateZ(Math.PI / 2);
  const spokeGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.34, 0.06));

  const rearWheelSpin = new THREE.Group();
  rearWheelSpin.position.set(0, 0.36, -0.84);
  rearWheelSpin.add(
    new THREE.Mesh(wheelGeo, tireMat),
    new THREE.Mesh(rimGeo, chromeMat),
    new THREE.Mesh(spokeGeo, frameMat),
  );
  rearWheelSpin.children[0].castShadow = true;
  bodyPivot.add(rearWheelSpin);

  // Steerable Front Fork + Handlebars + Headlight + Front Wheel
  const frontSteerPivot = new THREE.Group();
  frontSteerPivot.position.set(0, 0.36, 0.84);
  bodyPivot.add(frontSteerPivot);

  const frontWheelSpin = new THREE.Group();
  frontWheelSpin.add(
    new THREE.Mesh(wheelGeo, tireMat),
    new THREE.Mesh(rimGeo, chromeMat),
    new THREE.Mesh(spokeGeo, frameMat),
  );
  frontWheelSpin.children[0].castShadow = true;
  frontSteerPivot.add(frontWheelSpin);

  // Front mudguard fender
  const fender = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.06, 0.42)), tankMat);
  fender.position.set(0, 0.41, 0.04);
  frontSteerPivot.add(fender);

  // Angled fork tubes
  const forkGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.82, 6));
  const forkL = new THREE.Mesh(forkGeo, chromeMat);
  forkL.position.set(-0.13, 0.36, -0.14);
  forkL.rotation.x = -0.34;
  frontSteerPivot.add(forkL);
  const forkR = new THREE.Mesh(forkGeo, chromeMat);
  forkR.position.set(0.13, 0.36, -0.14);
  forkR.rotation.x = -0.34;
  frontSteerPivot.add(forkR);

  // Wide street handlebars & grips
  const bar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 0.82, 6)), chromeMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 0.72, -0.26);
  frontSteerPivot.add(bar);

  const gripGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.16, 6));
  gripGeo.rotateZ(Math.PI / 2);
  const gripL = new THREE.Mesh(gripGeo, seatMat);
  gripL.position.set(-0.38, 0.72, -0.26);
  frontSteerPivot.add(gripL);
  const gripR = new THREE.Mesh(gripGeo, seatMat);
  gripR.position.set(0.38, 0.72, -0.26);
  frontSteerPivot.add(gripR);

  // Round headlight cowl
  const headlight = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.13, 0.13, 0.1, 10)), headlightMat);
  headlight.rotation.x = Math.PI / 2;
  headlight.position.set(0, 0.56, 0.02);
  frontSteerPivot.add(headlight);

  return {
    root,
    bodyPivot,
    wheels: [frontWheelSpin, rearWheelSpin],
    steerPivots: [frontSteerPivot],
    brakeLightMats: [brakeLightMat],
    riderSeatLocalPos: new THREE.Vector3(0, 0.02, -0.22),
    applyPaint: (paintHex: number, accentHex: number) => {
      tankMat.color.setHex(paintHex);
      frameMat.color.setHex(accentHex);
    },
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
