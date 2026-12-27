import * as THREE from 'three';
import type { ColliderBox } from '../types';
import type { BuiltInterior, InteriorInteractable } from './houseInteriorBuilder';

function createCheckeredFloorTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const size = 64;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#ebe7de' : '#d5cfc2';
      ctx.fillRect(x * size, y * size, size, size);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 3);
  return tex;
}

function createShopHeaderTexture(title: string, bg: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 96);
  ctx.fillStyle = '#fde68a';
  ctx.fillRect(0, 84, 512, 12);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 42px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 46);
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
 * Lightweight Indian grocery / general store interior (11m × 9.5m × 3.8m)
 * stocked with colorful reusable product shelves, checkout counter, friendly
 * shopkeeper NPC, exit door, and strict AABB collision walls.
 */
export function buildShopInterior(variant: 'super_bazaar' | 'general_store'): BuiltInterior {
  const root = new THREE.Group();
  root.name = `interior_shop_${variant}`;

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

  const W = 11;
  const D = 9.5;
  const H = 3.8;
  const isBazaar = variant === 'super_bazaar';
  const brandColor = isBazaar ? '#9b2c2c' : '#1d5c50';
  const titleText = isBazaar ? 'SUPER BAZAAR · BUY & SELL' : 'GENERAL STORE · BUY & SELL';

  const floorTex = trackTex(createCheckeredFloorTexture());
  const floorMat = trackMat(new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.68 }));
  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.85, side: THREE.DoubleSide }),
  );
  const brandMat = trackMat(new THREE.MeshStandardMaterial({ color: brandColor, roughness: 0.6 }));
  const ceilingMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfaf9f5, roughness: 0.94 }));
  const shelfMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd0d7de, roughness: 0.55, metalness: 0.25 }));
  const counterMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b4958, roughness: 0.6 }));
  const woodMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x6f4b2f, roughness: 0.7 }));
  const lightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xeef6ff,
      emissiveIntensity: 1.0,
    }),
  );

  // Clean bright retail lighting
  const hemi = new THREE.HemisphereLight(0xf6faff, 0x998e7c, 1.05);
  root.add(hemi);
  const ceilingPoint = new THREE.PointLight(0xffffff, 1.35, 22, 1.15);
  ceilingPoint.position.set(0, H - 0.5, 0);
  root.add(ceilingPoint);

  // Floor & ceiling
  const floor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(W, D)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  root.add(floor);

  const ceiling = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(W, D)), ceilingMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = H;
  root.add(ceiling);

  // LED Ceiling Strip Lights
  const stripGeo = trackGeo(new THREE.BoxGeometry(3.2, 0.08, 0.3));
  [-2.6, 2.6].forEach((sx) => {
    const strip = new THREE.Mesh(stripGeo, lightMat);
    strip.position.set(sx, H - 0.05, 0);
    root.add(strip);
  });

  // Perimeter walls
  const wallThick = 0.28;
  const addWall = (id: string, x: number, z: number, w: number, d: number) => {
    const m = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, H, d)), wallMat);
    m.position.set(x, H / 2, z);
    root.add(m);
    const stripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.02, 0.45, d + 0.02)), brandMat);
    stripe.position.set(x, 3.1, z);
    root.add(stripe);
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

  addWall('shop_wall_n', 0, -D / 2, W, wallThick);
  addWall('shop_wall_w', -W / 2, 0, wallThick, D);
  addWall('shop_wall_e', W / 2, 0, wallThick, D);
  addWall('shop_wall_sw', -3.15, D / 2, 4.7, wallThick);
  addWall('shop_wall_se', 3.15, D / 2, 4.7, wallThick);
  const lintel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.64, H - 2.35, wallThick)), wallMat);
  lintel.position.set(0, 2.35 + (H - 2.35) / 2, D / 2);
  root.add(lintel);

  // Back wall brand header sign
  const headerTex = trackTex(createShopHeaderTexture(titleText, brandColor));
  const headerSign = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(6.8, 1.1, 0.12)),
    trackMat(new THREE.MeshStandardMaterial({ map: headerTex, roughness: 0.4 })),
  );
  headerSign.position.set(0, 2.55, -D / 2 + 0.2);
  root.add(headerSign);

  // Exit Sign & Swinging Glass-Framed Shop Door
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
  exitSign.position.set(0, 2.66, D / 2 - 0.16);
  root.add(exitSign);

  const doorHinge = new THREE.Group();
  doorHinge.position.set(-0.76, 0, D / 2 - 0.04);
  const doorFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.52, 2.32, 0.09)), brandMat);
  doorFrame.position.set(0.76, 1.16, 0);
  const doorGlass = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.16, 1.65, 0.11)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xbae6fd,
        transparent: true,
        opacity: 0.42,
        roughness: 0.12,
      }),
    ),
  );
  doorGlass.position.set(0.76, 1.32, 0);
  doorHinge.add(doorFrame, doorGlass);
  root.add(doorHinge);

  const doorCollider: ColliderBox = {
    id: 'shop_exit_door',
    minX: -0.82,
    maxX: 0.82,
    minZ: D / 2 - 0.25,
    maxZ: D / 2 + 0.25,
    maxY: 2.35,
    kind: 'building',
  };
  colliders.push(doorCollider);

  // --- Shared Product Materials (minimal draw overhead!) ---
  const prodColors = [0x38bdf8, 0xfbbf24, 0xfb923c, 0x4ade80, 0xf472b6, 0x60a5fa, 0x2dd4bf, 0xef4444];
  const prodMats = prodColors.map((hex) =>
    trackMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.48 })),
  );
  const boxGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.34, 0.22));
  const bottleGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.09, 0.32, 8));

  const buildShelfUnit = (id: string, x: number, z: number, lenZ: number, rotY = 0) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;

    const back = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 2.0, lenZ)), shelfMat);
    back.position.set(-0.26, 1.0, 0);
    g.add(back);

    const levels = [0.22, 0.78, 1.34, 1.9];
    levels.forEach((ly, li) => {
      const plank = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.62, 0.06, lenZ)), shelfMat);
      plank.position.set(0, ly, 0);
      g.add(plank);
      // Populate rows of bottles/boxes on the lower 3 shelves
      if (li < 3) {
        const count = Math.floor(lenZ / 0.42);
        for (let i = 0; i < count; i++) {
          const pz = -lenZ / 2 + 0.3 + i * 0.42;
          const isBottle = (li + i) % 3 === 0;
          const mat = prodMats[(li * 3 + i) % prodMats.length];
          const item = new THREE.Mesh(isBottle ? bottleGeo : boxGeo, mat);
          item.position.set(0.06, ly + (isBottle ? 0.19 : 0.2), pz);
          g.add(item);
        }
      }
    });
    root.add(g);

    const swap = Math.abs(Math.sin(rotY)) > 0.7;
    const hw = (swap ? lenZ : 0.7) / 2;
    const hd = (swap ? 0.7 : lenZ) / 2;
    colliders.push({
      id,
      minX: x - hw,
      maxX: x + hw,
      minZ: z - hd,
      maxZ: z + hd,
      maxY: 2.05,
      kind: 'prop',
    });
  };

  // Left wall grocery racks (Drinks, Snacks, Household)
  buildShelfUnit('shelf_w_1', -4.9, -1.6, 3.2, 0);
  buildShelfUnit('shelf_w_2', -4.9, 2.0, 2.6, 0);

  // Right wall display racks (Clothes & Phone Accessories)
  buildShelfUnit('shelf_e_1', 4.9, -1.6, 3.2, Math.PI);
  buildShelfUnit('shelf_e_2', 4.9, 2.0, 2.6, Math.PI);

  // Center aisle fruits crate display
  const crateBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 0.72, 1.3)), woodMat);
  crateBase.position.set(-2.2, 0.36, 0.8);
  root.add(crateBase);
  const fruitGeo = trackGeo(new THREE.SphereGeometry(0.11, 8, 8));
  for (let fx = -0.85; fx <= 0.85; fx += 0.34) {
    for (let fz = -0.4; fz <= 0.4; fz += 0.4) {
      const f = new THREE.Mesh(fruitGeo, prodMats[Math.round((fx + fz) * 10 + 10) % 4]);
      f.position.set(-2.2 + fx, 0.82, 0.8 + fz);
      root.add(f);
    }
  }
  colliders.push({
    id: 'fruits_crate',
    minX: -3.35,
    maxX: -1.05,
    minZ: 0.1,
    maxZ: 1.5,
    maxY: 1.0,
    kind: 'prop',
  });

  // Checkout Counter across the back-center
  const counter = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.2, 1.02, 0.88)), counterMat);
  counter.position.set(0, 0.51, -2.55);
  counter.castShadow = true;
  counter.receiveShadow = true;
  const counterTop = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(4.32, 0.08, 0.98)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xe6e0d4, roughness: 0.35 })),
  );
  counterTop.position.set(0, 1.05, -2.55);
  const register = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.55, 0.36, 0.42)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 })),
  );
  register.position.set(1.15, 1.26, -2.52);
  root.add(counter, counterTop, register);

  colliders.push({
    id: 'shop_counter',
    minX: -2.15,
    maxX: 2.15,
    minZ: -3.05,
    maxZ: -2.05,
    maxY: 1.15,
    kind: 'prop',
  });

  // Friendly Shopkeeper NPC standing behind the counter (sculpted temporary low-poly style)
  const keeper = new THREE.Group();
  keeper.position.set(0, 0, -3.55);
  const skinMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb9825c, roughness: 0.72 }));
  const apronMat = trackMat(new THREE.MeshStandardMaterial({ color: brandColor, roughness: 0.78 }));
  const shirtMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfff7ed, roughness: 0.8 }));
  const hairMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e1a18, roughness: 0.85 }));

  const torso = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.25, 0.68, 10)), shirtMat);
  torso.position.y = 1.18;
  const apron = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 0.62, 0.14)), apronMat);
  apron.position.set(0, 1.14, 0.16);
  const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.17, 10, 10)), skinMat);
  head.position.y = 1.72;
  const hair = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.175, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55)), hairMat);
  hair.position.set(0, 1.74, -0.02);
  const armGeo = trackGeo(new THREE.CapsuleGeometry(0.06, 0.34, 4, 8));
  const armL = new THREE.Mesh(armGeo, skinMat);
  armL.position.set(-0.28, 1.18, 0.04);
  const armR = new THREE.Mesh(armGeo, skinMat);
  armR.position.set(0.28, 1.18, 0.04);
  keeper.add(torso, apron, head, hair, armL, armR);
  root.add(keeper);

  let doorTargetOpen = false;
  let doorAngle = 0;

  const setDoorOpen = (open: boolean) => {
    doorTargetOpen = open;
    if (open) {
      doorCollider.minX = 999;
      doorCollider.maxX = 999;
    } else {
      doorCollider.minX = -0.82;
      doorCollider.maxX = 0.82;
    }
  };

  const interactables: InteriorInteractable[] = [
    {
      id: 'shop_exit',
      kind: 'exit',
      x: 0,
      z: D / 2 - 0.85,
      radius: 1.9,
      getLabel: () => ({ label: 'Exit Shop', sublabel: 'Return to City' }),
    },
    {
      id: 'shop_buy_sell',
      kind: 'shop_counter',
      x: 0,
      z: -1.4,
      radius: 2.8,
      getLabel: () => ({
        label: 'Buy & Sell Products',
        sublabel: isBazaar ? 'Super Bazaar Counter' : 'General Store Counter',
      }),
    },
    {
      id: 'shop_browse_fruits',
      kind: 'shop_counter',
      x: -2.2,
      z: 1.6,
      radius: 1.85,
      getLabel: () => ({ label: 'Browse Products', sublabel: 'Open Shop Catalog' }),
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

      // Shopkeeper breathes, faces Sheru, and gives a friendly wave when nearby
      const dist = Math.hypot(playerX - keeper.position.x, playerZ - keeper.position.z);
      const targetYaw = Math.atan2(playerX - keeper.position.x, playerZ - keeper.position.z);
      let dYaw = targetYaw - keeper.rotation.y;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      keeper.rotation.y += THREE.MathUtils.clamp(dYaw, -0.8, 0.8) * Math.min(1, 5 * dt);
      torso.scale.y = 1 + Math.sin(elapsed * 2.2) * 0.018;
      armR.rotation.x = THREE.MathUtils.damp(
        armR.rotation.x,
        dist < 3.6 ? -1.8 + Math.sin(elapsed * 6.5) * 0.25 : 0,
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
