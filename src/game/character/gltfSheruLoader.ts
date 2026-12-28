import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import {
  tryLoadModularClothingGlb,
  type ModularAttachmentHandle,
} from '../customization/clothingLoader';
import type { BaseMeshGroupKey, ClothingAttachSlot } from '../customization/customizationCatalog';
import type { ResolvedCustomizationLoadout } from '../customization/CustomizationManager';
import type { OutfitPalette } from '../types';
import type { CharacterAnimState } from './animator';

/**
 * Local bundled paths checked in order (relative URLs compatible with Vite base: './'
 * and Capacitor Android WebView with zero external network or localhost dependencies).
 *
 * Place your rigged humanoid file at:
 *   public/models/sheru_bhai.glb
 * (or public/models/sheru_bhai.gltf with its textures in public/models/)
 */
export const LOCAL_SHERU_MODEL_URLS: readonly string[] = [
  './models/sheru_bhai.glb',
  './models/sheru_bhai.gltf',
];

const TARGET_HEIGHT_METERS = 1.8;
const GLB_MAGIC_LE = 0x46546c67; // ASCII "glTF"

type ExtendedClipKey = CharacterAnimState | 'ride';

const CLIP_PATTERNS: Record<ExtendedClipKey, RegExp[]> = {
  idle: [/idle/i, /stand/i, /breath/i, /t[-_\s]?pose/i],
  walk: [/walk/i, /stroll/i, /jog/i],
  run: [/run/i, /sprint/i, /fast/i],
  jump: [/jump/i, /leap/i, /air/i, /fall/i],
  sit: [/sit/i, /seat/i, /sofa/i, /chair/i],
  sleep: [/sleep/i, /rest/i, /lie/i, /nap/i, /bed/i],
  eat: [/eat/i, /drink/i, /food/i, /bite/i],
  ride: [/ride/i, /bike/i, /motor/i, /drive/i, /sit/i, /seat/i],
};

interface TintableMaterialSlots {
  shirt: THREE.MeshStandardMaterial[];
  pants: THREE.MeshStandardMaterial[];
  gold: THREE.MeshStandardMaterial[];
  shoes: THREE.MeshStandardMaterial[];
  glasses: THREE.MeshStandardMaterial[];
}

export interface GltfSheruCharacter {
  readonly root: THREE.Group;
  readonly sourceUrl: string;
  readonly availableClips: string[];
  readonly hasRideClip: boolean;
  updateAnimation: (
    dt: number,
    state: CharacterAnimState,
    speedRatio: number,
    isGrounded: boolean,
  ) => { stepEvent: boolean };
  applyRidingPose: (dt: number) => void;
  applyOutfit: (palette: OutfitPalette) => void;
  applyCustomization: (loadout: ResolvedCustomizationLoadout, maxAnisotropy?: number) => void;
  dispose: () => void;
}

/**
 * Checks whether a local relative URL actually serves a valid GLB/glTF asset.
 * Protects against SPA fallback servers (Vite dev/preview) that return index.html
 * with HTTP 200 when a file does not exist yet.
 */
async function probeValidLocalModel(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { method: 'GET', cache: 'no-cache' });
    if (!res.ok) return null;

    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (contentType.includes('text/html')) return null;

    if (url.toLowerCase().endsWith('.glb')) {
      const buffer = await res.arrayBuffer();
      if (buffer.byteLength < 12) return null;
      const view = new DataView(buffer);
      const magic = view.getUint32(0, true);
      if (magic !== GLB_MAGIC_LE) return null;
      return url;
    }

    const text = await res.text();
    const trimmed = text.trimStart();
    if (!trimmed.startsWith('{') || !trimmed.includes('"asset"')) return null;
    return url;
  } catch {
    return null;
  }
}

function findMatchingClip(
  clips: THREE.AnimationClip[],
  patterns: RegExp[],
): THREE.AnimationClip | null {
  for (const pattern of patterns) {
    const match = clips.find((clip) => pattern.test(clip.name));
    if (match) return match;
  }
  return null;
}

function optimizeMaterialForAndroid(
  mat: THREE.Material,
  maxAnisotropy: number,
  slots: TintableMaterialSlots,
): void {
  const std = mat as THREE.MeshStandardMaterial;
  const maxAniso = Math.max(1, Math.min(maxAnisotropy, 4));

  if ('isMeshStandardMaterial' in std && std.isMeshStandardMaterial) {
    const texFields: Array<keyof THREE.MeshStandardMaterial> = [
      'map',
      'normalMap',
      'roughnessMap',
      'metalnessMap',
      'aoMap',
      'emissiveMap',
    ];
    for (const field of texFields) {
      const tex = std[field];
      if (tex instanceof THREE.Texture) {
        tex.anisotropy = maxAniso;
        tex.needsUpdate = true;
      }
    }

    // Calibrate material bucket by name for Style Shop outfit tinting compatibility
    const name = (std.name || '').toLowerCase();
    if (/(shirt|top|kurta|jacket|torso|tee)/.test(name)) {
      slots.shirt.push(std);
    } else if (/(pant|trouser|jean|bottom|slack)/.test(name)) {
      slots.pants.push(std);
    } else if (/(gold|chain|neck|jewel|watch|ring)/.test(name)) {
      slots.gold.push(std);
    } else if (/(shoe|boot|sneaker|footwear)/.test(name)) {
      slots.shoes.push(std);
    } else if (/(glass|shade|aviator|sunglass|lens)/.test(name)) {
      slots.glasses.push(std);
    }

    // Keep skin/hair matte-natural unless explicitly metallic
    if (/(skin|face|head|hand|body)/.test(name)) {
      std.metalness = Math.min(std.metalness, 0.02);
      std.roughness = THREE.MathUtils.clamp(std.roughness, 0.56, 0.78);
    } else if (/(hair|beard|mustache|brow)/.test(name)) {
      std.metalness = 0.0;
      std.roughness = THREE.MathUtils.clamp(std.roughness, 0.62, 0.85);
    }
  }
}

function buildCharacterFromGltf(
  gltf: GLTF,
  sourceUrl: string,
  maxAnisotropy: number,
): GltfSheruCharacter {
  const root = new THREE.Group();
  root.name = 'sheru_gltf_root';

  const model = gltf.scene;
  root.add(model);

  // Enable shadows, prevent skinned-mesh frustum popping, and cap texture anisotropy for Android
  const slots: TintableMaterialSlots = {
    shirt: [],
    pants: [],
    gold: [],
    shoes: [],
    glasses: [],
  };
  const visitedMats = new Set<THREE.Material>();
  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableTextures = new Set<THREE.Texture>();

  let hostSkeleton: THREE.Skeleton | null = null;
  const namedBones: Partial<Record<ClothingAttachSlot, THREE.Object3D>> = {};
  const hideableMeshes: Partial<Record<BaseMeshGroupKey, THREE.Object3D[]>> = {};

  model.traverse((obj) => {
    const lowerName = (obj.name || '').toLowerCase();
    if (!namedBones.chest && /(spine2|upperchest|chest|torso)/.test(lowerName)) {
      namedBones.chest = obj;
    } else if (!namedBones.head && /(^head$|head_bone|mixamorighead)/.test(lowerName)) {
      namedBones.head = obj;
    } else if (!namedBones.chain && /(neck|collar)/.test(lowerName)) {
      namedBones.chain = obj;
    } else if (!namedBones.pelvis && /(hips|pelvis|root)/.test(lowerName)) {
      namedBones.pelvis = obj;
    }

    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
        // Avoid accidental disappearance when bones animate away from bind-pose bounds
        mesh.frustumCulled = false;
        if (!hostSkeleton) {
          hostSkeleton = (mesh as THREE.SkinnedMesh).skeleton;
        }
      }
      if (mesh.geometry) disposableGeos.push(mesh.geometry);

      if (/(jacket|blazer|coat)/.test(lowerName)) {
        (hideableMeshes.suit_jacket ??= []).push(mesh);
      } else if (/(vest|waistcoat)/.test(lowerName)) {
        (hideableMeshes.waistcoat ??= []).push(mesh);
      } else if (/(lapel)/.test(lowerName)) {
        (hideableMeshes.lapels ??= []).push(mesh);
      } else if (/(chain|necklace)/.test(lowerName)) {
        (hideableMeshes.chain ??= []).push(mesh);
      }

      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        if (!m || visitedMats.has(m)) return;
        visitedMats.add(m);
        optimizeMaterialForAndroid(m, maxAnisotropy, slots);
        Object.values(m).forEach((val) => {
          if (val instanceof THREE.Texture) disposableTextures.add(val);
        });
      });
    }
  });

  // Normalize arbitrary artist export scale & pivot so Sheru stands flush on y = 0 at ~1.80 m tall
  model.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(model);
  const rawSize = new THREE.Vector3();
  const rawCenter = new THREE.Vector3();
  rawBox.getSize(rawSize);
  rawBox.getCenter(rawCenter);

  if (Number.isFinite(rawSize.y) && rawSize.y > 0.05) {
    const scale = TARGET_HEIGHT_METERS / rawSize.y;
    model.scale.multiplyScalar(scale);
    model.updateMatrixWorld(true);

    const scaledBox = new THREE.Box3().setFromObject(model);
    const scaledCenter = new THREE.Vector3();
    scaledBox.getCenter(scaledCenter);
    model.position.x -= scaledCenter.x;
    model.position.z -= scaledCenter.z;
    model.position.y -= scaledBox.min.y;
  }

  // Set up AnimationMixer and bind all matching humanoid clips
  const mixer = new THREE.AnimationMixer(model);
  const actions: Partial<Record<ExtendedClipKey, THREE.AnimationAction>> = {};
  const clips = gltf.animations || [];

  (Object.keys(CLIP_PATTERNS) as ExtendedClipKey[]).forEach((key) => {
    const clip = findMatchingClip(clips, CLIP_PATTERNS[key]);
    if (!clip) return;
    const action = mixer.clipAction(clip);
    if (key === 'jump') {
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
    } else {
      action.setLoop(THREE.LoopRepeat, Infinity);
    }
    actions[key] = action;
  });

  // Fallback to first available clip for idle if clip names are custom
  if (!actions.idle && clips.length > 0) {
    const fallback = mixer.clipAction(clips[0]);
    fallback.setLoop(THREE.LoopRepeat, Infinity);
    actions.idle = fallback;
  }

  let activeKey: ExtendedClipKey | null = null;
  let stepPhase = 0;
  let lastStepSign = 1;
  let activeAttachments: ModularAttachmentHandle[] = [];
  let attachmentToken = 0;
  let isDisposed = false;

  const clearAttachments = () => {
    activeAttachments.forEach((h) => h.dispose());
    activeAttachments = [];
  };

  const transitionTo = (nextKey: ExtendedClipKey, fadeDuration: number): void => {
    const resolvedKey = actions[nextKey]
      ? nextKey
      : nextKey === 'run' && actions.walk
        ? 'walk'
        : nextKey === 'ride' && actions.sit
          ? 'sit'
          : (nextKey === 'ride' || nextKey === 'sit' || nextKey === 'sleep') && actions.idle
            ? 'idle'
            : actions.idle
              ? 'idle'
              : null;

    if (!resolvedKey || resolvedKey === activeKey) return;

    const prevAction = activeKey ? actions[activeKey] : null;
    const nextAction = actions[resolvedKey]!;
    if (prevAction) {
      prevAction.fadeOut(fadeDuration);
    }
    nextAction.reset().setEffectiveWeight(1).fadeIn(fadeDuration).play();
    activeKey = resolvedKey;
  };

  if (actions.idle) {
    transitionTo('idle', 0);
  }

  return {
    root,
    sourceUrl,
    availableClips: clips.map((c) => c.name),
    hasRideClip: Boolean(actions.ride),

    updateAnimation: (dt, state, speedRatio, isGrounded) => {
      let stepEvent = false;
      const targetKey: ExtendedClipKey = !isGrounded ? 'jump' : state;
      const fade = targetKey === 'jump' ? 0.12 : 0.18;
      transitionTo(targetKey, fade);

      const currentAction = activeKey ? actions[activeKey] : null;
      if (currentAction) {
        if (state === 'walk') {
          currentAction.timeScale = THREE.MathUtils.clamp(0.75 + speedRatio * 0.9, 0.75, 1.35);
          stepPhase += dt * 7.6;
        } else if (state === 'run') {
          const isFallbackWalk = activeKey === 'walk';
          currentAction.timeScale = isFallbackWalk
            ? 1.55
            : THREE.MathUtils.clamp(0.85 + speedRatio * 0.35, 0.85, 1.25);
          stepPhase += dt * 12.6;
        } else {
          currentAction.timeScale = 1;
        }
      }

      if (isGrounded && (state === 'walk' || state === 'run')) {
        const sign = Math.sin(stepPhase) >= 0 ? 1 : -1;
        if (sign !== lastStepSign) {
          lastStepSign = sign;
          stepEvent = true;
        }
      }

      mixer.update(dt);
      return { stepEvent };
    },

    applyRidingPose: (dt) => {
      transitionTo('ride', 0.16);
      mixer.update(dt);
    },

    applyOutfit: (palette) => {
      // Only tints materials that expose recognizable garment names; leaves skin/face/hair untouched
      Object.values(hideableMeshes).forEach((list) => list?.forEach((m) => { m.visible = true; }));
      clearAttachments();
      slots.shirt.forEach((m) => m.color.setHex(palette.shirtHex));
      slots.pants.forEach((m) => m.color.setHex(palette.pantsHex));
      slots.gold.forEach((m) => m.color.setHex(palette.goldHex));
      slots.shoes.forEach((m) => m.color.setHex(palette.shoeHex));
      slots.glasses.forEach((m) => m.color.setHex(palette.glassesHex));
    },

    applyCustomization: (loadout, aniso = maxAnisotropy) => {
      slots.shirt.forEach((m) => m.color.setHex(loadout.jacketHex));
      slots.pants.forEach((m) => m.color.setHex(loadout.pantsHex));
      slots.gold.forEach((m) => m.color.setHex(loadout.goldHex));
      slots.shoes.forEach((m) => m.color.setHex(loadout.shoeHex));
      slots.glasses.forEach((m) => m.color.setHex(loadout.glassesHex));

      Object.values(hideableMeshes).forEach((list) => list?.forEach((m) => { m.visible = true; }));
      loadout.hiddenBaseMeshes.forEach((key) => {
        hideableMeshes[key]?.forEach((m) => {
          m.visible = false;
        });
      });

      const token = ++attachmentToken;
      clearAttachments();
      loadout.attachments.forEach(({ item, colorHex }) => {
        if (!item.glbPath || !item.attachSlot) return;
        const anchor = namedBones[item.attachSlot] ?? model;
        void tryLoadModularClothingGlb(item.glbPath, anchor, hostSkeleton, colorHex, aniso).then(
          (handle) => {
            if (!handle) return;
            if (isDisposed || token !== attachmentToken) {
              handle.dispose();
              return;
            }
            activeAttachments.push(handle);
          },
        );
      });
    },

    dispose: () => {
      isDisposed = true;
      attachmentToken++;
      clearAttachments();
      mixer.stopAllAction();
      mixer.uncacheRoot(model);
      disposableGeos.forEach((g) => g.dispose());
      visitedMats.forEach((m) => m.dispose());
      disposableTextures.forEach((t) => t.dispose());
    },
  };
}

/**
 * Attempts to load a locally bundled, rigged GLB/glTF Sheru Bhai model via Three.js GLTFLoader.
 * Returns null cleanly if no model file has been added to public/models/ yet.
 */
export async function tryLoadGltfSheruCharacter(
  maxAnisotropy = 4,
): Promise<GltfSheruCharacter | null> {
  const loader = new GLTFLoader();

  for (const url of LOCAL_SHERU_MODEL_URLS) {
    const validUrl = await probeValidLocalModel(url);
    if (!validUrl) continue;

    try {
      const gltf = await loader.loadAsync(validUrl);
      return buildCharacterFromGltf(gltf, validUrl, maxAnisotropy);
    } catch (err) {
      console.warn(`[SheruBhai] Failed to parse local GLTF model at ${validUrl}:`, err);
    }
  }

  return null;
}
