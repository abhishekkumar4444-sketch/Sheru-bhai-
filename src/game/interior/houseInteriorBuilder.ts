import * as THREE from 'three';
import type { ColliderBox, InteriorInteractKind } from '../types';

export interface InteriorInteractable {
  id: string;
  kind: InteriorInteractKind;
  x: number;
  z: number;
  radius: number;
  getLabel: () => { label: string; sublabel?: string };
}

export interface BuiltInterior {
  root: THREE.Group;
  colliders: ColliderBox[];
  doorCollider: ColliderBox;
  spawnPos: { x: number; z: number; yaw: number };
  interactables: InteriorInteractable[];
  setDoorOpen: (open: boolean) => void;
  update: (dt: number, elapsed: number, playerX: number, playerZ: number) => void;
  toggleTv?: () => boolean;
  toggleFridge?: () => boolean;
  dispose: () => void;
}

function createWoodTileTexture(baseHex: string, groutHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = groutHex;
  ctx.lineWidth = 3;
  for (let i = 0; i <= 256; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.04})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 3);
  return tex;
}

function createTvScreenTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 144;
  const ctx = c.getContext('2d')!;
  const bg = ctx.createLinearGradient(0, 0, 256, 144);
  bg.addColorStop(0, '#0f3460');
  bg.addColorStop(0.55, '#1e6091');
  bg.addColorStop(1, '#e07136');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 144);

  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SHERU TV · LIVE', 128, 56);

  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '13px sans-serif';
  ctx.fillText('Nagar City Cricket Highlights', 128, 86);

  ctx.fillStyle = '#22c55e';
  ctx.fillRect(42, 108, 172, 8);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createExitSignTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 48;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0f5132';
  ctx.fillRect(0, 0, 128, 48);
  ctx.strokeStyle = '#6ee7b7';
  ctx.lineWidth = 4;
  ctx.strokeRect(3, 3, 122, 42);
  ctx.fillStyle = '#ecfdf5';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', 64, 25);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Lightweight, furnished Indian-modern house interior (12m × 10m × 3.8m)
 * with bedroom, living room, dining table & 4 chairs, kitchen & interactive fridge,
 * interactive TV, wardrobe cupboard, ceiling fan, exit door, and strict AABB colliders.
 */
export function buildHouseInterior(variant: 'safehouse' | 'colony_home'): BuiltInterior {
  const root = new THREE.Group();
  root.name = `interior_house_${variant}`;

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const colliders: ColliderBox[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  const W = 12;
  const D = 10;
  const H = 3.8;
  const isVilla = variant === 'safehouse';

  // Shared materials for Android efficiency
  const floorTex = trackTex(
    createWoodTileTexture(isVilla ? '#e7dcc8' : '#dfc8a8', isVilla ? '#c7b89c' : '#b79d7b'),
  );
  const floorMat = trackMat(new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.78 }));
  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: isVilla ? 0xf4efe6 : 0xf2ead7,
      roughness: 0.88,
      side: THREE.DoubleSide,
    }),
  );
  const wainscotMat = trackMat(
    new THREE.MeshStandardMaterial({ color: isVilla ? 0x6c4c34 : 0x7d583a, roughness: 0.72 }),
  );
  const ceilingMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf7f5f0, roughness: 0.94 }));
  const woodDarkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4d3524, roughness: 0.65 }));
  const woodMidMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x865938, roughness: 0.68 }));
  const fabricMat = trackMat(
    new THREE.MeshStandardMaterial({ color: isVilla ? 0x264653 : 0x8d4a3b, roughness: 0.9 }),
  );
  const cushionMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe6a14c, roughness: 0.88 }));
  const sheetMat = trackMat(
    new THREE.MeshStandardMaterial({ color: isVilla ? 0x1e3a5f : 0x2f6f5e, roughness: 0.9 }),
  );
  const pillowMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf5f0e6, roughness: 0.92 }));
  const steelMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xcbd2d9, roughness: 0.28, metalness: 0.78 }),
  );
  const blackMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.42, metalness: 0.35 }),
  );
  const lampGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff3c4,
      emissive: 0xffd27a,
      emissiveIntensity: 1.0,
      roughness: 0.2,
    }),
  );

  // Indoor warm lighting (zero shadow map overhead, pure bright coziness on Android)
  const roomHemi = new THREE.HemisphereLight(0xfff4de, 0x8e7960, 0.95);
  roomHemi.position.set(0, H, 0);
  root.add(roomHemi);

  const mainLight = new THREE.PointLight(0xffe7c2, 1.5, 22, 1.2);
  mainLight.position.set(0, H - 0.55, 0);
  root.add(mainLight);

  const bedroomLight = new THREE.PointLight(0xffcf94, 0.9, 10, 1.4);
  bedroomLight.position.set(-4.1, 2.2, -3.4);
  root.add(bedroomLight);

  // Floor & ceiling
  const floor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(W, D)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  root.add(floor);

  const ceiling = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(W, D)), ceilingMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = H;
  root.add(ceiling);

  // Recessed ceiling light panels
  const panelGeo = trackGeo(new THREE.BoxGeometry(1.4, 0.08, 0.5));
  [-2.8, 2.8].forEach((px) => {
    const p = new THREE.Mesh(panelGeo, lampGlowMat);
    p.position.set(px, H - 0.05, 0);
    root.add(p);
  });

  // Spinning ceiling fan
  const fanPivot = new THREE.Group();
  fanPivot.position.set(0, H - 0.42, 0.3);
  const fanRod = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.4, 8)), steelMat);
  fanRod.position.y = 0.2;
  const fanHub = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.1, 12)), woodDarkMat);
  const bladeGeo = trackGeo(new THREE.BoxGeometry(1.15, 0.03, 0.16));
  for (let i = 0; i < 3; i++) {
    const blade = new THREE.Mesh(bladeGeo, woodMidMat);
    const a = (i / 3) * Math.PI * 2;
    blade.position.set(Math.cos(a) * 0.65, 0, Math.sin(a) * 0.65);
    blade.rotation.y = -a;
    fanPivot.add(blade);
  }
  fanPivot.add(fanRod, fanHub);
  root.add(fanPivot);

  // --- Perimeter Walls with solid AABB colliders (door opening on South wall z = +D/2) ---
  const wallThick = 0.28;
  const addWall = (
    id: string,
    x: number,
    z: number,
    w: number,
    d: number,
    h = H,
    includeWainscot = true,
  ) => {
    const m = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), wallMat);
    m.position.set(x, h / 2, z);
    m.receiveShadow = true;
    root.add(m);
    if (includeWainscot) {
      const band = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(w + 0.02, 0.85, d + 0.02)),
        wainscotMat,
      );
      band.position.set(x, 0.425, z);
      root.add(band);
    }
    colliders.push({
      id,
      minX: x - w / 2,
      maxX: x + w / 2,
      minZ: z - d / 2,
      maxZ: z + d / 2,
      maxY: H,
      kind: 'building',
    });
  };

  addWall('in_wall_n', 0, -D / 2, W, wallThick);
  addWall('in_wall_w', -W / 2, 0, wallThick, D);
  addWall('in_wall_e', W / 2, 0, wallThick, D);
  // South wall split around 1.5m doorway centered at x = 0
  addWall('in_wall_sw', -3.375, D / 2, 5.25, wallThick);
  addWall('in_wall_se', 3.375, D / 2, 5.25, wallThick);
  // Lintel above exit door
  const lintel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.56, H - 2.35, wallThick)), wallMat);
  lintel.position.set(0, 2.35 + (H - 2.35) / 2, D / 2);
  root.add(lintel);

  // Subtle decorative wall art frame on North wall
  const artFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 1.15, 0.08)), woodDarkMat);
  artFrame.position.set(0.0, 2.15, -D / 2 + 0.18);
  const artInner = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.88, 0.92, 0.09)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xe07136, roughness: 0.7 })),
  );
  artInner.position.set(0.0, 2.15, -D / 2 + 0.19);
  root.add(artFrame, artInner);

  // Clear glowing EXIT sign & mat + animated hinged wooden Exit Door
  const exitSignTex = trackTex(createExitSignTexture());
  const exitSign = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.92, 0.34, 0.1)),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: exitSignTex,
        emissive: 0x34d399,
        emissiveIntensity: 0.55,
        roughness: 0.3,
      }),
    ),
  );
  exitSign.position.set(0, 2.66, D / 2 - 0.16);
  root.add(exitSign);

  const matMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.45, 0.03, 0.85)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x7c3e26, roughness: 0.95 })),
  );
  matMesh.position.set(0, 0.015, D / 2 - 0.65);
  root.add(matMesh);

  const doorHinge = new THREE.Group();
  doorHinge.position.set(-0.72, 0, D / 2 - 0.04);
  const doorLeaf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.44, 2.32, 0.1)), woodDarkMat);
  doorLeaf.position.set(0.72, 1.16, 0);
  const doorKnob = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.055, 8, 8)), steelMat);
  doorKnob.position.set(1.24, 1.05, -0.08);
  doorHinge.add(doorLeaf, doorKnob);
  root.add(doorHinge);

  // Closed-door collider (shifted far away while swinging open!)
  const doorCollider: ColliderBox = {
    id: 'in_exit_door',
    minX: -0.78,
    maxX: 0.78,
    minZ: D / 2 - 0.25,
    maxZ: D / 2 + 0.25,
    maxY: 2.35,
    kind: 'building',
  };
  colliders.push(doorCollider);

  // --- 1. Bedroom Zone (Left-Back corner) ---
  const addFurnitureBox = (
    id: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    registerCollider = true,
  ) => {
    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);
    if (registerCollider) {
      colliders.push({
        id,
        minX: x - w / 2,
        maxX: x + w / 2,
        minZ: z - d / 2,
        maxZ: z + d / 2,
        maxY: y + h / 2,
        kind: 'prop',
      });
    }
    return mesh;
  };

  // Double bed frame, mattress, blanket, pillows & headboard
  addFurnitureBox('bed_frame', -4.2, 0.24, -3.45, 2.2, 0.48, 2.55, woodDarkMat);
  addFurnitureBox('bed_mattress', -4.2, 0.56, -3.45, 2.04, 0.24, 2.38, pillowMat, false);
  addFurnitureBox('bed_blanket', -4.2, 0.7, -3.05, 2.08, 0.08, 1.55, sheetMat, false);
  addFurnitureBox('bed_headboard', -4.2, 0.92, -4.72, 2.25, 1.15, 0.14, woodMidMat, false);
  addFurnitureBox('bed_pillow_l', -4.68, 0.74, -4.22, 0.74, 0.16, 0.44, pillowMat, false);
  addFurnitureBox('bed_pillow_r', -3.72, 0.74, -4.22, 0.74, 0.16, 0.44, pillowMat, false);

  // Nightstand & bedside lamp
  addFurnitureBox('nightstand', -2.6, 0.3, -4.25, 0.62, 0.6, 0.56, woodMidMat);
  const lampBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.15, 0.14, 10)), steelMat);
  lampBase.position.set(-2.6, 0.67, -4.25);
  const lampShade = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.2, 0.24, 10)), lampGlowMat);
  lampShade.position.set(-2.6, 0.88, -4.25);
  root.add(lampBase, lampShade);

  // Tall Wardrobe / Cupboard along West wall
  addFurnitureBox('wardrobe', -5.42, 1.12, 0.2, 0.76, 2.24, 1.85, woodDarkMat);
  const handleGeo = trackGeo(new THREE.BoxGeometry(0.04, 0.28, 0.04));
  const h1 = new THREE.Mesh(handleGeo, steelMat);
  h1.position.set(-5.02, 1.12, 0.08);
  const h2 = new THREE.Mesh(handleGeo, steelMat);
  h2.position.set(-5.02, 1.12, 0.32);
  root.add(h1, h2);

  // --- 2. Dining Area (Center-Left) ---
  addFurnitureBox('dining_table', -2.6, 0.74, 2.2, 1.8, 0.1, 1.15, woodMidMat);
  const legGeo = trackGeo(new THREE.BoxGeometry(0.1, 0.72, 0.1));
  [
    [-3.35, 1.72],
    [-1.85, 1.72],
    [-3.35, 2.68],
    [-1.85, 2.68],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(legGeo, woodDarkMat);
    leg.position.set(lx, 0.36, lz);
    root.add(leg);
  });
  // Fruit bowl centerpiece on dining table
  const bowl = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.22, 0.12, 0.12, 10)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 })),
  );
  bowl.position.set(-2.6, 0.85, 2.2);
  root.add(bowl);

  // 4 Dining chairs
  const chairSpots: Array<[number, number, number]> = [
    [-3.0, 1.38, 0],
    [-2.2, 1.38, 0],
    [-3.0, 3.02, Math.PI],
    [-2.2, 3.02, Math.PI],
  ];
  chairSpots.forEach(([cx, cz, ry]) => {
    const chair = new THREE.Group();
    chair.position.set(cx, 0, cz);
    chair.rotation.y = ry;
    const seat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.08, 0.46)), woodMidMat);
    seat.position.y = 0.46;
    const back = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.52, 0.07)), woodDarkMat);
    back.position.set(0, 0.74, -0.2);
    const cLegGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.46, 0.06));
    [
      [-0.18, -0.18],
      [0.18, -0.18],
      [-0.18, 0.18],
      [0.18, 0.18],
    ].forEach(([ox, oz]) => {
      const l = new THREE.Mesh(cLegGeo, woodDarkMat);
      l.position.set(ox, 0.23, oz);
      chair.add(l);
    });
    chair.add(seat, back);
    root.add(chair);
  });

  // --- 3. Living Room Zone (Right-Front) ---
  // Area rug
  const rug = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(3.5, 0.025, 2.4)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xa44a3f, roughness: 0.96 })),
  );
  rug.position.set(3.2, 0.015, 1.4);
  root.add(rug);

  // Sofa facing North toward the TV wall
  addFurnitureBox('sofa_seat', 3.4, 0.24, 2.55, 2.8, 0.48, 0.95, fabricMat);
  addFurnitureBox('sofa_back', 3.4, 0.68, 2.95, 2.8, 0.58, 0.22, fabricMat, false);
  addFurnitureBox('sofa_arm_l', 2.08, 0.52, 2.55, 0.22, 0.42, 0.95, fabricMat, false);
  addFurnitureBox('sofa_arm_r', 4.72, 0.52, 2.55, 0.22, 0.42, 0.95, fabricMat, false);
  addFurnitureBox('cushion_l', 2.75, 0.58, 2.75, 0.46, 0.3, 0.16, cushionMat, false);
  addFurnitureBox('cushion_r', 4.05, 0.58, 2.75, 0.46, 0.3, 0.16, cushionMat, false);

  // Coffee table in front of sofa
  addFurnitureBox('coffee_table', 3.4, 0.36, 1.25, 1.45, 0.08, 0.72, woodDarkMat);
  const ctLeg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 0.32, 0.48)), steelMat);
  ctLeg.position.set(3.4, 0.16, 1.25);
  root.add(ctLeg);

  // --- 4. Entertainment Wall & Interactive TV (East-North-Center) ---
  addFurnitureBox('tv_stand', 3.4, 0.28, -0.5, 2.2, 0.56, 0.56, woodDarkMat);
  const tvBezel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.72, 1.0, 0.09)), blackMat);
  tvBezel.position.set(3.4, 1.12, -0.56);
  root.add(tvBezel);

  const tvTex = trackTex(createTvScreenTexture());
  const tvScreenMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x101820,
      map: tvTex,
      emissive: 0x60a5fa,
      emissiveMap: tvTex,
      emissiveIntensity: 0.0,
      roughness: 0.16,
    }),
  );
  const tvScreen = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.58, 0.88)), tvScreenMat);
  tvScreen.position.set(3.4, 1.12, -0.51);
  root.add(tvScreen);

  // --- 5. Kitchen Zone & Interactive Refrigerator (Back-Right) ---
  addFurnitureBox('kitchen_counter', 2.25, 0.46, -4.35, 3.6, 0.92, 0.95, woodDarkMat);
  const counterTop = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(3.7, 0.08, 1.04)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x2f363d, roughness: 0.35 })),
  );
  counterTop.position.set(2.25, 0.95, -4.35);
  root.add(counterTop);

  // Sink basin & stove burners
  const sink = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.75, 0.04, 0.55)), steelMat);
  sink.position.set(1.2, 1.0, -4.35);
  root.add(sink);
  const burnerGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.03, 10));
  [
    [2.75, -4.2],
    [3.25, -4.2],
    [3.0, -4.52],
  ].forEach(([bx, bz]) => {
    const b = new THREE.Mesh(burnerGeo, blackMat);
    b.position.set(bx, 1.01, bz);
    root.add(b);
  });

  // Upper kitchen cupboards
  addFurnitureBox('kitchen_cupboards', 2.25, 2.55, -4.58, 3.4, 0.95, 0.52, woodMidMat, false);

  // Interactive Refrigerator (right-back corner)
  const fridgeBody = new THREE.Group();
  fridgeBody.position.set(4.85, 0, -4.35);
  const fridgeShell = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.05, 2.05, 0.85)), steelMat);
  fridgeShell.position.y = 1.025;
  fridgeShell.castShadow = true;
  // Warm lit interior visible when fridge door swings open
  const fridgeInterior = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.88, 1.75)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        emissive: 0xbae6fd,
        emissiveIntensity: 0.75,
      }),
    ),
  );
  fridgeInterior.position.set(0, 1.05, 0.43);

  const fridgeDoorHinge = new THREE.Group();
  fridgeDoorHinge.position.set(-0.52, 0, 0.44);
  const fridgeDoor = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.04, 1.98, 0.09)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xd9e2ec, roughness: 0.24, metalness: 0.76 })),
  );
  fridgeDoor.position.set(0.52, 1.02, 0.02);
  const fridgeHandle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.55, 0.06)), blackMat);
  fridgeHandle.position.set(0.92, 1.25, 0.09);
  fridgeDoorHinge.add(fridgeDoor, fridgeHandle);
  fridgeBody.add(fridgeShell, fridgeInterior, fridgeDoorHinge);
  root.add(fridgeBody);
  colliders.push({
    id: 'fridge_collider',
    minX: 4.3,
    maxX: 5.4,
    minZ: -4.85,
    maxZ: -3.85,
    maxY: 2.1,
    kind: 'prop',
  });

  // Potted indoor plant decor near East entrance corner
  const pot = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.28, 0.2, 0.48, 10)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.85 })),
  );
  pot.position.set(5.1, 0.24, 3.9);
  const foliage = new THREE.Mesh(
    trackGeo(new THREE.DodecahedronGeometry(0.42, 0)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x2d6a4f, roughness: 0.85 })),
  );
  foliage.position.set(5.1, 0.82, 3.9);
  root.add(pot, foliage);

  // State toggles
  let doorTargetOpen = false;
  let doorAngle = 0;
  let tvOn = true;
  let fridgeOpen = false;
  let fridgeAngle = 0;
  tvScreenMat.emissiveIntensity = 0.85;

  const setDoorOpen = (open: boolean) => {
    doorTargetOpen = open;
    if (open) {
      doorCollider.minX = 999;
      doorCollider.maxX = 999;
    } else {
      doorCollider.minX = -0.78;
      doorCollider.maxX = 0.78;
    }
  };

  const interactables: InteriorInteractable[] = [
    {
      id: 'house_exit',
      kind: 'exit',
      x: 0,
      z: D / 2 - 0.85,
      radius: 1.9,
      getLabel: () => ({ label: 'Exit House', sublabel: 'Return to City' }),
    },
    {
      id: 'house_bed',
      kind: 'bed',
      x: -4.2,
      z: -2.0,
      radius: 2.0,
      getLabel: () => ({ label: 'Sleep on Bed', sublabel: 'Rest & Recover' }),
    },
    {
      id: 'house_tv',
      kind: 'tv',
      x: 3.4,
      z: 0.3,
      radius: 1.9,
      getLabel: () => ({ label: tvOn ? 'Turn Off TV' : 'Turn On TV', sublabel: 'Living Room TV' }),
    },
    {
      id: 'house_fridge',
      kind: 'fridge',
      x: 4.8,
      z: -3.4,
      radius: 1.85,
      getLabel: () => ({
        label: fridgeOpen ? 'Close Fridge' : 'Open Fridge',
        sublabel: 'Kitchen Snacks',
      }),
    },
    {
      id: 'house_wardrobe',
      kind: 'wardrobe',
      x: -4.6,
      z: 0.2,
      radius: 1.75,
      getLabel: () => ({ label: 'Open Wardrobe', sublabel: 'Change Outfit' }),
    },
    {
      id: 'house_sofa',
      kind: 'sofa',
      x: 3.4,
      z: 1.9,
      radius: 1.8,
      getLabel: () => ({ label: 'Sit on Sofa', sublabel: 'Living Room' }),
    },
    {
      id: 'house_chair',
      kind: 'chair',
      x: -3.0,
      z: 1.25,
      radius: 1.55,
      getLabel: () => ({ label: 'Sit on Chair', sublabel: 'Dining Area' }),
    },
    {
      id: 'house_table',
      kind: 'table',
      x: -2.1,
      z: 2.2,
      radius: 1.45,
      getLabel: () => ({ label: 'Check Dining Table', sublabel: 'Fresh Fruit Bowl' }),
    },
  ];

  return {
    root,
    colliders,
    doorCollider,
    spawnPos: { x: 0, z: D / 2 - 1.55, yaw: Math.PI },
    interactables,
    setDoorOpen,
    toggleTv: () => {
      tvOn = !tvOn;
      tvScreenMat.emissiveIntensity = tvOn ? 0.85 : 0.0;
      tvScreenMat.color.setHex(tvOn ? 0xffffff : 0x101820);
      return tvOn;
    },
    toggleFridge: () => {
      fridgeOpen = !fridgeOpen;
      return fridgeOpen;
    },
    update: (dt, elapsed) => {
      fanPivot.rotation.y += dt * 4.5;
      const targetDoor = doorTargetOpen ? -1.45 : 0;
      doorAngle = THREE.MathUtils.damp(doorAngle, targetDoor, 10, dt);
      doorHinge.rotation.y = doorAngle;

      const targetFridge = fridgeOpen ? 1.55 : 0;
      fridgeAngle = THREE.MathUtils.damp(fridgeAngle, targetFridge, 10, dt);
      fridgeDoorHinge.rotation.y = fridgeAngle;

      if (tvOn) {
        tvScreenMat.emissiveIntensity = 0.78 + Math.sin(elapsed * 5.2) * 0.1;
      }
    },
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
