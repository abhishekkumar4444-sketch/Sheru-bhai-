# Sheru Bhai 3D Character Asset Drop-In Guide

The game is wired with Three.js **`GLTFLoader`** and **`AnimationMixer`** (`src/game/character/gltfSheruLoader.ts`) to automatically load a locally bundled, rigged humanoid model if present. Until a model file is placed here, the game safely uses the temporary procedural Sheru Bhai rig so gameplay never breaks.

## Required File Path
Place your finished model at **one** of these local paths (no external CDN URLs):

- `public/models/sheru_bhai.glb` *(recommended single-file binary format)*
- `public/models/sheru_bhai.gltf` *(with accompanying `.bin` and textures in `public/models/`)*

Vite automatically copies everything inside `public/` into `dist/`, and Capacitor bundles it locally inside the Android APK (`./models/sheru_bhai.glb`).

## Model & Rig Specification
- **Orientation:** Face forward along **`+Z`** (glTF standard).
- **Scale & Pivot:** Any export scale works (auto-normalized to **`1.80 m`** tall, feet flush on **`y = 0`**).
- **Skeleton:** Standard humanoid bone rig with articulated hands, fingers, arms, legs, spine, neck, and head.
- **Mesh:** Real textured adult male humanoid with hair, natural face, black shirt, black trousers, sunglasses, gold chain, and shoes (zero blocky primitives).

## Animation Clip Names (Matched Case-Insensitively)
Include embedded skeletal animations with any of these common names (Blender, Mixamo, Ready Player Me, ActorCore):
- **Idle:** `Idle`, `Standing`, `Breathing`
- **Walk:** `Walk`, `Walking`, `Stroll`
- **Run:** `Run`, `Running`, `Sprint`
- **Jump:** `Jump`, `Jumping`, `Leap` *(played once, clamped at end)*
- **Ride *(optional)*:** `Ride`, `Bike`, `Drive`, `Sit` *(falls back to Idle if omitted)*

## Optional Outfit Material Names (Style Shop Compatibility)
To let the in-game Style Shop recolor outfits without touching skin, face, or hair textures, include these keywords in your glTF material names:
- Shirt / top: `shirt`, `top`, `kurta`, `jacket`
- Trousers: `pant`, `trouser`, `jean`
- Gold chain: `gold`, `chain`, `jewel`
- Shoes: `shoe`, `boot`, `sneaker`
- Sunglasses lens: `glass`, `shade`, `aviator`, `lens`

## Android Performance Recommendations
- **Triangles:** `8,000 – 25,000` triangles total
- **Textures:** `1024×1024` (or `2048×2048` max for head/face), JPEG/WebP embedded in `.glb`
- **Materials:** Standard PBR Metallic-Roughness (`MeshStandardMaterial`, avoid heavy transmission shaders)
- **Total File Size:** Ideally under `10–15 MB` for fast APK loading
