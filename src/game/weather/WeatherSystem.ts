import * as THREE from 'three';
import type { GraphicsQuality, TimeOfDayMode, WeatherMode } from '../types';

export interface WeatherAtmosphere {
  /** Multiplier applied to directional sun/moon light intensity */
  sunMult: number;
  /** Multiplier applied to hemisphere fill light intensity */
  hemiMult: number;
  /** Multiplier applied to rim light intensity */
  rimMult: number;
  /** Additive fog density adjustment for clouds/rain haze */
  fogAdd: number;
  /** Surface wetness factor (0 = bone dry, 1 = soaked wet asphalt) */
  wetness: number;
  /** Blended fog tint hex target (RGB packed) */
  fogBlend: number;
  /** Fog tint mix ratio (0 = pure time-of-day fog, 1 = overcast haze) */
  fogBlendWeight: number;
}

interface SkyPalette {
  zenith: THREE.Color;
  horizon: THREE.Color;
  ground: THREE.Color;
  sunGlow: THREE.Color;
  cloudTint: THREE.Color;
}

const SKY_PALETTES: Record<TimeOfDayMode, SkyPalette> = {
  day: {
    zenith: new THREE.Color(0x2867a8),
    horizon: new THREE.Color(0xa9d2ee),
    ground: new THREE.Color(0x9fb5c2),
    sunGlow: new THREE.Color(0xfff1cf),
    cloudTint: new THREE.Color(0xf7fbff),
  },
  sunset: {
    zenith: new THREE.Color(0x37477a),
    horizon: new THREE.Color(0xe88b5d),
    ground: new THREE.Color(0x6b4b43),
    sunGlow: new THREE.Color(0xffbe73),
    cloudTint: new THREE.Color(0xffcba6),
  },
  night: {
    zenith: new THREE.Color(0x050a16),
    horizon: new THREE.Color(0x16243d),
    ground: new THREE.Color(0x0b1220),
    sunGlow: new THREE.Color(0x8db0e6),
    cloudTint: new THREE.Color(0x283a58),
  },
};

const OVERCAST_DAY_ZENITH = new THREE.Color(0x526274);
const OVERCAST_DAY_HORIZON = new THREE.Color(0x9aa8b4);
const OVERCAST_NIGHT_ZENITH = new THREE.Color(0x0c111b);
const OVERCAST_NIGHT_HORIZON = new THREE.Color(0x1d2736);
const RAIN_DAY_ZENITH = new THREE.Color(0x394654);
const RAIN_DAY_HORIZON = new THREE.Color(0x748494);
const RAIN_NIGHT_ZENITH = new THREE.Color(0x080c14);
const RAIN_NIGHT_HORIZON = new THREE.Color(0x151e2c);

const RAIN_MAX_COUNT = 820;
const RAIN_HALF_SPAN = 22;
const RAIN_TOP_Y = 21;
const RAIN_BOTTOM_Y = -0.5;
const RAIN_STREAK_LEN = 1.05;
const RAIN_FALL_SPEED = 24;
const RAIN_DRIFT_X = 2.6;

/**
 * Mobile-friendly open-world Sky Dome + Weather System (Sunny / Cloudy / Rainy).
 * Uses a single lightweight GLSL gradient sky sphere (no extra render passes or bloom)
 * and pooled LineSegments rain streaks scaled to Android graphics quality.
 */
export class WeatherSystem {
  public readonly skyMesh: THREE.Mesh;
  public readonly rainLines: THREE.LineSegments;

  private readonly skyMat: THREE.ShaderMaterial;
  private readonly rainGeo: THREE.BufferGeometry;
  private readonly rainMat: THREE.LineBasicMaterial;
  private readonly rainPositions: Float32Array;
  private readonly rainSeeds: Float32Array;

  private weather: WeatherMode = 'sunny';
  private quality: GraphicsQuality = 'medium';
  private inside = false;
  private cloudiness = 0.22;
  private rainIntensity = 0;
  private wetness = 0;
  private elapsed = 0;

  private readonly tmpZenith = new THREE.Color();
  private readonly tmpHorizon = new THREE.Color();
  private readonly tmpSunDir = new THREE.Vector3(0.45, 0.72, 0.35).normalize();
  private readonly tmpOvercastZ = new THREE.Color();
  private readonly tmpOvercastH = new THREE.Color();
  private readonly tmpGround = new THREE.Color();
  private readonly tmpSunGlow = new THREE.Color();
  private readonly tmpCloud = new THREE.Color();

  constructor() {
    // 1. Atmospheric Gradient Sky Dome with sun/moon disc glow & procedural horizon clouds
    this.skyMat = new THREE.ShaderMaterial({
      name: 'nagar_sky_dome',
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uZenith: { value: SKY_PALETTES.day.zenith.clone() },
        uHorizon: { value: SKY_PALETTES.day.horizon.clone() },
        uGround: { value: SKY_PALETTES.day.ground.clone() },
        uSunColor: { value: SKY_PALETTES.day.sunGlow.clone() },
        uCloudColor: { value: SKY_PALETTES.day.cloudTint.clone() },
        uSunDir: { value: this.tmpSunDir.clone() },
        uCloudCover: { value: 0.22 },
        uTime: { value: 0 },
        uStarFactor: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uZenith;
        uniform vec3 uHorizon;
        uniform vec3 uGround;
        uniform vec3 uSunColor;
        uniform vec3 uCloudColor;
        uniform vec3 uSunDir;
        uniform float uCloudCover;
        uniform float uTime;
        uniform float uStarFactor;
        varying vec3 vWorldDir;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float valueNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
            mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = dir.y;

          vec3 col;
          if (h >= 0.0) {
            float skyT = pow(clamp(h, 0.0, 1.0), 0.56);
            col = mix(uHorizon, uZenith, skyT);

            // Soft sun / moon halo and disc (attenuated by overcast clouds)
            float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
            float halo = pow(sunDot, 10.0) * 0.34 * (1.0 - uCloudCover * 0.65);
            float disc = smoothstep(0.9962, 0.9990, sunDot) * (1.0 - uCloudCover * 0.85);
            col += uSunColor * (halo + disc * 1.15);

            // Lightweight procedural sky cloud wisps (2 noise octaves only for Android perf)
            vec2 cloudUv = dir.xz / (h + 0.24) * 1.15 + vec2(uTime * 0.014, uTime * 0.006);
            float n = valueNoise(cloudUv) * 0.65 + valueNoise(cloudUv * 2.15 + 3.7) * 0.35;
            float threshold = mix(0.68, 0.30, clamp(uCloudCover, 0.0, 1.0));
            float cloudAlpha = smoothstep(threshold, threshold + 0.24, n) * smoothstep(0.01, 0.22, h);
            col = mix(col, uCloudColor, cloudAlpha * mix(0.45, 0.88, uCloudCover));

            // Subtle crisp night stars when skies are clear
            if (uStarFactor > 0.05) {
              vec2 starUv = floor(dir.xz / (h + 0.12) * 52.0);
              float s = hash21(starUv);
              float star = smoothstep(0.992, 0.999, s) * smoothstep(0.12, 0.55, h);
              col += vec3(0.85, 0.91, 1.0) * star * uStarFactor * (1.0 - uCloudCover * 0.9);
            }
          } else {
            col = mix(uHorizon, uGround, clamp(-h * 3.0, 0.0, 1.0));
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    const skyGeo = new THREE.SphereGeometry(285, 20, 14);
    this.skyMesh = new THREE.Mesh(skyGeo, this.skyMat);
    this.skyMesh.name = 'sky_dome';
    this.skyMesh.frustumCulled = false;
    this.skyMesh.renderOrder = -10;

    // 2. Pooled Rain Streaks (zero GC allocations during gameplay)
    this.rainPositions = new Float32Array(RAIN_MAX_COUNT * 2 * 3);
    this.rainSeeds = new Float32Array(RAIN_MAX_COUNT * 3); // relX, relY, relZ

    for (let i = 0; i < RAIN_MAX_COUNT; i++) {
      const rx = (Math.random() * 2 - 1) * RAIN_HALF_SPAN;
      const ry = Math.random() * (RAIN_TOP_Y - RAIN_BOTTOM_Y) + RAIN_BOTTOM_Y;
      const rz = (Math.random() * 2 - 1) * RAIN_HALF_SPAN;
      this.rainSeeds[i * 3] = rx;
      this.rainSeeds[i * 3 + 1] = ry;
      this.rainSeeds[i * 3 + 2] = rz;

      const base = i * 6;
      this.rainPositions[base] = rx;
      this.rainPositions[base + 1] = ry;
      this.rainPositions[base + 2] = rz;
      this.rainPositions[base + 3] = rx - RAIN_DRIFT_X * 0.04;
      this.rainPositions[base + 4] = ry - RAIN_STREAK_LEN;
      this.rainPositions[base + 5] = rz;
    }

    this.rainGeo = new THREE.BufferGeometry();
    this.rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    this.rainGeo.setDrawRange(0, 0);

    this.rainMat = new THREE.LineBasicMaterial({
      color: 0xc8def2,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });

    this.rainLines = new THREE.LineSegments(this.rainGeo, this.rainMat);
    this.rainLines.name = 'rain_particles';
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;
  }

  public setWeather(mode: WeatherMode): void {
    this.weather = mode;
  }

  public getWeather(): WeatherMode {
    return this.weather;
  }

  public setQuality(quality: GraphicsQuality): void {
    this.quality = quality;
  }

  public setInside(inside: boolean): void {
    this.inside = inside;
    this.skyMesh.visible = !inside;
    if (inside) {
      this.rainLines.visible = false;
    }
  }

  private activeRainCount(): number {
    if (this.quality === 'low') return 200;
    if (this.quality === 'medium') return 460;
    return RAIN_MAX_COUNT;
  }

  public update(
    dt: number,
    focusX: number,
    focusZ: number,
    timeOfDay: TimeOfDayMode,
    nightFactor: number,
    sunOffset: THREE.Vector3,
  ): WeatherAtmosphere {
    this.elapsed += dt;

    const targetCloud = this.weather === 'sunny' ? 0.22 : this.weather === 'cloudy' ? 0.72 : 0.94;
    const targetRain = this.weather === 'rainy' ? 1.0 : 0.0;
    const targetWet = this.weather === 'rainy' ? 1.0 : this.weather === 'cloudy' ? 0.14 : 0.0;

    const blend = 1 - Math.exp(-2.4 * dt);
    const wetBlend = 1 - Math.exp((targetWet > this.wetness ? -0.9 : -0.35) * dt);

    this.cloudiness += (targetCloud - this.cloudiness) * blend;
    this.rainIntensity += (targetRain - this.rainIntensity) * blend;
    this.wetness += (targetWet - this.wetness) * wetBlend;

    // Update sky dome position & uniforms
    this.skyMesh.position.set(focusX, 0, focusZ);
    this.skyMesh.visible = !this.inside;

    if (!this.inside) {
      const basePal = SKY_PALETTES[timeOfDay];
      this.tmpZenith.copy(basePal.zenith);
      this.tmpHorizon.copy(basePal.horizon);
      this.tmpGround.copy(basePal.ground);
      this.tmpSunGlow.copy(basePal.sunGlow);
      this.tmpCloud.copy(basePal.cloudTint);

      const rainMix = THREE.MathUtils.clamp(this.rainIntensity, 0, 1);
      const overcastMix = THREE.MathUtils.clamp((this.cloudiness - 0.22) / 0.72, 0, 1);

      this.tmpOvercastZ.copy(OVERCAST_DAY_ZENITH).lerp(OVERCAST_NIGHT_ZENITH, nightFactor);
      this.tmpOvercastH.copy(OVERCAST_DAY_HORIZON).lerp(OVERCAST_NIGHT_HORIZON, nightFactor);
      this.tmpZenith.lerp(this.tmpOvercastZ, overcastMix * 0.72);
      this.tmpHorizon.lerp(this.tmpOvercastH, overcastMix * 0.68);

      if (rainMix > 0.01) {
        this.tmpOvercastZ.copy(RAIN_DAY_ZENITH).lerp(RAIN_NIGHT_ZENITH, nightFactor);
        this.tmpOvercastH.copy(RAIN_DAY_HORIZON).lerp(RAIN_NIGHT_HORIZON, nightFactor);
        this.tmpZenith.lerp(this.tmpOvercastZ, rainMix * 0.75);
        this.tmpHorizon.lerp(this.tmpOvercastH, rainMix * 0.72);
        this.tmpCloud.lerp(this.tmpOvercastZ, rainMix * 0.45);
      }

      this.tmpSunDir.copy(sunOffset).normalize();

      this.skyMat.uniforms.uZenith.value.lerp(this.tmpZenith, blend);
      this.skyMat.uniforms.uHorizon.value.lerp(this.tmpHorizon, blend);
      this.skyMat.uniforms.uGround.value.lerp(this.tmpGround, blend);
      this.skyMat.uniforms.uSunColor.value.lerp(this.tmpSunGlow, blend);
      this.skyMat.uniforms.uCloudColor.value.lerp(this.tmpCloud, blend);
      this.skyMat.uniforms.uSunDir.value.copy(this.tmpSunDir);
      this.skyMat.uniforms.uCloudCover.value = this.cloudiness;
      this.skyMat.uniforms.uTime.value = this.elapsed;
      this.skyMat.uniforms.uStarFactor.value = nightFactor;
    }

    // Update falling rain streaks around the player / vehicle
    const drawCount = !this.inside && this.rainIntensity > 0.04 ? this.activeRainCount() : 0;
    this.rainLines.visible = drawCount > 0;
    if (drawCount > 0) {
      this.rainMat.opacity = (0.28 + 0.16 * (1 - nightFactor * 0.35)) * this.rainIntensity;
      const heightSpan = RAIN_TOP_Y - RAIN_BOTTOM_Y;
      const posArr = this.rainPositions;
      const seeds = this.rainSeeds;

      for (let i = 0; i < drawCount; i++) {
        const si = i * 3;
        let rx = seeds[si] - RAIN_DRIFT_X * dt;
        let ry = seeds[si + 1] - RAIN_FALL_SPEED * dt;
        const rz = seeds[si + 2];

        if (ry < RAIN_BOTTOM_Y) {
          ry += heightSpan;
          rx = (Math.random() * 2 - 1) * RAIN_HALF_SPAN;
        }
        if (rx < -RAIN_HALF_SPAN) rx += RAIN_HALF_SPAN * 2;
        if (rx > RAIN_HALF_SPAN) rx -= RAIN_HALF_SPAN * 2;

        seeds[si] = rx;
        seeds[si + 1] = ry;

        const wx = focusX + rx;
        const wz = focusZ + rz;
        const base = i * 6;
        posArr[base] = wx;
        posArr[base + 1] = ry;
        posArr[base + 2] = wz;
        posArr[base + 3] = wx - RAIN_DRIFT_X * 0.045;
        posArr[base + 4] = ry - RAIN_STREAK_LEN;
        posArr[base + 5] = wz;
      }

      this.rainGeo.setDrawRange(0, drawCount * 2);
      const attr = this.rainGeo.getAttribute('position') as THREE.BufferAttribute;
      attr.needsUpdate = true;
    }

    const overcast = THREE.MathUtils.clamp((this.cloudiness - 0.22) / 0.72, 0, 1);
    const fogBlendHex = nightFactor > 0.55 ? 0x16202e : 0x7b8d9d;

    return {
      sunMult: 1 - overcast * 0.42 - this.rainIntensity * 0.22,
      hemiMult: 1 - overcast * 0.1 + this.rainIntensity * 0.06,
      rimMult: 1 - overcast * 0.18,
      fogAdd: overcast * 0.0014 + this.rainIntensity * 0.0022,
      wetness: this.wetness,
      fogBlend: fogBlendHex,
      fogBlendWeight: overcast * 0.55 + this.rainIntensity * 0.35,
    };
  }

  public dispose(): void {
    this.skyMesh.geometry.dispose();
    this.skyMat.dispose();
    this.rainGeo.dispose();
    this.rainMat.dispose();
  }
}
