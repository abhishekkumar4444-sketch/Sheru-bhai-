import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';
import type {
  ColliderBox,
  GraphicsQuality,
  MinimapBuilding,
  MinimapData,
} from './types';
import {
  buildCityParkSection,
  buildGarageSection,
  buildPetrolStationSection,
  buildResidentialSection,
  buildSafeHouseSection,
  type SectionBuilderContext,
} from './world/cityProps';
import {
  buildRoadLayout,
  cityGroundHeightAt,
  MINIMAP_LANDMARKS,
  OUTER_RING_CENTER,
  PLAYABLE_HALF_SIZE,
  resolveDistrict,
  ROUNDABOUT_RADIUS,
  SIDEWALK_BLOCKS,
  SIDEWALK_HEIGHT,
  INNER_RING_CENTER,
} from './world/worldLayout';

export { PLAYABLE_HALF_SIZE, SIDEWALK_HEIGHT };

interface BuildingSpec {
  id: string;
  label: string;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  facadeIdx: number;
  roofColor: number;
  mapColor: string;
  awningColor?: number;
  awningSide?: 'north' | 'south' | 'east' | 'west';
  signKey?: string;
  hasWaterTank?: boolean;
  hasStairHouse?: boolean;
  hasUpperSetback?: boolean;
}

const CITY_BUILDINGS: BuildingSpec[] = [
  // Inner NW Block: Market Bazaar
  { id: 'b_chai', label: 'Chai Corner', x: -21, z: -22, w: 13, d: 11, h: 9.2, facadeIdx: 0, roofColor: 0x9b8c79, mapColor: '#d9c1a0', awningColor: 0x206a5d, awningSide: 'south', signKey: 'chai', hasWaterTank: true },
  { id: 'b_bazaar', label: 'Super Bazaar', x: -37, z: -22, w: 14, d: 12, h: 13, facadeIdx: 1, roofColor: 0x8e6454, mapColor: '#c97b5d', awningColor: 0xa63a2b, awningSide: 'south', signKey: 'bazaar', hasStairHouse: true },
  { id: 'b_nw_apt', label: 'Shanti Apartments', x: -29, z: -38, w: 23, d: 11, h: 17.5, facadeIdx: 3, roofColor: 0xa48e68, mapColor: '#d8b26a', hasWaterTank: true, hasUpperSetback: true },

  // Inner NE Block: Talkies Lane & Medical
  { id: 'b_cinema', label: 'Sheru Talkies', x: 23, z: -22, w: 16, d: 12, h: 14.2, facadeIdx: 4, roofColor: 0x5c6670, mapColor: '#98a6b2', awningColor: 0xc24938, awningSide: 'west', signKey: 'cinema', hasUpperSetback: true },
  { id: 'b_medical', label: 'City Medical', x: 40, z: -22, w: 11, d: 11, h: 10.8, facadeIdx: 2, roofColor: 0x6f8587, mapColor: '#7ea1a3', awningColor: 0x1c7864, awningSide: 'south', signKey: 'medical', hasWaterTank: true },
  { id: 'b_ne_tower', label: 'Surya Heights', x: 29, z: -38, w: 20, d: 11, h: 21, facadeIdx: 5, roofColor: 0x998077, mapColor: '#d8b3a6', hasStairHouse: true, hasWaterTank: true },

  // Inner SW Block: Bakery Square
  { id: 'b_bakery', label: 'Royal Bakery', x: -21, z: 22, w: 13, d: 11, h: 10.2, facadeIdx: 3, roofColor: 0x9d845c, mapColor: '#d8b26a', awningColor: 0x8d4a26, awningSide: 'north', signKey: 'bakery', hasWaterTank: true },
  { id: 'b_sw_plaza', label: 'Kiran Bhawan', x: -37, z: 22, w: 13, d: 13, h: 15.8, facadeIdx: 0, roofColor: 0x94836e, mapColor: '#dfccb0', hasStairHouse: true },
  { id: 'b_sw_res', label: 'Nirmala Niwas', x: -28, z: 38, w: 24, d: 11, h: 12.2, facadeIdx: 5, roofColor: 0x9b8077, mapColor: '#d8b3a6', hasWaterTank: true },

  // Inner SE Block: Motors District
  { id: 'b_motors', label: 'Auto Showroom', x: 23, z: 22, w: 15, d: 12, h: 9.2, facadeIdx: 2, roofColor: 0x67797b, mapColor: '#7ea1a3', awningColor: 0xd97724, awningSide: 'north', signKey: 'garage', hasWaterTank: true },
  { id: 'b_se_office', label: 'Metro Chambers', x: 40, z: 24, w: 12, d: 14, h: 19, facadeIdx: 4, roofColor: 0x5c6670, mapColor: '#b8c0c7', hasUpperSetback: true, hasStairHouse: true },
  { id: 'b_se_block', label: 'Anand Residency', x: 28, z: 39, w: 21, d: 11, h: 13.8, facadeIdx: 1, roofColor: 0x8e6454, mapColor: '#c97b5d', hasWaterTank: true },

  // Outer Decorative Skyline Blocks (North, West, South, East strips)
  { id: 'b_out_n1', label: 'North Arcade', x: -29, z: -81, w: 24, d: 16, h: 16.5, facadeIdx: 1, roofColor: 0x8e6454, mapColor: '#c97b5d', hasWaterTank: true, hasUpperSetback: true },
  { id: 'b_out_n2', label: 'Metro Tower N', x: 28, z: -81, w: 22, d: 16, h: 24, facadeIdx: 4, roofColor: 0x58626c, mapColor: '#98a6b2', hasStairHouse: true, hasWaterTank: true },
  { id: 'b_out_w1', label: 'West Plaza', x: -81, z: -29, w: 18, d: 22, h: 14.5, facadeIdx: 0, roofColor: 0x968570, mapColor: '#d0bc9f', hasWaterTank: true },
  { id: 'b_out_w2', label: 'West Residency', x: -81, z: 29, w: 18, d: 24, h: 17, facadeIdx: 5, roofColor: 0x998077, mapColor: '#d8b3a6', hasStairHouse: true },
  { id: 'b_out_e1', label: 'East Tech Park', x: 81, z: -29, w: 18, d: 22, h: 20, facadeIdx: 2, roofColor: 0x67797b, mapColor: '#7ea1a3', hasUpperSetback: true },
  { id: 'b_out_s1', label: 'South Arcade', x: -29, z: 81, w: 24, d: 16, h: 14, facadeIdx: 3, roofColor: 0xa48e68, mapColor: '#d8b26a', hasWaterTank: true },
  { id: 'b_out_s2', label: 'South View Tower', x: 28, z: 81, w: 22, d: 16, h: 22, facadeIdx: 4, roofColor: 0x58626c, mapColor: '#b8c0c7', hasStairHouse: true },
];

interface MapSectionRef {
  group: THREE.Group;
  centerX: number;
  centerZ: number;
}

export interface BuiltCityWorld {
  root: THREE.Group;
  colliders: ColliderBox[];
  minimapData: MinimapData;
  groundHeightAt: (x: number, z: number) => number;
  getDistrictInfo: (x: number, z: number) => { id: string; name: string; subtitle: string };
  setNightFactor: (factor: number) => void;
  setWetness: (wetness: number) => void;
  updateSectionVisibility: (focusX: number, focusZ: number, quality: GraphicsQuality) => void;
  dispose: () => void;
}

export function buildCityWorld(textures: ProceduralTextureSet): BuiltCityWorld {
  const root = new THREE.Group();
  root.name = 'expanded_city_world';
  const colliders: ColliderBox[] = [];
  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];
  const emissiveNightMats: THREE.MeshStandardMaterial[] = [];
  const sections: MapSectionRef[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMats.push(m);
    return m;
  };

  // --- Shared PBR Materials ---
  const grassMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.grass, roughness: 0.94 }));
  const asphaltMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.asphalt,
      roughnessMap: textures.asphaltRoughness,
      roughness: 0.92,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const sidewalkMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.sidewalk, roughness: 0.86 }));
  const plazaMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.plazaTile,
      roughness: 0.8,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const laneLineMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe6bd5c,
      roughness: 0.72,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  const zebraMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xeae5dc,
      roughness: 0.78,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  const stoneMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd1c4ae, roughness: 0.82 }));
  const darkConcreteMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x62676c, roughness: 0.85 }));
  const brassMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xc99c49, roughness: 0.28, metalness: 0.86 }));
  const waterTankMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x262d36, roughness: 0.48 }));
  const poleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b444e, roughness: 0.42, metalness: 0.72 }));

  const lampBulbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff0c8,
      emissive: 0xffd27d,
      emissiveIntensity: 0.4,
      roughness: 0.25,
    }),
  );
  emissiveNightMats.push(lampBulbMat);

  const facadeMaterials = textures.facades.map((tex, idx) => {
    const m = trackMat(
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: idx === 4 ? 0.56 : 0.82,
        metalness: idx === 4 ? 0.28 : 0.05,
        envMapIntensity: idx === 4 ? 1.35 : 1.0,
        emissive: 0x382810,
        emissiveIntensity: 0,
      }),
    );
    emissiveNightMats.push(m);
    return m;
  });

  // --- 1. Expansive Ground & Distant Horizon Hills ---
  const groundMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(760, 760)), grassMat);
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.receiveShadow = true;
  root.add(groundMesh);

  const hillMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x627752, roughness: 0.96 }));
  const hillGeo = trackGeo(new THREE.ConeGeometry(54, 28, 9));
  const hillCount = 16;
  const hillInstanced = new THREE.InstancedMesh(hillGeo, hillMat, hillCount);
  const dummy = new THREE.Object3D();
  const tintColor = new THREE.Color();
  for (let i = 0; i < hillCount; i++) {
    const angle = (i / hillCount) * Math.PI * 2 + (i % 2) * 0.14;
    const dist = 235 + (i % 3) * 32;
    const sx = 1.2 + (i % 4) * 0.3;
    const sy = 0.7 + (i % 3) * 0.42;
    dummy.position.set(Math.cos(angle) * dist, 13 * sy - 2, Math.sin(angle) * dist);
    dummy.scale.set(sx, sy, sx * 0.9);
    dummy.rotation.y = angle;
    dummy.updateMatrix();
    hillInstanced.setMatrixAt(i, dummy.matrix);
    tintColor.setHSL(0.25 + (i % 3) * 0.015, 0.16, 0.36 + (i % 2) * 0.04);
    hillInstanced.setColorAt(i, tintColor);
  }
  hillInstanced.instanceMatrix.needsUpdate = true;
  if (hillInstanced.instanceColor) hillInstanced.instanceColor.needsUpdate = true;
  hillInstanced.computeBoundingSphere();
  root.add(hillInstanced);

  // --- 2. Connected Road Network (Central Cross + Inner Ring + Outer Ring) ---
  const roadLayout = buildRoadLayout();
  roadLayout.forEach((r) => {
    const geo = trackGeo(new THREE.PlaneGeometry(r.width, r.depth));
    const mesh = new THREE.Mesh(geo, asphaltMat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(r.x, 0.025, r.z);
    mesh.receiveShadow = true;
    root.add(mesh);
  });

  // Roundabout asphalt at central Sheru Chowk
  const roundaboutAsphalt = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(ROUNDABOUT_RADIUS + 4, 28)),
    asphaltMat,
  );
  roundaboutAsphalt.rotation.x = -Math.PI / 2;
  roundaboutAsphalt.position.set(0, 0.03, 0);
  roundaboutAsphalt.receiveShadow = true;
  root.add(roundaboutAsphalt);

  // Instanced dashed lane markings across entire city road grid
  const dashPositions: Array<{ x: number; z: number; rotY: number }> = [];
  for (let p = -98; p <= 98; p += 8) {
    if (Math.abs(p) < 17 || Math.abs(Math.abs(p) - INNER_RING_CENTER) < 9) continue;
    dashPositions.push({ x: 0, z: p, rotY: 0 });
    dashPositions.push({ x: p, z: 0, rotY: Math.PI / 2 });
  }
  [INNER_RING_CENTER, OUTER_RING_CENTER].forEach((ring) => {
    for (let p = -96; p <= 96; p += 9) {
      if (Math.abs(p) < 10 || Math.abs(Math.abs(p) - INNER_RING_CENTER) < 8) continue;
      dashPositions.push({ x: p, z: -ring, rotY: Math.PI / 2 });
      dashPositions.push({ x: p, z: ring, rotY: Math.PI / 2 });
      dashPositions.push({ x: -ring, z: p, rotY: 0 });
      dashPositions.push({ x: ring, z: p, rotY: 0 });
    }
  });
  const dashGeo = trackGeo(new THREE.PlaneGeometry(0.28, 3.4));
  dashGeo.rotateX(-Math.PI / 2);
  const dashMesh = new THREE.InstancedMesh(dashGeo, laneLineMat, dashPositions.length);
  dashPositions.forEach((d, idx) => {
    dummy.position.set(d.x, 0.042, d.z);
    dummy.rotation.set(0, d.rotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    dashMesh.setMatrixAt(idx, dummy.matrix);
  });
  dashMesh.instanceMatrix.needsUpdate = true;
  dashMesh.computeBoundingSphere();
  root.add(dashMesh);

  // Zebra crosswalk stripes around Sheru Chowk and inner ring intersections
  const zebraGeo = trackGeo(new THREE.PlaneGeometry(0.65, 3.2));
  zebraGeo.rotateX(-Math.PI / 2);
  const zebraStripes: Array<{ x: number; z: number; rotY: number }> = [];
  for (let s = -4.2; s <= 4.2; s += 1.4) {
    zebraStripes.push({ x: s, z: -16.2, rotY: 0 });
    zebraStripes.push({ x: s, z: 16.2, rotY: 0 });
    zebraStripes.push({ x: -16.2, z: s, rotY: Math.PI / 2 });
    zebraStripes.push({ x: 16.2, z: s, rotY: Math.PI / 2 });
    // Inner ring crossings
    zebraStripes.push({ x: s, z: -49.2, rotY: 0 });
    zebraStripes.push({ x: s, z: 49.2, rotY: 0 });
    zebraStripes.push({ x: -49.2, z: s, rotY: Math.PI / 2 });
    zebraStripes.push({ x: 49.2, z: s, rotY: Math.PI / 2 });
  }
  const zebraMesh = new THREE.InstancedMesh(zebraGeo, zebraMat, zebraStripes.length);
  zebraStripes.forEach((zItem, idx) => {
    dummy.position.set(zItem.x, 0.043, zItem.z);
    dummy.rotation.set(0, zItem.rotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    zebraMesh.setMatrixAt(idx, dummy.matrix);
  });
  zebraMesh.instanceMatrix.needsUpdate = true;
  zebraMesh.computeBoundingSphere();
  root.add(zebraMesh);

  // --- 3. Elevated Sidewalks ---
  SIDEWALK_BLOCKS.forEach((blk) => {
    const mesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(blk.w, SIDEWALK_HEIGHT, blk.d)),
      sidewalkMat,
    );
    mesh.position.set(blk.x, SIDEWALK_HEIGHT / 2, blk.z);
    mesh.receiveShadow = true;
    root.add(mesh);
  });

  // --- 4. Central Landmark: Sheru Chowk Roundabout Plaza ---
  const islandGroup = new THREE.Group();
  const islandBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(7.2, 7.6, 0.24, 24)), plazaMat);
  islandBase.position.y = 0.12;
  islandBase.receiveShadow = true;
  islandGroup.add(islandBase);

  const curbRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(7.3, 0.18, 8, 28)), stoneMat);
  curbRing.rotation.x = Math.PI / 2;
  curbRing.position.y = 0.22;
  islandGroup.add(curbRing);

  const ped1 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.6, 3.0, 0.55, 12)), stoneMat);
  ped1.position.y = 0.5;
  ped1.castShadow = true;
  islandGroup.add(ped1);

  const ped2 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.4, 1.85, 1.5, 10)), darkConcreteMat);
  ped2.position.y = 1.52;
  ped2.castShadow = true;
  islandGroup.add(ped2);

  const crestRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.45, 0.12, 8, 24)), brassMat);
  crestRing.rotation.x = Math.PI / 4;
  crestRing.position.y = 3.25;
  islandGroup.add(crestRing);

  const crestCore = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.68, 0)), brassMat);
  crestCore.position.y = 3.25;
  islandGroup.add(crestCore);

  const chowkSignMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.signs.chowk, roughness: 0.46 }));
  const chowkSignGeo = trackGeo(new THREE.BoxGeometry(3.2, 0.95, 0.16));
  const chowkSignSouth = new THREE.Mesh(chowkSignGeo, chowkSignMat);
  chowkSignSouth.position.set(0, 1.62, 1.78);
  const chowkSignNorth = new THREE.Mesh(chowkSignGeo, chowkSignMat);
  chowkSignNorth.position.set(0, 1.62, -1.78);
  chowkSignNorth.rotation.y = Math.PI;
  islandGroup.add(chowkSignSouth, chowkSignNorth);

  root.add(islandGroup);

  colliders.push({
    id: 'chowk_monument',
    label: 'Sheru Chowk Monument',
    minX: -2.8,
    maxX: 2.8,
    minZ: -2.8,
    maxZ: 2.8,
    maxY: 4.5,
    kind: 'prop',
  });

  // --- 5. Main City & Outer Skyline Buildings ---
  const minimapBuildings: MinimapBuilding[] = [];
  CITY_BUILDINGS.forEach((spec) => {
    const bGroup = new THREE.Group();
    const baseY = SIDEWALK_HEIGHT;
    bGroup.position.set(spec.x, baseY, spec.z);

    const bodyMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(spec.w, spec.h, spec.d)),
      facadeMaterials[spec.facadeIdx % facadeMaterials.length],
    );
    bodyMesh.position.y = spec.h / 2;
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    bGroup.add(bodyMesh);

    const roofMat = trackMat(new THREE.MeshStandardMaterial({ color: spec.roofColor, roughness: 0.9 }));
    const parapet = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(spec.w + 0.5, 0.65, spec.d + 0.5)), roofMat);
    parapet.position.y = spec.h + 0.25;
    bGroup.add(parapet);

    const plinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(spec.w + 0.36, 0.85, spec.d + 0.36)), darkConcreteMat);
    plinth.position.y = 0.425;
    bGroup.add(plinth);

    let topY = spec.h + 0.58;
    if (spec.hasUpperSetback) {
      const upper = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(spec.w * 0.58, 3.2, spec.d * 0.56)),
        facadeMaterials[(spec.facadeIdx + 1) % facadeMaterials.length],
      );
      upper.position.y = spec.h + 1.9;
      bGroup.add(upper);
      topY = spec.h + 3.5;
    }

    if (spec.hasStairHouse) {
      const stair = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 2.4, 3.2)), stoneMat);
      stair.position.set(spec.w * 0.22, topY + 1.15, -spec.d * 0.18);
      bGroup.add(stair);
    }

    if (spec.hasWaterTank) {
      const tank = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.85, 0.85, 1.55, 8)), waterTankMat);
      tank.position.set(-spec.w * 0.24, topY + 0.85, spec.d * 0.18);
      bGroup.add(tank);
    }

    if (spec.awningColor && spec.awningSide) {
      const awningMat = trackMat(new THREE.MeshStandardMaterial({ color: spec.awningColor, roughness: 0.72 }));
      const isNS = spec.awningSide === 'north' || spec.awningSide === 'south';
      const awningDepth = 2.0;
      const awning = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(isNS ? spec.w * 0.78 : awningDepth, 0.22, isNS ? awningDepth : spec.d * 0.78)),
        awningMat,
      );
      const offsetSign = spec.awningSide === 'south' || spec.awningSide === 'east' ? 1 : -1;
      awning.position.set(
        isNS ? 0 : offsetSign * (spec.w / 2 + awningDepth / 2 - 0.1),
        3.25,
        isNS ? offsetSign * (spec.d / 2 + awningDepth / 2 - 0.1) : 0,
      );
      bGroup.add(awning);

      if (spec.signKey && textures.signs[spec.signKey]) {
        const signMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.signs[spec.signKey], roughness: 0.45 }));
        const signW = Math.min(isNS ? spec.w * 0.68 : spec.d * 0.68, 7.6);
        const signMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(signW, 1.9, 0.24)), signMat);
        signMesh.position.set(
          isNS ? 0 : offsetSign * (spec.w / 2 + 0.18),
          4.55,
          isNS ? offsetSign * (spec.d / 2 + 0.18) : 0,
        );
        if (spec.awningSide === 'north') signMesh.rotation.y = Math.PI;
        if (spec.awningSide === 'east') signMesh.rotation.y = Math.PI / 2;
        if (spec.awningSide === 'west') signMesh.rotation.y = -Math.PI / 2;
        bGroup.add(signMesh);
      }
    }

    root.add(bGroup);

    colliders.push({
      id: spec.id,
      label: spec.label,
      minX: spec.x - spec.w / 2,
      maxX: spec.x + spec.w / 2,
      minZ: spec.z - spec.d / 2,
      maxZ: spec.z + spec.d / 2,
      maxY: baseY + spec.h,
      kind: 'building',
    });

    minimapBuildings.push({
      x: spec.x,
      z: spec.z,
      width: spec.w,
      depth: spec.d,
      color: spec.mapColor,
    });
  });

  // --- 6. Modular District Sections (with distance-based visibility culling for Android) ---
  const secCtx: SectionBuilderContext = {
    trackGeo,
    trackMat,
    colliders,
    emissiveNightMats,
    textures,
  };

  const residential = buildResidentialSection(secCtx);
  const park = buildCityParkSection(secCtx);
  const safeHouse = buildSafeHouseSection(secCtx);
  const petrol = buildPetrolStationSection(secCtx);
  const garage = buildGarageSection(secCtx);

  root.add(residential, park, safeHouse, petrol, garage);
  sections.push(
    { group: residential, centerX: -81, centerZ: 81 },
    { group: park, centerX: 81, centerZ: -81 },
    { group: safeHouse, centerX: -81, centerZ: -81 },
    { group: petrol, centerX: 81, centerZ: 29 },
    { group: garage, centerX: 81, centerZ: 81 },
  );

  // Add key landmark silhouettes onto the minimap
  minimapBuildings.push(
    { x: -81, z: -88, width: 19, depth: 12, color: '#e8e0cf' }, // Safe House villa
    { x: 81, z: -81, width: 34, depth: 34, color: '#3f7640' }, // City Park green zone
    { x: 78, z: 29, width: 20, depth: 14, color: '#c8322b' }, // Petrol canopy
    { x: 81, z: 86, width: 24, depth: 15, color: '#5c6a74' }, // Garage hall
    { x: -90, z: 72, width: 9.5, depth: 8.2, color: '#e8d5bc' },
    { x: -72, z: 72, width: 9.0, depth: 8.0, color: '#d4e2e0' },
    { x: -90, z: 90, width: 9.6, depth: 8.4, color: '#e8c7b8' },
    { x: -72, z: 90, width: 9.2, depth: 8.2, color: '#e5d3a3' },
  );

  // --- 7. Trees Across Boulevards, City Park & Horizon (InstancedMesh) ---
  const treeCoords: Array<[number, number]> = [
    // Sheru Chowk corners
    [-14, -14], [14, -14], [-14, 14], [14, 14],
    // Inner avenues
    [-11.5, -34], [11.5, -34], [-11.5, 34], [11.5, 34],
    [-34, -11.5], [34, -11.5], [-34, 11.5], [34, 11.5],
    // Lush City Park grove (around central fountain)
    [68, -68], [76, -66], [86, -66], [94, -68],
    [67, -77], [95, -77], [67, -86], [95, -86],
    [68, -94], [76, -96], [86, -96], [94, -94],
    // Residential Colony shade trees
    [-97, 66], [-65, 66], [-97, 96], [-65, 96],
    // Safe House garden corners
    [-94, -68], [-68, -68],
    // Outer avenue scenic framing
    [-114, -84], [-114, -30], [-114, 30], [-114, 84],
    [114, -84], [114, -30], [114, 30], [114, 84],
    [-84, -114], [-28, -114], [28, -114], [84, -114],
    [-84, 114], [-28, 114], [28, 114], [84, 114],
  ];

  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.36, 3.2, 6));
  const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x624a36, roughness: 0.92 }));
  const canopyGeo = trackGeo(new THREE.DodecahedronGeometry(2.15, 0));
  const canopyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4b7e3c, roughness: 0.86 }));

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
  const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCoords.length);
  trunks.castShadow = true;
  canopies.castShadow = true;

  treeCoords.forEach(([tx, tz], i) => {
    const scale = 0.84 + ((i * 31) % 10) * 0.036;
    const baseY = cityGroundHeightAt(tx, tz);
    dummy.position.set(tx, baseY + 1.55 * scale, tz);
    dummy.rotation.set(0, (i * 1.1) % (Math.PI * 2), 0);
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, baseY + 3.85 * scale, tz);
    dummy.scale.set(scale * 1.1, scale * 0.9, scale * 1.05);
    dummy.updateMatrix();
    canopies.setMatrixAt(i, dummy.matrix);

    tintColor.setHSL(0.27 + (i % 3) * 0.025, 0.34, 0.35 + (i % 4) * 0.03);
    canopies.setColorAt(i, tintColor);

    if (Math.abs(tx) < PLAYABLE_HALF_SIZE - 4 && Math.abs(tz) < PLAYABLE_HALF_SIZE - 4) {
      colliders.push({
        id: `tree_${i}`,
        minX: tx - 0.48,
        maxX: tx + 0.48,
        minZ: tz - 0.48,
        maxZ: tz + 0.48,
        maxY: 4,
        kind: 'prop',
      });
    }
  });
  trunks.instanceMatrix.needsUpdate = true;
  canopies.instanceMatrix.needsUpdate = true;
  if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
  trunks.computeBoundingSphere();
  canopies.computeBoundingSphere();
  root.add(trunks, canopies);

  // --- 8. Streetlamps Across All Boulevards & Ring Roads (InstancedMesh) ---
  const lampSpots: Array<{ x: number; z: number; rot: number }> = [];
  [-26, 26, -78, 78].forEach((p) => {
    lampSpots.push({ x: -8.5, z: p, rot: Math.PI / 2 });
    lampSpots.push({ x: 8.5, z: p, rot: -Math.PI / 2 });
    lampSpots.push({ x: p, z: -8.5, rot: 0 });
    lampSpots.push({ x: p, z: 8.5, rot: Math.PI });
  });
  // Park lamps
  lampSpots.push(
    { x: 73, z: -73, rot: 0 },
    { x: 89, z: -73, rot: 0 },
    { x: 73, z: -89, rot: Math.PI },
    { x: 89, z: -89, rot: Math.PI },
  );

  const poleGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.14, 6.2, 6));
  const armGeo = trackGeo(new THREE.BoxGeometry(0.12, 0.1, 1.5));
  const bulbGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.14, 0.62));

  const poles = new THREE.InstancedMesh(poleGeo, poleMat, lampSpots.length);
  const arms = new THREE.InstancedMesh(armGeo, poleMat, lampSpots.length);
  const bulbs = new THREE.InstancedMesh(bulbGeo, lampBulbMat, lampSpots.length);

  lampSpots.forEach((l, i) => {
    dummy.position.set(l.x, 3.1, l.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poles.setMatrixAt(i, dummy.matrix);

    dummy.position.set(l.x + Math.sin(l.rot) * 0.65, 6.18, l.z + Math.cos(l.rot) * 0.65);
    dummy.rotation.set(0, l.rot, 0);
    dummy.updateMatrix();
    arms.setMatrixAt(i, dummy.matrix);

    dummy.position.set(l.x + Math.sin(l.rot) * 1.25, 6.08, l.z + Math.cos(l.rot) * 1.25);
    dummy.rotation.set(0, l.rot, 0);
    dummy.updateMatrix();
    bulbs.setMatrixAt(i, dummy.matrix);
  });
  poles.instanceMatrix.needsUpdate = true;
  arms.instanceMatrix.needsUpdate = true;
  bulbs.instanceMatrix.needsUpdate = true;
  poles.computeBoundingSphere();
  arms.computeBoundingSphere();
  bulbs.computeBoundingSphere();
  root.add(poles, arms, bulbs);

  // --- 9. Outer Perimeter Guardrails (±118m) ---
  const railGeo = trackGeo(new THREE.BoxGeometry(18, 0.72, 0.45));
  const railMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb7b1a6, roughness: 0.88 }));
  const railSpots: Array<{ x: number; z: number; rotY: number }> = [];
  for (let p = -104; p <= 104; p += 20) {
    railSpots.push({ x: p, z: -PLAYABLE_HALF_SIZE, rotY: 0 });
    railSpots.push({ x: p, z: PLAYABLE_HALF_SIZE, rotY: 0 });
    railSpots.push({ x: -PLAYABLE_HALF_SIZE, z: p, rotY: Math.PI / 2 });
    railSpots.push({ x: PLAYABLE_HALF_SIZE, z: p, rotY: Math.PI / 2 });
  }
  const rails = new THREE.InstancedMesh(railGeo, railMat, railSpots.length);
  railSpots.forEach((r, i) => {
    dummy.position.set(r.x, 0.36, r.z);
    dummy.rotation.set(0, r.rotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    rails.setMatrixAt(i, dummy.matrix);
  });
  rails.instanceMatrix.needsUpdate = true;
  rails.computeBoundingSphere();
  root.add(rails);

  // Night emissive controller (illuminates streetlights, house windows, petrol pumps, garage bay)
  const setNightFactor = (factor: number): void => {
    lampBulbMat.emissiveIntensity = 0.35 + factor * 2.4;
    emissiveNightMats.forEach((m) => {
      if (m === lampBulbMat) return;
      if (facadeMaterials.includes(m)) {
        m.emissiveIntensity = factor * 0.28;
      } else {
        m.emissiveIntensity = 0.1 + factor * 0.95;
      }
    });
  };

  // Wet road controller for rain reflections (zero extra render passes / bloom)
  const setWetness = (wetness: number): void => {
    const w = THREE.MathUtils.clamp(wetness, 0, 1);
    asphaltMat.roughness = THREE.MathUtils.lerp(0.92, 0.25, w);
    asphaltMat.metalness = THREE.MathUtils.lerp(0.04, 0.22, w);
    asphaltMat.envMapIntensity = THREE.MathUtils.lerp(1.0, 2.05, w);
    sidewalkMat.roughness = THREE.MathUtils.lerp(0.86, 0.44, w);
    sidewalkMat.envMapIntensity = THREE.MathUtils.lerp(1.0, 1.45, w);
    plazaMat.roughness = THREE.MathUtils.lerp(0.8, 0.36, w);
    plazaMat.envMapIntensity = THREE.MathUtils.lerp(1.0, 1.55, w);
  };

  // Distance-based visibility culling for outer district sections scaled to Android graphics tier
  const updateSectionVisibility = (
    focusX: number,
    focusZ: number,
    quality: GraphicsQuality,
  ): void => {
    const cullDistSq =
      quality === 'low' ? 120 * 120 : quality === 'medium' ? 170 * 170 : 220 * 220;
    for (let i = 0; i < sections.length; i++) {
      const s = sections[i];
      const dx = s.centerX - focusX;
      const dz = s.centerZ - focusZ;
      s.group.visible = dx * dx + dz * dz <= cullDistSq;
    }
  };

  return {
    root,
    colliders,
    minimapData: {
      worldHalfSize: PLAYABLE_HALF_SIZE,
      roads: roadLayout,
      buildings: minimapBuildings,
      landmarks: MINIMAP_LANDMARKS,
      roundaboutRadius: ROUNDABOUT_RADIUS * 0.6,
    },
    groundHeightAt: cityGroundHeightAt,
    getDistrictInfo: resolveDistrict,
    setNightFactor,
    setWetness,
    updateSectionVisibility,
    dispose: () => {
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
    },
  };
}
