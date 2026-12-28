import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { CustomizationItem, PlaceholderMeshKind } from './customizationCatalog';

const GLB_MAGIC_LE = 0x46546c67; // ASCII "glTF"
const gltfLoader = new GLTFLoader();
const glbAvailabilityCache = new Map<string, boolean>();

export interface ModularAttachmentHandle {
  readonly group: THREE.Group;
  readonly isExternalGlb: boolean;
  dispose: () => void;
}

/**
 * Checks whether a local relative URL serves a real binary GLB file rather than
 * Vite's SPA HTML fallback (HTTP 200 index.html).
 */
async function probeLocalGlbExists(url: string): Promise<boolean> {
  if (glbAvailabilityCache.has(url)) {
    return glbAvailabilityCache.get(url)!;
  }
  try {
    const res = await fetch(url, { method: 'GET', cache: 'no-cache' });
    if (!res.ok) {
      glbAvailabilityCache.set(url, false);
      return false;
    }
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (contentType.includes('text/html')) {
      glbAvailabilityCache.set(url, false);
      return false;
    }
    const buf = await res.arrayBuffer();
    if (buf.byteLength < 12) {
      glbAvailabilityCache.set(url, false);
      return false;
    }
    const magic = new DataView(buf).getUint32(0, true);
    const valid = magic === GLB_MAGIC_LE;
    glbAvailabilityCache.set(url, valid);
    return valid;
  } catch {
    glbAvailabilityCache.set(url, false);
    return false;
  }
}

/**
 * Attempts to load a modular clothing/accessory `.glb` file from `public/models/clothing/...`
 * and attach it to the character's bone/anchor without replacing the hero model.
 * Rebinds matching `SkinnedMesh` skeletons automatically when bone names match.
 */
export async function tryLoadModularClothingGlb(
  url: string,
  targetAnchor: THREE.Object3D,
  targetSkeleton: THREE.Skeleton | null,
  colorHex: number,
  maxAnisotropy = 4,
): Promise<ModularAttachmentHandle | null> {
  const exists = await probeLocalGlbExists(url);
  if (!exists) return null;

  try {
    const gltf = await gltfLoader.loadAsync(url);
    const wrapper = new THREE.Group();
    wrapper.name = `glb_attachment_${url.split('/').pop() ?? 'item'}`;

    const geos: THREE.BufferGeometry[] = [];
    const mats: THREE.Material[] = [];
    const texs = new Set<THREE.Texture>();
    const tint = new THREE.Color(colorHex);

    gltf.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        if (mesh.geometry) geos.push(mesh.geometry);

        const skinned = mesh as THREE.SkinnedMesh;
        if (skinned.isSkinnedMesh && targetSkeleton) {
          skinned.frustumCulled = false;
          // Bind directly to host character skeleton when bone hierarchies align
          const matchedBones = skinned.skeleton.bones.map((b) => {
            const host = targetSkeleton.bones.find(
              (hb) => hb.name.toLowerCase() === b.name.toLowerCase(),
            );
            return host ?? b;
          });
          if (matchedBones.length > 0 && matchedBones.every((b) => targetSkeleton.bones.includes(b))) {
            skinned.bind(
              new THREE.Skeleton(matchedBones, skinned.skeleton.boneInverses),
              skinned.bindMatrix,
            );
          }
        }

        const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        list.forEach((m) => {
          if (!m) return;
          mats.push(m);
          const std = m as THREE.MeshStandardMaterial;
          if ('isMeshStandardMaterial' in std && std.isMeshStandardMaterial) {
            // Apply subtle color tint only to materials named tint/primary/fabric/frame/metal
            if (/(primary|fabric|cloth|tint|frame|metal|shirt|hoodie|pant|shoe)/i.test(std.name)) {
              std.color.copy(tint);
            }
            if (std.map) {
              std.map.anisotropy = Math.min(4, Math.max(1, maxAnisotropy));
              std.map.needsUpdate = true;
            }
          }
          Object.values(m).forEach((val) => {
            if (val instanceof THREE.Texture) texs.add(val);
          });
        });
      }
    });

    wrapper.add(gltf.scene);
    targetAnchor.add(wrapper);

    return {
      group: wrapper,
      isExternalGlb: true,
      dispose: () => {
        wrapper.parent?.remove(wrapper);
        geos.forEach((g) => g.dispose());
        mats.forEach((m) => m.dispose());
        texs.forEach((t) => t.dispose());
      },
    };
  } catch (err) {
    console.warn(`[SheruBhai] Failed to load modular clothing GLB at ${url}:`, err);
    return null;
  }
}

/**
 * Builds clean, clearly-marked procedural placeholder geometry aligned to the
 * White Lion Sheru Bhai skeleton so every clothing/accessory item is previewable
 * and wearable offline even before external `.glb` files are dropped into `public/models/clothing/`.
 */
export function buildPlaceholderClothingMesh(
  item: CustomizationItem,
  colorHex: number,
): ModularAttachmentHandle | null {
  const kind: PlaceholderMeshKind = item.placeholderKind ?? 'none';
  if (kind === 'none') return null;

  const group = new THREE.Group();
  group.name = `placeholder_${item.id}`;
  group.userData.isPlaceholderClothing = true;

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

  const baseColor = new THREE.Color(colorHex);
  const darkerColor = baseColor.clone().multiplyScalar(0.76);
  const trimColor = baseColor.clone().offsetHSL(0, 0, baseColor.getHSL({ h: 0, s: 0, l: 0 }).l > 0.65 ? -0.25 : 0.25);

  const fabricMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: baseColor,
      roughness: 0.72,
      metalness: 0.04,
    }),
  );
  const ribMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: darkerColor,
      roughness: 0.8,
      metalness: 0.02,
    }),
  );
  const metalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: baseColor,
      roughness: 0.16,
      metalness: 0.94,
    }),
  );
  const lensMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: kind === 'sunglasses_sport' ? 0x101828 : 0x121012,
      roughness: 0.08,
      metalness: 0.42,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      transparent: true,
      opacity: 0.9,
    }),
  );

  switch (kind) {
    case 'hoodie_pullover':
    case 'hoodie_zip':
    case 'hoodie_bomber': {
      // Attached to `chest` group (y = 0 at waist, y = 0.52 at collar)
      const torsoProfile = [
        new THREE.Vector2(0.0, -0.06),
        new THREE.Vector2(0.206, -0.05),
        new THREE.Vector2(0.214, 0.09),
        new THREE.Vector2(0.236, 0.25),
        new THREE.Vector2(0.268, 0.38),
        new THREE.Vector2(0.264, 0.46),
        new THREE.Vector2(0.212, 0.535),
        new THREE.Vector2(0.115, 0.545),
        new THREE.Vector2(0.0, 0.545),
      ];
      const bodyGeo = trackGeo(new THREE.LatheGeometry(torsoProfile, 16));
      bodyGeo.scale(1.06, 1.0, 0.72);
      const body = new THREE.Mesh(bodyGeo, fabricMat);
      body.castShadow = true;
      body.receiveShadow = true;
      group.add(body);

      // Ribbed waist hem wrapping securely around hips/waist
      const hemGeo = trackGeo(new THREE.CylinderGeometry(0.206, 0.202, 0.085, 16));
      hemGeo.scale(1.06, 1, 0.73);
      const hem = new THREE.Mesh(hemGeo, ribMat);
      hem.position.set(0, -0.045, 0);
      group.add(hem);

      // Relaxed shoulder caps
      const shGeo = trackGeo(new THREE.SphereGeometry(0.116, 12, 10));
      [-1, 1].forEach((side) => {
        const cap = new THREE.Mesh(shGeo, fabricMat);
        cap.position.set(side * 0.252, 0.452, 0);
        cap.scale.set(1.08, 0.98, 1.0);
        cap.castShadow = true;
        group.add(cap);
      });

      // Folded resting hood collar around back of neck (preserves white lion mane!)
      const hoodRing = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.156, 0.056, 10, 18, Math.PI * 1.4)),
        fabricMat,
      );
      hoodRing.position.set(0, 0.535, -0.068);
      hoodRing.rotation.x = Math.PI * 0.56;
      hoodRing.rotation.z = -Math.PI * 0.2;
      hoodRing.castShadow = true;
      group.add(hoodRing);

      // Front drawstrings
      const stringMat = trackMat(new THREE.MeshStandardMaterial({ color: trimColor, roughness: 0.7 }));
      [-0.048, 0.048].forEach((sx) => {
        const cord = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.008, 0.008, 0.19, 6)),
          stringMat,
        );
        cord.position.set(sx, 0.39, 0.175);
        group.add(cord);
      });

      if (kind === 'hoodie_pullover') {
        // Classic kangaroo front pocket
        const pocket = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.24, 0.135, 0.045)),
          ribMat,
        );
        pocket.position.set(0, 0.085, 0.148);
        group.add(pocket);
      } else if (kind === 'hoodie_zip') {
        // Metallic vertical zipper seam
        const zipMat = trackMat(
          new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.2 }),
        );
        const zipLine = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.014, 0.52, 0.018)),
          zipMat,
        );
        zipLine.position.set(0, 0.24, 0.184);
        group.add(zipLine);
      } else if (kind === 'hoodie_bomber') {
        // Varsity chest badge + padded stripe
        const stripeMat = trackMat(
          new THREE.MeshStandardMaterial({ color: 0xf5f4f0, roughness: 0.55 }),
        );
        const collarStripe = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.24, 0.022, 0.016)),
          stripeMat,
        );
        collarStripe.position.set(0, 0.008, 0.16);
        group.add(collarStripe);
        const badge = new THREE.Mesh(
          trackGeo(new THREE.CircleGeometry(0.04, 12)),
          stripeMat,
        );
        badge.position.set(0.115, 0.33, 0.182);
        group.add(badge);
      }
      break;
    }

    case 'shirt_kurta_long': {
      // Mandarin kurta collar + crisp vertical placket + long lower tunic flap
      const flapGeo = trackGeo(
        new THREE.CylinderGeometry(0.194, 0.222, 0.34, 16, 1, false),
      );
      flapGeo.scale(1.06, 1, 0.72);
      const flap = new THREE.Mesh(flapGeo, fabricMat);
      flap.position.set(0, -0.1, 0);
      flap.castShadow = true;
      group.add(flap);

      const placket = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.056, 0.26, 0.025)),
        ribMat,
      );
      placket.position.set(0, 0.35, 0.172);
      group.add(placket);

      const mandarinCollar = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.1, 0.022, 8, 16, Math.PI * 1.65)),
        ribMat,
      );
      mandarinCollar.position.set(0, 0.515, 0.014);
      mandarinCollar.rotation.x = Math.PI / 2 + 0.14;
      mandarinCollar.rotation.z = Math.PI * 0.68;
      group.add(mandarinCollar);
      break;
    }

    case 'shirt_polo_collar': {
      // Crisp layered shirt collar accent on top of chest front
      const collar = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.098, 0.021, 7, 16, Math.PI * 1.5)),
        fabricMat,
      );
      collar.position.set(0, 0.515, 0.018);
      collar.rotation.x = Math.PI / 2 + 0.16;
      collar.rotation.z = Math.PI * 0.75;
      group.add(collar);
      const lapelAccent = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.05, 0.18, 0.018)),
        fabricMat,
      );
      lapelAccent.position.set(0, 0.4, 0.176);
      group.add(lapelAccent);
      break;
    }

    case 'sunglasses_aviator':
    case 'sunglasses_wayfarer':
    case 'sunglasses_round_gold':
    case 'sunglasses_sport': {
      // Mounted to `head` group directly over the lion's golden eyes (y=0.036, z=0.148)
      const bridgeY = 0.036;
      const lensZ = 0.15;
      const eyeOffset = 0.052;

      const bridge = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.04, 0.008, 0.012)),
        metalMat,
      );
      bridge.position.set(0, bridgeY + 0.008, lensZ + 0.004);
      group.add(bridge);

      [-1, 1].forEach((side) => {
        if (kind === 'sunglasses_round_gold') {
          const rim = new THREE.Mesh(
            trackGeo(new THREE.TorusGeometry(0.031, 0.0055, 8, 20)),
            metalMat,
          );
          rim.position.set(side * eyeOffset, bridgeY, lensZ);
          group.add(rim);
          const lens = new THREE.Mesh(
            trackGeo(new THREE.CircleGeometry(0.029, 18)),
            lensMat,
          );
          lens.position.set(side * eyeOffset, bridgeY, lensZ - 0.001);
          group.add(lens);
        } else if (kind === 'sunglasses_aviator') {
          const rim = new THREE.Mesh(
            trackGeo(new THREE.TorusGeometry(0.031, 0.005, 8, 16)),
            metalMat,
          );
          rim.scale.set(1.18, 0.92, 1);
          rim.position.set(side * eyeOffset, bridgeY - 0.004, lensZ);
          group.add(rim);
          const lens = new THREE.Mesh(
            trackGeo(new THREE.CircleGeometry(0.029, 14)),
            lensMat,
          );
          lens.scale.set(1.15, 0.9, 1);
          lens.position.set(side * eyeOffset, bridgeY - 0.004, lensZ - 0.001);
          group.add(lens);
        } else if (kind === 'sunglasses_wayfarer') {
          const frame = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(0.072, 0.046, 0.016)),
            metalMat,
          );
          frame.position.set(side * eyeOffset, bridgeY, lensZ);
          group.add(frame);
          const lens = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(0.058, 0.034, 0.018)),
            lensMat,
          );
          lens.position.set(side * eyeOffset, bridgeY, lensZ + 0.001);
          group.add(lens);
        } else {
          // Sport wrap visor
          const visor = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(0.088, 0.038, 0.018)),
            lensMat,
          );
          visor.position.set(side * 0.042, bridgeY + 0.002, lensZ + 0.006);
          visor.rotation.y = side * -0.18;
          group.add(visor);
          const topBar = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(0.09, 0.01, 0.022)),
            metalMat,
          );
          topBar.position.set(side * 0.042, bridgeY + 0.02, lensZ + 0.006);
          topBar.rotation.y = side * -0.18;
          group.add(topBar);
        }

        // Temple arms tucking naturally into lion mane sides
        const arm = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.009, 0.01, 0.145)),
          metalMat,
        );
        arm.position.set(side * 0.096, bridgeY + 0.006, 0.082);
        arm.rotation.y = side * 0.16;
        group.add(arm);
      });
      break;
    }

    case 'chain_medallion': {
      // Statement round lion medallion hanging off the chain group
      const pendantOuter = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.046, 0.046, 0.012, 20)),
        metalMat,
      );
      pendantOuter.rotation.x = Math.PI / 2;
      pendantOuter.position.set(0, -0.145, 0.148);
      group.add(pendantOuter);

      const coreMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x1e1912,
          roughness: 0.35,
          metalness: 0.5,
        }),
      );
      const pendantCore = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.015, 16)),
        coreMat,
      );
      pendantCore.rotation.x = Math.PI / 2;
      pendantCore.position.set(0, -0.145, 0.149);
      group.add(pendantCore);

      const jewel = new THREE.Mesh(
        trackGeo(new THREE.OctahedronGeometry(0.018, 0)),
        metalMat,
      );
      jewel.position.set(0, -0.145, 0.16);
      group.add(jewel);
      break;
    }

    case 'chain_dual': {
      // Double-drop street chains (replaces single chain base mesh)
      [0.094, 0.118].forEach((radius, idx) => {
        const ring = new THREE.Mesh(
          trackGeo(new THREE.TorusGeometry(radius, idx === 0 ? 0.013 : 0.016, 8, 24, Math.PI * 1.15)),
          metalMat,
        );
        ring.position.set(0, -0.02 - idx * 0.055, 0.116 + idx * 0.014);
        ring.rotation.x = 0.44;
        ring.rotation.z = Math.PI * 0.92;
        group.add(ring);
      });
      break;
    }

    case 'chain_diamond': {
      const icedMat = trackMat(
        new THREE.MeshPhysicalMaterial({
          color: baseColor,
          metalness: 0.65,
          roughness: 0.06,
          clearcoat: 1.0,
          clearcoatRoughness: 0.04,
        }),
      );
      const linkGeo = trackGeo(new THREE.OctahedronGeometry(0.019, 0));
      for (let i = -5; i <= 5; i++) {
        const t = i / 5;
        const stone = new THREE.Mesh(linkGeo, icedMat);
        stone.position.set(t * 0.088, -0.105 + Math.abs(t) * 0.062, 0.14 - Math.abs(t) * 0.022);
        stone.rotation.set(0.3, t * 0.5, 0.4);
        group.add(stone);
      }
      const clasp = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.03, 0)), icedMat);
      clasp.position.set(0, -0.14, 0.156);
      group.add(clasp);
      break;
    }

    case 'hair_crown_accent': {
      // Sculpted layered crown crest spikes framing lion ears (keeps original lion face!)
      const spikeGeo = trackGeo(new THREE.ConeGeometry(0.048, 0.16, 7));
      for (let i = -3; i <= 3; i++) {
        const spike = new THREE.Mesh(spikeGeo, fabricMat);
        spike.position.set(i * 0.044, 0.215 - Math.abs(i) * 0.014, -0.02);
        spike.rotation.z = -i * 0.24;
        spike.rotation.x = -0.35;
        group.add(spike);
      }
      break;
    }

    case 'hair_spikes': {
      const tuftGeo = trackGeo(new THREE.ConeGeometry(0.042, 0.21, 6));
      for (let i = -4; i <= 4; i++) {
        const t = new THREE.Mesh(tuftGeo, i % 2 === 0 ? fabricMat : ribMat);
        t.position.set(i * 0.042, 0.22 - Math.abs(i) * 0.018, -0.025 + Math.cos(i) * 0.02);
        t.rotation.z = -i * 0.3;
        t.rotation.x = -0.25 + (i % 2) * 0.2;
        group.add(t);
      }
      break;
    }

    case 'hair_slick': {
      const swept = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.175, 14, 12)),
        fabricMat,
      );
      swept.scale.set(1.06, 0.72, 1.24);
      swept.position.set(0, 0.135, -0.068);
      swept.rotation.x = 0.28;
      group.add(swept);
      break;
    }

    default:
      return null;
  }

  return {
    group,
    isExternalGlb: false,
    dispose: () => {
      group.parent?.remove(group);
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
