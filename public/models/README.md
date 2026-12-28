# 3D Model Drop-In Guide — Sheru Bhai – Open World

The game is wired with Three.js **`GLTFLoader`** and **`AnimationMixer`** (`src/game/character/gltfSheruLoader.ts`) to automatically load a locally bundled, rigged humanoid hero model if present. Until external `.glb` files are placed in these local folders, the game runs cleanly offline with upgraded procedural Three.js rigs, vehicles, and buildings (zero missing-file errors and zero CDN calls).

## External GLB Asset Folders & Missing Files
Place finished binary `.glb` models at these local paths (see `src/game/assets/assetManifest.ts`):

| Category | Expected Local Path | Runtime Status | Recommended Budget |
| :--- | :--- | :--- | :--- |
| Main Character (White Lion Sheru Bhai) | `public/models/sheru_bhai.glb` | Auto-loaded if present; procedural fallback active | `8k–25k` tris, `1024–2048px` textures |
| Civilian NPC (Male) | `public/models/npcs/civilian_male_a.glb` | Optional future drop-in; sculpted procedural rig active | `3k–8k` tris |
| Civilian NPC (Female) | `public/models/npcs/civilian_female_a.glb` | Optional future drop-in; sculpted procedural rig active | `3k–8k` tris |
| Indoor Shopkeeper | `public/models/npcs/shopkeeper.glb` | Optional future drop-in; animated sculpted rig active | `3k–6k` tris |
| Police Officer (Khaki Uniform) | `public/models/police/officer_khaki.glb` | Optional future drop-in; sculpted procedural rig active | `4k–10k` tris |
| White Luxury SUV (`Sheru Monarch SUV`) | `public/models/vehicles/sheru_monarch_suv.glb` | Optional future drop-in; procedural SUV model active | `8k–18k` tris |
| Sedan (`Sheru Sedan`) | `public/models/vehicles/sheru_sedan.glb` | Optional future drop-in; procedural sedan model active | `6k–15k` tris |
| Street Bike | `public/models/vehicles/street_bike.glb` | Optional future drop-in; procedural bike model active | `5k–12k` tris |
| Modern Mid-Rise Building | `public/models/buildings/modern_tower_a.glb` | Optional future drop-in; textured city blocks active | `2k–8k` tris |
| Colony House Exterior | `public/models/buildings/colony_house_a.glb` | Optional future drop-in; enterable houses active | `2k–6k` tris |

> **Honesty Note:** Binary rigged `.glb`/`.gltf` files cannot be authored inside this code workspace. The paths above are intentionally kept empty so Vite/Capacitor builds never produce broken downloads or 404 requests.

Vite automatically copies everything inside `public/` into `dist/`, and Capacitor bundles it locally inside the Android APK (`./models/...`).

## White Lion Sheru Bhai Spec (Matched to Uploaded Reference Sheet)
- **Head & Mane:** White/champagne-cream lion head, whisker muzzle, dark feline nose, golden-amber eyes, and lush layered cream-white mane.
- **Outfit:** White three-piece suit (tailored jacket, buttoned waistcoat vest with 3 gold buttons, white trousers) and gold folded pocket square.
- **Inner Shirt:** Black dress shirt featuring stacked metallic-gold **`10 / SHERU / BHAI`** chest print.
- **Accessories:** Chunky gold Cuban-link chain, round gold lion-head belt buckle, gold wristwatch (left wrist), gold bracelet & ring.
- **Footwear & Tail:** White low-top sneakers with gold lion crest side badges, and a long curved golden-cream lion tail with fluffy tip tuft.
- **Orientation:** Face forward along **`+Z`** (glTF standard).
- **Scale & Pivot:** Auto-normalized to **`1.80 m`** tall, feet flush on **`y = 0`**.

## Required Skeletal Animation Clips (Case-Insensitive)
- **Idle:** `Idle`, `Standing`, `Breathing`
- **Walk:** `Walk`, `Walking`, `Stroll`
- **Run:** `Run`, `Running`, `Sprint`
- **Jump:** `Jump`, `Jumping`, `Leap` *(played once, clamped at end)*
- **Sit:** `Sit`, `Seat`, `Sofa`, `Chair` *(used on sofas and dining chairs)*
- **Sleep:** `Sleep`, `Rest`, `Lie`, `Nap`, `Bed` *(used when resting on beds)*
- **Ride *(optional)*:** `Ride`, `Bike`, `Drive` *(falls back to `Sit` or `Idle`)*

## Optional Outfit Material Names (Style Shop Compatibility)
Include these keywords in glTF material names so the Style Shop can recolor outfits without touching lion fur, face, or mane:
- Jacket / suit top: `shirt`, `top`, `kurta`, `jacket`
- Trousers: `pant`, `trouser`, `jean`
- Gold chain / watch: `gold`, `chain`, `jewel`, `watch`
- Shoes: `shoe`, `boot`, `sneaker`
- Watch dial / shades: `glass`, `shade`, `aviator`, `lens`

## Part 14: Modular Clothing & Accessory GLBs
Drop optional modular clothing `.glb` files inside `public/models/clothing/` matching the exact filenames defined in `src/game/customization/customizationCatalog.ts`:

```text
public/models/clothing/
├── outfits/       (saffron_kurta.glb, royal_navy_suit.glb, crimson_king.glb, emerald_runner.glb, golden_gala.glb)
├── shirts/        (royal_silk_shirt.glb, saffron_kurta.glb, crimson_velvet.glb, gold_gala_shirt.glb)
├── hoodies/       (nagar_pullover.glb, chowk_zip_hoodie.glb, sunset_bomber.glb, white_lion_fleece.glb)
├── pants/         (onyx_denim.glb, royal_navy_slacks.glb, slate_cargo.glb, sand_linen.glb)
├── shoes/         (midnight_loafers.glb, crimson_runners.glb, gold_hightops.glb, suede_boots.glb, emerald_kicks.glb)
├── sunglasses/    (classic_aviator.glb, midnight_wayfarer.glb, gold_round.glb, sport_visor.glb)
├── chains/        (lion_medallion.glb, dual_platinum.glb, iced_diamond.glb)
└── hairstyles/    (royal_crown_mane.glb, wild_street_mane.glb, slick_boss_mane.glb)
```

- **Loader & Rebinding:** `src/game/customization/clothingLoader.ts` checks for a valid binary GLB header (`glTF`) before loading so missing files never cause 404 HTML parse errors. If present, `SkinnedMesh` garments rebind automatically to matching host skeleton bone names (`Hips`, `Spine2`/`Chest`, `Neck`, `Head`), replacing the procedural placeholder mesh seamlessly.
- **Tintable Material Names:** Name materials with `primary`, `fabric`, `cloth`, `tint`, `frame`, `metal`, `shirt`, `hoodie`, `pant`, or `shoe` to let the in-game color picker tint them in real time.

## Android Performance Recommendations
- **Materials:** Standard PBR Metallic-Roughness (`MeshStandardMaterial`)
- **Total File Size:** Keep hero model under `10–15 MB`, modular clothing GLBs under `0.5–2 MB` each, and each NPC/vehicle under `2–5 MB` for fast APK loading.

