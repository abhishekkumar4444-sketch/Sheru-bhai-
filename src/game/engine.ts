import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ProceduralAudio } from './audio';
import { ThirdPersonCameraController } from './cameraController';
import {
  GARAGE_LOCATION,
  GARAGE_SPAWN_SLOTS,
  SHOP_LOCATION,
  findOutfitCatalogItem,
  findVehicleCatalogItem,
} from './economy/catalog';
import { CoinCollectibleManager } from './economy/CoinCollectibleManager';
import { GarageManager } from './economy/GarageManager';
import { InventoryManager } from './economy/InventoryManager';
import { MoneyManager } from './economy/MoneyManager';
import { ShopManager } from './economy/ShopManager';
import { InputManager } from './inputManager';
import { InteriorManager } from './interior/InteriorManager';
import { MissionManager, type MissionPhaseCallbackPayload } from './mission/MissionManager';
import { createBeaconMarker, type BeaconHandle, type MissionRuntimeContext } from './mission/Mission';
import { NpcManager } from './npc/npcManager';
import { PlayerController } from './playerController';
import { createProceduralTextures, type ProceduralTextureSet } from './textures';
import { TrafficLightSystem } from './traffic/trafficLights';
import { TrafficManager } from './traffic/trafficManager';
import type {
  CameraViewMode,
  ControlSettings,
  GameScreenState,
  GraphicsQuality,
  HudSnapshot,
  MinimapData,
  MinimapVehicle,
  MissionId,
  NearbyVehiclePrompt,
  ShopLocationKind,
  ShopTransactionResult,
  TimeOfDayMode,
  WorldEntity,
} from './types';
import {
  BIKE_CONFIG,
  CAR_CONFIG,
  VehicleController,
} from './vehicles/vehicleController';
import { buildCityWorld, type BuiltCityWorld } from './worldBuilder';

interface LightingPreset {
  sky: number;
  fog: number;
  fogDensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  sunColor: number;
  sunIntensity: number;
  sunOffset: [number, number, number];
  rimColor: number;
  rimIntensity: number;
  exposure: number;
  nightFactor: number;
}

const TIME_PRESETS: Record<TimeOfDayMode, LightingPreset> = {
  day: {
    sky: 0x93bfdf,
    fog: 0xb9d3e6,
    fogDensity: 0.0042,
    hemiSky: 0xc8e4ff,
    hemiGround: 0x7c674d,
    hemiIntensity: 0.86,
    sunColor: 0xffe4b3,
    sunIntensity: 2.05,
    sunOffset: [36, 50, 28],
    rimColor: 0x97bee6,
    rimIntensity: 0.52,
    exposure: 1.05,
    nightFactor: 0,
  },
  sunset: {
    sky: 0xc98462,
    fog: 0xc48e6f,
    fogDensity: 0.0048,
    hemiSky: 0xffc694,
    hemiGround: 0x564134,
    hemiIntensity: 0.68,
    sunColor: 0xff9f54,
    sunIntensity: 1.65,
    sunOffset: [54, 17, 24],
    rimColor: 0x8599c7,
    rimIntensity: 0.42,
    exposure: 1.03,
    nightFactor: 0.48,
  },
  night: {
    sky: 0x0b1322,
    fog: 0x101c31,
    fogDensity: 0.0056,
    hemiSky: 0x3b5888,
    hemiGround: 0x1a212c,
    hemiIntensity: 0.54,
    sunColor: 0xa4c2f2,
    sunIntensity: 0.92,
    sunOffset: [-28, 42, -24],
    rimColor: 0x4d6aa0,
    rimIntensity: 0.34,
    exposure: 0.98,
    nightFactor: 1,
  },
};

const TIME_ORDER: TimeOfDayMode[] = ['day', 'sunset', 'night'];

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onContextLost: (lost: boolean) => void;
}

/**
 * Core game engine for Sheru Bhai – Open World (Part 7).
 * Orchestrates InputManager, PlayerController, ThirdPersonCameraController,
 * reusable VehicleController instances (Car & Motorcycle), expanded city sections,
 * pedestrian NPCs with Hindi dialogues, signalized traffic AI, parked cars,
 * fictional arcade Police Chase mission with music, distance culling, and Day/Sunset/Night.
 */
export class SheruGameEngine {
  private readonly host: HTMLElement;
  private readonly callbacks: EngineCallbacks;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly sunLight: THREE.DirectionalLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly fog: THREE.FogExp2;
  private readonly skyColor: THREE.Color;
  private readonly textures: ProceduralTextureSet;
  private readonly city: BuiltCityWorld;
  private readonly player: PlayerController;
  private readonly npcs: NpcManager;
  private readonly trafficLights: TrafficLightSystem;
  private readonly traffic: TrafficManager;
  private readonly mission: MissionManager;
  private readonly money: MoneyManager;
  private readonly shop: ShopManager;
  private readonly garage: GarageManager;
  private readonly inventory: InventoryManager;
  private readonly interiors: InteriorManager;
  private readonly roamCoins: CoinCollectibleManager;
  private readonly garageBeacon: BeaconHandle;
  private readonly shopBeacon: BeaconHandle;
  private exteriorZoomBackup = 5.9;
  private exteriorPlayerPosBackup = new THREE.Vector3();
  private readonly vehicles: VehicleController[] = [];
  private readonly cameraController = new ThirdPersonCameraController();
  private readonly input = new InputManager();
  private readonly audio = new ProceduralAudio();
  private readonly clock = new THREE.Clock();
  private readonly entities: WorldEntity[] = [];
  private readonly isSoftwareGl: boolean;

  private envRT: THREE.WebGLRenderTarget | null = null;
  private screenState: GameScreenState = 'menu';
  private activeVehicle: VehicleController | null = null;
  private nearbyVehicle: VehicleController | null = null;
  private nearbyLocation: ShopLocationKind | null = null;
  private noticeText: string | null = null;
  private noticeTimer = 0;
  private bumpCooldown = 0;
  private quality: GraphicsQuality = 'medium';
  private paused = false;
  private backgroundPaused = false;
  private lastLowFrameAt = 0;
  private beaconElapsed = 0;

  // Time-of-day lighting state (zero per-frame allocations)
  private timeOfDay: TimeOfDayMode = 'day';
  private autoDayNight = false;
  private autoCycleTimer = 0;
  private currentNightFactor = 0;
  private readonly activeSunOffset = new THREE.Vector3(34, 48, 28);
  private readonly tmpTargetColor = new THREE.Color();
  private readonly tmpTargetOffset = new THREE.Vector3();

  private contextLost = false;
  private disposed = false;

  // Loop & telemetry
  private frameId = 0;
  private hudTimer = 0;
  private fpsFrames = 0;
  private fpsTimer = 0;
  private currentFps = 60;

  private readonly idleInputState = {
    moveX: 0,
    moveY: 0,
    running: false,
    jumpQueued: false,
    throttle: 0,
    brake: 0,
    steer: 0,
    interactQueued: false,
    talkQueued: false,
    lookDeltaX: 0,
    lookDeltaY: 0,
    zoomDelta: 0,
  };

  private readonly idleVehicleInput = { throttle: 0, brake: 0, steer: 0 };

  private resizeObserver: ResizeObserver | null = null;
  private resizeTimers: number[] = [];

  private readonly onResizeBound = (): void => this.handleResize();
  private readonly onOrientationChangeBound = (): void => {
    this.handleResize();
    this.clearResizeTimers();
    this.resizeTimers.push(window.setTimeout(() => this.handleResize(), 120));
    this.resizeTimers.push(window.setTimeout(() => this.handleResize(), 320));
  };
  private readonly onVisibilityChangeBound = (): void => {
    this.setBackgroundPaused(document.hidden);
  };
  private readonly onPageHideBound = (): void => {
    this.setBackgroundPaused(true);
  };
  private readonly onPageShowBound = (): void => {
    this.setBackgroundPaused(document.hidden);
  };
  private readonly onContextLostBound = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
    this.input.clearHeldInputs();
    this.audio.updateEngineHum(false, 0, false);
    this.audio.setChaseMusic(false);
    this.callbacks.onContextLost(true);
  };
  private readonly onContextRestoredBound = (): void => {
    this.contextLost = false;
    this.callbacks.onContextLost(false);
    if (!this.isLoopSuspended()) {
      this.clock.getDelta();
      this.scheduleNextFrame();
    }
  };

  constructor(host: HTMLElement, callbacks: EngineCallbacks) {
    this.host = host;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.setSize(Math.max(1, host.clientWidth), Math.max(1, host.clientHeight), false);

    host.appendChild(this.renderer.domElement);

    // Scene & dynamic Day/Sunset/Night atmosphere
    this.scene = new THREE.Scene();
    const initialPreset = TIME_PRESETS.day;
    this.skyColor = new THREE.Color(initialPreset.sky);
    this.fog = new THREE.FogExp2(initialPreset.fog, initialPreset.fogDensity);
    this.scene.background = this.skyColor;
    this.scene.fog = this.fog;

    // Studio IBL environment map for metallic car paint, chrome, gold chains, and sunglasses
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    pmrem.dispose();

    const aspect = Math.max(1, host.clientWidth) / Math.max(1, host.clientHeight);
    this.camera = new THREE.PerspectiveCamera(58, aspect, 0.2, 320);

    // Balanced outdoor 3-light rig
    this.hemiLight = new THREE.HemisphereLight(
      initialPreset.hemiSky,
      initialPreset.hemiGround,
      initialPreset.hemiIntensity,
    );
    this.hemiLight.position.set(0, 60, 0);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(initialPreset.sunColor, initialPreset.sunIntensity);
    this.sunLight.position.set(
      initialPreset.sunOffset[0],
      initialPreset.sunOffset[1],
      initialPreset.sunOffset[2],
    );
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    this.sunLight.shadow.camera.near = 6;
    this.sunLight.shadow.camera.far = 128;
    const d = 38;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.032;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(initialPreset.rimColor, initialPreset.rimIntensity);
    this.rimLight.position.set(-28, 18, -32);
    this.scene.add(this.rimLight);

    // Build expanded city, NPCs, traffic signals, AI/parked cars, Sheru Bhai, and drivable vehicles
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    this.city = buildCityWorld(this.textures);
    this.city.setNightFactor(0);
    this.scene.add(this.city.root);

    this.npcs = new NpcManager(this.textures.contactShadow, this.city.groundHeightAt);
    this.scene.add(this.npcs.root);

    this.trafficLights = new TrafficLightSystem();
    this.scene.add(this.trafficLights.root);

    this.traffic = new TrafficManager(
      this.textures.contactShadow,
      this.city.colliders,
      this.city.groundHeightAt,
    );
    this.traffic.setNightFactor(0);
    this.scene.add(this.traffic.root);

    this.money = new MoneyManager();
    this.shop = new ShopManager(this.money);
    this.garage = new GarageManager(this.money, this.shop);
    this.inventory = new InventoryManager(this.money);

    this.interiors = new InteriorManager();
    this.scene.add(this.interiors.exteriorDoorsRoot);
    this.scene.add(this.interiors.interiorStageRoot);

    this.mission = new MissionManager({
      contactShadow: this.textures.contactShadow,
      khakiUniform: this.textures.khakiUniform,
      pantsFabric: this.textures.pantsFabric,
      humanFace: this.textures.humanFace,
      policeDecal: this.textures.policeDecal,
    });
    this.mission.progress.attachWallet(this.money);
    this.mission.setNightFactor(0);
    this.scene.add(this.mission.root);

    // Part 9 open-world roaming collectible coins
    this.roamCoins = new CoinCollectibleManager(this.city.groundHeightAt);
    this.scene.add(this.roamCoins.root);

    // Part 9 Garage (G) & Auto/Style Shop (S) 3D world beacon markers
    this.garageBeacon = createBeaconMarker(GARAGE_LOCATION.colorHex, 2.8);
    this.garageBeacon.group.position.set(
      GARAGE_LOCATION.x,
      Math.max(0, this.city.groundHeightAt(GARAGE_LOCATION.x, GARAGE_LOCATION.z)),
      GARAGE_LOCATION.z,
    );
    this.scene.add(this.garageBeacon.group);

    this.shopBeacon = createBeaconMarker(SHOP_LOCATION.colorHex, 2.7);
    this.shopBeacon.group.position.set(
      SHOP_LOCATION.x,
      Math.max(0, this.city.groundHeightAt(SHOP_LOCATION.x, SHOP_LOCATION.z)),
      SHOP_LOCATION.z,
    );
    this.scene.add(this.shopBeacon.group);

    this.player = new PlayerController(
      {
        contactShadow: this.textures.contactShadow,
        shirtFabric: this.textures.shirtFabric,
        pantsFabric: this.textures.pantsFabric,
        humanFace: this.textures.humanFace,
      },
      { maxAnisotropy: maxAniso },
    );
    const savedOutfit = findOutfitCatalogItem(this.shop.getSelectedOutfitId());
    if (savedOutfit) {
      this.player.applyOutfit(savedOutfit.palette);
    }
    this.scene.add(this.player.group);

    // Drivable Car parked ahead-right on Sheru Chowk ring asphalt (restores saved selection & paint)
    const car = new VehicleController(
      { ...CAR_CONFIG },
      new THREE.Vector3(9.4, 0, 7.2),
      Math.PI * 1.18,
      this.textures.contactShadow,
    );
    const savedCar = this.garage.getSelectedVehicle('car');
    car.applyAppearanceSpec(savedCar);
    car.setHealthPercent(this.garage.getHealth(savedCar.id));
    this.vehicles.push(car);
    this.scene.add(car.group);

    // Drivable Motorcycle parked ahead-left on Sheru Chowk ring asphalt (restores saved selection & paint)
    const bike = new VehicleController(
      { ...BIKE_CONFIG },
      new THREE.Vector3(-9.2, 0, 8.2),
      Math.PI * 0.82,
      this.textures.contactShadow,
    );
    const savedBike = this.garage.getSelectedVehicle('bike');
    bike.applyAppearanceSpec(savedBike);
    bike.setHealthPercent(this.garage.getHealth(savedBike.id));
    this.vehicles.push(bike);
    this.scene.add(bike.group);

    this.input.attach(this.renderer.domElement);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener('resize', this.onResizeBound);
    window.addEventListener('orientationchange', this.onOrientationChangeBound);
    window.visualViewport?.addEventListener('resize', this.onResizeBound);
    if (typeof ResizeObserver === 'function') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.host);
    }
    document.addEventListener('visibilitychange', this.onVisibilityChangeBound);
    window.addEventListener('pagehide', this.onPageHideBound);
    window.addEventListener('pageshow', this.onPageShowBound);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLostBound, false);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestoredBound, false);

    // Default to Medium on coarse-pointer Android devices for balanced visuals & steady frame pacing
    const isTouchDevice =
      typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
    this.setQuality(this.isSoftwareGl ? 'low' : isTouchDevice ? 'medium' : 'high');

    this.publishHud(false, false);
    this.clock.start();
    this.tick();
  }

  public getMinimapData(): MinimapData {
    return this.city.minimapData;
  }

  public setScreenState(state: GameScreenState): void {
    this.screenState = state;
    if (state === 'playing') {
      this.audio.unlock();
      if (this.activeVehicle) {
        this.cameraController.snapBehindPlayer(
          this.activeVehicle.position.x,
          this.activeVehicle.position.y,
          this.activeVehicle.position.z,
          this.activeVehicle.yaw,
          this.camera,
        );
      } else {
        this.cameraController.snapBehindPlayer(
          this.player.position.x,
          this.player.position.y,
          this.player.position.z,
          this.player.yaw,
          this.camera,
        );
      }
    } else {
      this.audio.updateEngineHum(false, 0, false);
      this.audio.setChaseMusic(false);
    }
  }

  public setControlSettings(settings: ControlSettings): void {
    this.input.setSettings(settings);
  }

  public setCameraViewMode(mode: CameraViewMode): void {
    this.cameraController.setViewMode(mode);
  }

  public getCameraViewMode(): CameraViewMode {
    return this.cameraController.viewMode;
  }

  public adjustCameraZoom(deltaMeters: number): void {
    this.cameraController.adjustZoom(deltaMeters);
  }

  public setCameraZoomDistance(distance: number): void {
    this.cameraController.setZoomDistance(distance);
  }

  public recenterCamera(): void {
    const yaw = this.activeVehicle ? this.activeVehicle.yaw : this.player.yaw;
    this.cameraController.recenterBehind(yaw);
  }

  public setTimeOfDay(mode: TimeOfDayMode): void {
    this.timeOfDay = mode;
    this.autoCycleTimer = 0;
  }

  public getTimeOfDay(): TimeOfDayMode {
    return this.timeOfDay;
  }

  public setAutoDayNight(enabled: boolean): void {
    this.autoDayNight = enabled;
    this.autoCycleTimer = 0;
  }

  private isLoopSuspended(): boolean {
    return this.disposed || this.contextLost || this.paused || this.backgroundPaused;
  }

  private cancelScheduledFrame(): void {
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.frameId = 0;
  }

  private setBackgroundPaused(hidden: boolean): void {
    if (this.backgroundPaused === hidden) return;
    this.backgroundPaused = hidden;
    if (hidden) {
      this.cancelScheduledFrame();
      this.input.clearHeldInputs();
      this.audio.updateEngineHum(false, 0, false);
      this.audio.setChaseMusic(false);
    } else if (!this.isLoopSuspended()) {
      this.clock.getDelta();
      if (this.screenState === 'playing' && this.mission.isPoliceChaseActive()) {
        this.audio.setChaseMusic(true);
      }
      this.scheduleNextFrame();
    }
  }

  public setPaused(paused: boolean): void {
    if (this.paused === paused) return;
    this.paused = paused;
    if (paused) {
      this.cancelScheduledFrame();
      this.input.clearHeldInputs();
      this.audio.updateEngineHum(false, 0, false);
      this.audio.setChaseMusic(false);
    } else if (!this.isLoopSuspended()) {
      this.clock.getDelta();
      if (this.screenState === 'playing' && this.mission.isPoliceChaseActive()) {
        this.audio.setChaseMusic(true);
      }
      this.scheduleNextFrame();
    }
  }

  public isPaused(): boolean {
    return this.paused;
  }

  public setQuality(quality: GraphicsQuality): void {
    const effectiveQuality: GraphicsQuality = this.isSoftwareGl ? 'low' : quality;
    this.quality = effectiveQuality;

    const dpr = window.devicePixelRatio || 1;
    const pixelRatio =
      effectiveQuality === 'low'
        ? 1
        : effectiveQuality === 'medium'
          ? Math.min(dpr, 1.25)
          : Math.min(dpr, 1.75);
    this.renderer.setPixelRatio(pixelRatio);

    const shadowsOn = effectiveQuality !== 'low';
    this.renderer.shadowMap.enabled = shadowsOn;
    this.sunLight.castShadow = shadowsOn;

    const targetShadowSize = effectiveQuality === 'high' ? 1024 : 512;
    if (shadowsOn && this.sunLight.shadow.mapSize.width !== targetShadowSize) {
      this.sunLight.shadow.mapSize.set(targetShadowSize, targetShadowSize);
      if (this.sunLight.shadow.map) {
        this.sunLight.shadow.map.dispose();
        this.sunLight.shadow.map = null;
      }
    }

    const preset = TIME_PRESETS[this.timeOfDay];
    const fogExtra =
      effectiveQuality === 'low' ? 0.0022 : effectiveQuality === 'medium' ? 0.0006 : 0;
    this.fog.density = preset.fogDensity + fogExtra;

    this.camera.far = effectiveQuality === 'low' ? 185 : effectiveQuality === 'medium' ? 260 : 320;
    this.camera.updateProjectionMatrix();
    this.handleResize();

    if (!this.isLoopSuspended() && this.paused === false) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  // On-foot touch controls
  public setJoystick(x: number, y: number): void {
    this.input.setJoystick(x, y);
  }

  public setTouchRunHold(active: boolean): void {
    this.input.setTouchRunHold(active);
  }

  public setRunLocked(locked: boolean): void {
    this.input.setRunLocked(locked);
  }

  public triggerJump(): void {
    this.audio.unlock();
    this.input.triggerJump();
  }

  // Vehicle touch controls
  public setTouchThrottle(active: boolean): void {
    this.audio.unlock();
    this.input.setTouchThrottle(active);
  }

  public setTouchBrake(active: boolean): void {
    this.audio.unlock();
    this.input.setTouchBrake(active);
  }

  public setTouchSteerLeft(active: boolean): void {
    this.input.setTouchSteerLeft(active);
  }

  public setTouchSteerRight(active: boolean): void {
    this.input.setTouchSteerRight(active);
  }

  public triggerInteract(): void {
    this.audio.unlock();
    this.input.triggerInteract();
  }

  public triggerTalk(): void {
    this.audio.unlock();
    this.input.triggerTalk();
  }

  public closeDialogue(): void {
    this.npcs.closeDialogue();
    this.publishHud(false, false);
  }

  private makeMissionContext(
    playerX: number,
    playerZ: number,
    isDriving: boolean,
  ): MissionRuntimeContext {
    return {
      playerX,
      playerZ,
      isDriving,
      colliders: this.city.colliders,
      groundHeightAt: this.city.groundHeightAt,
      onBackupEvent: () => this.audio.playSirenWhoop(),
      onCoinPickup: () => this.audio.playCoinPickup(),
      onCheckpoint: () => this.audio.playCheckpoint(),
    };
  }

  private clearActiveVehicleForMissionTransition(): void {
    if (this.activeVehicle) {
      this.activeVehicle.forwardSpeed = 0;
      this.activeVehicle = null;
    }
    this.input.setTouchThrottle(false);
    this.input.setTouchBrake(false);
    this.input.setTouchSteerLeft(false);
    this.input.setTouchSteerRight(false);
    this.audio.updateEngineHum(false, 0, false);
  }

  private positionPlayerForMission(id: MissionId): void {
    const cfg = this.mission.getMissionConfig(id);
    if (!cfg) return;
    this.clearActiveVehicleForMissionTransition();
    const y = Math.max(0, this.city.groundHeightAt(cfg.retrySpawn.x, cfg.retrySpawn.z));
    this.player.setPositionImmediate(cfg.retrySpawn.x, y, cfg.retrySpawn.z, cfg.retrySpawn.yaw);
    this.vehicles.forEach((v) => v.reset());
    if (cfg.relocateCarOnRetry) {
      const car = this.vehicles.find((v) => v.config.kind === 'car');
      car?.setTransformImmediate(
        cfg.relocateCarOnRetry.x,
        cfg.relocateCarOnRetry.z,
        cfg.relocateCarOnRetry.yaw,
      );
    }
    this.npcs.reset(this.city.groundHeightAt);
    this.traffic.reset();
    this.cameraController.snapBehindPlayer(
      this.player.position.x,
      this.player.position.y,
      this.player.position.z,
      this.player.yaw,
      this.camera,
    );
  }

  public startMission(): void {
    const isDriving = this.activeVehicle !== null;
    const refX = isDriving ? this.activeVehicle!.position.x : this.player.position.x;
    const refZ = isDriving ? this.activeVehicle!.position.z : this.player.position.z;
    this.npcs.closeDialogue();
    this.audio.unlock();
    const startedId = this.mission.startNearbyMission(this.makeMissionContext(refX, refZ, isDriving));
    if (!startedId) return;
    this.audio.playMissionStart();
    this.audio.setChaseMusic(startedId === 'police_chase');
    this.publishHud(false, false);
  }

  public startMissionById(id: MissionId): boolean {
    if (this.mission.getPhase() !== 'idle' || this.mission.getActiveMissionId() !== null) {
      return false;
    }
    if (!this.mission.progress.isUnlocked(id)) {
      return false;
    }
    this.npcs.closeDialogue();
    this.audio.unlock();
    this.positionPlayerForMission(id);
    const ok = this.mission.startMissionById(
      id,
      this.makeMissionContext(this.player.position.x, this.player.position.z, false),
    );
    if (!ok) return false;
    this.audio.playMissionStart();
    this.audio.setChaseMusic(id === 'police_chase');
    this.publishHud(false, false);
    return true;
  }

  public restartMission(): void {
    const activeId = this.mission.getActiveMissionId();
    if (!activeId) return;
    this.npcs.closeDialogue();
    this.audio.unlock();
    this.positionPlayerForMission(activeId);
    const restartedId = this.mission.restartActiveMission(
      this.makeMissionContext(this.player.position.x, this.player.position.z, false),
    );
    if (!restartedId) return;
    this.audio.playMissionStart();
    this.audio.setChaseMusic(restartedId === 'police_chase');
    this.publishHud(false, false);
  }

  /**
   * Cancels or exits a finished mission while letting Sheru Bhai keep exploring freely
   * from his current location with all saved progress & coins intact.
   */
  public returnToFreeRoam(): void {
    this.mission.returnToFreeRoam();
    this.audio.setChaseMusic(false);
    this.publishHud(false, false);
  }

  public quitMission(returnToMenu: boolean): void {
    this.mission.returnToFreeRoam();
    this.audio.setChaseMusic(false);
    this.audio.updateEngineHum(false, 0, false);
    this.resetPlayer();
    if (returnToMenu) {
      this.screenState = 'menu';
    }
    this.publishHud(false, false);
  }

  public resetMissionProgress(): void {
    this.mission.resetProgress();
    this.audio.setChaseMusic(false);
    this.publishHud(false, false);
  }

  // --- Part 9 Economy, Shop, Garage & Outfit Public API ---
  public buyVehicle(id: string): ShopTransactionResult {
    this.audio.unlock();
    const res = this.shop.buyVehicle(id);
    if (res.ok && res.code === 'purchased') {
      this.audio.playPurchase();
      this.showNotice(res.message);
    }
    this.publishHud(false, false);
    return res;
  }

  public selectAndSpawnVehicle(id: string): ShopTransactionResult {
    this.audio.unlock();
    const res = this.garage.selectVehicle(id);
    if (!res.ok) {
      this.publishHud(false, false);
      return res;
    }

    const spec = findVehicleCatalogItem(id);
    if (!spec) {
      this.publishHud(false, false);
      return { ok: false, code: 'not_found', message: 'Vehicle not found.' };
    }
    const slotVeh = this.vehicles.find((v) => v.config.kind === spec.kind);
    if (slotVeh) {
      if (this.activeVehicle === slotVeh) {
        this.clearActiveVehicleForMissionTransition();
        const safe = GARAGE_SPAWN_SLOTS[spec.kind];
        const y = Math.max(0, this.city.groundHeightAt(safe.x, safe.z + 2.5));
        this.player.setPositionImmediate(safe.x, y, safe.z + 2.5, Math.PI);
      }
      slotVeh.applyAppearanceSpec(spec);
      slotVeh.setHealthPercent(this.garage.getHealth(spec.id));
      const spawn = GARAGE_SPAWN_SLOTS[spec.kind];
      slotVeh.setTransformImmediate(spawn.x, spawn.z, spawn.yaw);
    }
    this.audio.playPurchase();
    this.showNotice(res.message);
    this.publishHud(false, false);
    return res;
  }

  public repairVehicle(id: string): ShopTransactionResult {
    this.audio.unlock();
    const res = this.garage.repairVehicle(id);
    if (res.ok && res.code === 'repaired') {
      this.audio.playRepair();
      const veh = this.vehicles.find((v) => v.config.id === id);
      veh?.setHealthPercent(100);
      this.showNotice(res.message);
    }
    this.publishHud(false, false);
    return res;
  }

  public buyOutfit(id: string): ShopTransactionResult {
    this.audio.unlock();
    const res = this.shop.buyOutfit(id);
    if (res.ok && res.code === 'purchased') {
      const outfit = findOutfitCatalogItem(id);
      if (outfit) this.player.applyOutfit(outfit.palette);
      this.audio.playPurchase();
      this.showNotice(res.message);
    }
    this.publishHud(false, false);
    return res;
  }

  public selectOutfit(id: string): ShopTransactionResult {
    this.audio.unlock();
    const res = this.shop.selectOutfit(id);
    if (res.ok) {
      const outfit = findOutfitCatalogItem(id);
      if (outfit) this.player.applyOutfit(outfit.palette);
      this.audio.playCheckpoint();
      this.showNotice(res.message);
    }
    this.publishHud(false, false);
    return res;
  }

  public resetEconomyProgress(): void {
    this.money.reset();
    this.shop.reset();
    this.garage.reset();
    this.inventory.reset();
    this.roamCoins.resetAll();
    const defOutfit = findOutfitCatalogItem(this.shop.getSelectedOutfitId());
    if (defOutfit) this.player.applyOutfit(defOutfit.palette);
    this.vehicles.forEach((v) => {
      const spec = this.garage.getSelectedVehicle(v.config.kind);
      v.applyAppearanceSpec(spec);
      v.setHealthPercent(100);
    });
    this.publishHud(false, false);
  }

  // --- Part 11 Interactive Interiors & Grocery Buy/Sell API ---
  public buyShopItem(itemId: string, quantity: number): ShopTransactionResult {
    this.audio.unlock();
    const res = this.inventory.buyItem(itemId, quantity);
    if (res.ok) {
      this.audio.playPurchase();
      this.showNotice(res.message);
    }
    this.publishHud(false, false);
    return res;
  }

  public sellShopItem(itemId: string, quantity: number): ShopTransactionResult {
    this.audio.unlock();
    const res = this.inventory.sellItem(itemId, quantity);
    if (res.ok) {
      this.audio.playCoinPickup();
      this.showNotice(res.message);
    }
    this.publishHud(false, false);
    return res;
  }

  private setExteriorSceneVisible(visible: boolean): void {
    this.city.root.visible = visible;
    this.npcs.root.visible = visible;
    this.trafficLights.root.visible = visible;
    this.traffic.root.visible = visible;
    this.mission.root.visible = visible;
    this.roamCoins.root.visible = visible;
    this.garageBeacon.group.visible = visible;
    this.shopBeacon.group.visible = visible;
    this.vehicles.forEach((v) => {
      v.group.visible = visible;
    });
    if (!visible) {
      this.skyColor.setHex(0x13171d);
      this.fog.color.setHex(0x13171d);
      this.fog.density = 0.01;
    }
  }

  public interactInterior():
    | { action: 'open_grocery_shop'; shopName: string }
    | { action: 'open_wardrobe' }
    | null {
    const prompt = this.interiors.getPrompt();
    if (!prompt) return null;
    this.audio.unlock();

    if (prompt.kind === 'enter' && prompt.buildingId) {
      if (this.activeVehicle || this.mission.getPhase() === 'active') return null;
      this.npcs.closeDialogue();
      this.exteriorZoomBackup = this.cameraController.getTargetDistance();
      this.exteriorPlayerPosBackup.copy(this.player.position);

      const entered = this.interiors.enterBuilding(prompt.buildingId);
      if (!entered) return null;

      this.setExteriorSceneVisible(false);
      this.audio.playDoorOpen();
      this.player.setPositionImmediate(entered.spawnPos.x, 0, entered.spawnPos.z, entered.spawnPos.yaw);
      this.cameraController.setZoomDistance(3.9);
      this.cameraController.snapBehindPlayer(
        entered.spawnPos.x,
        0,
        entered.spawnPos.z,
        entered.spawnPos.yaw,
        this.camera,
      );
      this.showNotice(`Entered ${entered.spec.name}`);
      this.publishHud(false, false);
      return null;
    }

    const result = this.interiors.triggerInteriorProp(prompt);
    if (!result) return null;

    if (result.action === 'exit') {
      this.setExteriorSceneVisible(true);
      this.audio.playDoorOpen();
      const y = Math.max(0, this.city.groundHeightAt(result.returnPos.x, result.returnPos.z));
      this.player.setPositionImmediate(
        result.returnPos.x,
        y,
        result.returnPos.z,
        result.returnPos.yaw,
      );
      this.cameraController.setZoomDistance(this.exteriorZoomBackup);
      this.cameraController.snapBehindPlayer(
        result.returnPos.x,
        y,
        result.returnPos.z,
        result.returnPos.yaw,
        this.camera,
      );
      this.showNotice(`Exited ${result.returnPos.name}`);
      this.publishHud(false, false);
      return null;
    }

    if (result.action === 'open_grocery_shop') {
      return { action: 'open_grocery_shop', shopName: result.shopName };
    }
    if (result.action === 'open_wardrobe') {
      return { action: 'open_wardrobe' };
    }
    if (result.action === 'message') {
      if (result.sound === 'rest') this.audio.playRestChime();
      else this.audio.playSwitchClick();
      this.showNotice(result.message);
      this.publishHud(false, false);
    }
    return null;
  }

  public isInsideInterior(): boolean {
    return this.interiors.isInside();
  }

  private resolveNearbyShopLocation(x: number, z: number): ShopLocationKind | null {
    if (
      Math.hypot(x - GARAGE_LOCATION.x, z - GARAGE_LOCATION.z) <= GARAGE_LOCATION.interactRadius
    ) {
      return 'garage';
    }
    if (Math.hypot(x - SHOP_LOCATION.x, z - SHOP_LOCATION.z) <= SHOP_LOCATION.interactRadius) {
      return 'shop';
    }
    return null;
  }

  public resetPlayer(): void {
    if (this.interiors.isInside()) {
      this.interiors.exitBuilding();
      this.setExteriorSceneVisible(true);
      this.cameraController.setZoomDistance(this.exteriorZoomBackup);
    }
    this.clearActiveVehicleForMissionTransition();
    this.player.reset();
    this.vehicles.forEach((v) => v.reset());
    this.npcs.reset(this.city.groundHeightAt);
    this.traffic.reset();
    this.mission.returnToFreeRoam();
    this.audio.setChaseMusic(false);
    this.cameraController.snapBehindPlayer(
      this.player.position.x,
      this.player.position.y,
      this.player.position.z,
      this.player.yaw,
      this.camera,
    );
    this.publishHud(false, false);
  }

  public setMuted(muted: boolean): void {
    this.audio.setMuted(muted);
    if (muted) {
      this.audio.updateEngineHum(false, 0, false);
      this.audio.setChaseMusic(false);
    } else {
      this.audio.unlock();
      if (this.screenState === 'playing' && this.mission.isPoliceChaseActive()) {
        this.audio.setChaseMusic(true);
      }
    }
  }

  public isMuted(): boolean {
    return this.audio.isMuted();
  }

  /** Future hook for Part 5+ NPCs, police chase, and missions. */
  public registerEntity(entity: WorldEntity): void {
    this.entities.push(entity);
  }

  private showNotice(text: string): void {
    this.noticeText = text;
    this.noticeTimer = 2.2;
  }

  private handleInteractToggle(): void {
    if (this.activeVehicle) {
      // Attempt safe exit avoiding buildings, obstacles, and other vehicles
      const safeExit = this.activeVehicle.findSafeExitPosition(
        this.city.colliders,
        this.vehicles,
      );
      if (!safeExit) {
        this.showNotice('Exit blocked — move vehicle clear');
        return;
      }

      const exitY = Math.max(0, this.city.groundHeightAt(safeExit.x, safeExit.z));
      const exitYaw = this.activeVehicle.yaw;
      this.activeVehicle.forwardSpeed *= 0.25;
      this.activeVehicle = null;

      this.player.setPositionImmediate(safeExit.x, exitY, safeExit.z, exitYaw);
      this.audio.updateEngineHum(false, 0, false);
      this.input.setTouchThrottle(false);
      this.input.setTouchBrake(false);
      this.input.setTouchSteerLeft(false);
      this.input.setTouchSteerRight(false);

      this.cameraController.snapBehindPlayer(safeExit.x, exitY, safeExit.z, exitYaw, this.camera);
      this.publishHud(false, false);
    } else if (this.nearbyVehicle) {
      // Enter nearby vehicle (close any active NPC dialogue first)
      this.npcs.closeDialogue();
      this.activeVehicle = this.nearbyVehicle;
      this.nearbyVehicle = null;
      this.input.setJoystick(0, 0);
      this.input.setTouchRunHold(false);

      if (this.activeVehicle.config.kind === 'car') {
        this.player.setVisible(false);
      }

      this.cameraController.recenterBehind(this.activeVehicle.yaw);
      this.publishHud(false, false);
    }
  }

  private resolvePlayerVsVehicles(): void {
    const playerRadius = 0.52;
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      const minDist = playerRadius + v.config.collisionRadius;
      const dx = this.player.position.x - v.position.x;
      const dz = this.player.position.z - v.position.z;
      const distSq = dx * dx + dz * dz;
      if (distSq < minDist * minDist && distSq > 0.0001) {
        const dist = Math.sqrt(distSq);
        const push = minDist - dist;
        this.player.position.x += (dx / dist) * push;
        this.player.position.z += (dz / dist) * push;
      }
    }
    this.player.group.position.copy(this.player.position);
  }

  private findClosestEnterableVehicle(): VehicleController | null {
    let best: VehicleController | null = null;
    let bestDist = Infinity;
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (!v.isPlayerWithinEnterRange(this.player.position.x, this.player.position.z)) continue;
      const d = Math.hypot(
        this.player.position.x - v.position.x,
        this.player.position.z - v.position.z,
      );
      if (d < bestDist) {
        bestDist = d;
        best = v;
      }
    }
    return best;
  }

  private clearResizeTimers(): void {
    for (let i = 0; i < this.resizeTimers.length; i++) {
      window.clearTimeout(this.resizeTimers[i]);
    }
    this.resizeTimers = [];
  }

  private handleResize(): void {
    if (this.disposed) return;
    const rect = this.host.getBoundingClientRect();
    const vv = window.visualViewport;
    const width = Math.max(
      1,
      Math.round(rect.width > 0 ? rect.width : vv?.width || window.innerWidth || 1),
    );
    const height = Math.max(
      1,
      Math.round(rect.height > 0 ? rect.height : vv?.height || window.innerHeight || 1),
    );
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    if (!this.isLoopSuspended() && !this.paused) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private publishHud(isMoving: boolean, isRunning: boolean): void {
    const isDriving = this.activeVehicle !== null;
    const refX = isDriving ? this.activeVehicle!.position.x : this.player.position.x;
    const refZ = isDriving ? this.activeVehicle!.position.z : this.player.position.z;
    const animState = this.player.getAnimState();

    const minimapVehicles: MinimapVehicle[] = this.vehicles.map((v) => ({
      id: v.config.id,
      kind: v.config.kind,
      x: v.position.x,
      z: v.position.z,
      yaw: v.yaw,
    }));

    const nearbyPrompt: NearbyVehiclePrompt | null =
      !isDriving && this.nearbyVehicle
        ? {
            id: this.nearbyVehicle.config.id,
            name: this.nearbyVehicle.config.name,
            kind: this.nearbyVehicle.config.kind,
          }
        : null;

    const district = this.city.getDistrictInfo(refX, refZ);

    this.callbacks.onHudUpdate({
      playerX: refX,
      playerZ: refZ,
      playerYaw: isDriving ? this.activeVehicle!.yaw : this.player.yaw,
      cameraYaw: this.cameraController.yaw,
      cameraDistance: Number(this.cameraController.getTargetDistance().toFixed(1)),
      speedKmh: isDriving
        ? this.activeVehicle!.getSpeedKmh()
        : Math.round(this.player.speed * 3.6),
      isMoving: isDriving ? Math.abs(this.activeVehicle!.forwardSpeed) > 0.3 : isMoving,
      isRunning: isDriving ? false : isRunning,
      isGrounded: isDriving ? true : animState !== 'jump',
      animState,
      districtName: district.name,
      districtSubtitle: district.subtitle,
      timeOfDay: this.timeOfDay,
      fps: this.currentFps,
      isDriving,
      activeVehicleName: isDriving ? this.activeVehicle!.config.name : null,
      activeVehicleKind: isDriving ? this.activeVehicle!.config.kind : null,
      vehicleGear: isDriving ? this.activeVehicle!.getGear() : 'P',
      nearbyVehicle: nearbyPrompt,
      vehicles: minimapVehicles,
      nearbyNpc: isDriving ? null : this.npcs.getNearbyNpcPrompt(),
      activeDialogue: isDriving ? null : this.npcs.getActiveDialogue(),
      minimapNpcs: this.npcs.getMinimapNpcs(),
      minimapTraffic: this.traffic.getMinimapTraffic(),
      mission: this.mission.getHudState(),
      economy: {
        coins: this.money.getBalance(),
        ownedVehicleIds: this.shop.getOwnedVehicleIds(),
        selectedCarId: this.garage.getSelectedCarId(),
        selectedBikeId: this.garage.getSelectedBikeId(),
        vehicleHealth: this.garage.getHealthMap(),
        ownedOutfitIds: this.shop.getOwnedOutfitIds(),
        selectedOutfitId: this.shop.getSelectedOutfitId(),
        collectedCoinsCount: this.roamCoins.getCollectedCount(),
        totalRoamCoins: this.roamCoins.getTotalCount(),
      },
      nearbyLocation:
        this.interiors.isInside() || this.mission.getPhase() !== 'idle'
          ? null
          : this.nearbyLocation,
      minimapCoins: this.roamCoins.getMinimapCoins(),
      activeVehicleHealth: isDriving ? this.garage.getHealth(this.activeVehicle!.config.id) : null,
      notice: this.noticeText,
      interior: this.interiors.getHudState(),
      inventory: {
        items: this.inventory.getItemsSnapshot(),
        totalCount: this.inventory.getTotalItemCount(),
        ...this.inventory.getStats(),
      },
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private scheduleNextFrame(): void {
    if (this.isLoopSuspended()) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else if (this.quality === 'low') {
      // Target steady ~30 FPS on low-end Android phones to reduce heat & frame drops
      const now = performance.now();
      const elapsed = now - this.lastLowFrameAt;
      const delay = Math.max(0, 33 - elapsed);
      if (delay > 2) {
        this.frameId = window.setTimeout(() => {
          this.frameId = requestAnimationFrame(() => this.tick());
        }, delay);
      } else {
        this.frameId = requestAnimationFrame(() => this.tick());
      }
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private updateEnvironmentLighting(dt: number): void {
    if (this.autoDayNight && this.screenState === 'playing') {
      this.autoCycleTimer += dt;
      if (this.autoCycleTimer >= 45) {
        this.autoCycleTimer = 0;
        const idx = TIME_ORDER.indexOf(this.timeOfDay);
        this.timeOfDay = TIME_ORDER[(idx + 1) % TIME_ORDER.length];
      }
    }

    const preset = TIME_PRESETS[this.timeOfDay];
    const blend = 1 - Math.exp(-3.2 * dt);

    this.tmpTargetColor.setHex(preset.sky);
    this.skyColor.lerp(this.tmpTargetColor, blend);

    this.tmpTargetColor.setHex(preset.fog);
    this.fog.color.lerp(this.tmpTargetColor, blend);
    const fogExtra =
      this.quality === 'low' ? 0.0022 : this.quality === 'medium' ? 0.0006 : 0;
    const targetDensity = preset.fogDensity + fogExtra;
    this.fog.density += (targetDensity - this.fog.density) * blend;

    this.tmpTargetColor.setHex(preset.hemiSky);
    this.hemiLight.color.lerp(this.tmpTargetColor, blend);
    this.tmpTargetColor.setHex(preset.hemiGround);
    this.hemiLight.groundColor.lerp(this.tmpTargetColor, blend);
    this.hemiLight.intensity += (preset.hemiIntensity - this.hemiLight.intensity) * blend;

    this.tmpTargetColor.setHex(preset.sunColor);
    this.sunLight.color.lerp(this.tmpTargetColor, blend);
    this.sunLight.intensity += (preset.sunIntensity - this.sunLight.intensity) * blend;

    this.tmpTargetColor.setHex(preset.rimColor);
    this.rimLight.color.lerp(this.tmpTargetColor, blend);
    this.rimLight.intensity += (preset.rimIntensity - this.rimLight.intensity) * blend;

    this.tmpTargetOffset.set(preset.sunOffset[0], preset.sunOffset[1], preset.sunOffset[2]);
    this.activeSunOffset.lerp(this.tmpTargetOffset, blend);

    this.renderer.toneMappingExposure += (preset.exposure - this.renderer.toneMappingExposure) * blend;

    const prevNight = this.currentNightFactor;
    this.currentNightFactor += (preset.nightFactor - this.currentNightFactor) * blend;
    if (Math.abs(this.currentNightFactor - prevNight) > 0.0008) {
      this.city.setNightFactor(this.currentNightFactor);
      this.traffic.setNightFactor(this.currentNightFactor);
      this.mission.setNightFactor(this.currentNightFactor);
      this.roamCoins.setNightFactor(this.currentNightFactor);
    }
  }

  private tick(): void {
    if (this.isLoopSuspended()) return;
    if (this.quality === 'low') {
      this.lastLowFrameAt = performance.now();
    }

    const dt = Math.min(this.clock.getDelta(), 0.05);

    this.fpsFrames += 1;
    this.fpsTimer += dt;
    if (this.fpsTimer >= 0.5) {
      this.currentFps = Math.round(this.fpsFrames / this.fpsTimer);
      this.fpsFrames = 0;
      this.fpsTimer = 0;
    }

    if (this.noticeTimer > 0) {
      this.noticeTimer -= dt;
      if (this.noticeTimer <= 0) this.noticeText = null;
    }
    if (this.bumpCooldown > 0) this.bumpCooldown -= dt;

    // Update exterior atmosphere only while outdoors (cozy constant dark backdrop indoors)
    if (!this.interiors.isInside()) {
      this.updateEnvironmentLighting(dt);
      this.trafficLights.update(dt);
    }

    // Animate Garage & Shop 3D beacons subtly when outdoors
    this.beaconElapsed += dt;
    const hideShopBeacons = this.interiors.isInside() || this.mission.getPhase() === 'active';
    this.garageBeacon.group.visible = !hideShopBeacons;
    this.shopBeacon.group.visible = !hideShopBeacons;
    if (!hideShopBeacons) {
      this.garageBeacon.update(this.beaconElapsed, dt);
      this.shopBeacon.update(this.beaconElapsed + 1.2, dt);
    }

    let isMoving = false;
    let isRunning = false;

    if (this.screenState === 'menu') {
      this.player.update(
        dt,
        this.idleInputState,
        this.cameraController.yaw,
        this.city.colliders,
        this.city.groundHeightAt,
      );
      this.npcs.update(
        dt,
        this.player.position.x,
        this.player.position.z,
        false,
        this.quality,
        this.city.colliders,
        this.city.groundHeightAt,
      );
      this.traffic.update(
        dt,
        this.player.position.x,
        this.player.position.z,
        this.quality,
        this.trafficLights,
      );
      this.cameraController.updateMenuHero(
        dt,
        this.player.position.x,
        this.player.position.y,
        this.player.position.z,
        this.camera,
      );
      this.sunLight.position.set(
        this.player.position.x - 14,
        24,
        this.player.position.z - 10,
      );
      this.sunLight.target.position.set(this.player.position.x, 1, this.player.position.z);
      this.mission.update(
        dt,
        this.makeMissionContext(this.player.position.x, this.player.position.z, false),
      );
      this.city.updateSectionVisibility(
        this.player.position.x,
        this.player.position.z,
        this.quality,
      );
    } else {
      const inputState = this.input.consumeState(dt);
      const missionPhase = this.mission.getPhase();
      const missionEnded = missionPhase === 'complete' || missionPhase === 'failed';

      if (missionEnded) {
        this.audio.updateEngineHum(false, 0, false);
        const mx = this.activeVehicle ? this.activeVehicle.position.x : this.player.position.x;
        const mz = this.activeVehicle ? this.activeVehicle.position.z : this.player.position.z;
        this.mission.update(
          dt,
          this.makeMissionContext(mx, mz, this.activeVehicle !== null),
        );
      } else {
        if (inputState.interactQueued) {
          this.handleInteractToggle();
        }
        if (!this.activeVehicle && inputState.talkQueued) {
          this.npcs.triggerTalk(this.player.position.x, this.player.position.z);
          this.publishHud(false, false);
        }

        const handleMissionPhase = (payload: MissionPhaseCallbackPayload) => {
          this.audio.setChaseMusic(false);
          this.audio.updateEngineHum(false, 0, false);
          if (payload.phase === 'complete') {
            this.audio.playMissionComplete();
          } else if (payload.phase === 'failed') {
            this.audio.playMissionFailed();
          }
          this.publishHud(false, false);
        };

        if (this.activeVehicle) {
          // --- DRIVING MODE ---
          const veh = this.activeVehicle;
          const speedBefore = Math.abs(veh.forwardSpeed);
          let bumped = false;

          for (let i = 0; i < this.vehicles.length; i++) {
            const v = this.vehicles[i];
            const isDriven = v === veh;
            const res = v.update(
              dt,
              isDriven,
              isDriven
                ? { throttle: inputState.throttle, brake: inputState.brake, steer: inputState.steer }
                : this.idleVehicleInput,
              this.city.colliders,
              this.vehicles,
              this.city.groundHeightAt,
            );
            if (isDriven && res.bumped) bumped = true;
          }

          // Safe collision between driven vehicle and nearby AI traffic cars
          const hitTraffic = this.traffic.resolveEntityCollision(
            veh.position,
            veh.config.collisionRadius,
            () => {
              veh.forwardSpeed *= 0.35;
            },
          );
          if (hitTraffic) bumped = true;

          if (bumped && this.bumpCooldown <= 0 && speedBefore > 3.2) {
            this.audio.playBump();
            const dmg = Math.min(12, Math.max(2, Math.round(speedBefore * 0.45)));
            const nextHp = this.garage.applyDamage(veh.config.id, dmg);
            veh.setHealthPercent(nextHp);
            this.bumpCooldown = 0.45;
          }

          // Keep Sheru's vehicle transform synced after traffic push-out
          veh.group.position.copy(veh.position);

          // Sync Sheru Bhai visually on motorcycle saddle (or keep hidden inside car)
          if (veh.config.kind === 'bike') {
            this.player.syncToBikeRider(
              veh.position,
              veh.yaw,
              veh.rig.bodyPivot.rotation.z,
              veh.steerAngle,
              dt,
            );
          } else {
            this.player.position.copy(veh.position);
          }

          this.npcs.update(
            dt,
            veh.position.x,
            veh.position.z,
            true,
            this.quality,
            this.city.colliders,
            this.city.groundHeightAt,
          );
          this.traffic.update(
            dt,
            veh.position.x,
            veh.position.z,
            this.quality,
            this.trafficLights,
          );
          this.mission.update(
            dt,
            this.makeMissionContext(veh.position.x, veh.position.z, true),
            handleMissionPhase,
          );
          this.roamCoins.update(
            dt,
            veh.position.x,
            veh.position.z,
            true,
            this.quality,
            this.mission.getPhase() === 'active',
            (value, remaining) => {
              this.money.addCoins(value);
              this.audio.playCoinPickup();
              this.showNotice(
                remaining > 0
                  ? `+${value} coins! (${remaining} left in city)`
                  : `+${value} coins! All city coins collected!`,
              );
            },
          );
          this.nearbyLocation = this.resolveNearbyShopLocation(veh.position.x, veh.position.z);

          this.audio.updateEngineHum(
            true,
            Math.min(1, Math.abs(veh.forwardSpeed) / veh.config.maxForwardSpeed),
            veh.config.kind === 'bike',
          );

          this.cameraController.updateVehicleFollow(
            dt,
            veh.position.x,
            veh.position.y,
            veh.position.z,
            veh.yaw,
            veh.forwardSpeed,
            veh.config.kind === 'bike',
            inputState.lookDeltaX,
            inputState.lookDeltaY,
            inputState.zoomDelta,
            this.city.colliders,
            this.camera,
          );

          this.sunLight.position.set(
            veh.position.x + this.activeSunOffset.x,
            this.activeSunOffset.y,
            veh.position.z + this.activeSunOffset.z,
          );
          this.sunLight.target.position.set(veh.position.x, 0, veh.position.z);
          this.city.updateSectionVisibility(veh.position.x, veh.position.z, this.quality);
        } else if (this.interiors.isInside()) {
          // --- INDOOR MODE (exterior hidden & paused for optimal Android performance) ---
          const indoorColliders = this.interiors.getActiveColliders();
          const res = this.player.update(
            dt,
            inputState,
            this.cameraController.yaw,
            indoorColliders,
            () => 0,
          );
          this.interiors.update(dt, this.player.position.x, this.player.position.z, false, false);
          this.nearbyVehicle = null;
          this.nearbyLocation = null;
          isMoving = res.isMoving;
          isRunning = res.isRunning;

          if (res.stepEvent) this.audio.playFootstep(res.isRunning);
          if (res.jumpedEvent) this.audio.playJump();
          if (res.landedEvent) this.audio.playLand();

          this.cameraController.updateFollow(
            dt,
            this.player.position.x,
            this.player.position.y,
            this.player.position.z,
            res.isGrounded,
            res.isRunning,
            inputState.lookDeltaX,
            inputState.lookDeltaY,
            inputState.zoomDelta,
            indoorColliders,
            this.camera,
          );

          this.sunLight.position.set(this.player.position.x + 2, 5.5, this.player.position.z + 2);
          this.sunLight.target.position.set(this.player.position.x, 0, this.player.position.z);
        } else {
          // --- ON-FOOT MODE ---
          const res = this.player.update(
            dt,
            inputState,
            this.cameraController.yaw,
            this.city.colliders,
            this.city.groundHeightAt,
          );
          this.resolvePlayerVsVehicles();
          this.npcs.resolvePlayerCollision(this.player.position, 0.5);
          this.traffic.resolveEntityCollision(this.player.position, 0.55);
          this.player.group.position.copy(this.player.position);

          // Keep parked vehicles resting solidly with natural coasting if bumped
          for (let i = 0; i < this.vehicles.length; i++) {
            this.vehicles[i].update(
              dt,
              false,
              this.idleVehicleInput,
              this.city.colliders,
              this.vehicles,
              this.city.groundHeightAt,
            );
          }

          this.npcs.update(
            dt,
            this.player.position.x,
            this.player.position.z,
            false,
            this.quality,
            this.city.colliders,
            this.city.groundHeightAt,
          );
          this.traffic.update(
            dt,
            this.player.position.x,
            this.player.position.z,
            this.quality,
            this.trafficLights,
          );
          this.mission.update(
            dt,
            this.makeMissionContext(this.player.position.x, this.player.position.z, false),
            handleMissionPhase,
          );
          this.roamCoins.update(
            dt,
            this.player.position.x,
            this.player.position.z,
            false,
            this.quality,
            this.mission.getPhase() === 'active',
            (value, remaining) => {
              this.money.addCoins(value);
              this.audio.playCoinPickup();
              this.showNotice(
                remaining > 0
                  ? `+${value} coins! (${remaining} left in city)`
                  : `+${value} coins! All city coins collected!`,
              );
            },
          );
          this.interiors.update(
            dt,
            this.player.position.x,
            this.player.position.z,
            false,
            this.mission.getPhase() === 'active',
          );
          this.nearbyLocation = this.resolveNearbyShopLocation(
            this.player.position.x,
            this.player.position.z,
          );

          this.nearbyVehicle = this.findClosestEnterableVehicle();
          isMoving = res.isMoving;
          isRunning = res.isRunning;

          if (res.stepEvent) {
            this.audio.playFootstep(res.isRunning);
          }
          if (res.jumpedEvent) {
            this.audio.playJump();
          }
          if (res.landedEvent) {
            this.audio.playLand();
          }

          this.cameraController.updateFollow(
            dt,
            this.player.position.x,
            this.player.position.y,
            this.player.position.z,
            res.isGrounded,
            res.isRunning,
            inputState.lookDeltaX,
            inputState.lookDeltaY,
            inputState.zoomDelta,
            this.city.colliders,
            this.camera,
          );

          this.sunLight.position.set(
            this.player.position.x + this.activeSunOffset.x,
            this.activeSunOffset.y,
            this.player.position.z + this.activeSunOffset.z,
          );
          this.sunLight.target.position.set(this.player.position.x, 0, this.player.position.z);
          this.city.updateSectionVisibility(
            this.player.position.x,
            this.player.position.z,
            this.quality,
          );
        }
      }
    }

    for (let i = 0; i < this.entities.length; i++) {
      this.entities[i].update(dt);
    }

    this.renderer.render(this.scene, this.camera);

    this.hudTimer += dt;
    if (this.hudTimer >= 0.065) {
      this.hudTimer = 0;
      this.publishHud(isMoving, isRunning);
    }

    this.scheduleNextFrame();
  }

  public dispose(): void {
    this.disposed = true;
    this.cancelScheduledFrame();
    this.clearResizeTimers();
    window.removeEventListener('resize', this.onResizeBound);
    window.removeEventListener('orientationchange', this.onOrientationChangeBound);
    window.visualViewport?.removeEventListener('resize', this.onResizeBound);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    document.removeEventListener('visibilitychange', this.onVisibilityChangeBound);
    window.removeEventListener('pagehide', this.onPageHideBound);
    window.removeEventListener('pageshow', this.onPageShowBound);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLostBound);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestoredBound);

    this.input.detach();
    this.audio.dispose();
    this.entities.forEach((e) => e.dispose());
    this.vehicles.forEach((v) => v.dispose());
    this.npcs.dispose();
    this.trafficLights.dispose();
    this.traffic.dispose();
    this.mission.dispose();
    this.roamCoins.dispose();
    this.garageBeacon.dispose();
    this.shopBeacon.dispose();
    this.interiors.dispose();
    this.player.dispose();
    this.city.dispose();
    this.textures.dispose();
    this.sunLight.shadow.map?.dispose();
    this.envRT?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.host) {
      this.host.removeChild(this.renderer.domElement);
    }
  }
}
