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
  Flag,
  Home,
  ListChecks,
  Lock,
  LogOut,
  MessageCircle,
  Minus,
  Moon,
  Plus,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
  Sun,
  Sunset,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { MiniMap } from './components/MiniMap';
import { MissionListModal } from './components/MissionListModal';
import { VirtualJoystick } from './components/VirtualJoystick';
import { MAX_CAMERA_ZOOM, MIN_CAMERA_ZOOM } from './game/cameraController';
import { SheruGameEngine } from './game/engine';
import { MISSION_DURATION_SECONDS, MISSION_START_POS } from './game/mission/policeChaseMission';
import type {
  CameraViewMode,
  ControlSettings,
  GameScreenState,
  GraphicsQuality,
  HudSnapshot,
  MinimapData,
  MissionId,
  TimeOfDayMode,
} from './game/types';

const SETTINGS_STORAGE_KEY = 'sheru_bhai_controls_v1';

const DEFAULT_SETTINGS: ControlSettings = {
  moveSensitivity: 1.0,
  cameraSensitivity: 1.0,
};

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
    progressLabel: '0/5 Done',
    progressCurrent: 0,
    progressTotal: 5,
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
    totalCount: 5,
    missionList: [],
    lastReward: null,
  },
  notice: null,
};

const ANIM_LABELS = {
  idle: 'Idle',
  walk: 'Walking',
  run: 'Running',
  jump: 'Jumping',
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
  const [quality, setQuality] = useState<GraphicsQuality>('balanced');
  const [autoDayNight, setAutoDayNight] = useState(false);
  const [cameraView, setCameraView] = useState<CameraViewMode>('mid');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [missionsOpen, setMissionsOpen] = useState(false);
  const [settings, setSettings] = useState<ControlSettings>(() => loadControlSettings());
  const [muted, setMuted] = useState(false);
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

    const engine = new SheruGameEngine(host, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onContextLost: (lost) => setContextLost(lost),
    });

    engine.setControlSettings(loadControlSettings());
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

  const handlePlay = useCallback(() => {
    setScreen('playing');
    setSettingsOpen(false);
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

  const handleReturnMenu = useCallback(() => {
    setScreen('menu');
    setSettingsOpen(false);
    setMissionsOpen(false);
    setLocationBanner(null);
    clearHeldControls();
    engineRef.current?.quitMission(true);
  }, [clearHeldControls]);

  const handleStartMission = useCallback((e?: React.PointerEvent<HTMLButtonElement>) => {
    e?.stopPropagation();
    setSettingsOpen(false);
    setMissionsOpen(false);
    engineRef.current?.startMission();
  }, []);

  const handleStartMissionById = useCallback(
    (id: MissionId) => {
      setSettingsOpen(false);
      setMissionsOpen(false);
      setLocationBanner(null);
      clearHeldControls();
      engineRef.current?.startMissionById(id);
    },
    [clearHeldControls],
  );

  const handleRestartMission = useCallback(() => {
    setSettingsOpen(false);
    setMissionsOpen(false);
    setLocationBanner(null);
    clearHeldControls();
    engineRef.current?.restartMission();
  }, [clearHeldControls]);

  const handleFreeRoamFromMission = useCallback(() => {
    setSettingsOpen(false);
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
    setSettingsOpen(false);
    setMissionsOpen(false);
    setLocationBanner(null);
    clearHeldControls();
    engineRef.current?.quitMission(true);
  }, [clearHeldControls]);

  // Keyboard shortcut: M starts the nearby mission when approaching an unlocked marker
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (screen !== 'playing' || e.repeat) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.code === 'KeyM') {
        engineRef.current?.startMission();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen]);

  const handleToggleQuality = useCallback(() => {
    setQuality((prev) => {
      const next: GraphicsQuality = prev === 'balanced' ? 'low' : 'balanced';
      engineRef.current?.setQuality(next);
      return next;
    });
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

  const handleZoomSlider = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    engineRef.current?.setCameraZoomDistance(val);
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
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setRunHeld(true);
    engineRef.current?.setTouchRunHold(true);
  }, []);

  const handleRunPointerUp = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.currentTarget.releasePointerCapture?.(e.pointerId);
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

  const bindDriveHold = (
    setter: (v: boolean) => void,
    engineSetter: (v: boolean) => void,
  ) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      setter(true);
      engineSetter(true);
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      e.currentTarget.releasePointerCapture?.(e.pointerId);
      setter(false);
      engineSetter(false);
    },
    onPointerCancel: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      e.currentTarget.releasePointerCapture?.(e.pointerId);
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

      {/* MAIN MENU OVERLAY */}
      {screen === 'menu' && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between bg-gradient-to-t from-[#0d141b]/88 via-[#0d141b]/28 to-[#0d141b]/50 px-6 py-8 sm:px-12 sm:py-12">
          <div className="flex items-start justify-between">
            <p className="text-xs font-medium tracking-wider text-amber-200/95">
              Part 8 · Mission System &amp; Level Progression
            </p>
            <div className="pointer-events-auto flex items-center gap-2">
              <div className="flex items-center gap-1.5 rounded-md border border-amber-300/40 bg-[#0f1720]/80 px-2.5 py-1.5 text-xs font-bold text-amber-200 tabular-nums">
                <Coins className="h-3.5 w-3.5 text-amber-300" />
                <span>{hud.mission.coins}</span>
              </div>
              <button
                type="button"
                onClick={handleCycleTimeOfDay}
                className="cursor-pointer flex items-center gap-1.5 rounded-md border border-white/25 bg-[#0f1720]/75 px-3 py-1.5 text-xs font-medium capitalize text-white transition-colors hover:bg-[#1b2733] whitespace-nowrap shrink-0"
              >
                {hud.timeOfDay === 'day' ? (
                  <Sun className="h-3.5 w-3.5 text-amber-300" />
                ) : hud.timeOfDay === 'sunset' ? (
                  <Sunset className="h-3.5 w-3.5 text-orange-300" />
                ) : (
                  <Moon className="h-3.5 w-3.5 text-sky-200" />
                )}
                <span>{hud.timeOfDay}</span>
              </button>
              <button
                type="button"
                onClick={handleToggleQuality}
                className="cursor-pointer rounded-md border border-white/25 bg-[#0f1720]/75 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#1b2733] whitespace-nowrap shrink-0"
              >
                Graphics: {quality === 'balanced' ? 'Balanced' : 'Low'}
              </button>
            </div>
          </div>

          <div className="max-w-xl pb-4 sm:pb-6">
            <h1 className="font-display text-[clamp(3.25rem,9vw,6rem)] font-extrabold leading-[0.92] tracking-tight text-white drop-shadow-md">
              Sheru Bhai
              <span className="block text-[#f0934f]">Open World</span>
            </h1>

            <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-200 sm:text-base">
              Complete 5 unlockable city missions — Police Chase, City Delivery, Car Driving Challenge, Coin Collection, and City Time Trial — earn coins, and keep exploring with saved progress.
            </p>

            <div className="pointer-events-auto mt-7 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={handlePlay}
                className="cursor-pointer rounded-md bg-[#e07136] px-10 py-3.5 font-display text-2xl font-bold tracking-wider text-white shadow-lg transition-transform duration-150 hover:bg-[#ee7e43] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
              >
                PLAY
              </button>
              <span className="rounded-md border border-white/20 bg-[#0f1720]/75 px-3 py-2 text-xs font-semibold text-amber-200">
                Progress: {hud.mission.completedCount}/{hud.mission.totalCount} Missions
              </span>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-200/90">
              <span>On Foot: Joystick / WASD · T Talk · F Vehicle · M Start Mission</span>
              <span aria-hidden="true">·</span>
              <span>Driving: Gas / Brake / Steer · Exit Button</span>
            </div>
          </div>
        </div>
      )}

      {/* GAMEPLAY HUD */}
      {screen === 'playing' && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-3 sm:p-5">
          {/* Top Row: Mini-map + Status | Utility Actions & Settings Panel */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col items-start gap-1.5">
              <MiniMap data={minimapData} hud={hud} />
              <div className="rounded bg-[#0f1720]/82 px-2.5 py-1 text-xs text-white/95">
                <span className="font-semibold">{hud.districtName}</span>
                <span className="mx-1.5 text-white/40">·</span>
                <span className="text-amber-200/95">
                  {hud.isDriving && hud.activeVehicleName
                    ? hud.activeVehicleName
                    : ANIM_LABELS[hud.animState]}
                </span>
                <span className="mx-1.5 text-white/40">·</span>
                <span className="tabular-nums text-white/85">{hud.speedKmh} km/h</span>
              </div>
            </div>

            <div className="pointer-events-auto relative flex flex-col items-end gap-2">
              <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
                {/* Coins Wallet */}
                <div
                  title="Collected coins"
                  className="flex h-9 items-center gap-1 rounded-md border border-amber-300/45 bg-[#0f1720]/86 px-2.5 text-xs font-bold tabular-nums text-amber-200 whitespace-nowrap shrink-0"
                >
                  <Coins className="h-3.5 w-3.5 text-amber-300" />
                  <span>{hud.mission.coins}</span>
                </div>

                {/* Mission List Button */}
                <button
                  type="button"
                  onClick={() => {
                    setSettingsOpen(false);
                    setMissionsOpen((o) => !o);
                  }}
                  title="Open mission list"
                  aria-label="Open mission list"
                  className={`cursor-pointer flex h-9 items-center gap-1.5 rounded-md border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    missionsOpen
                      ? 'border-amber-200 bg-[#e07136] text-white'
                      : 'border-amber-300/45 bg-[#0f1720]/84 text-amber-100 hover:bg-[#1c2834]'
                  }`}
                >
                  <ListChecks className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Missions</span>
                  <span className="tabular-nums text-[11px] opacity-90">
                    {hud.mission.completedCount}/{hud.mission.totalCount}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleCycleTimeOfDay}
                  title="Cycle day, sunset, and night lighting"
                  aria-label={`Time of day ${hud.timeOfDay}`}
                  className="cursor-pointer flex h-9 items-center gap-1 rounded-md border border-white/20 bg-[#0f1720]/82 px-2.5 text-xs font-medium capitalize text-white transition-colors hover:bg-[#1c2834] whitespace-nowrap shrink-0"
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
                  onClick={handleCycleCamera}
                  title="Switch camera distance preset"
                  aria-label={`Camera preset ${cameraView}`}
                  className="cursor-pointer flex h-9 items-center gap-1 rounded-md border border-white/20 bg-[#0f1720]/82 px-2.5 text-xs font-medium capitalize text-white transition-colors hover:bg-[#1c2834] whitespace-nowrap shrink-0"
                >
                  <Camera className="h-3.5 w-3.5" />
                  <span>{cameraView}</span>
                </button>

                <button
                  type="button"
                  onClick={handleRecenterCamera}
                  title="Recenter camera"
                  aria-label="Recenter camera"
                  className="cursor-pointer flex h-9 w-9 items-center justify-center rounded-md border border-white/20 bg-[#0f1720]/82 text-white transition-colors hover:bg-[#1c2834]"
                >
                  <Crosshair className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => setSettingsOpen((o) => !o)}
                  title="Controls & camera settings"
                  aria-label="Controls and camera settings"
                  className={`cursor-pointer flex h-9 w-9 items-center justify-center rounded-md border transition-colors ${
                    settingsOpen
                      ? 'border-amber-200 bg-[#e07136] text-white'
                      : 'border-white/20 bg-[#0f1720]/82 text-white hover:bg-[#1c2834]'
                  }`}
                >
                  <SlidersHorizontal className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={handleToggleMute}
                  aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                  title={muted ? 'Unmute audio' : 'Mute audio'}
                  className="cursor-pointer flex h-9 w-9 items-center justify-center rounded-md border border-white/20 bg-[#0f1720]/82 text-white transition-colors hover:bg-[#1c2834]"
                >
                  {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                </button>

                <button
                  type="button"
                  onClick={handleReset}
                  aria-label="Reset Sheru Bhai and vehicles"
                  title="Reset city positions"
                  className="cursor-pointer flex h-9 w-9 items-center justify-center rounded-md border border-white/20 bg-[#0f1720]/82 text-white transition-colors hover:bg-[#1c2834]"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={handleReturnMenu}
                  aria-label="Back to main menu"
                  title="Main menu"
                  className="cursor-pointer flex h-9 items-center gap-1.5 rounded-md border border-white/20 bg-[#0f1720]/82 px-2.5 text-xs font-medium text-white transition-colors hover:bg-[#1c2834] whitespace-nowrap shrink-0"
                >
                  <Home className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Menu</span>
                </button>
              </div>

              {settingsOpen && (
                <div className="w-[260px] rounded-lg border border-white/20 bg-[#0e151d]/94 p-4 text-white shadow-xl">
                  <div className="flex items-center justify-between pb-3 border-b border-white/10">
                    <span className="text-xs font-semibold tracking-wide text-amber-200">
                      Controls &amp; Camera
                    </span>
                    <button
                      type="button"
                      onClick={() => setSettingsOpen(false)}
                      aria-label="Close settings"
                      className="cursor-pointer rounded p-1 text-white/70 hover:bg-white/10 hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="mt-3 space-y-3.5">
                    <div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-white/85">Move Sensitivity</span>
                        <span className="tabular-nums font-medium text-amber-200">
                          {settings.moveSensitivity.toFixed(1)}×
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.5}
                        max={1.6}
                        step={0.1}
                        value={settings.moveSensitivity}
                        onChange={(e) =>
                          setSettings((s) => ({
                            ...s,
                            moveSensitivity: parseFloat(e.target.value),
                          }))
                        }
                        className="mt-1.5 h-1.5 w-full cursor-pointer accent-[#e07136]"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-white/85">Camera Sensitivity</span>
                        <span className="tabular-nums font-medium text-amber-200">
                          {settings.cameraSensitivity.toFixed(1)}×
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.4}
                        max={2.0}
                        step={0.1}
                        value={settings.cameraSensitivity}
                        onChange={(e) =>
                          setSettings((s) => ({
                            ...s,
                            cameraSensitivity: parseFloat(e.target.value),
                          }))
                        }
                        className="mt-1.5 h-1.5 w-full cursor-pointer accent-[#e07136]"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-white/85">Camera Zoom</span>
                        <span className="tabular-nums font-medium text-amber-200">
                          {hud.cameraDistance.toFixed(1)} m
                        </span>
                      </div>
                      <div className="mt-1.5 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleZoomStep(-1.0)}
                          aria-label="Zoom in"
                          className="cursor-pointer flex h-7 w-7 items-center justify-center rounded border border-white/20 bg-white/10 hover:bg-white/20"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <input
                          type="range"
                          min={MIN_CAMERA_ZOOM}
                          max={MAX_CAMERA_ZOOM}
                          step={0.2}
                          value={hud.cameraDistance}
                          onChange={handleZoomSlider}
                          className="h-1.5 flex-1 cursor-pointer accent-[#e07136]"
                        />
                        <button
                          type="button"
                          onClick={() => handleZoomStep(1.0)}
                          aria-label="Zoom out"
                          className="cursor-pointer flex h-7 w-7 items-center justify-center rounded border border-white/20 bg-white/10 hover:bg-white/20"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-white/10 space-y-2.5">
                      <button
                        type="button"
                        onClick={handleToggleAutoDayNight}
                        className={`cursor-pointer w-full rounded border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                          autoDayNight
                            ? 'border-amber-300/70 bg-[#e07136]/85 text-white'
                            : 'border-white/20 bg-white/10 text-white/90 hover:bg-white/20'
                        }`}
                      >
                        Auto Day / Night: {autoDayNight ? 'On' : 'Off'}
                      </button>

                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={handleToggleQuality}
                          className="cursor-pointer flex-1 rounded border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs font-medium hover:bg-white/20"
                        >
                          Graphics: {quality === 'balanced' ? 'Balanced' : 'Low'}
                        </button>
                        <button
                          type="button"
                          onClick={handleResetSettings}
                          className="cursor-pointer rounded border border-white/20 px-2.5 py-1.5 text-xs text-white/80 hover:bg-white/10 hover:text-white"
                        >
                          Defaults
                        </button>
                      </div>

                      <div className="rounded bg-black/25 px-2.5 py-2 text-[10px] leading-relaxed text-white/75">
                        <span className="font-semibold text-amber-200/90">Map Key: </span>
                        H Safe House · K Park · M Market · P Petrol · G Garage · R Homes
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Active Mission Name, Objective, Progress & Timer */}
          {hud.mission.phase === 'active' && (
            <div className="pointer-events-none absolute top-3 left-1/2 z-20 flex w-[min(92vw,360px)] -translate-x-1/2 flex-col items-center gap-2 sm:top-4">
              <div className="w-full rounded-lg border border-amber-300/60 bg-[#0d141c]/90 px-3.5 py-2 text-white shadow-xl">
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

          {/* Shared Start Mission Button (works both on foot AND while driving) */}
          {hud.mission.phase === 'idle' && hud.mission.nearStart && hud.mission.nearbyMission && (
            <div className="pointer-events-none absolute bottom-32 left-1/2 z-20 -translate-x-1/2 sm:bottom-36">
              <button
                type="button"
                onPointerDown={handleStartMission}
                className="pointer-events-auto cursor-pointer flex items-center gap-2 rounded-md border-2 border-amber-200 bg-[#b83227] px-4 py-2 font-display text-xl font-bold tracking-wider text-white shadow-xl transition-transform hover:bg-[#cf3b2f] active:scale-95 whitespace-nowrap"
              >
                <Flag className="h-5 w-5 text-amber-200" />
                <span>Start {hud.mission.nearbyMission.title}</span>
                <span className="rounded bg-black/30 px-1.5 py-0.5 font-sans text-[11px] font-semibold text-amber-200 tabular-nums">
                  +{hud.mission.nearbyMission.rewardCoins}
                </span>
                <span className="rounded bg-black/30 px-1.5 py-0.5 font-sans text-[11px] font-semibold">
                  M
                </span>
              </button>
            </div>
          )}

          {/* Center-bottom notification when exit is blocked */}
          {hud.notice && (
            <div className="self-center rounded-md border border-amber-300/40 bg-[#1c140d]/90 px-4 py-2 text-xs font-semibold text-amber-200 shadow-lg">
              {hud.notice}
            </div>
          )}

          {/* Bottom Controls: On-Foot Mode OR Vehicle Driving Mode */}
          {!hud.isDriving ? (
            <div className="flex items-end justify-between gap-4 pb-1">
              <div className="pointer-events-auto">
                <VirtualJoystick onChange={handleJoystick} />
              </div>

              <div className="flex flex-col items-center gap-2 max-w-[340px] sm:max-w-md">
                {/* Active Hindi NPC Dialogue Card */}
                {hud.activeDialogue && (
                  <div className="pointer-events-auto w-full rounded-lg border border-amber-200/45 bg-[#0d141c]/92 px-4 py-3 text-white shadow-xl">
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
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-100">
                      “{hud.activeDialogue.line}”
                    </p>
                    <div className="mt-2.5 flex items-center justify-between text-[11px]">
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

                <div className="flex flex-wrap items-center justify-center gap-2">
                  {/* Functional Talk button appears when near a pedestrian NPC */}
                  {hud.nearbyNpc && !hud.activeDialogue && (
                    <button
                      type="button"
                      onPointerDown={handleTalk}
                      className="pointer-events-auto cursor-pointer flex items-center gap-2 rounded-md border border-amber-200/80 bg-[#1e3a5f]/92 px-3.5 py-2 text-sm font-semibold text-white shadow-lg transition-transform active:scale-95 whitespace-nowrap"
                    >
                      <MessageCircle className="h-4 w-4 text-amber-300" />
                      <span>Talk · {hud.nearbyNpc.name}</span>
                      <span className="rounded bg-black/30 px-1.5 py-0.5 text-[10px] font-semibold">
                        T
                      </span>
                    </button>
                  )}

                  {/* Functional Enter Vehicle button appears when near Car or Bike */}
                  {hud.nearbyVehicle && (
                    <button
                      type="button"
                      onPointerDown={handleInteract}
                      className="pointer-events-auto cursor-pointer flex items-center gap-2 rounded-md border border-amber-200 bg-[#e07136] px-4 py-2 font-display text-xl font-bold tracking-wider text-white shadow-lg transition-transform active:scale-95 whitespace-nowrap"
                    >
                      {hud.nearbyVehicle.kind === 'car' ? (
                        <Car className="h-5 w-5" />
                      ) : (
                        <Bike className="h-5 w-5" />
                      )}
                      <span>Enter {hud.nearbyVehicle.kind === 'car' ? 'Car' : 'Bike'}</span>
                      <span className="ml-1 rounded bg-black/25 px-1.5 py-0.5 font-sans text-[11px] font-semibold">
                        F
                      </span>
                    </button>
                  )}
                </div>

                <div className="hidden md:flex items-center gap-2 rounded bg-[#0f1720]/68 px-3 py-1.5 text-[11px] text-white/85 whitespace-nowrap">
                  <span>WASD Move</span>
                  <span aria-hidden="true">·</span>
                  <span>Shift Sprint</span>
                  <span aria-hidden="true">·</span>
                  <span>Space Jump</span>
                  <span aria-hidden="true">·</span>
                  <span>T Talk</span>
                  <span aria-hidden="true">·</span>
                  <span>F Vehicle</span>
                  <span aria-hidden="true">·</span>
                  <span>M Mission</span>
                </div>
              </div>

              <div className="pointer-events-auto flex items-end gap-3">
                <div className="flex flex-col items-center gap-2">
                  <button
                    type="button"
                    onClick={handleToggleRunLock}
                    aria-label={runLocked ? 'Unlock auto-sprint' : 'Lock auto-sprint'}
                    title={runLocked ? 'Unlock sprint' : 'Lock sprint'}
                    className={`cursor-pointer flex h-11 w-11 items-center justify-center rounded-full border text-xs font-semibold transition-colors ${
                      runLocked
                        ? 'border-amber-200 bg-[#e07136] text-white'
                        : 'border-white/25 bg-[#0f1720]/72 text-white/90 hover:bg-[#1c2834]'
                    }`}
                  >
                    <Lock className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onPointerDown={handleJump}
                    aria-label="Jump"
                    className="cursor-pointer flex h-14 w-14 flex-col items-center justify-center rounded-full border border-white/30 bg-[#0f1720]/72 text-white transition-transform active:scale-95"
                  >
                    <ArrowUp className="h-5 w-5" />
                    <span className="text-[10px] font-semibold tracking-wide">JUMP</span>
                  </button>
                </div>

                <button
                  type="button"
                  onPointerDown={handleRunPointerDown}
                  onPointerUp={handleRunPointerUp}
                  onPointerCancel={handleRunPointerUp}
                  aria-label="Hold to sprint"
                  className={`cursor-pointer flex h-24 w-24 touch-none flex-col items-center justify-center rounded-full border-2 font-display text-xl font-bold tracking-wider text-white shadow-lg transition-all duration-100 active:scale-95 ${
                    sprintActive
                      ? 'border-[#ffe0bf] bg-[#e07136]'
                      : 'border-white/40 bg-[#0f1720]/72 hover:bg-[#1c2834]'
                  }`}
                >
                  <Zap className="mb-0.5 h-5 w-5" />
                  <span>SPRINT</span>
                </button>
              </div>
            </div>
          ) : (
            /* --- VEHICLE DRIVING MODE CONTROLS --- */
            <div className="flex items-end justify-between gap-3 pb-1">
              {/* Left Thumb: Steering Buttons */}
              <div className="pointer-events-auto flex items-center gap-3">
                <button
                  type="button"
                  aria-label="Steer left"
                  {...bindDriveHold(setSteerLeftHeld, (v) =>
                    engineRef.current?.setTouchSteerLeft(v),
                  )}
                  className={`cursor-pointer flex h-20 w-20 touch-none items-center justify-center rounded-2xl border-2 text-white transition-colors active:scale-95 ${
                    steerLeftHeld
                      ? 'border-amber-200 bg-[#e07136]'
                      : 'border-white/35 bg-[#0f1720]/74 hover:bg-[#1c2834]'
                  }`}
                >
                  <ChevronLeft className="h-10 w-10" />
                </button>

                <button
                  type="button"
                  aria-label="Steer right"
                  {...bindDriveHold(setSteerRightHeld, (v) =>
                    engineRef.current?.setTouchSteerRight(v),
                  )}
                  className={`cursor-pointer flex h-20 w-20 touch-none items-center justify-center rounded-2xl border-2 text-white transition-colors active:scale-95 ${
                    steerRightHeld
                      ? 'border-amber-200 bg-[#e07136]'
                      : 'border-white/35 bg-[#0f1720]/74 hover:bg-[#1c2834]'
                  }`}
                >
                  <ChevronRight className="h-10 w-10" />
                </button>
              </div>

              {/* Center: Live Digital Speedometer & Gear Readout */}
              <div className="flex flex-col items-center gap-2">
                <div className="flex items-baseline gap-2.5 rounded-lg border border-white/20 bg-[#0d141c]/88 px-5 py-2 shadow-lg">
                  <span className="font-display text-4xl font-extrabold leading-none tabular-nums text-white sm:text-5xl">
                    {hud.speedKmh}
                  </span>
                  <div className="flex flex-col text-left leading-tight">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-white/65">
                      km/h
                    </span>
                    <span className="text-xs font-bold text-amber-300">
                      {hud.vehicleGear}
                    </span>
                  </div>
                </div>
                <span className="hidden md:block text-[11px] text-white/80">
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

                <div className="flex items-end gap-2.5">
                  <button
                    type="button"
                    aria-label="Brake or reverse"
                    {...bindDriveHold(setBrakeHeld, (v) =>
                      engineRef.current?.setTouchBrake(v),
                    )}
                    className={`cursor-pointer flex h-20 w-18 touch-none flex-col items-center justify-center rounded-xl border-2 font-display text-lg font-bold tracking-wider text-white transition-colors active:scale-95 ${
                      brakeHeld
                        ? 'border-red-200 bg-[#c93832]'
                        : 'border-white/35 bg-[#0f1720]/76 hover:bg-[#1c2834]'
                    }`}
                  >
                    <span>REV</span>
                    <span className="font-sans text-[10px] font-medium text-white/75">BRAKE</span>
                  </button>

                  <button
                    type="button"
                    aria-label="Accelerator"
                    {...bindDriveHold(setGasHeld, (v) =>
                      engineRef.current?.setTouchThrottle(v),
                    )}
                    className={`cursor-pointer flex h-24 w-20 touch-none flex-col items-center justify-center rounded-xl border-2 font-display text-xl font-bold tracking-wider text-white transition-colors active:scale-95 ${
                      gasHeld
                        ? 'border-amber-100 bg-[#e07136]'
                        : 'border-amber-300/60 bg-[#0f1720]/78 hover:bg-[#1c2834]'
                    }`}
                  >
                    <span>GAS</span>
                    <span className="font-sans text-[10px] font-medium text-amber-200">GO</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Mission Complete / Failed End Screen Overlays */}
          {(hud.mission.phase === 'complete' || hud.mission.phase === 'failed') && (
            <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-[#0a1017]/82 px-5">
              <div
                className={`w-full max-w-sm rounded-xl border-2 bg-[#0d141c]/96 p-6 text-center text-white shadow-2xl ${
                  hud.mission.phase === 'complete'
                    ? 'border-amber-300/80'
                    : 'border-red-400/80'
                }`}
              >
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-white/10">
                  {hud.mission.phase === 'complete' ? (
                    <Trophy className="h-8 w-8 text-amber-300" />
                  ) : (
                    <ShieldAlert className="h-8 w-8 text-red-400" />
                  )}
                </div>

                <h2
                  className={`mt-3 font-display text-4xl font-extrabold tracking-wide ${
                    hud.mission.phase === 'complete' ? 'text-amber-300' : 'text-red-400'
                  }`}
                >
                  {hud.mission.phase === 'complete' ? 'MISSION COMPLETE' : 'MISSION FAILED'}
                </h2>

                <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-white/65">
                  {hud.mission.title}
                </p>

                {hud.mission.eventBanner && (
                  <div className="mt-4 rounded-lg border border-white/15 bg-white/5 px-3.5 py-2.5 text-sm leading-relaxed text-slate-100">
                    <span className="font-bold text-amber-200">
                      {hud.mission.eventBanner.speaker}:{' '}
                    </span>
                    “{hud.mission.eventBanner.line}”
                  </div>
                )}

                <div className="mt-4 flex flex-wrap items-center justify-center gap-5 text-xs text-white/80">
                  <div>
                    <div className="uppercase tracking-wider text-white/50">Time</div>
                    <div className="mt-0.5 font-display text-2xl font-bold tabular-nums text-white">
                      {hud.mission.phase === 'complete'
                        ? `${Math.max(1, hud.mission.duration - hud.mission.timeRemaining)}s`
                        : `${Math.max(0, Math.round(hud.mission.duration - hud.mission.timeRemaining))}s / ${hud.mission.duration}s`}
                    </div>
                  </div>
                  {hud.mission.phase === 'complete' && hud.mission.lastReward && (
                    <div>
                      <div className="uppercase tracking-wider text-white/50">Reward</div>
                      <div className="mt-0.5 flex items-center justify-center gap-1 font-display text-2xl font-bold tabular-nums text-amber-300">
                        <Coins className="h-5 w-5" />
                        <span>
                          +{hud.mission.lastReward.awardedCoins + hud.mission.lastReward.pickupCoins}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {hud.mission.phase === 'complete' && hud.mission.lastReward?.unlockedNextTitle && (
                  <div className="mt-3 rounded-md border border-emerald-400/45 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200">
                    Unlocked: {hud.mission.lastReward.unlockedNextTitle}
                  </div>
                )}

                <div className="mt-6 flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={handleRestartMission}
                    className="cursor-pointer flex w-full items-center justify-center gap-2 rounded-md bg-[#e07136] px-4 py-2.5 font-display text-xl font-bold tracking-wider text-white transition-colors hover:bg-[#ee7e43] active:scale-[0.98]"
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

          {/* Mission List Modal (Locked / Available / Completed + Coins + Saved Progress) */}
          {missionsOpen && (
            <MissionListModal
              missions={hud.mission.missionList}
              coins={hud.mission.coins}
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
        </div>
      )}
    </div>
  );
}
