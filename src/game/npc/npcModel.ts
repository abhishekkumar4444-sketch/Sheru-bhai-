import * as THREE from 'three';

export interface NpcSharedAssets {
  headGeo: THREE.SphereGeometry;
  hairGeo: THREE.BoxGeometry;
  torsoGeo: THREE.BoxGeometry;
  limbGeo: THREE.BoxGeometry;
  shadowGeo: THREE.PlaneGeometry;
  ringGeo: THREE.RingGeometry;
  shadowMat: THREE.MeshBasicMaterial;
  shoeMat: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export interface NpcRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  interactRing: THREE.Mesh;
  dispose: () => void;
}

export function createNpcSharedAssets(contactShadowTex: THREE.Texture): NpcSharedAssets {
  const headGeo = new THREE.SphereGeometry(0.18, 8, 8);
  const hairGeo = new THREE.BoxGeometry(0.32, 0.14, 0.3);
  const torsoGeo = new THREE.BoxGeometry(0.42, 0.56, 0.24);
  const limbGeo = new THREE.BoxGeometry(0.14, 0.56, 0.14);
  const shadowGeo = new THREE.PlaneGeometry(0.95, 0.95);
  shadowGeo.rotateX(-Math.PI / 2);
  const ringGeo = new THREE.RingGeometry(0.48, 0.6, 18);
  ringGeo.rotateX(-Math.PI / 2);

  const shadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x262626, roughness: 0.85 });

  return {
    headGeo,
    hairGeo,
    torsoGeo,
    limbGeo,
    shadowGeo,
    ringGeo,
    shadowMat,
    shoeMat,
    dispose: () => {
      headGeo.dispose();
      hairGeo.dispose();
      torsoGeo.dispose();
      limbGeo.dispose();
      shadowGeo.dispose();
      ringGeo.dispose();
      shadowMat.dispose();
      shoeMat.dispose();
    },
  };
}

export interface NpcPalette {
  skin: number;
  shirt: number;
  pants: number;
  hair: number;
}

/**
 * Lightweight low-poly humanoid NPC reusing shared geometry buffers
 * for smooth frame rates on low-end Android phones. Pivot at bottom-center (y = 0).
 */
export function buildNpcRig(assets: NpcSharedAssets, palette: NpcPalette): NpcRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const skinMat = new THREE.MeshStandardMaterial({ color: palette.skin, roughness: 0.78 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: palette.shirt, roughness: 0.84 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: palette.pants, roughness: 0.88 });
  const hairMat = new THREE.MeshStandardMaterial({ color: palette.hair, roughness: 0.9 });
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
  });

  // Ground contact shadow
  const shadow = new THREE.Mesh(assets.shadowGeo, assets.shadowMat);
  shadow.position.y = 0.025;
  root.add(shadow);

  // Subtle golden ground ring shown only when player stands close enough to talk
  const interactRing = new THREE.Mesh(assets.ringGeo, ringMat);
  interactRing.position.y = 0.04;
  interactRing.visible = false;
  root.add(interactRing);

  // Legs (pivoted at hip y = 0.62)
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.11, 0.62, 0);
  const leftLegMesh = new THREE.Mesh(assets.limbGeo, pantsMat);
  leftLegMesh.position.y = -0.28;
  leftLegMesh.castShadow = true;
  leftLeg.add(leftLegMesh);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.11, 0.62, 0);
  const rightLegMesh = new THREE.Mesh(assets.limbGeo, pantsMat);
  rightLegMesh.position.y = -0.28;
  rightLegMesh.castShadow = true;
  rightLeg.add(rightLegMesh);

  bodyGroup.add(leftLeg, rightLeg);

  // Torso
  const torso = new THREE.Mesh(assets.torsoGeo, shirtMat);
  torso.position.y = 0.92;
  torso.castShadow = true;
  bodyGroup.add(torso);

  // Arms (pivoted at shoulder y = 1.15)
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.29, 1.15, 0);
  const leftArmMesh = new THREE.Mesh(assets.limbGeo, shirtMat);
  leftArmMesh.scale.set(0.82, 0.86, 0.82);
  leftArmMesh.position.y = -0.24;
  leftArm.add(leftArmMesh);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.29, 1.15, 0);
  const rightArmMesh = new THREE.Mesh(assets.limbGeo, shirtMat);
  rightArmMesh.scale.set(0.82, 0.86, 0.82);
  rightArmMesh.position.y = -0.24;
  rightArm.add(rightArmMesh);

  bodyGroup.add(leftArm, rightArm);

  // Head & hair cap
  const head = new THREE.Mesh(assets.headGeo, skinMat);
  head.position.y = 1.42;
  head.castShadow = true;
  const hair = new THREE.Mesh(assets.hairGeo, hairMat);
  hair.position.set(0, 1.52, -0.02);
  bodyGroup.add(head, hair);

  return {
    root,
    bodyGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    interactRing,
    dispose: () => {
      skinMat.dispose();
      shirtMat.dispose();
      pantsMat.dispose();
      hairMat.dispose();
      ringMat.dispose();
    },
  };
}
