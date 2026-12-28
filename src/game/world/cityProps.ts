import * as THREE from 'three';
import type { ProceduralTextureSet } from '../textures';
import type { ColliderBox } from '../types';
import { SIDEWALK_HEIGHT } from './worldLayout';

export interface SectionBuilderContext {
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  trackMat: <T extends THREE.Material>(m: T) => T;
  colliders: ColliderBox[];
  emissiveNightMats: THREE.MeshStandardMaterial[];
  textures: ProceduralTextureSet;
}

/**
 * Helper to create a crisp painted house with pitched roof, porch, door, windows, and water tank.
 */
function createHouse(
  ctx: SectionBuilderContext,
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
  wallColor: number,
  roofColor: number,
  rotY: number,
  id: string,
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, SIDEWALK_HEIGHT, z);
  g.rotation.y = rotY;

  const wallMat = ctx.trackMat(new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.84 }));
  const roofMat = ctx.trackMat(new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.8 }));
  const trimMat = ctx.trackMat(new THREE.MeshStandardMaterial({ color: 0xebe4d8, roughness: 0.78 }));
  const doorMat = ctx.trackMat(new THREE.MeshStandardMaterial({ color: 0x5c3c28, roughness: 0.7 }));
  const winMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b5870,
      emissive: 0xffd584,
      emissiveIntensity: 0.08,
      roughness: 0.28,
      metalness: 0.4,
    }),
  );
  ctx.emissiveNightMats.push(winMat);

  // Main house body
  const body = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(w, h, d)), wallMat);
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Pitched pyramid roof
  const roof = new THREE.Mesh(
    ctx.trackGeo(new THREE.ConeGeometry(Math.max(w, d) * 0.78, 2.5, 4)),
    roofMat,
  );
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d));
  roof.position.y = h + 1.2;
  roof.castShadow = true;
  g.add(roof);

  // Front porch slab & door
  const porch = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(w * 0.48, 0.22, 1.8)), trimMat);
  porch.position.set(0, 0.11, d / 2 + 0.8);
  g.add(porch);

  const door = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(1.15, 2.15, 0.14)), doorMat);
  door.position.set(0, 1.1, d / 2 + 0.05);
  g.add(door);

  // Side windows
  const winGeo = ctx.trackGeo(new THREE.BoxGeometry(1.35, 1.15, 0.14));
  const wL = new THREE.Mesh(winGeo, winMat);
  wL.position.set(-w * 0.28, h * 0.56, d / 2 + 0.05);
  const wR = new THREE.Mesh(winGeo, winMat);
  wR.position.set(w * 0.28, h * 0.56, d / 2 + 0.05);
  g.add(wL, wR);

  // Register exact world collider (rotation-aware swap for 90-degree increments)
  const swap = Math.abs(Math.sin(rotY)) > 0.7;
  const hw = (swap ? d : w) / 2;
  const hd = (swap ? w : d) / 2;
  ctx.colliders.push({
    id,
    label: 'House',
    minX: x - hw,
    maxX: x + hw,
    minZ: z - hd,
    maxZ: z + hd,
    maxY: SIDEWALK_HEIGHT + h + 2.5,
    kind: 'building',
  });

  return g;
}

/**
 * 1. Residential Colony (SW Outer Quadrant: x -100..-62, z 62..100)
 */
export function buildResidentialSection(ctx: SectionBuilderContext): THREE.Group {
  const group = new THREE.Group();
  group.name = 'section_residential';

  const houses: Array<[number, number, number, number, number, number, number, number]> = [
    [-90, 72, 9.5, 8.2, 4.4, 0xe8d5bc, 0x9c4d35, 0],
    [-72, 72, 9.0, 8.0, 4.6, 0xd4e2e0, 0x455c6e, 0],
    [-90, 90, 9.6, 8.4, 5.2, 0xe8c7b8, 0x874537, Math.PI],
    [-72, 90, 9.2, 8.2, 4.3, 0xe5d3a3, 0x6b563a, Math.PI],
  ];

  houses.forEach(([x, z, w, d, h, wall, roof, rot], idx) => {
    group.add(createHouse(ctx, x, z, w, d, h, wall, roof, rot, `house_${idx}`));
  });

  // Low courtyard divider hedge between the two rows
  const hedgeMat = ctx.trackMat(new THREE.MeshStandardMaterial({ color: 0x3b6e39, roughness: 0.9 }));
  const hedge = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(28, 1.0, 0.9)), hedgeMat);
  hedge.position.set(-81, SIDEWALK_HEIGHT + 0.5, 81);
  hedge.castShadow = true;
  group.add(hedge);

  ctx.colliders.push({
    id: 'res_hedge',
    minX: -95,
    maxX: -67,
    minZ: 80.5,
    maxZ: 81.5,
    maxY: SIDEWALK_HEIGHT + 1.1,
    kind: 'prop',
  });

  return group;
}

/**
 * 2. City Park (NE Outer Quadrant: x 62..100, z -100..-62)
 */
export function buildCityParkSection(ctx: SectionBuilderContext): THREE.Group {
  const group = new THREE.Group();
  group.name = 'section_park';

  const cx = 81;
  const cz = -81;

  // Lush park lawn base (slightly raised 0.04m above ground)
  const lawnMat = ctx.trackMat(new THREE.MeshStandardMaterial({ color: 0x4f7d40, roughness: 0.95 }));
  const lawn = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(36, 0.08, 36)), lawnMat);
  lawn.position.set(cx, 0.04, cz);
  lawn.receiveShadow = true;
  group.add(lawn);

  // Paved cross walkways inside park
  const pathMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({ map: ctx.textures.plazaTile, roughness: 0.85 }),
  );
  const pathNS = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(4.2, 0.11, 36)), pathMat);
  pathNS.position.set(cx, 0.055, cz);
  pathNS.receiveShadow = true;
  const pathEW = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(36, 0.11, 4.2)), pathMat);
  pathEW.position.set(cx, 0.055, cz);
  pathEW.receiveShadow = true;
  group.add(pathNS, pathEW);

  // Central stone water fountain
  const stoneMat = ctx.trackMat(new THREE.MeshStandardMaterial({ color: 0xd0c4ae, roughness: 0.8 }));
  const waterMat = ctx.trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x227ca3,
      roughness: 0.08,
      metalness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.85,
    }),
  );
  const rippleMat = ctx.trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xcbeeff,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    }),
  );

  const basinOuter = new THREE.Mesh(ctx.trackGeo(new THREE.CylinderGeometry(4.1, 4.4, 0.72, 16)), stoneMat);
  basinOuter.position.set(cx, 0.36, cz);
  basinOuter.castShadow = true;
  basinOuter.receiveShadow = true;
  group.add(basinOuter);

  const waterDisk = new THREE.Mesh(ctx.trackGeo(new THREE.CylinderGeometry(3.65, 3.65, 0.12, 20)), waterMat);
  waterDisk.position.set(cx, 0.68, cz);
  group.add(waterDisk);

  [1.35, 2.35, 3.15].forEach((radius) => {
    const ripple = new THREE.Mesh(ctx.trackGeo(new THREE.RingGeometry(radius, radius + 0.08, 24)), rippleMat);
    ripple.rotation.x = -Math.PI / 2;
    ripple.position.set(cx, 0.752, cz);
    group.add(ripple);
  });

  const spire = new THREE.Mesh(ctx.trackGeo(new THREE.CylinderGeometry(0.45, 0.75, 2.3, 10)), stoneMat);
  spire.position.set(cx, 1.5, cz);
  spire.castShadow = true;
  group.add(spire);

  ctx.colliders.push({
    id: 'park_fountain',
    label: 'Park Fountain',
    minX: cx - 4.3,
    maxX: cx + 4.3,
    minZ: cz - 4.3,
    maxZ: cz + 4.3,
    maxY: 2.8,
    kind: 'prop',
  });

  // Wooden park benches with cast iron legs
  const woodMat = ctx.trackMat(new THREE.MeshStandardMaterial({ color: 0x7c4e2d, roughness: 0.8 }));
  const ironMat = ctx.trackMat(new THREE.MeshStandardMaterial({ color: 0x262b30, roughness: 0.5, metalness: 0.7 }));

  const benchSpots: Array<[number, number, number]> = [
    [cx - 8, cz - 3.6, 0],
    [cx + 8, cz - 3.6, 0],
    [cx - 8, cz + 3.6, Math.PI],
    [cx + 8, cz + 3.6, Math.PI],
  ];

  benchSpots.forEach(([bx, bz, rot], idx) => {
    const bench = new THREE.Group();
    bench.position.set(bx, 0.08, bz);
    bench.rotation.y = rot;

    const seat = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(2.4, 0.12, 0.62)), woodMat);
    seat.position.y = 0.48;
    seat.castShadow = true;
    const back = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(2.4, 0.52, 0.1)), woodMat);
    back.position.set(0, 0.82, -0.26);
    back.rotation.x = -0.15;
    const legL = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(0.14, 0.48, 0.56)), ironMat);
    legL.position.set(-0.98, 0.24, 0);
    const legR = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(0.14, 0.48, 0.56)), ironMat);
    legR.position.set(0.98, 0.24, 0);
    bench.add(seat, back, legL, legR);
    group.add(bench);

    ctx.colliders.push({
      id: `park_bench_${idx}`,
      minX: bx - 1.2,
      maxX: bx + 1.2,
      minZ: bz - 0.36,
      maxZ: bz + 0.36,
      maxY: 1.15,
      kind: 'prop',
    });
  });

  // Park signboard
  const signMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({ map: ctx.textures.signs.park, roughness: 0.45 }),
  );
  const signPost = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(0.24, 2.2, 0.24)), ironMat);
  signPost.position.set(cx - 14.5, 1.1, cz + 14.5);
  const signBoard = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(4.2, 1.4, 0.2)), signMat);
  signBoard.position.set(cx - 14.5, 2.5, cz + 14.5);
  signBoard.rotation.y = Math.PI / 4;
  group.add(signPost, signBoard);

  return group;
}

/**
 * 3. Sheru's Safe House Villa (NW Outer Estate: x -81, z -81)
 * Includes wide open drivable gate into courtyard so players can park their Car or Bike inside!
 */
export function buildSafeHouseSection(ctx: SectionBuilderContext): THREE.Group {
  const group = new THREE.Group();
  group.name = 'section_safehouse';

  const cx = -81;
  const cz = -81;

  const villaWallMat = ctx.trackMat(new THREE.MeshStandardMaterial({ color: 0xf0ebe2, roughness: 0.72 }));
  const accentMat = ctx.trackMat(new THREE.MeshStandardMaterial({ color: 0x262c34, roughness: 0.56, metalness: 0.18 }));
  const goldTrimMat = ctx.trackMat(new THREE.MeshStandardMaterial({ color: 0xd9a841, roughness: 0.26, metalness: 0.88 }));
  const wallFenceMat = ctx.trackMat(new THREE.MeshStandardMaterial({ color: 0xcabfae, roughness: 0.86 }));
  const winMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2b4257,
      emissive: 0xffd178,
      emissiveIntensity: 0.12,
      roughness: 0.18,
      metalness: 0.65,
    }),
  );
  ctx.emissiveNightMats.push(winMat);

  // Main ground-floor luxury villa block
  const baseW = 19;
  const baseD = 12;
  const baseH = 5.4;
  const base = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(baseW, baseH, baseD)), villaWallMat);
  base.position.set(cx, SIDEWALK_HEIGHT + baseH / 2, cz - 7);
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  // Upper cantilevered penthouse terrace
  const upper = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(12.5, 4.2, 9.5)), accentMat);
  upper.position.set(cx - 2, SIDEWALK_HEIGHT + baseH + 2.1, cz - 7.5);
  upper.castShadow = true;
  group.add(upper);

  // Gold roof fascia line
  const roofTrim = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(19.6, 0.35, 12.6)), goldTrimMat);
  roofTrim.position.set(cx, SIDEWALK_HEIGHT + baseH + 0.15, cz - 7);
  group.add(roofTrim);

  // Large panoramic villa windows
  const winFront = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(9.5, 2.8, 0.18)), winMat);
  winFront.position.set(cx - 2, SIDEWALK_HEIGHT + baseH + 2.1, cz - 2.7);
  group.add(winFront);

  const mainDoor = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(2.6, 3.2, 0.25)), accentMat);
  mainDoor.position.set(cx, SIDEWALK_HEIGHT + 1.6, cz - 0.9);
  group.add(mainDoor);

  // Entrance portico canopy
  const portico = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(6.8, 0.4, 3.6)), goldTrimMat);
  portico.position.set(cx, SIDEWALK_HEIGHT + 3.8, cz + 0.6);
  portico.castShadow = true;
  group.add(portico);

  // Safe house signboard
  const signMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({ map: ctx.textures.signs.safehouse, roughness: 0.4 }),
  );
  const sign = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(7.2, 1.85, 0.24)), signMat);
  sign.position.set(cx, SIDEWALK_HEIGHT + 4.95, cz - 0.85);
  group.add(sign);

  ctx.colliders.push({
    id: 'safehouse_villa',
    label: "Sheru's Safe House",
    minX: cx - baseW / 2,
    maxX: cx + baseW / 2,
    minZ: cz - 7 - baseD / 2,
    maxZ: cz - 7 + baseD / 2,
    maxY: SIDEWALK_HEIGHT + baseH + 4.4,
    kind: 'building',
  });

  // Low perimeter courtyard walls leaving a wide 10m OPEN gate on the South side (+Z)
  const wallH = 1.65;
  const addWall = (id: string, wx: number, wz: number, ww: number, wd: number) => {
    const m = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(ww, wallH, wd)), wallFenceMat);
    m.position.set(wx, SIDEWALK_HEIGHT + wallH / 2, wz);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    ctx.colliders.push({
      id,
      minX: wx - ww / 2,
      maxX: wx + ww / 2,
      minZ: wz - wd / 2,
      maxZ: wz + wd / 2,
      maxY: SIDEWALK_HEIGHT + wallH,
      kind: 'prop',
    });
  };

  addWall('sh_wall_w', cx - 17, cz, 0.9, 34);
  addWall('sh_wall_e', cx + 17, cz, 0.9, 34);
  addWall('sh_wall_n', cx, cz - 17, 34, 0.9);
  // Front wall split with generous drivable opening from cx-6 to cx+6
  addWall('sh_wall_sw', cx - 11.5, cz + 17, 11.5, 0.9);
  addWall('sh_wall_se', cx + 11.5, cz + 17, 11.5, 0.9);

  // Decorative gate pillars with warm lanterns
  const pillarGeo = ctx.trackGeo(new THREE.BoxGeometry(1.4, 2.7, 1.4));
  const lanternMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffe49e,
      emissive: 0xffc65c,
      emissiveIntensity: 0.45,
      roughness: 0.2,
    }),
  );
  ctx.emissiveNightMats.push(lanternMat);

  [-6.1, 6.1].forEach((ox) => {
    const pillar = new THREE.Mesh(pillarGeo, accentMat);
    pillar.position.set(cx + ox, SIDEWALK_HEIGHT + 1.35, cz + 17);
    pillar.castShadow = true;
    const globe = new THREE.Mesh(ctx.trackGeo(new THREE.SphereGeometry(0.32, 8, 8)), lanternMat);
    globe.position.set(cx + ox, SIDEWALK_HEIGHT + 2.95, cz + 17);
    group.add(pillar, globe);
  });

  return group;
}

/**
 * 4. Petrol Station (East outer block: x 81, z 29 — flush with road for drive-through!)
 */
export function buildPetrolStationSection(ctx: SectionBuilderContext): THREE.Group {
  const group = new THREE.Group();
  group.name = 'section_petrol';

  const cx = 81;
  const cz = 29;

  // Concrete forecourt pad flush near road level
  const padMat = ctx.trackMat(new THREE.MeshStandardMaterial({ color: 0x737980, roughness: 0.9 }));
  const pad = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(34, 0.08, 36)), padMat);
  pad.position.set(cx, 0.04, cz);
  pad.receiveShadow = true;
  group.add(pad);

  // Canopy roof & red/gold brand fascia
  const canopyWhiteMat = ctx.trackMat(new THREE.MeshStandardMaterial({ color: 0xf1f3f5, roughness: 0.55 }));
  const canopyRedMat = ctx.trackMat(new THREE.MeshStandardMaterial({ color: 0xc8322b, roughness: 0.48 }));
  const steelMat = ctx.trackMat(new THREE.MeshStandardMaterial({ color: 0xd0d6dc, roughness: 0.34, metalness: 0.72 }));

  const canopy = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(20, 0.7, 14)), canopyWhiteMat);
  canopy.position.set(cx - 3, 5.9, cz);
  canopy.castShadow = true;
  group.add(canopy);

  const fascia = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(20.4, 1.1, 14.4)), canopyRedMat);
  fascia.position.set(cx - 3, 6.45, cz);
  group.add(fascia);

  const signMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({ map: ctx.textures.signs.petrol, roughness: 0.4 }),
  );
  const sign = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(9.0, 2.0, 0.25)), signMat);
  sign.position.set(cx - 3, 7.2, cz + 7.25);
  group.add(sign);
  const signBack = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(9.0, 2.0, 0.25)), signMat);
  signBack.position.set(cx - 3, 7.2, cz - 7.25);
  signBack.rotation.y = Math.PI;
  group.add(signBack);

  // 4 steel support columns spaced wide for easy drive-through
  const colGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.32, 0.36, 5.9, 8));
  const colOffsets: Array<[number, number]> = [
    [-11, -5.2], [5, -5.2], [-11, 5.2], [5, 5.2],
  ];
  colOffsets.forEach(([ox, oz], idx) => {
    const col = new THREE.Mesh(colGeo, steelMat);
    col.position.set(cx + ox, 2.95, cz + oz);
    col.castShadow = true;
    group.add(col);
    ctx.colliders.push({
      id: `petrol_col_${idx}`,
      minX: cx + ox - 0.45,
      maxX: cx + ox + 0.45,
      minZ: cz + oz - 0.45,
      maxZ: cz + oz + 0.45,
      maxY: 6.0,
      kind: 'prop',
    });
  });

  // Two fuel pump islands with hoses, nozzles, bollards & glowing toppers
  const pumpMat = ctx.trackMat(new THREE.MeshStandardMaterial({ color: 0xe68a2e, roughness: 0.42 }));
  const hoseMat = ctx.trackMat(new THREE.MeshStandardMaterial({ color: 0x161a1e, roughness: 0.82 }));
  const nozzleGreenMat = ctx.trackMat(new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.35 }));
  const yellowStripeMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.72,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const canopyLightMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff8e6,
      emissive: 0xfff2cc,
      emissiveIntensity: 0.7,
      roughness: 0.2,
    }),
  );
  ctx.emissiveNightMats.push(canopyLightMat);
  const pumpScreenMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1a2632,
      emissive: 0x55d8c8,
      emissiveIntensity: 0.38,
      roughness: 0.22,
    }),
  );
  ctx.emissiveNightMats.push(pumpScreenMat);

  // Under-canopy LED lighting strips
  const ledStripGeo = ctx.trackGeo(new THREE.BoxGeometry(16, 0.14, 0.42));
  [-3.8, 0, 3.8].forEach((oz) => {
    const strip = new THREE.Mesh(ledStripGeo, canopyLightMat);
    strip.position.set(cx - 3, 5.5, cz + oz);
    group.add(strip);
  });

  // Drive-in bay parking guide stripes flanking the fuel islands
  const laneGeo = ctx.trackGeo(new THREE.BoxGeometry(0.22, 0.04, 10.6));
  [-9.5, -2.9, 3.1].forEach((ox) => {
    const lane = new THREE.Mesh(laneGeo, yellowStripeMat);
    lane.position.set(cx + ox, 0.09, cz);
    group.add(lane);
  });

  // Tall glowing roadside petrol price pylon totem facing West road
  const pylonBody = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(1.1, 6.6, 2.2)), canopyRedMat);
  pylonBody.position.set(cx - 14.8, 3.3, cz - 13.5);
  pylonBody.castShadow = true;
  const pylonGlow = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(1.18, 1.8, 1.8)), pumpScreenMat);
  pylonGlow.position.set(cx - 14.8, 4.9, cz - 13.5);
  const pylonTop = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(1.22, 0.9, 2.0)), yellowStripeMat);
  pylonTop.position.set(cx - 14.8, 6.1, cz - 13.5);
  group.add(pylonBody, pylonGlow, pylonTop);
  ctx.colliders.push({
    id: 'petrol_pylon',
    minX: cx - 15.5,
    maxX: cx - 14.1,
    minZ: cz - 14.7,
    maxZ: cz - 12.3,
    maxY: 6.8,
    kind: 'prop',
  });

  const hoseCurveL = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.48, 1.38, 0.1),
    new THREE.Vector3(-0.74, 0.92, 0.25),
    new THREE.Vector3(-0.56, 0.56, 0.34),
    new THREE.Vector3(-0.46, 1.05, 0.38),
  ]);
  const hoseGeo = ctx.trackGeo(new THREE.TubeGeometry(hoseCurveL, 10, 0.032, 6, false));
  const bollardGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.85, 8));

  [-6, 0].forEach((ox, idx) => {
    const island = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(1.4, 0.24, 5.2)), steelMat);
    island.position.set(cx + ox, 0.12, cz);
    const pump = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(0.92, 1.92, 1.32)), pumpMat);
    pump.position.set(cx + ox, 1.05, cz);
    pump.castShadow = true;
    const screen = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(0.98, 0.56, 0.74)), pumpScreenMat);
    screen.position.set(cx + ox, 1.52, cz);
    const topper = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(1.06, 0.22, 1.44)), canopyRedMat);
    topper.position.set(cx + ox, 2.08, cz);
    const hose = new THREE.Mesh(hoseGeo, hoseMat);
    hose.position.set(cx + ox, 0, cz);
    const nozzle = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(0.12, 0.22, 0.16)), nozzleGreenMat);
    nozzle.position.set(cx + ox - 0.5, 1.05, cz + 0.38);
    const bNorth = new THREE.Mesh(bollardGeo, yellowStripeMat);
    bNorth.position.set(cx + ox, 0.52, cz - 2.35);
    const bSouth = new THREE.Mesh(bollardGeo, yellowStripeMat);
    bSouth.position.set(cx + ox, 0.52, cz + 2.35);
    group.add(island, pump, screen, topper, hose, nozzle, bNorth, bSouth);

    ctx.colliders.push({
      id: `petrol_pump_${idx}`,
      minX: cx + ox - 0.7,
      maxX: cx + ox + 0.7,
      minZ: cz - 1.2,
      maxZ: cz + 1.2,
      maxY: 2.2,
      kind: 'prop',
    });
  });

  // Convenience Kiosk building along the East edge
  const kioskMat = ctx.trackMat(new THREE.MeshStandardMaterial({ color: 0xded9cf, roughness: 0.8 }));
  const kiosk = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(7.2, 4.4, 15)), kioskMat);
  kiosk.position.set(cx + 12.2, 2.2, cz);
  kiosk.castShadow = true;
  kiosk.receiveShadow = true;
  group.add(kiosk);

  ctx.colliders.push({
    id: 'petrol_kiosk',
    label: 'Fuel Kiosk',
    minX: cx + 12.2 - 3.6,
    maxX: cx + 12.2 + 3.6,
    minZ: cz - 7.5,
    maxZ: cz + 7.5,
    maxY: 4.6,
    kind: 'building',
  });

  return group;
}

/**
 * 5. Vehicle Garage + Drive-In Mechanic Repair & Wash Bay (SE Outer Block: x 81, z 81)
 */
export function buildGarageSection(ctx: SectionBuilderContext): THREE.Group {
  const group = new THREE.Group();
  group.name = 'section_garage';

  const cx = 81;
  const cz = 81;

  const hallMat = ctx.trackMat(new THREE.MeshStandardMaterial({ color: 0x5c6a74, roughness: 0.78, metalness: 0.14 }));
  const accentMat = ctx.trackMat(new THREE.MeshStandardMaterial({ color: 0xd97524, roughness: 0.56 }));
  const shutterMat = ctx.trackMat(new THREE.MeshStandardMaterial({ color: 0x2f353b, roughness: 0.52, metalness: 0.55 }));
  const cyanMat = ctx.trackMat(new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.35, metalness: 0.28 }));
  const toolRedMat = ctx.trackMat(new THREE.MeshStandardMaterial({ color: 0xc2332a, roughness: 0.45, metalness: 0.32 }));
  const tireMat = ctx.trackMat(new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.88 }));
  const glowBayMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x26292e,
      emissive: 0xffd27a,
      emissiveIntensity: 0.22,
      roughness: 0.65,
    }),
  );
  const serviceGlowMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xecfeff,
      emissive: 0x22d3ee,
      emissiveIntensity: 0.68,
      roughness: 0.2,
    }),
  );
  ctx.emissiveNightMats.push(glowBayMat, serviceGlowMat);

  // Main workshop hall
  const hallW = 24;
  const hallD = 15;
  const hallH = 6.8;
  const hall = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(hallW, hallH, hallD)), hallMat);
  hall.position.set(cx, SIDEWALK_HEIGHT + hallH / 2, cz + 5);
  hall.castShadow = true;
  hall.receiveShadow = true;
  group.add(hall);

  // Bold industrial orange fascia stripe
  const stripe = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(hallW + 0.5, 1.0, hallD + 0.5)), accentMat);
  stripe.position.set(cx, SIDEWALK_HEIGHT + hallH - 0.6, cz + 5);
  group.add(stripe);

  // Three large workshop roller bays facing North (-Z toward courtyard)
  [-6.5, 0, 6.5].forEach((ox, idx) => {
    const bayMat = idx === 1 ? glowBayMat : shutterMat;
    const bay = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(5.0, 4.4, 0.25)), bayMat);
    bay.position.set(cx + ox, SIDEWALK_HEIGHT + 2.2, cz - 2.55);
    group.add(bay);
  });

  // Garage Signboard
  const signMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({ map: ctx.textures.signs.garage, roughness: 0.44 }),
  );
  const sign = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(9.6, 2.2, 0.25)), signMat);
  sign.position.set(cx, SIDEWALK_HEIGHT + hallH + 1.1, cz - 2.45);
  sign.rotation.y = Math.PI;
  group.add(sign);

  // Dedicated Drive-In Mechanic Repair & Wash Bay on the open NW apron (center 73.5, 73.5)
  const bayX = 73.5;
  const bayZ = 73.5;
  const borderMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      roughness: 0.65,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const bayFloorMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const bayFloor = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(7.2, 0.04, 8.2)), bayFloorMat);
  bayFloor.position.set(bayX, SIDEWALK_HEIGHT + 0.025, bayZ);
  group.add(bayFloor);

  // Cyan outline frame strips
  const sideStripGeo = ctx.trackGeo(new THREE.BoxGeometry(0.24, 0.05, 8.2));
  const endStripGeo = ctx.trackGeo(new THREE.BoxGeometry(7.2, 0.05, 0.24));
  const leftLine = new THREE.Mesh(sideStripGeo, borderMat);
  leftLine.position.set(bayX - 3.5, SIDEWALK_HEIGHT + 0.035, bayZ);
  const rightLine = new THREE.Mesh(sideStripGeo, borderMat);
  rightLine.position.set(bayX + 3.5, SIDEWALK_HEIGHT + 0.035, bayZ);
  const backLine = new THREE.Mesh(endStripGeo, borderMat);
  backLine.position.set(bayX, SIDEWALK_HEIGHT + 0.035, bayZ + 4.0);
  group.add(leftLine, rightLine, backLine);

  // Overhead hydraulic service arch framing the bay (wide enough for SUV drive-in)
  const archPostGeo = ctx.trackGeo(new THREE.BoxGeometry(0.38, 4.3, 0.38));
  const postL = new THREE.Mesh(archPostGeo, cyanMat);
  postL.position.set(bayX - 3.5, SIDEWALK_HEIGHT + 2.15, bayZ + 2.6);
  const postR = new THREE.Mesh(archPostGeo, cyanMat);
  postR.position.set(bayX + 3.5, SIDEWALK_HEIGHT + 2.15, bayZ + 2.6);
  const crossBeam = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(7.4, 0.52, 0.56)), shutterMat);
  crossBeam.position.set(bayX, SIDEWALK_HEIGHT + 4.35, bayZ + 2.6);
  const lightBar = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(6.4, 0.16, 0.24)), serviceGlowMat);
  lightBar.position.set(bayX, SIDEWALK_HEIGHT + 4.04, bayZ + 2.6);
  group.add(postL, postR, crossBeam, lightBar);

  // Mechanic signboard mounted on overhead gantry facing North (-Z road)
  const mechSignMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({ map: ctx.textures.signs.mechanic, roughness: 0.4 }),
  );
  const mechSign = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(6.4, 1.35, 0.2)), mechSignMat);
  mechSign.position.set(bayX, SIDEWALK_HEIGHT + 5.2, bayZ + 2.6);
  mechSign.rotation.y = Math.PI;
  group.add(mechSign);

  // Red rolling tool cabinet & stacked spare tires cleanly outside parking lane
  const chest = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(1.15, 1.15, 0.65)), toolRedMat);
  chest.position.set(bayX - 4.8, SIDEWALK_HEIGHT + 0.58, bayZ + 2.4);
  chest.castShadow = true;
  group.add(chest);
  const tireGeo = ctx.trackGeo(new THREE.TorusGeometry(0.32, 0.14, 8, 14));
  tireGeo.rotateX(Math.PI / 2);
  [0, 0.24, 0.48].forEach((ty) => {
    const t = new THREE.Mesh(tireGeo, tireMat);
    t.position.set(bayX - 4.8, SIDEWALK_HEIGHT + 0.14 + ty, bayZ + 0.9);
    group.add(t);
  });

  ctx.colliders.push({
    id: 'mechanic_tools',
    minX: bayX - 5.5,
    maxX: bayX - 4.1,
    minZ: bayZ + 0.4,
    maxZ: bayZ + 2.9,
    maxY: SIDEWALK_HEIGHT + 1.3,
    kind: 'prop',
  });

  ctx.colliders.push({
    id: 'garage_hall',
    label: 'Bhai Garage',
    minX: cx - hallW / 2,
    maxX: cx + hallW / 2,
    minZ: cz + 5 - hallD / 2,
    maxZ: cz + 5 + hallD / 2,
    maxY: SIDEWALK_HEIGHT + hallH + 1.2,
    kind: 'building',
  });

  return group;
}
