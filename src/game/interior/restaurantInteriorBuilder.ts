import * as THREE from 'three';
import type { ColliderBox } from '../types';
import type { BuiltInterior, InteriorInteractable } from './houseInteriorBuilder';

export type RestaurantVariant = 'royal_cafe' | 'sheru_restaurant' | 'fresh_food_shop';

function createTileFloorTexture(colorA: string, colorB: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const size = 64;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? colorA : colorB;
      ctx.fillRect(x * size, y * size, size, size);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 4);
  return tex;
}

function createMenuBoardTexture(title: string, accent: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 220;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#182026';
  ctx.fillRect(0, 0, 512, 220);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 204);

  ctx.fillStyle = accent;
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 48);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Burger · 35c', 42, 98);
  ctx.fillText('Pizza Slice · 55c', 42, 134);
  ctx.fillText('Club Sandwich · 28c', 42, 170);

  ctx.fillText('Mango Juice · 22c', 284, 98);
  ctx.fillText('Fruit Bowl · 25c', 284, 134);
  ctx.fillText('Cold Water · 12c', 284, 170);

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
 * Cozy furnished restaurant / café / food shop interior (11.5m × 9.8m × 3.9m)
 * with order counter, glowing chalkboard menu, friendly chef/barista, two sit-and-rest
 * dining tables with placeholder food platters, exit door, and strict AABB colliders.
 */
export function buildRestaurantInterior(variant: RestaurantVariant): BuiltInterior {
  const root = new THREE.Group();
  root.name = `interior_restaurant_${variant}`;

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

  const W = 11.5;
  const D = 9.8;
  const H = 3.9;

  const theme =
    variant === 'royal_cafe'
      ? {
          title: 'ROYAL CAFÉ & BAKERY',
          brandHex: 0x9a4b26,
          accentStr: '#fbbf24',
          floorA: '#efe6d8',
          floorB: '#dfd1bd',
        }
      : variant === 'sheru_restaurant'
        ? {
            title: 'SHERU SPICE RESTAURANT',
            brandHex: 0x9f2d20,
            accentStr: '#fb923c',
            floorA: '#f2e8df',
            floorB: '#d9c5b4',
          }
        : {
            title: 'FRESH BITE FOOD SHOP',
            brandHex: 0x166534,
            accentStr: '#4ade80',
            floorA: '#edf2ee',
            floorB: '#d4e2d8',
          };

  const floorTex = trackTex(createTileFloorTexture(theme.floorA, theme.floorB));
  const floorMat = trackMat(new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.65 }));
  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf7f2e9, roughness: 0.86, side: THREE.DoubleSide }),
  );
  const brandMat = trackMat(new THREE.MeshStandardMaterial({ color: theme.brandHex, roughness: 0.58 }));
  const woodMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x6b442a, roughness: 0.68 }));
  const darkWoodMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x422a1a, roughness: 0.72 }));
  const counterTopMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf3eee6, roughness: 0.34 }));
  const cushionMat = trackMat(new THREE.MeshStandardMaterial({ color: theme.brandHex, roughness: 0.76 }));
  const ceilingMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfaf7f2, roughness: 0.94 }));
  const lampGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff7dc,
      emissive: 0xffd27a,
      emissiveIntensity: 1.1,
    }),
  );

  // Warm inviting dining illumination
  const hemi = new THREE.HemisphereLight(0xfff5e4, 0x8b6e55, 1.05);
  root.add(hemi);
  const mainLight = new THREE.PointLight(0xffe7c2, 1.4, 24, 1.15);
  mainLight.position.set(0, H - 0.55, 0.2);
  root.add(mainLight);

  // Floor & ceiling
  const floor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(W, D)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  root.add(floor);

  const ceiling = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(W, D)), ceilingMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = H;
  root.add(ceiling);

  // Hanging warm pendant lamps over dining tables
  const cordGeo = trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.7, 6));
  const shadeGeo = trackGeo(new THREE.ConeGeometry(0.32, 0.26, 12));
  const bulbGeo = trackGeo(new THREE.SphereGeometry(0.09, 8, 8));
  [
    [-2.8, 1.1],
    [2.8, 1.1],
    [0, -2.1],
  ].forEach(([lx, lz]) => {
    const cord = new THREE.Mesh(cordGeo, darkWoodMat);
    cord.position.set(lx, H - 0.35, lz);
    const shade = new THREE.Mesh(shadeGeo, brandMat);
    shade.position.set(lx, H - 0.75, lz);
    const bulb = new THREE.Mesh(bulbGeo, lampGlowMat);
    bulb.position.set(lx, H - 0.86, lz);
    root.add(cord, shade, bulb);
  });

  // Perimeter walls with doorway opening on south wall
  const wallThick = 0.28;
  const addWall = (id: string, x: number, z: number, w: number, d: number) => {
    const m = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, H, d)), wallMat);
    m.position.set(x, H / 2, z);
    root.add(m);
    const trim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.02, 0.38, d + 0.02)), brandMat);
    trim.position.set(x, 0.19, z);
    root.add(trim);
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

  addWall('rest_wall_n', 0, -D / 2, W, wallThick);
  addWall('rest_wall_w', -W / 2, 0, wallThick, D);
  addWall('rest_wall_e', W / 2, 0, wallThick, D);
  addWall('rest_wall_sw', -3.3, D / 2, 4.9, wallThick);
  addWall('rest_wall_se', 3.3, D / 2, 4.9, wallThick);
  const lintel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, H - 2.38, wallThick)), wallMat);
  lintel.position.set(0, 2.38 + (H - 2.38) / 2, D / 2);
  root.add(lintel);

  // Back wall menu chalkboard
  const menuTex = trackTex(createMenuBoardTexture(theme.title, theme.accentStr));
  const menuBoard = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(5.6, 2.05, 0.12)),
    trackMat(new THREE.MeshStandardMaterial({ map: menuTex, roughness: 0.45 })),
  );
  menuBoard.position.set(0, 2.48, -D / 2 + 0.22);
  root.add(menuBoard);

  // Exit sign & animated door
  const exitTex = trackTex(createExitSignTexture());
  const exitSign = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.92, 0.34, 0.1)),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: exitTex,
        emissive: 0x34d399,
        emissiveIntensity: 0.55,
      }),
    ),
  );
  exitSign.position.set(0, 2.72, D / 2 - 0.16);
  root.add(exitSign);

  const doorHinge = new THREE.Group();
  doorHinge.position.set(-0.78, 0, D / 2 - 0.04);
  const doorFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.56, 2.34, 0.09)), brandMat);
  doorFrame.position.set(0.78, 1.17, 0);
  const doorGlass = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.18, 1.66, 0.11)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfde68a,
        transparent: true,
        opacity: 0.32,
        roughness: 0.15,
      }),
    ),
  );
  doorGlass.position.set(0.78, 1.32, 0);
  doorHinge.add(doorFrame, doorGlass);
  root.add(doorHinge);

  const doorCollider: ColliderBox = {
    id: 'rest_exit_door',
    minX: -0.84,
    maxX: 0.84,
    minZ: D / 2 - 0.25,
    maxZ: D / 2 + 0.25,
    maxY: 2.35,
    kind: 'building',
  };
  colliders.push(doorCollider);

  // Order Counter & Placeholder Display Case
  const counter = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.6, 1.02, 0.92)), brandMat);
  counter.position.set(0, 0.51, -2.55);
  counter.castShadow = true;
  counter.receiveShadow = true;
  const counterTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.74, 0.08, 1.04)), counterTopMat);
  counterTop.position.set(0, 1.06, -2.55);
  const displayCase = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.4, 0.48, 0.65)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.38,
        roughness: 0.08,
      }),
    ),
  );
  displayCase.position.set(-1.35, 1.34, -2.55);
  // Placeholder pastries inside glass case
  const pastryMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.6 }));
  const pastryGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.13, 0.12, 10));
  [-1.65, -1.35, -1.05].forEach((px) => {
    const p = new THREE.Mesh(pastryGeo, pastryMat);
    p.position.set(px, 1.18, -2.55);
    root.add(p);
  });
  root.add(counter, counterTop, displayCase);
  colliders.push({
    id: 'rest_counter',
    minX: -2.4,
    maxX: 2.4,
    minZ: -3.1,
    maxZ: -2.0,
    maxY: 1.2,
    kind: 'prop',
  });

  // Chef / Barista NPC behind counter
  const chef = new THREE.Group();
  chef.position.set(0.35, 0, -3.55);
  const skinMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xc28a62, roughness: 0.72 }));
  const coatMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfefefe, roughness: 0.8 }));
  const hatMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85 }));
  const torso = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.25, 0.68, 10)), coatMat);
  torso.position.y = 1.18;
  const apron = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.56, 0.14)), brandMat);
  apron.position.set(0, 1.12, 0.16);
  const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.17, 10, 10)), skinMat);
  head.position.y = 1.72;
  const hat = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.14, 0.22, 10)), hatMat);
  hat.position.y = 1.94;
  const armGeo = trackGeo(new THREE.CapsuleGeometry(0.06, 0.34, 4, 8));
  const armL = new THREE.Mesh(armGeo, coatMat);
  armL.position.set(-0.28, 1.18, 0.04);
  const armR = new THREE.Mesh(armGeo, coatMat);
  armR.position.set(0.28, 1.18, 0.04);
  chef.add(torso, apron, head, hat, armL, armR);
  root.add(chef);

  // Two Sit-and-Rest Dining Tables with Chairs & Placeholder Food Platters
  const buildDiningSet = (idPrefix: string, tx: number, tz: number) => {
    const tabletop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 0.08, 1.15)), woodMat);
    tabletop.position.set(tx, 0.78, tz);
    tabletop.castShadow = true;
    tabletop.receiveShadow = true;
    const ped = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.12, 0.18, 0.76, 10)), darkWoodMat);
    ped.position.set(tx, 0.38, tz);
    const plate = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.18, 0.15, 0.03, 14)),
      counterTopMat,
    );
    plate.position.set(tx - 0.28, 0.84, tz);
    const cup = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.06, 0.05, 0.16, 10)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 })),
    );
    cup.position.set(tx + 0.32, 0.9, tz + 0.08);
    root.add(tabletop, ped, plate, cup);

    // Seating chairs (player sits facing table on the front-south chair)
    const chairOffsets = [
      { cx: tx, cz: tz + 0.88, yaw: Math.PI },
      { cx: tx, cz: tz - 0.88, yaw: 0 },
    ];
    chairOffsets.forEach((ch, idx) => {
      const seat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.56, 0.08, 0.52)), cushionMat);
      seat.position.set(ch.cx, 0.46, ch.cz);
      const back = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.56, 0.52, 0.08)), darkWoodMat);
      back.position.set(ch.cx, 0.72, ch.cz + (idx === 0 ? 0.24 : -0.24));
      const legGeo = trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 0.45, 6));
      [
        [-0.22, -0.2],
        [0.22, -0.2],
        [-0.22, 0.2],
        [0.22, 0.2],
      ].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(legGeo, darkWoodMat);
        leg.position.set(ch.cx + lx, 0.225, ch.cz + lz);
        root.add(leg);
      });
      root.add(seat, back);
    });

    colliders.push({
      id: `${idPrefix}_table`,
      minX: tx - 0.92,
      maxX: tx + 0.92,
      minZ: tz - 0.62,
      maxZ: tz + 0.62,
      maxY: 0.95,
      kind: 'prop',
    });
  };

  buildDiningSet('rest_l', -2.8, 1.1);
  buildDiningSet('rest_r', 2.8, 1.1);

  let doorTargetOpen = false;
  let doorAngle = 0;

  const setDoorOpen = (open: boolean) => {
    doorTargetOpen = open;
    if (open) {
      doorCollider.minX = 999;
      doorCollider.maxX = 999;
    } else {
      doorCollider.minX = -0.84;
      doorCollider.maxX = 0.84;
    }
  };

  const interactables: InteriorInteractable[] = [
    {
      id: 'rest_exit',
      kind: 'exit',
      x: 0,
      z: D / 2 - 0.85,
      radius: 1.9,
      getLabel: () => ({ label: 'Exit to City', sublabel: theme.title }),
    },
    {
      id: 'rest_order_counter',
      kind: 'restaurant_counter',
      x: 0,
      z: -1.3,
      radius: 3.0,
      getLabel: () => ({
        label: 'Order Food & Drinks',
        sublabel: 'Burger, Pizza, Juice & More',
      }),
    },
    {
      id: 'rest_table_left',
      kind: 'restaurant_chair_l',
      x: -2.8,
      z: 2.25,
      radius: 1.55,
      getLabel: () => ({
        label: 'Sit & Rest',
        sublabel: 'Restore Energy at Table',
      }),
    },
    {
      id: 'rest_table_right',
      kind: 'restaurant_chair_r',
      x: 2.8,
      z: 2.25,
      radius: 1.55,
      getLabel: () => ({
        label: 'Sit & Rest',
        sublabel: 'Restore Energy at Table',
      }),
    },
  ];

  return {
    root,
    colliders,
    doorCollider,
    spawnPos: { x: 0, z: D / 2 - 1.55, yaw: Math.PI },
    interactables,
    setDoorOpen,
    update: (dt, elapsed, playerX, playerZ) => {
      const targetDoor = doorTargetOpen ? -1.45 : 0;
      doorAngle = THREE.MathUtils.damp(doorAngle, targetDoor, 10, dt);
      doorHinge.rotation.y = doorAngle;

      const dist = Math.hypot(playerX - chef.position.x, playerZ - chef.position.z);
      const targetYaw = Math.atan2(playerX - chef.position.x, playerZ - chef.position.z);
      let dYaw = targetYaw - chef.rotation.y;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      chef.rotation.y += THREE.MathUtils.clamp(dYaw, -0.8, 0.8) * Math.min(1, 5 * dt);
      torso.scale.y = 1 + Math.sin(elapsed * 2.1) * 0.018;
      armR.rotation.x = THREE.MathUtils.damp(
        armR.rotation.x,
        dist < 3.8 ? -1.75 + Math.sin(elapsed * 6.0) * 0.22 : 0,
        9,
        dt,
      );
    },
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
