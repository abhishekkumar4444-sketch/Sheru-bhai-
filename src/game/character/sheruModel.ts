import * as THREE from 'three';
import {
  buildPlaceholderClothingMesh,
  tryLoadModularClothingGlb,
  type ModularAttachmentHandle,
} from '../customization/clothingLoader';
import type { BaseMeshGroupKey, ClothingAttachSlot } from '../customization/customizationCatalog';
import type { ResolvedCustomizationLoadout } from '../customization/CustomizationManager';
import type { OutfitPalette } from '../types';

export interface CharacterTextureBundle {
  contactShadow: THREE.Texture;
  shirtFabric?: THREE.Texture;
  pantsFabric?: THREE.Texture;
  humanFace?: THREE.Texture;
}

export interface SheruCharacterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  pelvis: THREE.Group;
  chest: THREE.Group;
  head: THREE.Group;
  chainGroup: THREE.Group;
  tail: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftForearm: THREE.Group;
  rightForearm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftShin: THREE.Group;
  rightShin: THREE.Group;
  contactShadow: THREE.Mesh;
  applyOutfit: (palette: OutfitPalette) => void;
  applyCustomization: (loadout: ResolvedCustomizationLoadout, maxAnisotropy?: number) => void;
  dispose: () => void;
}

/**
 * Generates the signature black inner dress shirt print ("10 / SHERU / BHAI" in metallic gold)
 * matching the uploaded Sheru Bhai white lion character reference sheet.
 */
function createSheruShirtTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;

  // Matte black dress shirt background with subtle fabric weave
  ctx.fillStyle = '#141519';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  for (let y = 0; y < canvas.height; y += 4) {
    ctx.fillRect(0, y, canvas.width, 1);
  }

  // Subtle vertical button placket seam & dark buttons near lower front
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(128, 0);
  ctx.lineTo(128, 320);
  ctx.stroke();

  ctx.fillStyle = '#2b2d34';
  [54, 248, 286].forEach((by) => {
    ctx.beginPath();
    ctx.arc(128, by, 5, 0, Math.PI * 2);
    ctx.fill();
  });

  // Metallic gold stacked chest branding: 10 / SHERU / BHAI
  const grad = ctx.createLinearGradient(64, 92, 192, 232);
  grad.addColorStop(0, '#ffe484');
  grad.addColorStop(0.5, '#e8b33c');
  grad.addColorStop(1, '#b87d1a');

  ctx.fillStyle = grad;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 4;

  ctx.font = '900 44px sans-serif';
  ctx.fillText('10', 128, 122);

  ctx.font = '900 42px sans-serif';
  ctx.fillText('SHERU', 128, 168);

  ctx.font = '900 42px sans-serif';
  ctx.fillText('BHAI', 128, 214);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates a subtle gold lion-head emblem badge for the white sneakers & belt buckle.
 */
function createLionEmblemTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f5f4f0';
  ctx.fillRect(0, 0, 128, 128);

  // Outer gold ring
  const grad = ctx.createRadialGradient(64, 56, 8, 64, 64, 50);
  grad.addColorStop(0, '#ffe792');
  grad.addColorStop(0.65, '#dfa834');
  grad.addColorStop(1, '#9c6a12');

  ctx.fillStyle = grad;
  ctx.beginPath();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const r = i % 2 === 0 ? 48 : 34;
    const x = 64 + Math.cos(a) * r;
    const y = 64 + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();

  // Inner dark shadow contour evoking sculpted lion crest
  ctx.fillStyle = '#6f480a';
  ctx.beginPath();
  ctx.arc(64, 66, 20, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f6c857';
  ctx.beginPath();
  ctx.arc(64, 62, 16, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#4f3205';
  ctx.beginPath();
  ctx.arc(57, 58, 3, 0, Math.PI * 2);
  ctx.arc(71, 58, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(64, 68);
  ctx.lineTo(59, 63);
  ctx.lineTo(69, 63);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates whisker-dot shading on the white/cream lion muzzle front.
 */
function createLionMuzzleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f6efe2';
  ctx.fillRect(0, 0, 128, 128);

  // Soft golden-cream fur tint along top of snout
  const topGrad = ctx.createLinearGradient(0, 0, 0, 72);
  topGrad.addColorStop(0, 'rgba(212, 178, 128, 0.55)');
  topGrad.addColorStop(1, 'rgba(246, 239, 226, 0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, 128, 72);

  // Whisker dots on left & right pads
  ctx.fillStyle = 'rgba(72, 52, 34, 0.52)';
  const rows = [
    [26, 68], [38, 66], [48, 69],
    [24, 80], [36, 79], [46, 82],
    [102, 68], [90, 66], [80, 69],
    [104, 80], [92, 79], [82, 82],
  ];
  rows.forEach(([x, y]) => {
    ctx.beginPath();
    ctx.arc(x, y, 2.2, 0, Math.PI * 2);
    ctx.fill();
  });

  // Feline mouth line curving softly downward
  ctx.strokeStyle = 'rgba(46, 30, 22, 0.65)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(64, 52);
  ctx.lineTo(64, 78);
  ctx.moveTo(64, 78);
  ctx.quadraticCurveTo(46, 94, 34, 86);
  ctx.moveTo(64, 78);
  ctx.quadraticCurveTo(82, 94, 94, 86);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Upgraded temporary procedural White Lion Sheru Bhai humanoid rig (~1.80 m tall),
 * visually styled after the uploaded character reference sheet:
 * `/public/assets/aistudio/file_0000000088289211995a641d51a23af5_2246611a.png`
 *
 * IMPORTANT: A 2D reference image cannot be converted into a photorealistic rigged `.glb`
 * humanoid asset offline. This procedural rig acts as the runtime fallback until a
 * finished `public/models/sheru_bhai.glb` file with Idle/Walk/Run/Jump/Sit/Sleep skeletal
 * animation clips is added (loaded automatically by `gltfSheruLoader.ts`).
 *
 * Signature details matched from reference:
 * - Golden-cream / ivory white lion head, lush swept layered mane, amber eyes & whisker muzzle
 * - Crisp white three-piece suit (jacket, buttoned waistcoat vest, trousers) + gold pocket square
 * - Black inner dress shirt displaying gold "10 / SHERU / BHAI" chest print
 * - Chunky gold Cuban-link chain, gold lion-head belt buckle, gold wristwatch & bracelet
 * - White low-top sneakers with gold lion crest side badges
 * - Long curved golden-cream lion tail with fluffy tip tuft
 *
 * Pivot: Bottom-center at y = 0 so feet sit flush on ground surfaces.
 */
export function buildSheruCharacterRig(
  contactShadowOrBundle: THREE.Texture | CharacterTextureBundle,
): SheruCharacterRig {
  const bundle: CharacterTextureBundle =
    'isTexture' in contactShadowOrBundle
      ? { contactShadow: contactShadowOrBundle }
      : contactShadowOrBundle;

  const root = new THREE.Group();
  root.name = 'sheru_bhai_white_lion_rig';

  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];
  const disposableTexs: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMats.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    disposableTexs.push(t);
    return t;
  };

  const shirtPrintTex = trackTex(createSheruShirtTexture());
  const lionEmblemTex = trackTex(createLionEmblemTexture());
  const muzzleTex = trackTex(createLionMuzzleTexture());

  // Warm white / champagne-cream lion fur tones matching the uploaded reference
  const lionFaceMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf4ead8,
      roughness: 0.72,
      metalness: 0.02,
    }),
  );

  const lionPawFurMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdec093,
      roughness: 0.76,
      metalness: 0.02,
    }),
  );

  const lionManeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfaf2e3,
      roughness: 0.85,
      metalness: 0.01,
    }),
  );

  const lionManeShadeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdfc69e,
      roughness: 0.88,
      metalness: 0.01,
    }),
  );

  const muzzlePadMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: muzzleTex,
      roughness: 0.78,
      metalness: 0.01,
    }),
  );

  const whiteChinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfbf7ee,
      roughness: 0.8,
      metalness: 0.01,
    }),
  );

  const innerEarMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x9b7054,
      roughness: 0.82,
      metalness: 0.02,
    }),
  );

  const noseMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2a1c17,
      roughness: 0.34,
      metalness: 0.14,
    }),
  );

  const eyeAmberMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf0ad1e,
      emissive: 0x5c3603,
      emissiveIntensity: 0.42,
      roughness: 0.14,
      metalness: 0.08,
    }),
  );

  const pupilMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0f0d0c,
      roughness: 0.1,
      metalness: 0.25,
    }),
  );

  // Crisp ivory-white three-piece suit jacket, waistcoat & trousers (tintable by Style Shop)
  const suitJacketMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf5f4f0,
      map: bundle.shirtFabric ?? null,
      roughness: 0.58,
      metalness: 0.04,
    }),
  );

  const waistcoatMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xedeae2,
      roughness: 0.6,
      metalness: 0.03,
    }),
  );

  const innerShirtMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x141519,
      roughness: 0.78,
      metalness: 0.04,
    }),
  );

  const shirtLogoMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: shirtPrintTex,
      roughness: 0.62,
      metalness: 0.12,
    }),
  );

  const suitPantsMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf3f1ec,
      map: bundle.pantsFabric ?? null,
      roughness: 0.68,
      metalness: 0.02,
    }),
  );

  const beltMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x181512,
      roughness: 0.36,
      metalness: 0.18,
    }),
  );

  const goldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe6b23d,
      roughness: 0.18,
      metalness: 0.94,
    }),
  );

  const watchFaceMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x141210,
      roughness: 0.1,
      metalness: 0.38,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    }),
  );

  const shoeUpperMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf8f8f6,
      roughness: 0.3,
      metalness: 0.05,
    }),
  );

  const shoeBadgeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: lionEmblemTex,
      roughness: 0.28,
      metalness: 0.45,
    }),
  );

  const shoeSoleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe8e5df,
      roughness: 0.72,
      metalness: 0.03,
    }),
  );

  // Soft radial contact shadow flush on ground
  const contactShadow = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(1.18, 1.18)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: bundle.contactShadow,
        transparent: true,
        depthWrite: false,
        opacity: 0.65,
      }),
    ),
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.02;
  root.add(contactShadow);

  // Main body pivot for squash/stretch, breathing, run lean, sit & sleep poses
  const bodyPivot = new THREE.Group();
  bodyPivot.name = 'body_pivot';
  root.add(bodyPivot);

  // --- Sculpted Pelvis / Hips, Gold Lion Belt Buckle & Long Lion Tail ---
  const pelvis = new THREE.Group();
  pelvis.name = 'pelvis';
  pelvis.position.y = 0.91;
  bodyPivot.add(pelvis);

  const hipProfile = [
    new THREE.Vector2(0.0, -0.09),
    new THREE.Vector2(0.145, -0.08),
    new THREE.Vector2(0.2, -0.02),
    new THREE.Vector2(0.192, 0.06),
    new THREE.Vector2(0.168, 0.11),
    new THREE.Vector2(0.0, 0.11),
  ];
  const pelvisGeo = trackGeo(new THREE.LatheGeometry(hipProfile, 12));
  pelvisGeo.scale(1.06, 1.0, 0.68);
  const pelvisMesh = new THREE.Mesh(pelvisGeo, suitPantsMat);
  pelvisMesh.castShadow = true;
  pelvisMesh.receiveShadow = true;
  pelvis.add(pelvisMesh);

  // Tailored white suit jacket lower skirt wrapping neatly around hips (open in front)
  const hemGeo = trackGeo(
    new THREE.CylinderGeometry(0.198, 0.214, 0.2, 16, 1, true, 0.42, Math.PI * 1.73),
  );
  hemGeo.scale(1.05, 1, 0.72);
  const jacketHem = new THREE.Mesh(hemGeo, suitJacketMat);
  jacketHem.position.set(0, 0.045, -0.006);
  jacketHem.rotation.y = Math.PI + 0.135;
  jacketHem.castShadow = true;
  pelvis.add(jacketHem);

  const beltGeo = trackGeo(new THREE.CylinderGeometry(0.176, 0.182, 0.052, 14));
  beltGeo.scale(1.06, 1, 0.68);
  const belt = new THREE.Mesh(beltGeo, beltMat);
  belt.position.y = 0.085;
  pelvis.add(belt);

  // Round sculpted gold lion-head belt buckle
  const buckleOuter = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.042, 0.042, 0.022, 16)),
    goldMat,
  );
  buckleOuter.rotation.x = Math.PI / 2;
  buckleOuter.position.set(0, 0.085, 0.128);
  pelvis.add(buckleOuter);
  const buckleCrest = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.025, 10, 8)),
    goldMat,
  );
  buckleCrest.scale.set(1, 1, 0.55);
  buckleCrest.position.set(0, 0.085, 0.139);
  pelvis.add(buckleCrest);

  // Long articulated golden-cream lion tail curving behind with fluffy tuft
  const tail = new THREE.Group();
  tail.name = 'lion_tail';
  tail.position.set(0, -0.01, -0.145);
  pelvis.add(tail);

  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.02, -0.12, -0.15),
    new THREE.Vector3(0.05, -0.34, -0.26),
    new THREE.Vector3(0.06, -0.46, -0.38),
    new THREE.Vector3(0.08, -0.4, -0.52),
  ]);
  const tailStem = new THREE.Mesh(
    trackGeo(new THREE.TubeGeometry(tailCurve, 14, 0.024, 7, false)),
    lionPawFurMat,
  );
  tailStem.castShadow = true;
  tail.add(tailStem);

  const tailTuft = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.062, 0.18, 10)),
    lionManeMat,
  );
  tailTuft.position.set(0.09, -0.37, -0.56);
  tailTuft.rotation.x = -Math.PI * 0.34;
  tailTuft.rotation.z = -0.12;
  tailTuft.castShadow = true;
  tail.add(tailTuft);

  const tailTuftBase = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.052, 9, 8)),
    lionManeShadeMat,
  );
  tailTuftBase.position.set(0.08, -0.4, -0.52);
  tail.add(tailTuftBase);

  // --- White Three-Piece Suit Torso + Waistcoat + Black "10 SHERU BHAI" Shirt ---
  const chest = new THREE.Group();
  chest.name = 'chest';
  chest.position.y = 1.0;
  bodyPivot.add(chest);

  const torsoProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.168, 0.01),
    new THREE.Vector2(0.182, 0.11),
    new THREE.Vector2(0.208, 0.24),
    new THREE.Vector2(0.246, 0.36),
    new THREE.Vector2(0.252, 0.44),
    new THREE.Vector2(0.208, 0.51),
    new THREE.Vector2(0.092, 0.535),
    new THREE.Vector2(0.0, 0.535),
  ];
  const torsoGeo = trackGeo(new THREE.LatheGeometry(torsoProfile, 14));
  torsoGeo.scale(1.06, 1.0, 0.66);
  const torsoMesh = new THREE.Mesh(torsoGeo, suitJacketMat);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  chest.add(torsoMesh);

  // Broad white jacket chest panels
  const pecGeo = trackGeo(new THREE.SphereGeometry(0.1, 10, 8));
  const leftPec = new THREE.Mesh(pecGeo, suitJacketMat);
  leftPec.scale.set(1.16, 0.88, 0.56);
  leftPec.position.set(-0.106, 0.36, 0.118);
  chest.add(leftPec);
  const rightPec = new THREE.Mesh(pecGeo, suitJacketMat);
  rightPec.scale.set(1.16, 0.88, 0.56);
  rightPec.position.set(0.106, 0.36, 0.118);
  chest.add(rightPec);

  // Rounded tailored suit shoulders
  const shoulderGeo = trackGeo(new THREE.SphereGeometry(0.106, 10, 8));
  const leftShoulderCap = new THREE.Mesh(shoulderGeo, suitJacketMat);
  leftShoulderCap.position.set(-0.248, 0.455, 0);
  leftShoulderCap.scale.set(1.08, 0.96, 0.95);
  leftShoulderCap.castShadow = true;
  chest.add(leftShoulderCap);

  const rightShoulderCap = new THREE.Mesh(shoulderGeo, suitJacketMat);
  rightShoulderCap.position.set(0.248, 0.455, 0);
  rightShoulderCap.scale.set(1.08, 0.96, 0.95);
  rightShoulderCap.castShadow = true;
  chest.add(rightShoulderCap);

  // Inner white waistcoat panel spanning lower torso beneath the open jacket
  const vestPanel = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.18, 0.24, 0.04)),
    waistcoatMat,
  );
  vestPanel.position.set(0, 0.14, 0.142);
  chest.add(vestPanel);

  // Black inner dress shirt V-front displaying crisp gold "10 / SHERU / BHAI" logo
  const shirtPanel = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.165, 0.225)),
    shirtLogoMat,
  );
  shirtPanel.position.set(0, 0.355, 0.172);
  chest.add(shirtPanel);

  // Backing dark collar volume behind shirt logo
  const blackShirtBack = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.17, 0.25, 0.04)),
    innerShirtMat,
  );
  blackShirtBack.position.set(0, 0.365, 0.146);
  chest.add(blackShirtBack);

  // Inner black shirt collar rim
  const shirtCollar = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.094, 0.019, 7, 16, Math.PI * 1.45)),
    innerShirtMat,
  );
  shirtCollar.position.set(0, 0.515, 0.018);
  shirtCollar.rotation.x = Math.PI / 2 + 0.16;
  shirtCollar.rotation.z = Math.PI * 0.78;
  chest.add(shirtCollar);

  // Three shiny gold waistcoat buttons down center front
  const buttonGeo = trackGeo(new THREE.CylinderGeometry(0.013, 0.013, 0.014, 10));
  buttonGeo.rotateX(Math.PI / 2);
  const waistcoatButtons: THREE.Mesh[] = [];
  [0.21, 0.145, 0.08].forEach((by) => {
    const btn = new THREE.Mesh(buttonGeo, goldMat);
    btn.position.set(0, by, 0.168);
    waistcoatButtons.push(btn);
    chest.add(btn);
  });

  // Peaked tailored white suit jacket lapels framing the black shirt & waistcoat
  const lapelGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.36, 0.028));
  const leftLapel = new THREE.Mesh(lapelGeo, suitJacketMat);
  leftLapel.position.set(-0.094, 0.355, 0.155);
  leftLapel.rotation.set(-0.1, 0.22, -0.22);
  chest.add(leftLapel);
  const rightLapel = new THREE.Mesh(lapelGeo, suitJacketMat);
  rightLapel.position.set(0.094, 0.355, 0.155);
  rightLapel.rotation.set(-0.1, -0.22, 0.22);
  chest.add(rightLapel);

  // Folded gold silk pocket square on wearer's left chest pocket (+X is viewer's right in +Z view)
  const pocketSquare = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.036, 0.056, 4)),
    goldMat,
  );
  pocketSquare.position.set(0.148, 0.368, 0.168);
  pocketSquare.rotation.z = -0.35;
  pocketSquare.rotation.y = 0.25;
  chest.add(pocketSquare);

  // --- Chunky Gold Cuban-Link Chain ---
  const chainGroup = new THREE.Group();
  chainGroup.name = 'gold_chains';
  chainGroup.position.set(0, 0.505, 0.045);
  chest.add(chainGroup);

  const chainOuter = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.088, 0.014, 8, 22, Math.PI * 1.15)),
    goldMat,
  );
  chainOuter.position.set(0, -0.028, 0.115);
  chainOuter.rotation.x = 0.42;
  chainOuter.rotation.z = Math.PI * 0.92;
  chainOuter.scale.set(0.95, 1.05, 1);
  chainGroup.add(chainOuter);

  const linkGeo = trackGeo(new THREE.TorusGeometry(0.015, 0.0055, 6, 10));
  for (let i = -4; i <= 4; i++) {
    const t = i / 4;
    const link = new THREE.Mesh(linkGeo, goldMat);
    link.position.set(t * 0.072, -0.095 + Math.abs(t) * 0.048, 0.132 - Math.abs(t) * 0.016);
    link.rotation.y = t * 0.65;
    link.rotation.x = 0.25 + (i % 2) * 0.65;
    chainGroup.add(link);
  }

  // --- White/Champagne Lion Neck, Sculpted Lion Head & Majestic Layered Mane ---
  const neck = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.074, 0.092, 0.12, 10)),
    lionManeShadeMat,
  );
  neck.position.set(0, 0.575, 0.0);
  neck.castShadow = true;
  chest.add(neck);

  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, 0.725, 0.015);
  chest.add(head);

  // Full sculpted layered mane framing face, cheeks, crown, neck & shoulders
  const maneCore = new THREE.Mesh(
    trackGeo(new THREE.DodecahedronGeometry(0.19, 1)),
    lionManeShadeMat,
  );
  maneCore.scale.set(1.16, 1.18, 1.06);
  maneCore.position.set(0, 0.015, -0.04);
  maneCore.castShadow = true;
  head.add(maneCore);

  // Ring of 16 lush flared mane tufts around the face for unmistakable lion silhouette
  const tuftGeo = trackGeo(new THREE.ConeGeometry(0.068, 0.185, 7));
  const tuftCount = 16;
  for (let i = 0; i < tuftCount; i++) {
    const a = (i / tuftCount) * Math.PI * 2;
    const tuft = new THREE.Mesh(tuftGeo, i % 2 === 0 ? lionManeMat : lionManeShadeMat);
    const rx = Math.cos(a) * 0.172;
    const ry = Math.sin(a) * 0.185 + 0.018;
    tuft.position.set(rx, ry, -0.02 - Math.abs(Math.sin(a)) * 0.02);
    tuft.rotation.z = a - Math.PI / 2;
    tuft.rotation.x = -0.34;
    tuft.scale.set(1.0, 1.0 + (i % 3 === 0 ? 0.2 : 0), 0.85);
    tuft.castShadow = true;
    head.add(tuft);
  }

  // Swept-back crown mane & cascading rear mane onto collar
  const crownMane = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.158, 12, 10)),
    lionManeMat,
  );
  crownMane.scale.set(1.08, 0.94, 1.0);
  crownMane.position.set(0, 0.12, -0.045);
  head.add(crownMane);

  const rearMane = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.205, 0.34, 11)),
    lionManeMat,
  );
  rearMane.position.set(0, -0.06, -0.115);
  rearMane.rotation.x = -Math.PI * 0.83;
  head.add(rearMane);

  // Lower beard-mane bib spilling over the black shirt collar
  const bibMane = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.118, 0.16, 9)),
    lionManeMat,
  );
  bibMane.position.set(0, -0.165, 0.075);
  bibMane.rotation.x = Math.PI - 0.24;
  head.add(bibMane);

  // Sculpted ivory-cream lion cranium & cheekbones
  const skullGeo = trackGeo(new THREE.SphereGeometry(0.126, 16, 14));
  skullGeo.scale(0.96, 1.04, 1.02);
  const skull = new THREE.Mesh(skullGeo, lionFaceMat);
  skull.position.set(0, 0.01, 0.02);
  skull.castShadow = true;
  head.add(skull);

  // Sculpted lion muzzle / snout bridge + whisker-dot textured front pad
  const muzzleBridge = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.088, 0.066, 0.118)),
    lionFaceMat,
  );
  muzzleBridge.position.set(0, -0.012, 0.118);
  head.add(muzzleBridge);

  const muzzleFront = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.056, 12, 10)),
    muzzlePadMat,
  );
  muzzleFront.scale.set(1.16, 0.88, 0.72);
  muzzleFront.rotation.y = -Math.PI / 2;
  muzzleFront.position.set(0, -0.044, 0.148);
  head.add(muzzleFront);

  const chin = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.054, 10, 8)),
    whiteChinMat,
  );
  chin.scale.set(1.06, 0.76, 0.92);
  chin.position.set(0, -0.092, 0.125);
  head.add(chin);

  // Triangular feline dark nose
  const nose = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.028, 0.032, 6)),
    noseMat,
  );
  nose.scale.set(1.3, 0.86, 0.85);
  nose.rotation.x = Math.PI * 0.56;
  nose.position.set(0, -0.016, 0.184);
  head.add(nose);

  // Fierce golden-amber feline eyes + vertical slit pupils + sculpted brow ridges
  const eyeGeo = trackGeo(new THREE.SphereGeometry(0.02, 10, 8));
  const pupilGeo = trackGeo(new THREE.SphereGeometry(0.01, 8, 6));
  const browGeo = trackGeo(new THREE.BoxGeometry(0.058, 0.018, 0.034));

  [-1, 1].forEach((side) => {
    const eye = new THREE.Mesh(eyeGeo, eyeAmberMat);
    eye.position.set(side * 0.048, 0.034, 0.124);
    eye.scale.set(1.16, 0.82, 0.72);
    head.add(eye);

    const pupil = new THREE.Mesh(pupilGeo, pupilMat);
    pupil.scale.set(0.68, 1.12, 0.75);
    pupil.position.set(side * 0.048, 0.034, 0.136);
    head.add(pupil);

    const brow = new THREE.Mesh(browGeo, lionManeShadeMat);
    brow.position.set(side * 0.05, 0.058, 0.126);
    brow.rotation.z = side * -0.18;
    head.add(brow);
  });

  // Rounded lion ears tucked into mane with darker brown inner backs
  const earGeo = trackGeo(new THREE.SphereGeometry(0.039, 9, 8));
  const earInnerGeo = trackGeo(new THREE.SphereGeometry(0.024, 8, 6));
  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(earGeo, lionFaceMat);
    ear.position.set(side * 0.118, 0.138, 0.012);
    ear.scale.set(0.86, 0.96, 0.56);
    head.add(ear);

    const inner = new THREE.Mesh(earInnerGeo, innerEarMat);
    inner.position.set(side * 0.118, 0.138, 0.028);
    inner.scale.set(0.75, 0.86, 0.35);
    head.add(inner);
  });

  // --- Articulated White Suit Arms + Gold Watch/Bracelet + Golden-Cream Lion Paws ---
  const createArm = (side: -1 | 1): { arm: THREE.Group; forearm: THREE.Group } => {
    const arm = new THREE.Group();
    arm.name = side === -1 ? 'left_arm' : 'right_arm';
    arm.position.set(side * 0.268, 0.445, 0);

    const upperGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.066, 0.29, 10));
    const upperArm = new THREE.Mesh(upperGeo, suitJacketMat);
    upperArm.position.y = -0.14;
    upperArm.castShadow = true;
    arm.add(upperArm);

    const forearm = new THREE.Group();
    forearm.position.set(0, -0.285, 0);
    arm.add(forearm);

    const elbowCap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.059, 8, 6)), suitJacketMat);
    forearm.add(elbowCap);

    const forearmGeo = trackGeo(new THREE.CylinderGeometry(0.061, 0.049, 0.225, 10));
    const forearmMesh = new THREE.Mesh(forearmGeo, suitJacketMat);
    forearmMesh.position.y = -0.11;
    forearmMesh.castShadow = true;
    forearm.add(forearmMesh);

    const cuff = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.047, 0.047, 0.028, 10)),
      innerShirtMat,
    );
    cuff.position.y = -0.226;
    forearm.add(cuff);

    // Thick luxury gold wristwatch (wearer's left wrist = +X) & gold chain bracelet (right = -X)
    const wristBand = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.046, 0.046, 0.032, 10)),
      goldMat,
    );
    wristBand.position.y = -0.245;
    forearm.add(wristBand);

    if (side === 1) {
      const watchBezel = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.015, 12)),
        goldMat,
      );
      watchBezel.rotation.x = Math.PI / 2;
      watchBezel.position.set(0, -0.245, 0.047);
      forearm.add(watchBezel);

      const watchDial = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.021, 0.021, 0.018, 12)),
        watchFaceMat,
      );
      watchDial.rotation.x = Math.PI / 2;
      watchDial.position.set(0, -0.245, 0.048);
      forearm.add(watchDial);
    }

    // Golden-cream lion paw/hand + gold signet ring
    const handGeo = trackGeo(new THREE.CapsuleGeometry(0.04, 0.052, 4, 8));
    const hand = new THREE.Mesh(handGeo, lionPawFurMat);
    hand.scale.set(0.84, 1.0, 1.1);
    hand.position.set(0, -0.296, 0.008);
    hand.castShadow = true;
    forearm.add(hand);

    if (side === -1) {
      const ring = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.017, 0.0045, 6, 10)),
        goldMat,
      );
      ring.position.set(0, -0.312, 0.042);
      ring.rotation.x = Math.PI / 2;
      forearm.add(ring);
    }

    chest.add(arm);
    return { arm, forearm };
  };

  const leftArmRig = createArm(-1);
  const rightArmRig = createArm(1);

  // --- Articulated White Suit Trousers & White Sneakers with Gold Lion Crest Badges ---
  const createLeg = (side: -1 | 1): { leg: THREE.Group; shin: THREE.Group } => {
    const leg = new THREE.Group();
    leg.name = side === -1 ? 'left_leg' : 'right_leg';
    leg.position.set(side * 0.114, 0.86, 0);

    const thighGeo = trackGeo(new THREE.CylinderGeometry(0.098, 0.075, 0.42, 10));
    const thigh = new THREE.Mesh(thighGeo, suitPantsMat);
    thigh.position.y = -0.2;
    thigh.castShadow = true;
    thigh.receiveShadow = true;
    leg.add(thigh);

    const shin = new THREE.Group();
    shin.position.set(0, -0.415, 0);
    leg.add(shin);

    const kneeCap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.072, 8, 6)), suitPantsMat);
    shin.add(kneeCap);

    const calfGeo = trackGeo(new THREE.CylinderGeometry(0.072, 0.056, 0.36, 10));
    const calf = new THREE.Mesh(calfGeo, suitPantsMat);
    calf.position.y = -0.18;
    calf.castShadow = true;
    shin.add(calf);

    // Crisp white low-top sneaker flush at y = 0 (0.86 - 0.415 - 0.445 = 0.00)
    const shoeGroup = new THREE.Group();
    shoeGroup.position.set(0, -0.39, 0.032);
    shin.add(shoeGroup);

    const heelMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.114, 0.076, 0.165)),
      shoeUpperMat,
    );
    heelMesh.position.set(0, -0.002, -0.01);
    heelMesh.castShadow = true;
    shoeGroup.add(heelMesh);

    const toeBox = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.054, 0.084, 4, 8)),
      shoeUpperMat,
    );
    toeBox.rotation.x = Math.PI / 2;
    toeBox.scale.set(1.02, 1.0, 0.68);
    toeBox.position.set(0, -0.01, 0.076);
    toeBox.castShadow = true;
    shoeGroup.add(toeBox);

    // Gold lion crest badge decal on outer sneaker panel
    const badge = new THREE.Mesh(
      trackGeo(new THREE.CircleGeometry(0.028, 12)),
      shoeBadgeMat,
    );
    badge.position.set(side * 0.059, 0.002, 0.01);
    badge.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    shoeGroup.add(badge);

    const soleMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.12, 0.028, 0.258)),
      shoeSoleMat,
    );
    soleMesh.position.set(0, -0.041, 0.028);
    shoeGroup.add(soleMesh);

    bodyPivot.add(leg);
    return { leg, shin };
  };

  const leftLegRig = createLeg(-1);
  const rightLegRig = createLeg(1);

  const baseChainParts = [...chainGroup.children];
  const baseMeshGroups: Record<BaseMeshGroupKey, THREE.Object3D[]> = {
    suit_jacket: [jacketHem, torsoMesh, leftPec, rightPec, leftShoulderCap, rightShoulderCap],
    waistcoat: [vestPanel, ...waistcoatButtons],
    shirt_panel: [shirtPanel, blackShirtBack],
    shirt_collar: [shirtCollar],
    lapels: [leftLapel, rightLapel],
    pocket_square: [pocketSquare],
    chain: baseChainParts,
    mane: [],
  };

  const attachAnchors: Record<ClothingAttachSlot, THREE.Object3D> = {
    chest,
    pelvis,
    head,
    chain: chainGroup,
    shoes: bodyPivot,
  };

  let activeAttachments: ModularAttachmentHandle[] = [];
  let attachmentToken = 0;
  let isDisposed = false;

  const clearAttachments = () => {
    activeAttachments.forEach((h) => h.dispose());
    activeAttachments = [];
  };

  const restoreAllBaseMeshes = () => {
    (Object.keys(baseMeshGroups) as BaseMeshGroupKey[]).forEach((key) => {
      baseMeshGroups[key].forEach((obj) => {
        obj.visible = true;
      });
    });
  };

  const applyCustomization = (
    loadout: ResolvedCustomizationLoadout,
    maxAnisotropy = 4,
  ) => {
    // 1. Update garment/accessory materials while preserving lion face, muzzle, eyes, body & tail
    suitJacketMat.color.setHex(loadout.jacketHex);
    waistcoatMat.color.setHex(loadout.waistcoatHex);
    innerShirtMat.color.setHex(loadout.shirtHex);
    suitPantsMat.color.setHex(loadout.pantsHex);
    beltMat.color.setHex(loadout.beltHex);
    goldMat.color.setHex(loadout.goldHex);
    shoeUpperMat.color.setHex(loadout.shoeHex);
    shoeSoleMat.color.setHex(loadout.soleHex);
    watchFaceMat.color.setHex(loadout.glassesHex);
    lionManeMat.color.setHex(loadout.maneHex);
    lionManeShadeMat.color.setHex(loadout.maneShadeHex);

    // 2. Restore base meshes then hide overlapping meshes for equipped garments
    restoreAllBaseMeshes();
    const hidden = new Set<BaseMeshGroupKey>(loadout.hiddenBaseMeshes);
    hidden.forEach((key) => {
      baseMeshGroups[key]?.forEach((obj) => {
        obj.visible = false;
      });
    });

    // Keep the iconic gold "10 / SHERU / BHAI" printed shirt panel for dark/starter shirts,
    // or show the solid tinted inner shirt when the player picks a different shirt color
    const isDarkStarterShirt =
      loadout.shirtHex === 0x16181d || loadout.shirtHex === 0x141519;
    if (!hidden.has('shirt_panel')) {
      shirtPanel.visible = isDarkStarterShirt;
      blackShirtBack.visible = true;
    }

    // 3. Swap modular clothing/accessory attachments (external GLB if available, else placeholder)
    const token = ++attachmentToken;
    clearAttachments();

    loadout.attachments.forEach(({ item, colorHex }) => {
      const slot = item.attachSlot;
      if (!slot) return;
      const anchor = attachAnchors[slot];

      const placeholder = buildPlaceholderClothingMesh(item, colorHex);
      if (placeholder) {
        anchor.add(placeholder.group);
        activeAttachments.push(placeholder);
      }

      if (item.glbPath) {
        void tryLoadModularClothingGlb(item.glbPath, anchor, null, colorHex, maxAnisotropy).then(
          (glbHandle) => {
            if (!glbHandle) return;
            if (isDisposed || token !== attachmentToken) {
              glbHandle.dispose();
              return;
            }
            if (placeholder) {
              placeholder.dispose();
              activeAttachments = activeAttachments.filter((h) => h !== placeholder);
            }
            activeAttachments.push(glbHandle);
          },
        );
      }
    });
  };

  return {
    root,
    bodyPivot,
    pelvis,
    chest,
    head,
    chainGroup,
    tail,
    leftArm: leftArmRig.arm,
    rightArm: rightArmRig.arm,
    leftForearm: leftArmRig.forearm,
    rightForearm: rightArmRig.forearm,
    leftLeg: leftLegRig.leg,
    rightLeg: rightLegRig.leg,
    leftShin: leftLegRig.shin,
    rightShin: rightLegRig.shin,
    contactShadow,
    applyOutfit: (palette: OutfitPalette) => {
      restoreAllBaseMeshes();
      clearAttachments();
      suitJacketMat.color.setHex(palette.shirtHex);
      waistcoatMat.color.setHex(palette.shirtHex);
      innerShirtMat.color.setHex(palette.trimHex);
      suitPantsMat.color.setHex(palette.pantsHex);
      beltMat.color.setHex(palette.beltHex);
      goldMat.color.setHex(palette.goldHex);
      shoeUpperMat.color.setHex(palette.shoeHex);
      shoeSoleMat.color.setHex(palette.soleHex);
      watchFaceMat.color.setHex(palette.glassesHex);
      lionManeMat.color.setHex(0xfaf2e3);
      lionManeShadeMat.color.setHex(0xdfc69e);
    },
    applyCustomization,
    dispose: () => {
      isDisposed = true;
      attachmentToken++;
      clearAttachments();
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
      disposableTexs.forEach((t) => t.dispose());
    },
  };
}
