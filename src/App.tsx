import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Bike,
  Camera,
  Car,
  ChevronLeft,
  ChevronRight,
  Coins,
  Crosshair,
  DoorOpen,
  Flag,
  Flame,
  Fuel,
  Hand,
  Home,
  ListChecks,
  Lock,
  LogOut,
  Maximize2,
  MessageCircle,
  Minimize2,
  Moon,
  Navigation,
  Pause,
  PhoneIncoming,
  PhoneOff,
  RotateCcw,
  ShieldAlert,
  ShoppingBag,
  Smartphone,
  Store,
  Sun,
  Sunset,
  Trophy,
  Utensils,
  Volume2,
  VolumeX,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { CharacterCustomizationModal } from './components/CharacterCustomizationModal';
import { GarageShopModal } from './components/GarageShopModal';
import { GroceryShopModal } from './components/GroceryShopModal';
import { MechanicModal } from './components/MechanicModal';
import { MiniMap } from './components/MiniMap';
import { MissionListModal } from './components/MissionListModal';
import { PauseModal } from './components/PauseModal';
import { PetrolPumpModal } from './components/PetrolPumpModal';
import { RestaurantModal } from './components/RestaurantModal';
import { SmartphoneOverlay } from './components/SmartphoneOverlay';
import { VirtualJoystick } from './components/VirtualJoystick';
import {
  DEFAULT_BIKE_ID,
  DEFAULT_CAR_ID,
  DEFAULT_OUTFIT_ID,
  ROAM_COIN_SPAWNS,
} from './game/economy/catalog';
import type { CustomizationSnapshot } from './game/customization/CustomizationManager';
import { SheruGameEngine } from './game/engine';
import {
  enterImmersiveFullscreen,
  isFullscreenActive,
  toggleImmersiveFullscreen,
} from './game/fullscreen';
import { MISSION_DURATION_SECONDS, MISSION_START_POS } from './game/mission/policeChaseMission';
import type { PhoneAppId, PhoneDestination } from './game/phone/phoneCatalog';
import { SmartphoneManager } from './game/phone/SmartphoneManager';
import type {
  CameraViewMode,
  ControlSettings,
  GameScreenState,
  GraphicsQuality,
  HudSnapshot,
  MinimapData,
  MissionId,
  ShopTab,
  TimeOfDayMode,
  WeatherMode,
} from './game/types';

const SETTINGS_STORAGE_KEY = 'sheru_bhai_controls_v1';
const PREFS_STORAGE_KEY = 'sheru_bhai_prefs_v1';

const DEFAULT_SETTINGS: ControlSettings = {
  moveSensitivity: 1.0,
  cameraSensitivity: 1.0,
};

const QUALITY_LABELS: Record<GraphicsQuality, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
};

interface AppPrefs {
  quality: GraphicsQuality;
  muted: boolean;
}

function detectDefaultQuality(): GraphicsQuality {
  if (typeof window === 'undefined') return 'medium';
  const isTouch =
    window.matchMedia?.('(pointer: coarse)').matches ||
    navigator.maxTouchPoints > 0;
  return isTouch ? 'medium' : 'high';
}

function loadAppPrefs(): AppPrefs {
  const fallback: AppPrefs = {
    quality: detectDefaultQuality(),
    muted: false,
  };
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<AppPrefs>;
    const quality: GraphicsQuality =
      parsed.quality === 'low' || parsed.quality === 'medium' || parsed.quality === 'high'
        ? parsed.quality
        : fallback.quality;
    return {
      quality,
      muted: typeof parsed.muted === 'boolean' ? parsed.muted : false,
    };
  } catch {
    return fallback;
  }
}

function loadControlSettings(): ControlSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<ControlSettings>;
    return {
      moveSensitivity:
        typeof parsed.moveSensitivity === 'number'
          ? Math.max(0.5, Math.min(1.6, parsed.moveSensitivity))
          : 1.0,
      cameraSensitivity:
        typeof parsed.cameraSensitivity === 'number'
          ? Math.max(0.4, Math.min(2.0, parsed.cameraSensitivity))
          : 1.0,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

const INITIAL_HUD: HudSnapshot = {
  playerX: 0,
  playerZ: 14,
  playerYaw: Math.PI,
  cameraYaw: 0,
  cameraDistance: 6.4,
  speedKmh: 0,
  isMoving: false,
  isRunning: false,
  isGrounded: true,
  animState: 'idle',
  districtName: 'Sheru Chowk',
  districtSubtitle: 'Central Roundabout Plaza',
  timeOfDay: 'day',
  weather: 'sunny',
  fps: 60,
  isDriving: false,
  activeVehicleName: null,
  activeVehicleKind: null,
  vehicleGear: 'P',
  nearbyVehicle: null,
  vehicles: [],
  nearbyNpc: null,
  activeDialogue: null,
  minimapNpcs: [],
  minimapTraffic: [],
  mission: {
    phase: 'idle',
    activeId: null,
    title: 'Police Chase Challenge',
    objective: 'Follow colored markers on the minimap to start missions',
    progressLabel: '0/6 Done',
    progressCurrent: 0,
    progressTotal: 6,
    timeRemaining: MISSION_DURATION_SECONDS,
    duration: MISSION_DURATION_SECONDS,
    caughtRatio: 0,
    nearStart: false,
    nearbyMission: null,
    startPos: MISSION_START_POS,
    eventBanner: null,
    policeCount: 0,
    minimapUnits: [],
    minimapMarkers: [],
    minimapTargets: [],
    coins: 0,
    completedCount: 0,
    totalCount: 6,
    missionList: [],
    lastReward: null,
  },
  economy: {
    coins: 0,
    ownedVehicleIds: [DEFAULT_CAR_ID, DEFAULT_BIKE_ID],
    selectedCarId: DEFAULT_CAR_ID,
    selectedBikeId: DEFAULT_BIKE_ID,
    vehicleHealth: {
      [DEFAULT_CAR_ID]: 100,
      [DEFAULT_BIKE_ID]: 100,
    },
    vehicleFuel: {
      [DEFAULT_CAR_ID]: 100,
      [DEFAULT_BIKE_ID]: 100,
    },
    vehicleDirt: {
      [DEFAULT_CAR_ID]: 0,
      [DEFAULT_BIKE_ID]: 0,
    },
    ownedOutfitIds: [DEFAULT_OUTFIT_ID],
    selectedOutfitId: DEFAULT_OUTFIT_ID,
    collectedCoinsCount: 0,
    totalRoamCoins: ROAM_COIN_SPAWNS.length,
  },
  nearbyLocation: null,
  minimapCoins: [],
  activeVehicleHealth: null,
  activeVehicleFuel: null,
  activeVehicleDirt: null,
  activeVehicleTankLiters: null,
  lowFuelWarning: false,
  fuelEmpty: false,
  vehicleDisabled: false,
  notice: null,
  interior: {
    isInside: false,
    buildingId: null,
    buildingName: null,
    kind: null,
    tvOn: true,
    fridgeOpen: false,
    playerPose: 'none',
    prompt: null,
  },
  inventory: {
    items: {},
    totalCount: 0,
    totalPurchased: 0,
    totalSold: 0,
  },
  hunger: 88,
  energy: 100,
  lowHunger: false,
  exhausted: false,
  phoneDestination: null,
};

const ANIM_LABELS = {
  idle: 'Idle',
  walk: 'Walking',
  run: 'Running',
  jump: 'Jumping',
  sit: 'Sitting',
  sleep: 'Resting',
  eat: 'Eating',
} as const;

function formatTimer(seconds: number): string {
  const clamped = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export default function App() {
  const canvasHostRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<SheruGameEngine | null>(null);

  const [screen, setScreen] = useState<GameScreenState>('menu');
  const [quality, setQuality] = useState<GraphicsQuality>(() => loadAppPrefs().quality);
  const [autoDayNight, setAutoDayNight] = useState(false);
  const [cameraView, setCameraView] = useState<CameraViewMode>('mid');
  const [paused, setPaused] = useState(false);
  const [missionsOpen, setMissionsOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [shopTab, setShopTab] = useState<ShopTab>('garage');
  const [groceryOpen, setGroceryOpen] = useState(false);
  const [groceryShopName, setGroceryShopName] = useState('Super Bazaar');
  const [restaurantOpen, setRestaurantOpen] = useState(false);
  const [restaurantName, setRestaurantName] = useState('Royal Café & Bakery');
  const [petrolOpen, setPetrolOpen] = useState(false);
  const [mechanicOpen, setMechanicOpen] = useState(false);
  const [customizationOpen, setCustomizationOpen] = useState(false);
  const [customizationSnapshot, setCustomizationSnapshot] = useState<CustomizationSnapshot | null>(null);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [phoneApp, setPhoneApp] = useState<PhoneAppId>('home');
  const [phoneVersion, setPhoneVersion] = useState(0);
  const phoneManagerRef = useRef<SmartphoneManager | null>(null);
  if (!phoneManagerRef.current) {
    phoneManagerRef.current = new SmartphoneManager();
  }
  const incomingCallFiredRef = useRef(false);
  const lastMissionPhaseRef = useRef(INITIAL_HUD.mission.phase);
  const [settings, setSettings] = useState<ControlSettings>(() => loadControlSettings());
  const [muted, setMuted] = useState<boolean>(() => loadAppPrefs().muted);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() => isFullscreenActive());
  const [runLocked, setRunLocked] = useState(false);
  const [runHeld, setRunHeld] = useState(false);
  const [gasHeld, setGasHeld] = useState(false);
  const [brakeHeld, setBrakeHeld] = useState(false);
  const [steerLeftHeld, setSteerLeftHeld] = useState(false);
  const [steerRightHeld, setSteerRightHeld] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [minimapData, setMinimapData] = useState<MinimapData | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [locationBanner, setLocationBanner] = useState<{
    name: string;
    subtitle: string;
    visible: boolean;
  } | null>(null);
  const lastDistrictRef = useRef<string>(INITIAL_HUD.districtName);
  const bannerTimerRef = useRef<number | null>(null);
  const bannerHideRef = useRef<number | null>(null);

  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const initialPrefs = loadAppPrefs();
    const engine = new SheruGameEngine(host, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onContextLost: (lost) => setContextLost(lost),
    });

    engine.setControlSettings(loadControlSettings());
    engine.setQuality(initialPrefs.quality);
    engine.setMuted(initialPrefs.muted);
    engineRef.current = engine;
    setMinimapData(engine.getMinimapData());

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setControlSettings(settings);
    try {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore restricted webview storage errors
    }
  }, [settings]);

  useEffect(() => {
    try {
      const prefs: AppPrefs = { quality, muted };
      window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore restricted webview storage errors
    }
  }, [quality, muted]);

  // Display transient district banner when entering a new city area
  useEffect(() => {
    if (screen !== 'playing') return;
    if (hud.districtName === lastDistrictRef.current) return;
    lastDistrictRef.current = hud.districtName;

    if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
    if (bannerHideRef.current) window.clearTimeout(bannerHideRef.current);

    setLocationBanner({
      name: hud.districtName,
      subtitle: hud.districtSubtitle,
      visible: true,
    });

    bannerTimerRef.current = window.setTimeout(() => {
      setLocationBanner((prev) => (prev ? { ...prev, visible: false } : null));
    }, 2400);
    bannerHideRef.current = window.setTimeout(() => {
      setLocationBanner(null);
    }, 2850);
  }, [hud.districtName, hud.districtSubtitle, screen]);

  useEffect(() => {
    return () => {
      if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
      if (bannerHideRef.current) window.clearTimeout(bannerHideRef.current);
    };
  }, []);

  useEffect(() => {
    const syncFullscreen = () => setIsFullscreen(isFullscreenActive());
    document.addEventListener('fullscreenchange', syncFullscreen);
    document.addEventListener('webkitfullscreenchange', syncFullscreen);
    return () => {
      document.removeEventListener('fullscreenchange', syncFullscreen);
      document.removeEventListener('webkitfullscreenchange', syncFullscreen);
    };
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    void toggleImmersiveFullscreen().then((active) => setIsFullscreen(active));
  }, []);

  const handlePlay = useCallback(() => {
    void enterImmersiveFullscreen().then((active) => setIsFullscreen(active));
    setScreen('playing');
    setPaused(false);
    setMissionsOpen(false);
    setShopOpen(false);
    setGroceryOpen(false);
    lastDistrictRef.current = hud.districtName;
    setLocationBanner({
      name: hud.districtName,
      subtitle: hud.districtSubtitle,
      visible: true,
    });
    if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
    if (bannerHideRef.current) window.clearTimeout(bannerHideRef.current);
    bannerTimerRef.current = window.setTimeout(() => {
      setLocationBanner((prev) => (prev ? { ...prev, visible: false } : null));
    }, 2400);
    bannerHideRef.current = window.setTimeout(() => {
      setLocationBanner(null);
    }, 2850);
    engineRef.current?.setScreenState('playing');
  }, [hud.districtName, hud.districtSubtitle]);

  const clearHeldControls = useCallback(() => {
    setRunLocked(false);
    setRunHeld(false);
    setGasHeld(false);
    setBrakeHeld(false);
    setSteerLeftHeld(false);
    setSteerRightHeld(false);
    engineRef.current?.setRunLocked(false);
    engineRef.current?.setTouchRunHold(false);
    engineRef.current?.setTouchThrottle(false);
    engineRef.current?.setTouchBrake(false);
    engineRef.current?.setTouchSteerLeft(false);
    engineRef.current?.setTouchSteerRight(false);
  }, []);

  // Subscribe to SmartphoneManager state & advance call timer / delivery cooldown
  useEffect(() => {
    const mgr = phoneManagerRef.current;
    if (!mgr) return;
    const unsub = mgr.subscribe(() => setPhoneVersion((v) => v + 1));
    const interval = window.setInterval(() => {
      mgr.tick(0.25);
    }, 250);
    return () => {
      unsub();
      window.clearInterval(interval);
    };
  }, []);

  // Automatically restrict movement & clear held controls when Smartphone is open
  useEffect(() => {
    engineRef.current?.setPhoneOpen(screen === 'playing' && phoneOpen);
    if (phoneOpen) {
      clearHeldControls();
    }
  }, [screen, phoneOpen, clearHeldControls]);

  // Trigger one gentle incoming fictional mission call shortly after starting free roam
  useEffect(() => {
    if (screen !== 'playing' || incomingCallFiredRef.current || paused || shopOpen || groceryOpen || restaurantOpen || customizationOpen) {
      return;
    }
    const timer = window.setTimeout(() => {
      if (incomingCallFiredRef.current) return;
      const mgr = phoneManagerRef.current;
      if (!mgr || mgr.getSettings().silentMode) return;
      if (mgr.getCallState().status !== 'idle') return;
      incomingCallFiredRef.current = true;
      const ok = mgr.triggerIncomingCall('contact_ramesh', 'Incoming Mission Call');
      if (ok) {
        engineRef.current?.playPhoneTone('ring');
      }
    }, 14000);
    return () => window.clearTimeout(timer);
  }, [screen, paused, shopOpen, groceryOpen, restaurantOpen, customizationOpen]);

  // Push mission completion/failure notifications straight into Smartphone Messages
  useEffect(() => {
    const prev = lastMissionPhaseRef.current;
    const next = hud.mission.phase;
    lastMissionPhaseRef.current = next;
    const mgr = phoneManagerRef.current;
    if (!mgr || prev === next) return;
    if (next === 'complete') {
      mgr.addMissionNotificationOnce(
        `done_${hud.mission.activeId}_${hud.mission.completedCount}`,
        'contact_priya',
        `Nice work Sheru! "${hud.mission.title}" completed! Check your wallet for the reward.`,
      );
      engineRef.current?.playPhoneTone('message');
    } else if (next === 'failed') {
      mgr.addMissionNotificationOnce(
        `fail_${hud.mission.activeId}_${Date.now()}`,
        'contact_ramesh',
        `Close run on "${hud.mission.title}". Restock or call Vikram for a ride and try again!`,
      );
    }
  }, [hud.mission.phase, hud.mission.activeId, hud.mission.title, hud.mission.completedCount]);

  // Automatically suspend WebGL rendering & hide controls when any modal is open
  useEffect(() => {
    const shouldPause =
      screen === 'playing' &&
      (paused || missionsOpen || shopOpen || groceryOpen || restaurantOpen || petrolOpen || mechanicOpen || customizationOpen);
    engineRef.current?.setPaused(shouldPause);
    if (shouldPause) {
      clearHeldControls();
    }
  }, [screen, paused, missionsOpen, shopOpen, groceryOpen, restaurantOpen, petrolOpen, mechanicOpen, customizationOpen, clearHeldControls]);

  const handleOpenCustomization = useCallback(() => {
    const snap = engineRef.current?.getCustomizationSnapshot();
    if (!snap) return;
    setPaused(false);
    setMissionsOpen(false);
    setShopOpen(false);
    setGroceryOpen(false);
    setRestaurantOpen(false);
    setPetrolOpen(false);
    setMechanicOpen(false);
    setPhoneOpen(false);
    engineRef.current?.setPhoneOpen(false);
    setCustomizationSnapshot(snap);
    setCustomizationOpen(true);
  }, []);

  const handleOpenPhoneAssist = useCallback(() => {
    setPaused(false);
    setMissionsOpen(false);
    setShopOpen(false);
    setGroceryOpen(false);
    setPetrolOpen(false);
    setMechanicOpen(false);
    setPhoneApp('delivery');
    setPhoneOpen(true);
    engineRef.current?.setPhoneOpen(true);
  }, []);

  const handleOpenServiceLocation = useCallback(
    (kind: 'garage' | 'shop' | 'petrol' | 'mechanic') => {
      setPaused(false);
      setMissionsOpen(false);
      setPhoneOpen(false);
      setGroceryOpen(false);
      if (kind === 'petrol') {
        setShopOpen(false);
        setMechanicOpen(false);
        setPetrolOpen(true);
      } else if (kind === 'mechanic') {
        setShopOpen(false);
        setPetrolOpen(false);
        setMechanicOpen(true);
      } else {
        setPetrolOpen(false);
        setMechanicOpen(false);
        setShopTab(kind === 'garage' ? 'garage' : 'vehicles');
        setShopOpen(true);
      }
    },
    [],
  );

  const handleTogglePhone = useCallback(() => {
    setPaused(false);
    setMissionsOpen(false);
    setShopOpen(false);
    setGroceryOpen(false);
    setPetrolOpen(false);
    setMechanicOpen(false);
    setPhoneOpen((prev) => {
      if (!prev) setPhoneApp('home');
      return !prev;
    });
  }, []);

  const handleSetPhoneDestination = useCallback((dest: PhoneDestination | null) => {
    engineRef.current?.setNavigationTarget(
      dest
        ? { id: dest.id, label: dest.label, x: dest.x, z: dest.z, color: dest.color }
        : null,
    );
  }, []);

  const handleAcceptMissionFromPhone = useCallback(
    (id: MissionId) => {
      setPhoneOpen(false);
      setPaused(false);
      setMissionsOpen(false);
      setLocationBanner(null);
      clearHeldControls();
      engineRef.current?.startMissionById(id);
    },
    [clearHeldControls],
  );

  const handleOpenShop = useCallback((tab: ShopTab) => {
    setPhoneOpen(false);
    setPaused(false);
    setMissionsOpen(false);
    setGroceryOpen(false);
    setRestaurantOpen(false);
    setShopTab(tab);
    setShopOpen(true);
  }, []);

  const handleInteriorInteract = useCallback(() => {
    const res = engineRef.current?.interactInterior();
    if (!res) return;
    if (res.action === 'open_grocery_shop') {
      setPaused(false);
      setMissionsOpen(false);
      setShopOpen(false);
      setRestaurantOpen(false);
      setGroceryShopName(res.shopName);
      setGroceryOpen(true);
    } else if (res.action === 'open_restaurant') {
      setPaused(false);
      setMissionsOpen(false);
      setShopOpen(false);
      setGroceryOpen(false);
      setRestaurantName(res.shopName);
      setRestaurantOpen(true);
    } else if (res.action === 'open_wardrobe') {
      handleOpenCustomization();
    }
  }, [handleOpenCustomization]);

  const handleReturnMenu = useCallback(() => {
    setScreen('menu');
    setPhoneOpen(false);
    setPaused(false);
    setMissionsOpen(false);
    setShopOpen(false);
    setGroceryOpen(false);
    setRestaurantOpen(false);
    setCustomizationOpen(false);
    setLocationBanner(null);
    clearHeldControls();
    engineRef.current?.quitMission(true);
  }, [clearHeldControls]);

  const handleStartMission = useCallback((e?: React.PointerEvent<HTMLButtonElement>) => {
    e?.stopPropagation();
    setPaused(false);
    setMissionsOpen(false);
    setShopOpen(false);
    engineRef.current?.startMission();
  }, []);

  const handleStartMissionById = useCallback(
    (id: MissionId) => {
      setPaused(false);
      setMissionsOpen(false);
      setLocationBanner(null);
      clearHeldControls();
      engineRef.current?.startMissionById(id);
    },
    [clearHeldControls],
  );

  const handleRestartMission = useCallback(() => {
    setPaused(false);
    setMissionsOpen(false);
    setLocationBanner(null);
    clearHeldControls();
    engineRef.current?.restartMission();
  }, [clearHeldControls]);

  const handleFreeRoamFromMission = useCallback(() => {
    setPaused(false);
    setMissionsOpen(false);
    setLocationBanner(null);
    clearHeldControls();
    engineRef.current?.returnToFreeRoam();
  }, [clearHeldControls]);

  const handleResetProgress = useCallback(() => {
    engineRef.current?.resetMissionProgress();
  }, []);

  const handleQuitMissionToMenu = useCallback(() => {
    setScreen('menu');
    setPaused(false);
    setMissionsOpen(false);
    setLocationBanner(null);
    clearHeldControls();
    engineRef.current?.quitMission(true);
  }, [clearHeldControls]);

  // Keyboard shortcuts: M starts nearby mission, Escape/P toggles Pause modal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (screen !== 'playing' || e.repeat) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (customizationOpen) {
          setCustomizationOpen(false);
        } else if (petrolOpen) {
          setPetrolOpen(false);
        } else if (mechanicOpen) {
          setMechanicOpen(false);
        } else if (phoneOpen) {
          setPhoneOpen(false);
        } else if (restaurantOpen) {
          setRestaurantOpen(false);
        } else if (groceryOpen) {
          setGroceryOpen(false);
        } else if (shopOpen) {
          setShopOpen(false);
        } else if (missionsOpen) {
          setMissionsOpen(false);
        } else if (hud.mission.phase !== 'complete' && hud.mission.phase !== 'failed') {
          setPaused((prev) => !prev);
        }
        return;
      }
      if (e.code === 'KeyE' && !paused && !missionsOpen && !shopOpen && !groceryOpen && !restaurantOpen && !petrolOpen && !mechanicOpen && !customizationOpen && !phoneOpen) {
        handleInteriorInteract();
      }
      if (e.code === 'KeyM' && !paused && !missionsOpen && !shopOpen && !groceryOpen && !restaurantOpen && !petrolOpen && !mechanicOpen && !customizationOpen && !phoneOpen) {
        engineRef.current?.startMission();
      }
      if (e.code === 'KeyG' && !paused && !missionsOpen && !shopOpen && !groceryOpen && !restaurantOpen && !petrolOpen && !mechanicOpen && !customizationOpen) {
        handleOpenShop('garage');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    screen,
    paused,
    missionsOpen,
    shopOpen,
    groceryOpen,
    restaurantOpen,
    petrolOpen,
    mechanicOpen,
    customizationOpen,
    phoneOpen,
    hud.mission.phase,
    handleOpenShop,
    handleInteriorInteract,
  ]);

  const handleToggleQuality = useCallback(() => {
    setQuality((prev) => {
      const next: GraphicsQuality =
        prev === 'low' ? 'medium' : prev === 'medium' ? 'high' : 'low';
      engineRef.current?.setQuality(next);
      return next;
    });
  }, []);

  const handleSetQuality = useCallback((next: GraphicsQuality) => {
    setQuality(next);
    engineRef.current?.setQuality(next);
  }, []);

  const handleCycleTimeOfDay = useCallback(() => {
    setAutoDayNight(false);
    engineRef.current?.setAutoDayNight(false);
    const current = engineRef.current?.getTimeOfDay() ?? 'day';
    const next: TimeOfDayMode =
      current === 'day' ? 'sunset' : current === 'sunset' ? 'night' : 'day';
    engineRef.current?.setTimeOfDay(next);
    setHud((prev) => ({ ...prev, timeOfDay: next }));
  }, []);

  const handleSetWeather = useCallback((next: WeatherMode) => {
    engineRef.current?.setWeather(next);
    setHud((prev) => ({ ...prev, weather: next }));
  }, []);

  const handleToggleAutoDayNight = useCallback(() => {
    setAutoDayNight((prev) => {
      const next = !prev;
      engineRef.current?.setAutoDayNight(next);
      return next;
    });
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      engineRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const handleReset = useCallback(() => {
    engineRef.current?.resetPlayer();
  }, []);

  const handleCycleCamera = useCallback(() => {
    setCameraView((prev) => {
      const next: CameraViewMode = prev === 'near' ? 'mid' : prev === 'mid' ? 'far' : 'near';
      engineRef.current?.setCameraViewMode(next);
      return next;
    });
  }, []);

  const handleRecenterCamera = useCallback(() => {
    engineRef.current?.recenterCamera();
  }, []);

  const handleZoomStep = useCallback((delta: number) => {
    engineRef.current?.adjustCameraZoom(delta);
    const updated = engineRef.current?.getCameraViewMode();
    if (updated) setCameraView(updated);
  }, []);

  const handleResetSettings = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
    engineRef.current?.setCameraViewMode('mid');
    setCameraView('mid');
  }, []);

  const handleJoystick = useCallback((x: number, y: number) => {
    engineRef.current?.setJoystick(x, y);
  }, []);

  const handleRunPointerDown = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      // Ignore Android WebView pointer capture errors
    }
    setRunHeld(true);
    engineRef.current?.setTouchRunHold(true);
  }, []);

  const handleRunPointerUp = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    try {
      e.currentTarget.releasePointerCapture?.(e.pointerId);
    } catch {
      // Ignore already-released pointers
    }
    setRunHeld(false);
    engineRef.current?.setTouchRunHold(false);
  }, []);

  const handleToggleRunLock = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    setRunLocked((prev) => {
      const next = !prev;
      engineRef.current?.setRunLocked(next);
      return next;
    });
  }, []);

  const handleJump = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    engineRef.current?.triggerJump();
  }, []);

  const handleInteract = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    engineRef.current?.triggerInteract();
  }, []);

  const handleTalk = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    engineRef.current?.triggerTalk();
  }, []);

  const handleCloseDialogue = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    engineRef.current?.closeDialogue();
  }, []);

  const handleQuickAction = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      if (hud.interior.prompt) {
        handleInteriorInteract();
      } else if (hud.nearbyVehicle) {
        engineRef.current?.triggerInteract();
      } else if (hud.activeDialogue || hud.nearbyNpc) {
        engineRef.current?.triggerTalk();
      } else if (hud.nearbyLocation) {
        handleOpenServiceLocation(hud.nearbyLocation);
      } else if (hud.mission.phase === 'idle' && hud.mission.nearStart) {
        engineRef.current?.startMission();
      }
    },
    [
      hud.interior.prompt,
      hud.nearbyVehicle,
      hud.activeDialogue,
      hud.nearbyNpc,
      hud.mission.phase,
      hud.mission.nearStart,
      hud.nearbyLocation,
      handleOpenServiceLocation,
      handleInteriorInteract,
    ],
  );

  const bindDriveHold = (
    setter: (v: boolean) => void,
    engineSetter: (v: boolean) => void,
  ) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      try {
        e.currentTarget.setPointerCapture?.(e.pointerId);
      } catch {
        // Ignore Android WebView pointer capture errors
      }
      setter(true);
      engineSetter(true);
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      try {
        e.currentTarget.releasePointerCapture?.(e.pointerId);
      } catch {
        // Ignore already-released pointers
      }
      setter(false);
      engineSetter(false);
    },
    onPointerCancel: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      try {
        e.currentTarget.releasePointerCapture?.(e.pointerId);
      } catch {
        // Ignore already-released pointers
      }
      setter(false);
      engineSetter(false);
    },
    onLostPointerCapture: () => {
      setter(false);
      engineSetter(false);
    },
  });

  const sprintActive = runHeld || runLocked || hud.isRunning;

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0e151c]">
      {/* Isolated WebGL canvas mount */}
      <div
        ref={canvasHostRef}
        className="game-canvas-host absolute inset-0 h-full w-full"
      />

      {contextLost && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#0e151c]/95 px-6 text-center">
          <h2 className="font-display text-3xl font-bold tracking-wide text-white">
            Graphics Context Interrupted
          </h2>
          <p className="mt-2 max-w-sm text-sm text-slate-300">
            The 3D viewport was paused by the device. Restoring rendering automatically.
          </p>
        </div>
      )}

      {/* MAIN MENU OVERLAY — fully responsive for 320px-500px Android landscape & desktop */}
      {screen === 'menu' && (
        <div className="safe-area-menu pointer-events-none absolute inset-0 z-20 flex flex-col justify-between overflow-hidden bg-gradient-to-t from-[#0d141b]/90 via-[#0d141b]/32 to-[#0d141b]/55">
          {/* Compact Top Utility Bar */}
          <div className="flex shrink-0 items-center justify-between gap-2">
            <p className="truncate text-[11px] font-medium tracking-wider text-amber-200/95 sm:text-xs">
              Open World 3D · 6 Missions
            </p>
            <div className="pointer-events-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
              <div className="flex h-9 items-center gap-1 rounded-md border border-amber-300/40 bg-[#0f1720]/85 px-2 text-xs font-bold text-amber-200 tabular-nums">
                <Coins className="h-3.5 w-3.5 text-amber-300" />
                <span>{hud.mission.coins}</span>
              </div>
              <button
                type="button"
                onClick={handleCycleTimeOfDay}
                aria-label={`Time of day ${hud.timeOfDay}`}
                className="cursor-pointer flex h-9 items-center gap-1 rounded-md border border-white/25 bg-[#0f1720]/82 px-2.5 text-xs font-medium capitalize text-white transition-colors hover:bg-[#1b2733] whitespace-nowrap shrink-0"
              >
                {hud.timeOfDay === 'day' ? (
                  <Sun className="h-3.5 w-3.5 text-amber-300" />
                ) : hud.timeOfDay === 'sunset' ? (
                  <Sunset className="h-3.5 w-3.5 text-orange-300" />
                ) : (
                  <Moon className="h-3.5 w-3.5 text-sky-200" />
                )}
                <span className="hidden sm:inline">{hud.timeOfDay}</span>
              </button>
              <button
                type="button"
                onClick={handleToggleQuality}
                className="cursor-pointer flex h-9 items-center rounded-md border border-white/25 bg-[#0f1720]/82 px-2.5 text-xs font-medium text-white transition-colors hover:bg-[#1b2733] whitespace-nowrap shrink-0"
              >
                {QUALITY_LABELS[quality]}
              </button>
              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                className="cursor-pointer flex h-9 w-9 items-center justify-center rounded-md border border-white/25 bg-[#0f1720]/82 text-white transition-colors hover:bg-[#1b2733]"
              >
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={handleToggleFullscreen}
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
                className="cursor-pointer flex h-9 w-9 items-center justify-center rounded-md border border-white/25 bg-[#0f1720]/82 text-white transition-colors hover:bg-[#1b2733]"
              >
                {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {/* Bottom-Left Hero Block — sized with clamp() & dvh so PLAY GAME is always visible */}
          <div className="min-w-0 max-w-xl shrink-0">
            <h1 className="menu-title font-display font-extrabold tracking-tight text-white drop-shadow-md">
              Sheru Bhai
              <span className="block text-[#f0934f]">Open World</span>
            </h1>

            <p className="menu-desc menu-hero-gap text-slate-200">
              Explore the 3D city, drive vehicles, and beat 6 missions.
            </p>

            <div className="menu-actions-gap pointer-events-auto flex flex-wrap items-center gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={handlePlay}
                className="menu-play-btn cursor-pointer rounded-md bg-[#e07136] font-display font-bold tracking-wider text-white shadow-lg transition-transform duration-150 hover:bg-[#ee7e43] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 whitespace-nowrap"
              >
                PLAY GAME
              </button>
              <span className="rounded-md border border-white/20 bg-[#0f1720]/80 px-2.5 py-2 text-[11px] font-semibold text-amber-200 sm:text-xs whitespace-nowrap">
                {hud.mission.completedCount}/{hud.mission.totalCount} Missions Done
              </span>
            </div>

            <div className="menu-hints-desktop mt-3 hidden flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-200/85 lg:flex">
              <span>WASD / Joystick · Drag to Look · Shift Sprint · Space Jump · T Talk · F Vehicle · M Mission · P Pause</span>
            </div>
          </div>
        </div>
      )}

      {/* GAMEPLAY HUD */}
      {screen === 'playing' && (
        <div className="safe-area-hud pointer-events-none absolute inset-0 z-20 flex flex-col justify-between">
          {/* Top Row: Compact Mini-map + Status | Touch-Friendly Utility Bar */}
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-col items-start gap-1">
              {!hud.interior.isInside ? (
                <MiniMap data={minimapData} hud={hud} />
              ) : (
                <div className="flex items-center gap-1.5 rounded-md border border-emerald-300/45 bg-[#0f1720]/88 px-2.5 py-1.5 text-xs font-bold text-emerald-200 shadow-lg">
                  {hud.interior.kind === 'shop' ? (
                    <Store className="h-3.5 w-3.5" />
                  ) : hud.interior.kind === 'restaurant' ? (
                    <Utensils className="h-3.5 w-3.5 text-amber-300" />
                  ) : (
                    <Home className="h-3.5 w-3.5" />
                  )}
                  <span>{hud.interior.buildingName}</span>
                </div>
              )}
              <div className="rounded bg-[#0f1720]/84 px-2 py-0.5 text-[11px] text-white/95 sm:px-2.5 sm:py-1 sm:text-xs">
                <span className="font-semibold">
                  {hud.interior.isInside ? hud.interior.buildingName : hud.districtName}
                </span>
                <span className="mx-1 text-white/40">·</span>
                <span className="tabular-nums text-amber-200/95">{hud.speedKmh} km/h</span>
                <span className="hidden sm:inline text-white/40"> · </span>
                <span className="hidden sm:inline text-white/80">
                  {hud.isDriving && hud.activeVehicleName
                    ? hud.activeVehicleName
                    : ANIM_LABELS[hud.animState]}
                </span>
              </div>
              {/* Compact Hunger & Energy Bars (Part 15) */}
              <div
                aria-label={`Hunger ${hud.hunger} percent, Energy ${hud.energy} percent`}
                className="flex flex-wrap items-center gap-2 rounded bg-[#0f1720]/84 px-2 py-1 text-[10px] font-semibold text-white/90 sm:px-2.5"
              >
                <div className="flex items-center gap-1">
                  <Flame className={`h-3 w-3 shrink-0 ${hud.lowHunger ? 'text-orange-400' : 'text-amber-300'}`} />
                  <div className="h-1.5 w-11 overflow-hidden rounded-full bg-white/15 sm:w-14">
                    <div
                      className={`h-full transition-all duration-150 ${hud.lowHunger ? 'bg-orange-400' : 'bg-amber-400'}`}
                      style={{ width: `${hud.hunger}%` }}
                    />
                  </div>
                  <span className={`tabular-nums ${hud.lowHunger ? 'text-orange-300' : 'text-amber-100'}`}>
                    {hud.hunger}%
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <Zap className={`h-3 w-3 shrink-0 ${hud.exhausted ? 'text-red-400' : 'text-emerald-300'}`} />
                  <div className="h-1.5 w-11 overflow-hidden rounded-full bg-white/15 sm:w-14">
                    <div
                      className={`h-full transition-all duration-150 ${hud.exhausted ? 'bg-red-400' : 'bg-emerald-400'}`}
                      style={{ width: `${hud.energy}%` }}
                    />
                  </div>
                  <span className={`tabular-nums ${hud.exhausted ? 'text-red-300' : 'text-emerald-100'}`}>
                    {hud.energy}%
                  </span>
                </div>
                {hud.lowHunger && (
                  <span className="text-[9px] font-bold text-orange-300">Low Hunger</span>
                )}
              </div>
            </div>

            <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
              {/* Coins Wallet */}
              <div
                title="Virtual coin balance"
                className="flex h-10 items-center gap-1 rounded-md border border-amber-300/45 bg-[#0f1720]/86 px-2.5 text-xs font-bold tabular-nums text-amber-200 whitespace-nowrap shrink-0"
              >
                <Coins className="h-3.5 w-3.5 text-amber-300" />
                <span>{hud.economy.coins}</span>
              </div>

              {/* Garage & Shop Quick Button */}
              <button
                type="button"
                onClick={() => handleOpenShop(hud.nearbyLocation === 'shop' ? 'vehicles' : 'garage')}
                title="Open Garage & Shop (G)"
                aria-label="Open Garage and Shop"
                className={`cursor-pointer flex h-10 items-center gap-1.5 rounded-md border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  shopOpen
                    ? 'border-sky-200 bg-sky-600 text-white'
                    : 'border-sky-300/45 bg-[#0f1720]/86 text-sky-100 hover:bg-[#1c2834]'
                }`}
              >
                <Wrench className="h-4 w-4 text-sky-300" />
                <span className="hidden sm:inline">Garage</span>
              </button>

              {/* Smartphone Button (Part 12) */}
              <button
                type="button"
                onClick={handleTogglePhone}
                title="Open NagarPhone"
                aria-label="Open in-game smartphone"
                className={`cursor-pointer relative flex h-10 items-center gap-1.5 rounded-md border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  phoneOpen
                    ? 'border-emerald-200 bg-emerald-600 text-white'
                    : 'border-emerald-300/45 bg-[#0f1720]/86 text-emerald-100 hover:bg-[#1c2834]'
                }`}
              >
                <Smartphone className="h-4 w-4 text-emerald-300" />
                <span className="hidden sm:inline">Phone</span>
                {phoneManagerRef.current &&
                  (phoneManagerRef.current.getUnreadCount() > 0 ||
                    phoneManagerRef.current.getCallState().status === 'incoming') && (
                    <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white">
                      {phoneManagerRef.current.getCallState().status === 'incoming'
                        ? '!'
                        : phoneManagerRef.current.getUnreadCount()}
                    </span>
                  )}
              </button>

              {/* Mission List Button */}
              <button
                type="button"
                onClick={() => {
                  setPhoneOpen(false);
                  setPaused(false);
                  setShopOpen(false);
                  setMissionsOpen((o) => !o);
                }}
                title="Open mission list"
                aria-label="Open mission list"
                className={`cursor-pointer flex h-10 items-center gap-1.5 rounded-md border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  missionsOpen
                    ? 'border-amber-200 bg-[#e07136] text-white'
                    : 'border-amber-300/45 bg-[#0f1720]/86 text-amber-100 hover:bg-[#1c2834]'
                }`}
              >
                <ListChecks className="h-4 w-4" />
                <span className="hidden sm:inline">Missions</span>
                <span className="tabular-nums text-[11px] opacity-95">
                  {hud.mission.completedCount}/{hud.mission.totalCount}
                </span>
              </button>

              <button
                type="button"
                onClick={handleCycleCamera}
                title="Switch camera distance preset"
                aria-label={`Camera preset ${cameraView}`}
                className="cursor-pointer flex h-10 items-center gap-1 rounded-md border border-white/22 bg-[#0f1720]/84 px-2.5 text-xs font-medium capitalize text-white transition-colors hover:bg-[#1c2834] whitespace-nowrap shrink-0"
              >
                <Camera className="h-4 w-4" />
                <span className="hidden sm:inline">{cameraView}</span>
              </button>

              <button
                type="button"
                onClick={handleRecenterCamera}
                title="Recenter camera"
                aria-label="Recenter camera"
                className="cursor-pointer flex h-10 w-10 items-center justify-center rounded-md border border-white/22 bg-[#0f1720]/84 text-white transition-colors hover:bg-[#1c2834]"
              >
                <Crosshair className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                title={muted ? 'Unmute audio' : 'Mute audio'}
                className="cursor-pointer flex h-10 w-10 items-center justify-center rounded-md border border-white/22 bg-[#0f1720]/84 text-white transition-colors hover:bg-[#1c2834]"
              >
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  setMissionsOpen(false);
                  setShopOpen(false);
                  setPaused(true);
                }}
                title="Pause & settings"
                aria-label="Pause game and open settings"
                className="cursor-pointer flex h-10 items-center gap-1.5 rounded-md border border-amber-200/50 bg-[#0f1720]/88 px-3 text-xs font-semibold text-white transition-colors hover:bg-[#1c2834] whitespace-nowrap shrink-0"
              >
                <Pause className="h-4 w-4 text-amber-300" />
                <span className="hidden sm:inline">Pause</span>
              </button>
            </div>
          </div>

          {/* Active Mission Name, Objective, Progress & Timer */}
          {hud.mission.phase === 'active' && (
            <div className="hud-mission-top pointer-events-none absolute top-2 left-1/2 z-20 flex w-[min(56vw,340px)] min-w-[210px] -translate-x-1/2 flex-col items-center gap-1.5 sm:top-4 sm:w-[min(90vw,360px)]">
              <div className="w-full rounded-lg border border-amber-300/60 bg-[#0d141c]/92 px-3 py-1.5 text-white shadow-xl sm:px-3.5 sm:py-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-200">
                    {hud.mission.activeId === 'police_chase' && (
                      <>
                        <span className="h-2 w-2 shrink-0 rounded-full bg-red-500" aria-hidden="true" />
                        <span className="h-2 w-2 shrink-0 rounded-full bg-sky-400" aria-hidden="true" />
                      </>
                    )}
                    <span className="truncate">{hud.mission.title}</span>
                  </div>
                  <div
                    className={`shrink-0 font-display text-2xl font-extrabold leading-none tabular-nums ${
                      hud.mission.timeRemaining <= 10 ? 'text-amber-300' : 'text-white'
                    }`}
                  >
                    {formatTimer(hud.mission.timeRemaining)}
                  </div>
                </div>
                <p className="mt-1 text-center text-xs font-medium text-slate-100">
                  {hud.mission.objective}
                </p>
                <div className="mt-1.5 flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-amber-200/95 tabular-nums">
                    {hud.mission.progressLabel}
                  </span>
                  <button
                    type="button"
                    onClick={handleFreeRoamFromMission}
                    className="pointer-events-auto cursor-pointer rounded border border-white/20 bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-white/90 hover:bg-white/20"
                  >
                    Free Roam
                  </button>
                </div>
                {hud.mission.caughtRatio > 0.04 && (
                  <div className="mt-1.5">
                    <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-red-200">
                      <span>Close Call!</span>
                      <span className="tabular-nums">
                        {Math.round(hud.mission.caughtRatio * 100)}%
                      </span>
                    </div>
                    <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                      <div
                        className="h-full bg-red-500 transition-[width] duration-75"
                        style={{ width: `${Math.min(100, Math.round(hud.mission.caughtRatio * 100))}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {hud.mission.eventBanner && (
                <div className="w-full rounded-md border border-sky-300/40 bg-[#101c2a]/92 px-3 py-1.5 text-center shadow-lg">
                  <span className="text-[11px] font-bold text-amber-300">
                    {hud.mission.eventBanner.speaker}:{' '}
                  </span>
                  <span className="text-xs font-medium text-slate-100">
                    “{hud.mission.eventBanner.line}”
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Non-blocking Location Entry Banner (upper-center, hidden during mission/overlays) */}
          {locationBanner && hud.mission.phase === 'idle' && (
            <div
              className={`pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 rounded-md border border-amber-200/35 bg-[#0e151d]/88 px-5 py-2 text-center shadow-lg transition-all duration-300 ${
                locationBanner.visible
                  ? 'opacity-100 translate-y-0'
                  : 'opacity-0 -translate-y-2'
              }`}
            >
              <div className="font-display text-xl font-bold leading-tight tracking-wide text-amber-200 sm:text-2xl">
                {locationBanner.name}
              </div>
              <div className="text-[11px] font-medium tracking-wide text-white/85">
                {locationBanner.subtitle}
              </div>
            </div>
          )}

          {/* Incoming Call Floating Banner (when phone is closed) */}
          {!phoneOpen &&
            phoneManagerRef.current &&
            phoneManagerRef.current.getCallState().status === 'incoming' &&
            (() => {
              const call = phoneManagerRef.current.getCallState();
              const caller = phoneManagerRef.current.getContact(call.contactId);
              if (!caller) return null;
              return (
                <div className="pointer-events-auto absolute top-14 left-1/2 z-30 flex w-[min(90vw,330px)] -translate-x-1/2 items-center justify-between gap-2 rounded-xl border border-emerald-300/60 bg-[#0b151c]/95 px-3 py-2 text-white shadow-2xl sm:top-16">
                  <div className="flex min-w-0 items-center gap-2">
                    <div
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-extrabold text-white"
                      style={{ backgroundColor: caller.avatarBg }}
                    >
                      {caller.avatarText}
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-white">{caller.name}</div>
                      <div className="text-[10px] text-emerald-300">Incoming Mission Call</div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => phoneManagerRef.current?.rejectCall()}
                      className="cursor-pointer rounded-full bg-red-600 p-2 text-white hover:bg-red-500"
                      aria-label="Reject call"
                    >
                      <PhoneOff className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        phoneManagerRef.current?.answerCall();
                        setPhoneApp('calls');
                        setPhoneOpen(true);
                      }}
                      className="cursor-pointer rounded-full bg-emerald-600 p-2 text-white hover:bg-emerald-500"
                      aria-label="Answer call"
                    >
                      <PhoneIncoming className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })()}

          {/* Compact GPS Navigation Directional Pill */}
          {hud.phoneDestination && hud.mission.phase === 'idle' && !phoneOpen && (() => {
            const dx = hud.phoneDestination.x - hud.playerX;
            const dz = hud.phoneDestination.z - hud.playerZ;
            const targetAngle = Math.atan2(-dx, -dz);
            const relDeg = ((targetAngle - hud.cameraYaw) * 180) / Math.PI;
            return (
              <div className="pointer-events-auto absolute top-2 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-sky-300/60 bg-[#0b1622]/90 px-3 py-1 text-[11px] font-semibold text-sky-100 shadow-lg sm:top-3">
                <Navigation
                  className="h-3.5 w-3.5 shrink-0 text-sky-300"
                  style={{ transform: `rotate(${relDeg}deg)` }}
                />
                <span className="max-w-[140px] truncate">{hud.phoneDestination.label}</span>
                <span className="tabular-nums font-bold text-amber-200">
                  {hud.phoneDestination.distance}m
                </span>
                <button
                  type="button"
                  onClick={() => handleSetPhoneDestination(null)}
                  className="cursor-pointer ml-0.5 rounded-full bg-white/10 p-0.5 text-white/75 hover:bg-white/25 hover:text-white"
                  aria-label="Clear GPS route"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            );
          })()}

          {/* Shared Floating Center Prompts (hidden while modals or phone are open) */}
          {!shopOpen && !groceryOpen && !restaurantOpen && !customizationOpen && !missionsOpen && !paused && !phoneOpen && (
          <div className="pointer-events-none absolute bottom-[clamp(104px,31dvh,148px)] left-1/2 z-20 flex w-[min(92vw,420px)] -translate-x-1/2 flex-col items-center gap-2">
            {/* Active Hindi NPC Dialogue Card */}
            {!hud.isDriving && hud.activeDialogue && (
              <div className="pointer-events-auto w-full rounded-lg border border-amber-200/45 bg-[#0d141c]/92 px-3.5 py-2.5 text-white shadow-xl">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-sm font-bold text-amber-300">
                      {hud.activeDialogue.speaker}
                    </span>
                    <span className="ml-2 text-[11px] text-white/65">
                      {hud.activeDialogue.role}
                    </span>
                  </div>
                  <button
                    type="button"
                    onPointerDown={handleCloseDialogue}
                    aria-label="Close dialogue"
                    className="cursor-pointer rounded p-0.5 text-white/60 hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-100 sm:text-sm">
                  “{hud.activeDialogue.line}”
                </p>
                <div className="mt-2 flex items-center justify-between text-[11px]">
                  <span className="text-white/55 tabular-nums">
                    {hud.activeDialogue.lineIndex + 1} / {hud.activeDialogue.totalLines}
                  </span>
                  <button
                    type="button"
                    onPointerDown={handleTalk}
                    className="cursor-pointer rounded bg-[#e07136] px-3 py-1 font-semibold text-white hover:bg-[#ee7e43] active:scale-95"
                  >
                    {hud.activeDialogue.lineIndex + 1 < hud.activeDialogue.totalLines
                      ? 'आगे · Next (T)'
                      : 'बंद करें · Done'}
                  </button>
                </div>
              </div>
            )}

            {/* Shared Start Mission Button (works both on foot AND while driving) */}
            {hud.mission.phase === 'idle' && hud.mission.nearStart && hud.mission.nearbyMission && (
              <button
                type="button"
                onPointerDown={handleStartMission}
                className="pointer-events-auto cursor-pointer flex max-w-full items-center gap-1.5 rounded-md border-2 border-amber-200 bg-[#b83227] px-3 py-1.5 font-display text-base font-bold tracking-wider text-white shadow-xl transition-transform hover:bg-[#cf3b2f] active:scale-95 sm:px-4 sm:py-2 sm:text-xl"
              >
                <Flag className="h-4 w-4 shrink-0 text-amber-200 sm:h-5 sm:w-5" />
                <span className="truncate">Start {hud.mission.nearbyMission.title}</span>
                <span className="shrink-0 rounded bg-black/30 px-1.5 py-0.5 font-sans text-[10px] font-semibold text-amber-200 tabular-nums">
                  +{hud.mission.nearbyMission.rewardCoins}
                </span>
              </button>
            )}

            {/* Low Fuel / Empty Tank / Engine Disabled Driving Alerts with Quick Phone Assist */}
            {hud.isDriving && (hud.vehicleDisabled || hud.fuelEmpty || hud.lowFuelWarning) && (
              <div
                className={`pointer-events-auto flex items-center gap-2 rounded-lg border px-2.5 py-1 text-[11px] font-bold shadow-lg ${
                  hud.vehicleDisabled || hud.fuelEmpty
                    ? 'border-red-300 bg-red-900/92 text-red-100'
                    : 'border-amber-300 bg-[#3a2409]/92 text-amber-100'
                }`}
              >
                {hud.vehicleDisabled ? (
                  <Wrench className="h-3.5 w-3.5 shrink-0 text-red-200" />
                ) : (
                  <Fuel className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                )}
                <span>
                  {hud.vehicleDisabled
                    ? 'Engine Disabled (0% HP)'
                    : hud.fuelEmpty
                      ? 'Out of Fuel!'
                      : `Low Fuel (${hud.activeVehicleFuel ?? 0}%)`}
                </span>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    handleOpenPhoneAssist();
                  }}
                  className="cursor-pointer rounded bg-white/20 px-2 py-0.5 text-[10px] font-bold text-white hover:bg-white/30 active:scale-95"
                >
                  Phone Assist
                </button>
              </div>
            )}

            {/* Garage / Shop / Petrol Pump / Mechanic Repair Bay Prompt */}
            {hud.nearbyLocation &&
              (hud.nearbyLocation === 'petrol' ||
                hud.nearbyLocation === 'mechanic' ||
                hud.mission.phase === 'idle') && (
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  handleOpenServiceLocation(hud.nearbyLocation!);
                }}
                className={`pointer-events-auto cursor-pointer flex max-w-full items-center gap-1.5 rounded-md border-2 px-3.5 py-1.5 font-display text-base font-bold tracking-wider text-white shadow-xl transition-transform active:scale-95 sm:text-xl ${
                  hud.nearbyLocation === 'petrol'
                    ? 'border-amber-200 bg-[#b83227] hover:bg-[#cf3b2f]'
                    : hud.nearbyLocation === 'mechanic'
                      ? 'border-cyan-200 bg-cyan-700 hover:bg-cyan-600'
                      : hud.nearbyLocation === 'garage'
                        ? 'border-sky-200 bg-sky-700 hover:bg-sky-600'
                        : 'border-pink-200 bg-pink-700 hover:bg-pink-600'
                }`}
              >
                {hud.nearbyLocation === 'petrol' ? (
                  <Fuel className="h-4 w-4 sm:h-5 sm:w-5" />
                ) : hud.nearbyLocation === 'mechanic' || hud.nearbyLocation === 'garage' ? (
                  <Wrench className="h-4 w-4 sm:h-5 sm:w-5" />
                ) : (
                  <ShoppingBag className="h-4 w-4 sm:h-5 sm:w-5" />
                )}
                <span>
                  {hud.nearbyLocation === 'petrol'
                    ? 'Refuel Vehicle'
                    : hud.nearbyLocation === 'mechanic'
                      ? 'Mechanic Repair & Wash'
                      : hud.nearbyLocation === 'garage'
                        ? 'Open Bhai Garage'
                        : 'Open Auto & Style Shop'}
                </span>
              </button>
            )}

            {/* House / Shop Door & Indoor Furniture Interaction Button (incl. Stand Up / Wake Up) */}
            {hud.interior.prompt && (
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  handleInteriorInteract();
                }}
                className={`pointer-events-auto cursor-pointer flex max-w-full items-center gap-1.5 rounded-md border-2 px-3.5 py-1.5 font-display text-base font-bold tracking-wider text-white shadow-xl transition-transform active:scale-95 sm:text-xl ${
                  hud.interior.playerPose !== 'none'
                    ? 'border-sky-200 bg-sky-700 hover:bg-sky-600'
                    : hud.interior.prompt.kind === 'exit'
                      ? 'border-emerald-200 bg-emerald-700 hover:bg-emerald-600'
                      : hud.interior.prompt.kind === 'shop_counter'
                        ? 'border-amber-200 bg-emerald-700 hover:bg-emerald-600'
                        : 'border-amber-200 bg-[#b45309] hover:bg-[#d97706]'
                }`}
              >
                {hud.interior.prompt.kind === 'shop_counter' ? (
                  <Store className="h-4 w-4 sm:h-5 sm:w-5" />
                ) : hud.interior.prompt.kind === 'enter' || hud.interior.prompt.kind === 'exit' ? (
                  <DoorOpen className="h-4 w-4 sm:h-5 sm:w-5" />
                ) : (
                  <Hand className="h-4 w-4 sm:h-5 sm:w-5" />
                )}
                <span>{hud.interior.prompt.label}</span>
                {hud.interior.prompt.sublabel && (
                  <span className="hidden sm:inline rounded bg-black/25 px-1.5 py-0.5 font-sans text-[10px] font-semibold text-white/90">
                    {hud.interior.prompt.sublabel}
                  </span>
                )}
              </button>
            )}

            {/* Context prompts for Talk & Enter Vehicle */}
            {!hud.isDriving && !hud.activeDialogue && (hud.nearbyNpc || hud.nearbyVehicle) && (
              <div className="flex flex-wrap items-center justify-center gap-2">
                {hud.nearbyNpc && (
                  <button
                    type="button"
                    onPointerDown={handleTalk}
                    className="pointer-events-auto cursor-pointer flex items-center gap-1.5 rounded-md border border-amber-200/80 bg-[#1e3a5f]/92 px-3 py-1.5 text-xs font-semibold text-white shadow-lg transition-transform active:scale-95 whitespace-nowrap sm:text-sm"
                  >
                    <MessageCircle className="h-4 w-4 text-amber-300" />
                    <span>Talk · {hud.nearbyNpc.name}</span>
                  </button>
                )}

                {hud.nearbyVehicle && (
                  <button
                    type="button"
                    onPointerDown={handleInteract}
                    className="pointer-events-auto cursor-pointer flex items-center gap-1.5 rounded-md border border-amber-200 bg-[#e07136] px-3.5 py-1.5 font-display text-lg font-bold tracking-wider text-white shadow-lg transition-transform active:scale-95 whitespace-nowrap sm:text-xl"
                  >
                    {hud.nearbyVehicle.kind === 'car' ? (
                      <Car className="h-4 w-4 sm:h-5 sm:w-5" />
                    ) : (
                      <Bike className="h-4 w-4 sm:h-5 sm:w-5" />
                    )}
                    <span>Enter {hud.nearbyVehicle.kind === 'car' ? 'Car' : 'Bike'}</span>
                  </button>
                )}
              </div>
            )}

            {/* Notification when vehicle exit is blocked */}
            {hud.notice && (
              <div className="rounded-md border border-amber-300/40 bg-[#1c140d]/92 px-3.5 py-1.5 text-center text-xs font-semibold text-amber-200 shadow-lg">
                {hud.notice}
              </div>
            )}
          </div>
          )}

          {/* Bottom Controls: Completely hidden while any modal or phone is open and restored on close */}
          {shopOpen || groceryOpen || restaurantOpen || petrolOpen || mechanicOpen || customizationOpen || missionsOpen || paused || phoneOpen ? null : !hud.isDriving ? (
            <div className="pointer-events-none flex w-full items-end justify-between gap-2">
              {/* Bottom-Left Safe Area: Responsive Virtual Joystick */}
              <div className="pointer-events-auto shrink-0">
                <VirtualJoystick onChange={handleJoystick} />
              </div>

              {/* Desktop-only hint strip (never crowds mobile widths or short landscape heights) */}
              <div className="menu-hints-desktop mb-1 hidden items-center gap-2 rounded bg-[#0f1720]/68 px-3 py-1.5 text-[11px] text-white/85 whitespace-nowrap lg:flex">
                <span>WASD Move</span>
                <span aria-hidden="true">·</span>
                <span>Shift Run</span>
                <span aria-hidden="true">·</span>
                <span>Space Jump</span>
                <span aria-hidden="true">·</span>
                <span>T Talk</span>
                <span aria-hidden="true">·</span>
                <span>F Vehicle</span>
                <span aria-hidden="true">·</span>
                <span>M Mission</span>
              </div>

              {/* Bottom-Right Safe Area: 2x2 grid on narrow phones, row on wider landscape */}
              <div className="hud-right-cluster pointer-events-auto shrink-0">
                {/* Always-visible Interaction Button (USE / DRIVE / TALK / PLAY) */}
                <button
                  type="button"
                  onPointerDown={handleQuickAction}
                  aria-label={
                    hud.interior.prompt
                      ? hud.interior.prompt.label
                      : hud.nearbyVehicle
                        ? `Enter ${hud.nearbyVehicle.kind}`
                        : hud.nearbyNpc || hud.activeDialogue
                          ? 'Talk to NPC'
                          : hud.nearbyLocation
                            ? hud.nearbyLocation === 'petrol'
                              ? 'Refuel Vehicle'
                              : hud.nearbyLocation === 'mechanic'
                                ? 'Open Mechanic Bay'
                                : hud.nearbyLocation === 'garage'
                                  ? 'Open Bhai Garage'
                                  : 'Open Auto and Style Shop'
                            : hud.mission.phase === 'idle' && hud.mission.nearStart
                              ? 'Start nearby mission'
                              : 'Use or interact'
                  }
                  className={`btn-interact cursor-pointer flex touch-none flex-col items-center justify-center rounded-full border-2 text-white shadow-lg transition-all active:scale-95 ${
                    hud.interior.prompt
                      ? 'border-emerald-200 bg-emerald-700'
                      : hud.nearbyVehicle
                        ? 'border-amber-100 bg-[#e07136]'
                        : hud.nearbyNpc || hud.activeDialogue
                          ? 'border-sky-200 bg-[#1e4d7a]'
                          : hud.nearbyLocation
                            ? hud.nearbyLocation === 'petrol'
                              ? 'border-amber-200 bg-[#b83227]'
                              : hud.nearbyLocation === 'mechanic'
                                ? 'border-cyan-200 bg-cyan-700'
                                : hud.nearbyLocation === 'garage'
                                  ? 'border-sky-200 bg-sky-700'
                                  : 'border-pink-200 bg-pink-700'
                            : hud.mission.phase === 'idle' && hud.mission.nearStart
                              ? 'border-amber-200 bg-[#b83227]'
                              : 'border-white/25 bg-[#0f1720]/58 text-white/70'
                  }`}
                >
                  {hud.interior.prompt ? (
                    hud.interior.prompt.kind === 'shop_counter' ? (
                      <Store className="h-4 w-4 sm:h-5 sm:w-5" />
                    ) : (
                      <DoorOpen className="h-4 w-4 sm:h-5 sm:w-5" />
                    )
                  ) : hud.nearbyVehicle ? (
                    hud.nearbyVehicle.kind === 'car' ? (
                      <Car className="h-4 w-4 sm:h-5 sm:w-5" />
                    ) : (
                      <Bike className="h-4 w-4 sm:h-5 sm:w-5" />
                    )
                  ) : hud.nearbyNpc || hud.activeDialogue ? (
                    <MessageCircle className="h-4 w-4 sm:h-5 sm:w-5" />
                  ) : hud.nearbyLocation ? (
                    hud.nearbyLocation === 'petrol' ? (
                      <Fuel className="h-4 w-4 sm:h-5 sm:w-5" />
                    ) : hud.nearbyLocation === 'mechanic' || hud.nearbyLocation === 'garage' ? (
                      <Wrench className="h-4 w-4 sm:h-5 sm:w-5" />
                    ) : (
                      <ShoppingBag className="h-4 w-4 sm:h-5 sm:w-5" />
                    )
                  ) : hud.mission.phase === 'idle' && hud.mission.nearStart ? (
                    <Flag className="h-4 w-4 sm:h-5 sm:w-5" />
                  ) : (
                    <Hand className="h-4 w-4 sm:h-5 sm:w-5" />
                  )}
                  <span className="mt-0.5 text-[9px] font-bold leading-none tracking-wide">
                    {hud.interior.playerPose === 'sleep'
                      ? 'WAKE'
                      : hud.interior.playerPose === 'sit'
                        ? 'STAND'
                        : hud.interior.prompt
                          ? hud.interior.prompt.kind === 'enter'
                            ? 'OPEN'
                            : hud.interior.prompt.kind === 'exit'
                              ? 'EXIT'
                              : hud.interior.prompt.kind === 'shop_counter'
                                ? 'SHOP'
                                : 'USE'
                          : hud.nearbyVehicle
                        ? 'DRIVE'
                        : hud.nearbyNpc || hud.activeDialogue
                          ? 'TALK'
                          : hud.nearbyLocation
                            ? hud.nearbyLocation === 'petrol'
                              ? 'FUEL'
                              : hud.nearbyLocation === 'mechanic'
                                ? 'FIX'
                                : hud.nearbyLocation === 'garage'
                                  ? 'GARAGE'
                                  : 'SHOP'
                            : hud.mission.phase === 'idle' && hud.mission.nearStart
                              ? 'PLAY'
                              : 'USE'}
                  </span>
                </button>

                {/* Auto-Run Lock Toggle */}
                <button
                  type="button"
                  onClick={handleToggleRunLock}
                  aria-label={runLocked ? 'Unlock auto-run' : 'Lock auto-run'}
                  title={runLocked ? 'Unlock run' : 'Lock run'}
                  className={`btn-lock cursor-pointer flex touch-none items-center justify-center rounded-full border text-xs font-semibold transition-colors ${
                    runLocked
                      ? 'border-amber-200 bg-[#e07136] text-white'
                      : 'border-white/28 bg-[#0f1720]/76 text-white/90 hover:bg-[#1c2834]'
                  }`}
                >
                  <Lock className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </button>

                {/* Jump Button */}
                <button
                  type="button"
                  onPointerDown={handleJump}
                  aria-label="Jump"
                  className="btn-jump cursor-pointer flex touch-none flex-col items-center justify-center rounded-full border-2 border-white/38 bg-[#0f1720]/78 text-white shadow-lg transition-transform active:scale-95"
                >
                  <ArrowUp className="h-5 w-5 sm:h-6 sm:w-6" />
                  <span className="text-[9px] font-bold tracking-wide sm:text-[10px]">JUMP</span>
                </button>

                {/* Run / Sprint Hold Button */}
                <button
                  type="button"
                  onPointerDown={handleRunPointerDown}
                  onPointerUp={handleRunPointerUp}
                  onPointerCancel={handleRunPointerUp}
                  onLostPointerCapture={() => {
                    setRunHeld(false);
                    engineRef.current?.setTouchRunHold(false);
                  }}
                  aria-label="Hold to run"
                  className={`btn-sprint cursor-pointer flex touch-none flex-col items-center justify-center rounded-full border-2 font-display text-sm font-bold tracking-wider text-white shadow-lg transition-all duration-100 active:scale-95 sm:text-lg ${
                    hud.exhausted
                      ? 'border-red-300/60 bg-[#2b1518]/82 text-red-100'
                      : sprintActive
                        ? 'border-[#ffe0bf] bg-[#e07136]'
                        : 'border-white/42 bg-[#0f1720]/78 hover:bg-[#1c2834]'
                  }`}
                >
                  <Zap className="mb-0.5 h-4 w-4 sm:h-5 sm:w-5" />
                  <span>{hud.exhausted ? 'REST' : 'RUN'}</span>
                </button>
              </div>
            </div>
          ) : (
            /* --- VEHICLE DRIVING MODE CONTROLS --- */
            <div className="pointer-events-none relative flex w-full items-end justify-between gap-2">
              {/* Left Thumb: Steering Buttons */}
              <div className="pointer-events-auto flex shrink-0 items-center gap-2 sm:gap-3">
                <button
                  type="button"
                  aria-label="Steer left"
                  {...bindDriveHold(setSteerLeftHeld, (v) =>
                    engineRef.current?.setTouchSteerLeft(v),
                  )}
                  className={`btn-drive cursor-pointer flex touch-none items-center justify-center rounded-2xl border-2 text-white transition-colors active:scale-95 ${
                    steerLeftHeld
                      ? 'border-amber-200 bg-[#e07136]'
                      : 'border-white/35 bg-[#0f1720]/74 hover:bg-[#1c2834]'
                  }`}
                >
                  <ChevronLeft className="h-8 w-8 sm:h-10 sm:w-10" />
                </button>

                <button
                  type="button"
                  aria-label="Steer right"
                  {...bindDriveHold(setSteerRightHeld, (v) =>
                    engineRef.current?.setTouchSteerRight(v),
                  )}
                  className={`btn-drive cursor-pointer flex touch-none items-center justify-center rounded-2xl border-2 text-white transition-colors active:scale-95 ${
                    steerRightHeld
                      ? 'border-amber-200 bg-[#e07136]'
                      : 'border-white/35 bg-[#0f1720]/74 hover:bg-[#1c2834]'
                  }`}
                >
                  <ChevronRight className="h-8 w-8 sm:h-10 sm:w-10" />
                </button>
              </div>

              {/* Center: Compact Live Speedometer, Gear, Fuel & Health Gauges (driving-only) */}
              <div className="pointer-events-none absolute bottom-[clamp(66px,22dvh,96px)] left-1/2 flex -translate-x-1/2 flex-col items-center gap-1 sm:static sm:translate-x-0">
                <div className="flex items-center gap-2 rounded-lg border border-white/20 bg-[#0d141c]/90 px-3 py-1.5 shadow-lg sm:gap-3 sm:px-4 sm:py-2">
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-display text-3xl font-extrabold leading-none tabular-nums text-white sm:text-4xl">
                      {hud.speedKmh}
                    </span>
                    <div className="flex flex-col text-left leading-tight">
                      <span className="text-[9px] font-semibold uppercase tracking-wider text-white/60">
                        km/h
                      </span>
                      <span className="text-[11px] font-bold text-amber-300">
                        {hud.vehicleGear}
                      </span>
                    </div>
                  </div>

                  {/* Compact Fuel & Health Vertical Bars */}
                  <div className="flex flex-col gap-1 border-l border-white/15 pl-2 min-w-[82px] sm:min-w-[96px]">
                    <div className="flex items-center gap-1.5">
                      <Fuel
                        className={`h-3 w-3 shrink-0 ${
                          hud.fuelEmpty || hud.lowFuelWarning ? 'text-red-400' : 'text-sky-300'
                        }`}
                      />
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/15">
                        <div
                          className={`h-full transition-[width] duration-150 ${
                            (hud.activeVehicleFuel ?? 100) <= 20
                              ? 'bg-red-500'
                              : (hud.activeVehicleFuel ?? 100) <= 45
                                ? 'bg-amber-400'
                                : 'bg-sky-400'
                          }`}
                          style={{ width: `${hud.activeVehicleFuel ?? 100}%` }}
                        />
                      </div>
                      <span
                        className={`w-7 text-right text-[9px] font-bold tabular-nums ${
                          (hud.activeVehicleFuel ?? 100) <= 20 ? 'text-red-300' : 'text-white/90'
                        }`}
                      >
                        {hud.activeVehicleFuel ?? 100}%
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Wrench
                        className={`h-3 w-3 shrink-0 ${
                          (hud.activeVehicleHealth ?? 100) <= 30 ? 'text-red-400' : 'text-emerald-300'
                        }`}
                      />
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/15">
                        <div
                          className={`h-full transition-[width] duration-150 ${
                            (hud.activeVehicleHealth ?? 100) >= 70
                              ? 'bg-emerald-400'
                              : (hud.activeVehicleHealth ?? 100) >= 35
                                ? 'bg-amber-400'
                                : 'bg-red-500'
                          }`}
                          style={{ width: `${hud.activeVehicleHealth ?? 100}%` }}
                        />
                      </div>
                      <span
                        className={`w-7 text-right text-[9px] font-bold tabular-nums ${
                          (hud.activeVehicleHealth ?? 100) <= 30 ? 'text-red-300' : 'text-white/90'
                        }`}
                      >
                        {hud.activeVehicleHealth ?? 100}%
                      </span>
                    </div>
                  </div>
                </div>
                <span className="menu-hints-desktop hidden lg:block text-[11px] text-white/80 whitespace-nowrap">
                  W / ↑ Gas · S / ↓ Brake &amp; Reverse · A/D Steer · F Exit
                </span>
              </div>

              {/* Right Thumb: Exit Button + Brake/Reverse + Accelerator */}
              <div className="pointer-events-auto flex flex-col items-end gap-2.5">
                <button
                  type="button"
                  onPointerDown={handleInteract}
                  className="cursor-pointer flex items-center gap-1.5 rounded-md border border-white/30 bg-[#0f1720]/84 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#233240] whitespace-nowrap"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Exit {hud.activeVehicleKind === 'bike' ? 'Bike' : 'Car'}</span>
                  <span className="ml-0.5 rounded bg-white/15 px-1 text-[10px]">F</span>
                </button>

                <div className="flex items-end gap-2 sm:gap-2.5">
                  <button
                    type="button"
                    aria-label="Brake or reverse"
                    {...bindDriveHold(setBrakeHeld, (v) =>
                      engineRef.current?.setTouchBrake(v),
                    )}
                    className={`btn-drive cursor-pointer flex touch-none flex-col items-center justify-center rounded-xl border-2 font-display text-base font-bold tracking-wider text-white transition-colors active:scale-95 sm:text-lg ${
                      brakeHeld
                        ? 'border-red-200 bg-[#c93832]'
                        : 'border-white/35 bg-[#0f1720]/76 hover:bg-[#1c2834]'
                    }`}
                  >
                    <span>REV</span>
                    <span className="font-sans text-[9px] font-medium text-white/75 sm:text-[10px]">BRAKE</span>
                  </button>

                  <button
                    type="button"
                    aria-label="Accelerator"
                    {...bindDriveHold(setGasHeld, (v) =>
                      engineRef.current?.setTouchThrottle(v),
                    )}
                    className={`btn-gas cursor-pointer flex touch-none flex-col items-center justify-center rounded-xl border-2 font-display text-lg font-bold tracking-wider text-white transition-colors active:scale-95 sm:text-xl ${
                      gasHeld
                        ? 'border-amber-100 bg-[#e07136]'
                        : 'border-amber-300/60 bg-[#0f1720]/78 hover:bg-[#1c2834]'
                    }`}
                  >
                    <span>GAS</span>
                    <span className="font-sans text-[9px] font-medium text-amber-200 sm:text-[10px]">GO</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Mission Complete / Failed End Screen Overlays */}
          {(hud.mission.phase === 'complete' || hud.mission.phase === 'failed') && (
            <div className="safe-area-hud pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-[#0a1017]/84">
              <div
                className={`max-h-[94dvh] w-full max-w-md overflow-y-auto rounded-xl border-2 bg-[#0d141c]/96 p-4 text-center text-white shadow-2xl sm:p-6 ${
                  hud.mission.phase === 'complete'
                    ? 'border-amber-300/80'
                    : 'border-red-400/80'
                }`}
              >
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-white/10 sm:h-14 sm:w-14">
                  {hud.mission.phase === 'complete' ? (
                    <Trophy className="h-6 w-6 text-amber-300 sm:h-8 sm:w-8" />
                  ) : (
                    <ShieldAlert className="h-6 w-6 text-red-400 sm:h-8 sm:w-8" />
                  )}
                </div>

                <h2
                  className={`mt-2 font-display text-3xl font-extrabold tracking-wide sm:mt-3 sm:text-4xl ${
                    hud.mission.phase === 'complete' ? 'text-amber-300' : 'text-red-400'
                  }`}
                >
                  {hud.mission.phase === 'complete' ? 'MISSION COMPLETE' : 'MISSION FAILED'}
                </h2>

                <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-wider text-white/65 sm:mt-1 sm:text-xs">
                  {hud.mission.title}
                </p>

                {hud.mission.eventBanner && (
                  <div className="mt-2.5 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs leading-snug text-slate-100 sm:mt-4 sm:px-3.5 sm:py-2.5 sm:text-sm">
                    <span className="font-bold text-amber-200">
                      {hud.mission.eventBanner.speaker}:{' '}
                    </span>
                    “{hud.mission.eventBanner.line}”
                  </div>
                )}

                <div className="mt-2.5 flex flex-wrap items-center justify-center gap-5 text-xs text-white/80 sm:mt-4">
                  <div>
                    <div className="uppercase tracking-wider text-white/50">Time</div>
                    <div className="mt-0.5 font-display text-xl font-bold tabular-nums text-white sm:text-2xl">
                      {hud.mission.phase === 'complete'
                        ? `${Math.max(1, hud.mission.duration - hud.mission.timeRemaining)}s`
                        : `${Math.max(0, Math.round(hud.mission.duration - hud.mission.timeRemaining))}s / ${hud.mission.duration}s`}
                    </div>
                  </div>
                  {hud.mission.phase === 'complete' && hud.mission.lastReward && (
                    <div>
                      <div className="uppercase tracking-wider text-white/50">Reward</div>
                      <div className="mt-0.5 flex items-center justify-center gap-1 font-display text-xl font-bold tabular-nums text-amber-300 sm:text-2xl">
                        <Coins className="h-4 w-4 sm:h-5 sm:w-5" />
                        <span>
                          +{hud.mission.lastReward.awardedCoins + hud.mission.lastReward.pickupCoins}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {hud.mission.phase === 'complete' && hud.mission.lastReward?.unlockedNextTitle && (
                  <div className="mt-2.5 rounded-md border border-emerald-400/45 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200 sm:mt-3">
                    Unlocked: {hud.mission.lastReward.unlockedNextTitle}
                  </div>
                )}

                <div className="mt-3.5 flex flex-col gap-2 sm:mt-6 sm:gap-2.5">
                  <button
                    type="button"
                    onClick={handleRestartMission}
                    className="cursor-pointer flex w-full items-center justify-center gap-2 rounded-md bg-[#e07136] px-4 py-2 font-display text-lg font-bold tracking-wider text-white transition-colors hover:bg-[#ee7e43] active:scale-[0.98] sm:py-2.5 sm:text-xl"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>Restart Mission</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleFreeRoamFromMission}
                    className="cursor-pointer w-full rounded-md border border-amber-200/45 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-100 transition-colors hover:bg-amber-500/25"
                  >
                    Return to Free Roam
                  </button>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        handleFreeRoamFromMission();
                        setMissionsOpen(true);
                      }}
                      className="cursor-pointer flex flex-1 items-center justify-center gap-1.5 rounded-md border border-white/25 bg-white/10 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/20"
                    >
                      <ListChecks className="h-3.5 w-3.5" />
                      <span>Missions</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleQuitMissionToMenu}
                      className="cursor-pointer flex flex-1 items-center justify-center gap-1.5 rounded-md border border-white/25 bg-white/10 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/20"
                    >
                      <Home className="h-3.5 w-3.5" />
                      <span>Main Menu</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Mobile-Friendly Pause & Settings Modal */}
          {paused && (
            <PauseModal
              quality={quality}
              timeOfDay={hud.timeOfDay}
              weather={hud.weather}
              autoDayNight={autoDayNight}
              muted={muted}
              cameraDistance={hud.cameraDistance}
              settings={settings}
              hasActiveMission={hud.mission.phase === 'active'}
              isFullscreen={isFullscreen}
              onResume={() => setPaused(false)}
              onOpenMissions={() => {
                setPaused(false);
                setMissionsOpen(true);
              }}
              onRestart={() => {
                setPaused(false);
                if (hud.mission.phase === 'active') {
                  handleRestartMission();
                } else {
                  handleReset();
                }
              }}
              onMainMenu={handleReturnMenu}
              onSetQuality={handleSetQuality}
              onSetWeather={handleSetWeather}
              onCycleTimeOfDay={handleCycleTimeOfDay}
              onToggleAutoDayNight={handleToggleAutoDayNight}
              onToggleMute={handleToggleMute}
              onToggleFullscreen={handleToggleFullscreen}
              onChangeSettings={setSettings}
              onZoomStep={handleZoomStep}
              onZoomSlider={(distance) => {
                engineRef.current?.setCameraZoomDistance(distance);
                const updated = engineRef.current?.getCameraViewMode();
                if (updated) setCameraView(updated);
              }}
              onResetDefaults={handleResetSettings}
            />
          )}

          {/* Mission List Modal (Locked / Available / Completed + Coins + Saved Progress) */}
          {missionsOpen && (
            <MissionListModal
              missions={hud.mission.missionList}
              coins={hud.economy.coins}
              completedCount={hud.mission.completedCount}
              totalCount={hud.mission.totalCount}
              activeMissionId={hud.mission.phase === 'active' ? hud.mission.activeId : null}
              onStartMission={handleStartMissionById}
              onCancelActive={() => {
                handleFreeRoamFromMission();
              }}
              onResetProgress={handleResetProgress}
              onClose={() => setMissionsOpen(false)}
            />
          )}

          {/* Garage, Vehicle Shop & Character Outfit Shop Modal */}
          {shopOpen && (
            <GarageShopModal
              initialTab={shopTab}
              economy={hud.economy}
              onBuyVehicle={(id) => engineRef.current?.buyVehicle(id) ?? { ok: false, code: 'not_found', message: 'Game not ready.' }}
              onSelectSpawnVehicle={(id) =>
                engineRef.current?.selectAndSpawnVehicle(id) ?? {
                  ok: false,
                  code: 'not_found',
                  message: 'Game not ready.',
                }
              }
              onRepairVehicle={(id) =>
                engineRef.current?.repairVehicle(id) ?? {
                  ok: false,
                  code: 'not_found',
                  message: 'Game not ready.',
                }
              }
              onBuyOutfit={(id) =>
                engineRef.current?.buyOutfit(id) ?? {
                  ok: false,
                  code: 'not_found',
                  message: 'Game not ready.',
                }
              }
              onSelectOutfit={(id) =>
                engineRef.current?.selectOutfit(id) ?? {
                  ok: false,
                  code: 'not_found',
                  message: 'Game not ready.',
                }
              }
              onOpenCustomization={handleOpenCustomization}
              onClose={() => setShopOpen(false)}
            />
          )}
          {/* Grocery / General Store Buy & Sell + Inventory Modal */}
          {groceryOpen && (
            <GroceryShopModal
              shopName={groceryShopName}
              coins={hud.economy.coins}
              inventory={hud.inventory}
              onBuyItem={(itemId, qty) =>
                engineRef.current?.buyShopItem(itemId, qty) ?? {
                  ok: false,
                  code: 'not_found',
                  message: 'Game not ready.',
                }
              }
              onSellItem={(itemId, qty) =>
                engineRef.current?.sellShopItem(itemId, qty) ?? {
                  ok: false,
                  code: 'not_found',
                  message: 'Game not ready.',
                }
              }
              onEatItem={(itemId) =>
                engineRef.current?.eatFoodItem(itemId) ?? {
                  ok: false,
                  code: 'not_found',
                  message: 'Game not ready.',
                }
              }
              onClose={() => setGroceryOpen(false)}
            />
          )}

          {/* Part 15: Restaurant, Café & Food Shop Modal */}
          {restaurantOpen && (
            <RestaurantModal
              shopName={restaurantName}
              coins={hud.economy.coins}
              hunger={hud.hunger}
              energy={hud.energy}
              lowHunger={hud.lowHunger}
              inventory={hud.inventory}
              onBuyFood={(itemId, qty) =>
                engineRef.current?.buyShopItem(itemId, qty) ?? {
                  ok: false,
                  code: 'not_found',
                  message: 'Game not ready.',
                }
              }
              onEatFood={(itemId) =>
                engineRef.current?.eatFoodItem(itemId) ?? {
                  ok: false,
                  code: 'not_found',
                  message: 'Game not ready.',
                }
              }
              onClose={() => setRestaurantOpen(false)}
            />
          )}

          {/* Part 12: In-Game NagarPhone OS Smartphone Overlay */}
          {phoneManagerRef.current && (
            <SmartphoneOverlay
              manager={phoneManagerRef.current}
              version={phoneVersion}
              open={phoneOpen}
              activeApp={phoneApp}
              hud={hud}
              minimapData={minimapData}
              muted={muted}
              onChangeApp={setPhoneApp}
              onClose={() => setPhoneOpen(false)}
              onToggleMute={handleToggleMute}
              onSetDestination={handleSetPhoneDestination}
              onAcceptMission={handleAcceptMissionFromPhone}
              onDeliverVehicle={(id) =>
                engineRef.current?.deliverVehicle(id) ?? {
                  ok: false,
                  message: 'Game not ready.',
                }
              }
              onRequestFuel={() =>
                engineRef.current?.requestEmergencyFuel() ?? {
                  ok: false,
                  message: 'Game not ready.',
                }
              }
              onRequestRepair={() =>
                engineRef.current?.requestRoadsideRepair() ?? {
                  ok: false,
                  message: 'Game not ready.',
                }
              }
              onOpenCustomization={handleOpenCustomization}
              onEatFood={(itemId) =>
                engineRef.current?.eatFoodItem(itemId) ?? {
                  ok: false,
                  message: 'Game not ready.',
                }
              }
              onCapturePhoto={() => engineRef.current?.capturePhotoDataUrl() ?? null}
              onPlayTone={(kind) => engineRef.current?.playPhoneTone(kind)}
            />
          )}

          {/* Part 13: Petrol Pump Refuel Modal */}
          {petrolOpen && (
            <PetrolPumpModal
              vehicleId={hud.isDriving ? (hud.activeVehicleKind === 'bike' ? hud.economy.selectedBikeId : hud.economy.selectedCarId) : hud.economy.selectedCarId}
              vehicleName={hud.activeVehicleName ?? 'Active Vehicle'}
              coins={hud.economy.coins}
              getQuote={(id, liters) =>
                engineRef.current?.getFuelQuote(id, liters) ?? {
                  vehicleId: id,
                  currentPercent: 100,
                  tankLiters: 50,
                  currentLiters: 50,
                  missingLiters: 0,
                  addedLiters: 0,
                  nextPercent: 100,
                  cost: 0,
                }
              }
              onRefuel={(id, liters, txKey) =>
                engineRef.current?.refuelVehicle(id, liters, txKey) ?? {
                  ok: false,
                  code: 'not_found',
                  message: 'Game not ready.',
                }
              }
              onClose={() => setPetrolOpen(false)}
            />
          )}

          {/* Part 13: Mechanic Repair, Wash & Full Service Modal */}
          {mechanicOpen && (
            <MechanicModal
              vehicleId={hud.isDriving ? (hud.activeVehicleKind === 'bike' ? hud.economy.selectedBikeId : hud.economy.selectedCarId) : hud.economy.selectedCarId}
              vehicleName={hud.activeVehicleName ?? 'Active Vehicle'}
              coins={hud.economy.coins}
              getQuotes={(id) =>
                engineRef.current?.getRepairServiceQuotes(id) ?? {
                  vehicleId: id,
                  health: 100,
                  dirt: 0,
                  fuel: 100,
                  repairCost: 0,
                  washCost: 0,
                  serviceCost: 0,
                }
              }
              onRepair={(id, txKey) =>
                engineRef.current?.repairVehicle(id, txKey) ?? {
                  ok: false,
                  code: 'not_found',
                  message: 'Game not ready.',
                }
              }
              onWash={(id, txKey) =>
                engineRef.current?.washVehicle(id, txKey) ?? {
                  ok: false,
                  code: 'not_found',
                  message: 'Game not ready.',
                }
              }
              onService={(id, txKey) =>
                engineRef.current?.serviceVehicle(id, txKey) ?? {
                  ok: false,
                  code: 'not_found',
                  message: 'Game not ready.',
                }
              }
              onClose={() => setMechanicOpen(false)}
            />
          )}

          {/* Part 14: Character Customization Studio Modal */}
          {customizationOpen && customizationSnapshot && (
            <CharacterCustomizationModal
              coins={hud.economy.coins}
              initialSnapshot={customizationSnapshot}
              onPurchaseItem={(itemId, txKey) => {
                const res = engineRef.current?.purchaseCustomizationItem(itemId, txKey) ?? {
                  ok: false,
                  code: 'not_found',
                  message: 'Game not ready.',
                };
                const refreshed = engineRef.current?.getCustomizationSnapshot();
                if (refreshed) setCustomizationSnapshot(refreshed);
                return res;
              }}
              onConfirmLoadout={(draft) =>
                engineRef.current?.confirmCustomization(draft) ?? {
                  ok: false,
                  code: 'not_found',
                  message: 'Game not ready.',
                }
              }
              onCancel={() => setCustomizationOpen(false)}
            />
          )}
        </div>
      )}
    </div>
  );
}
