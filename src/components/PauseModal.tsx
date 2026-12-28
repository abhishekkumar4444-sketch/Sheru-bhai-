import {
  Camera,
  Cloud,
  CloudRain,
  Home,
  ListChecks,
  Maximize2,
  Minimize2,
  Minus,
  Moon,
  Play,
  Plus,
  RotateCcw,
  Sun,
  Sunset,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { MAX_CAMERA_ZOOM, MIN_CAMERA_ZOOM } from '../game/cameraController';
import type { ControlSettings, GraphicsQuality, TimeOfDayMode, WeatherMode } from '../game/types';

interface PauseModalProps {
  quality: GraphicsQuality;
  timeOfDay: TimeOfDayMode;
  weather: WeatherMode;
  autoDayNight: boolean;
  muted: boolean;
  cameraDistance: number;
  settings: ControlSettings;
  hasActiveMission: boolean;
  isFullscreen: boolean;
  onResume: () => void;
  onOpenMissions: () => void;
  onRestart: () => void;
  onMainMenu: () => void;
  onSetQuality: (q: GraphicsQuality) => void;
  onSetWeather: (w: WeatherMode) => void;
  onCycleTimeOfDay: () => void;
  onToggleAutoDayNight: () => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onChangeSettings: (next: ControlSettings) => void;
  onZoomStep: (delta: number) => void;
  onZoomSlider: (distance: number) => void;
  onResetDefaults: () => void;
}

const QUALITY_OPTIONS: Array<{ value: GraphicsQuality; label: string; hint: string }> = [
  { value: 'low', label: 'Low', hint: '30 FPS · No Shadows' },
  { value: 'medium', label: 'Medium', hint: 'Balanced Android' },
  { value: 'high', label: 'High', hint: 'Sharp Shadows' },
];

const WEATHER_OPTIONS: Array<{ value: WeatherMode; label: string }> = [
  { value: 'sunny', label: 'Sunny' },
  { value: 'cloudy', label: 'Cloudy' },
  { value: 'rainy', label: 'Rainy' },
];

export function PauseModal({
  quality,
  timeOfDay,
  weather,
  autoDayNight,
  muted,
  cameraDistance,
  settings,
  hasActiveMission,
  isFullscreen,
  onResume,
  onOpenMissions,
  onRestart,
  onMainMenu,
  onSetQuality,
  onSetWeather,
  onCycleTimeOfDay,
  onToggleAutoDayNight,
  onToggleMute,
  onToggleFullscreen,
  onChangeSettings,
  onZoomStep,
  onZoomSlider,
  onResetDefaults,
}: PauseModalProps) {
  return (
    <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-[#080d14]/84 px-3 py-3 sm:px-6">
      <div className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-amber-200/35 bg-[#0e151d]/96 text-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/12 px-4 py-3 sm:px-5">
          <div>
            <h2 className="font-display text-2xl font-extrabold leading-none tracking-wide text-amber-300 sm:text-3xl">
              Paused
            </h2>
            <p className="mt-0.5 text-[11px] text-white/65">
              Rendering paused to save battery on mobile
            </p>
          </div>
          <button
            type="button"
            onClick={onResume}
            aria-label="Resume game"
            className="cursor-pointer rounded-md border border-white/20 p-2 text-white/80 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Two-column landscape layout, stacks cleanly on narrow screens */}
        <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto px-4 py-3.5 sm:grid-cols-2 sm:px-5">
          {/* Quick Actions */}
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onResume}
              className="cursor-pointer flex h-12 items-center justify-center gap-2 rounded-lg bg-[#e07136] font-display text-2xl font-bold tracking-wider text-white shadow transition-colors hover:bg-[#ee7e43] active:scale-[0.98]"
            >
              <Play className="h-5 w-5 fill-current" />
              <span>Resume</span>
            </button>

            <button
              type="button"
              onClick={onOpenMissions}
              className="cursor-pointer flex h-11 items-center justify-center gap-2 rounded-lg border border-amber-300/45 bg-amber-500/15 text-sm font-semibold text-amber-100 hover:bg-amber-500/25 active:scale-[0.98]"
            >
              <ListChecks className="h-4 w-4" />
              <span>Missions</span>
            </button>

            <button
              type="button"
              onClick={onRestart}
              className="cursor-pointer flex h-11 items-center justify-center gap-2 rounded-lg border border-white/20 bg-white/10 text-sm font-semibold text-white hover:bg-white/20 active:scale-[0.98]"
            >
              <RotateCcw className="h-4 w-4" />
              <span>{hasActiveMission ? 'Restart Mission' : 'Restart Position'}</span>
            </button>

            <button
              type="button"
              onClick={onMainMenu}
              className="cursor-pointer flex h-11 items-center justify-center gap-2 rounded-lg border border-white/20 bg-white/5 text-sm font-semibold text-white/90 hover:bg-white/15 active:scale-[0.98]"
            >
              <Home className="h-4 w-4" />
              <span>Main Menu</span>
            </button>

            <div className="mt-1 grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={onToggleMute}
                className="cursor-pointer flex h-10 items-center justify-center gap-1 rounded-lg border border-white/20 bg-white/8 px-2 text-xs font-semibold text-white hover:bg-white/18"
              >
                {muted ? <VolumeX className="h-4 w-4 text-red-300" /> : <Volume2 className="h-4 w-4 text-emerald-300" />}
                <span>{muted ? 'Off' : 'Sound'}</span>
              </button>

              <button
                type="button"
                onClick={onCycleTimeOfDay}
                className="cursor-pointer flex h-10 items-center justify-center gap-1 rounded-lg border border-white/20 bg-white/8 px-2 text-xs font-semibold capitalize text-white hover:bg-white/18"
              >
                {timeOfDay === 'day' ? (
                  <Sun className="h-4 w-4 text-amber-300" />
                ) : timeOfDay === 'sunset' ? (
                  <Sunset className="h-4 w-4 text-orange-300" />
                ) : (
                  <Moon className="h-4 w-4 text-sky-200" />
                )}
                <span>{timeOfDay}</span>
              </button>

              <button
                type="button"
                onClick={onToggleFullscreen}
                className="cursor-pointer flex h-10 items-center justify-center gap-1 rounded-lg border border-white/20 bg-white/8 px-2 text-xs font-semibold text-white hover:bg-white/18"
              >
                {isFullscreen ? (
                  <Minimize2 className="h-4 w-4 text-amber-300" />
                ) : (
                  <Maximize2 className="h-4 w-4 text-amber-300" />
                )}
                <span>{isFullscreen ? 'Exit' : 'Full'}</span>
              </button>
            </div>
          </div>

          {/* Graphics & Touch Settings */}
          <div className="flex flex-col gap-3 rounded-lg border border-white/12 bg-black/25 p-3">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-200">
                Graphics Quality
              </div>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                {QUALITY_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onSetQuality(opt.value)}
                    className={`cursor-pointer rounded-md border px-2 py-2 text-center text-xs font-bold transition-colors ${
                      quality === opt.value
                        ? 'border-amber-200 bg-[#e07136] text-white'
                        : 'border-white/20 bg-white/8 text-white/85 hover:bg-white/15'
                    }`}
                  >
                    <div>{opt.label}</div>
                    <div className="mt-0.5 text-[9px] font-normal opacity-80">{opt.hint}</div>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-200">
                Weather
              </div>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                {WEATHER_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onSetWeather(opt.value)}
                    className={`cursor-pointer flex items-center justify-center gap-1 rounded-md border px-2 py-1.5 text-xs font-semibold transition-colors ${
                      weather === opt.value
                        ? 'border-sky-200 bg-sky-600 text-white'
                        : 'border-white/20 bg-white/8 text-white/85 hover:bg-white/15'
                    }`}
                  >
                    {opt.value === 'sunny' ? (
                      <Sun className="h-3.5 w-3.5" />
                    ) : opt.value === 'cloudy' ? (
                      <Cloud className="h-3.5 w-3.5" />
                    ) : (
                      <CloudRain className="h-3.5 w-3.5" />
                    )}
                    <span>{opt.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-white/85">Joystick Sensitivity</span>
                <span className="tabular-nums font-semibold text-amber-200">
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
                  onChangeSettings({
                    ...settings,
                    moveSensitivity: parseFloat(e.target.value),
                  })
                }
                className="mt-1.5 h-2 w-full cursor-pointer accent-[#e07136]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-white/85">Camera Sensitivity</span>
                <span className="tabular-nums font-semibold text-amber-200">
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
                  onChangeSettings({
                    ...settings,
                    cameraSensitivity: parseFloat(e.target.value),
                  })
                }
                className="mt-1.5 h-2 w-full cursor-pointer accent-[#e07136]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1 text-white/85">
                  <Camera className="h-3.5 w-3.5" /> Camera Zoom
                </span>
                <span className="tabular-nums font-semibold text-amber-200">
                  {cameraDistance.toFixed(1)} m
                </span>
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onZoomStep(-1.0)}
                  aria-label="Zoom in"
                  className="cursor-pointer flex h-9 w-9 items-center justify-center rounded-md border border-white/20 bg-white/10 hover:bg-white/20"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <input
                  type="range"
                  min={MIN_CAMERA_ZOOM}
                  max={MAX_CAMERA_ZOOM}
                  step={0.2}
                  value={cameraDistance}
                  onChange={(e) => onZoomSlider(parseFloat(e.target.value))}
                  className="h-2 flex-1 cursor-pointer accent-[#e07136]"
                />
                <button
                  type="button"
                  onClick={() => onZoomStep(1.0)}
                  aria-label="Zoom out"
                  className="cursor-pointer flex h-9 w-9 items-center justify-center rounded-md border border-white/20 bg-white/10 hover:bg-white/20"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={onToggleAutoDayNight}
                className={`cursor-pointer flex-1 rounded-md border px-2.5 py-2 text-xs font-semibold transition-colors ${
                  autoDayNight
                    ? 'border-amber-300/70 bg-[#e07136]/85 text-white'
                    : 'border-white/20 bg-white/8 text-white/85 hover:bg-white/15'
                }`}
              >
                Auto Day/Night: {autoDayNight ? 'On' : 'Off'}
              </button>
              <button
                type="button"
                onClick={onResetDefaults}
                className="cursor-pointer rounded-md border border-white/20 px-3 py-2 text-xs text-white/80 hover:bg-white/10 hover:text-white"
              >
                Defaults
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
