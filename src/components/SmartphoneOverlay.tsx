import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BatteryCharging,
  Bookmark,
  Camera,
  Car,
  CheckCircle2,
  ChevronLeft,
  Flag,
  Flame,
  Fuel,
  Image as ImageIcon,
  Lock,
  MapPin,
  MessageSquare,
  Navigation,
  Phone,
  PhoneCall,
  PhoneIncoming,
  PhoneOff,
  RotateCcw,
  Settings,
  Shirt,
  Signal,
  Trash2,
  Utensils,
  Volume2,
  VolumeX,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { findVehicleCatalogItem } from '../game/economy/catalog';
import { FOOD_CATALOG } from '../game/needs/foodCatalog';
import {
  buildPhoneDestinations,
  type PhoneAppId,
  type PhoneDestination,
  type PhoneThemeId,
} from '../game/phone/phoneCatalog';
import type { SmartphoneManager } from '../game/phone/SmartphoneManager';
import type { HudSnapshot, MinimapData, MissionId } from '../game/types';

interface SmartphoneOverlayProps {
  manager: SmartphoneManager;
  version: number;
  open: boolean;
  activeApp: PhoneAppId;
  hud: HudSnapshot;
  minimapData: MinimapData | null;
  muted: boolean;
  onChangeApp: (app: PhoneAppId) => void;
  onClose: () => void;
  onToggleMute: () => void;
  onSetDestination: (dest: PhoneDestination | null) => void;
  onAcceptMission: (id: MissionId) => void;
  onDeliverVehicle: (vehicleId: string) => { ok: boolean; message: string };
  onRequestFuel: () => { ok: boolean; message: string };
  onRequestRepair: () => { ok: boolean; message: string };
  onOpenCustomization: () => void;
  onEatFood: (itemId: string) => { ok: boolean; message: string };
  onCapturePhoto: () => string | null;
  onPlayTone: (kind: 'ring' | 'message' | 'shutter') => void;
}

const THEME_ACCENTS: Record<
  PhoneThemeId,
  { ring: string; badge: string; button: string; text: string; activePill: string }
> = {
  amber: {
    ring: 'border-amber-300/45',
    badge: 'bg-amber-500 text-slate-950',
    button: 'bg-[#e07136] hover:bg-[#ee7e43] text-white',
    text: 'text-amber-300',
    activePill: 'border-amber-300 bg-amber-500/25 text-amber-100',
  },
  cyan: {
    ring: 'border-sky-300/45',
    badge: 'bg-sky-400 text-slate-950',
    button: 'bg-sky-600 hover:bg-sky-500 text-white',
    text: 'text-sky-300',
    activePill: 'border-sky-300 bg-sky-500/25 text-sky-100',
  },
  emerald: {
    ring: 'border-emerald-300/45',
    badge: 'bg-emerald-400 text-slate-950',
    button: 'bg-emerald-600 hover:bg-emerald-500 text-white',
    text: 'text-emerald-300',
    activePill: 'border-emerald-300 bg-emerald-500/25 text-emerald-100',
  },
};

function formatInGameClock(timeOfDay: HudSnapshot['timeOfDay']): string {
  if (timeOfDay === 'sunset') return '6:18 PM';
  if (timeOfDay === 'night') return '10:24 PM';
  return '10:42 AM';
}

function formatCallDuration(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

export function SmartphoneOverlay({
  manager,
  version,
  open,
  activeApp,
  hud,
  minimapData,
  muted,
  onChangeApp,
  onClose,
  onToggleMute,
  onSetDestination,
  onAcceptMission,
  onDeliverVehicle,
  onRequestFuel,
  onRequestRepair,
  onOpenCustomization,
  onEatFood,
  onCapturePhoto,
  onPlayTone,
}: SmartphoneOverlayProps) {
  // version triggers re-read from SmartphoneManager when state updates
  void version;

  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  const [mapFilter, setMapFilter] = useState<'all' | 'house' | 'shop' | 'mission'>('all');
  const [showGalleryInCamera, setShowGalleryInCamera] = useState(false);
  const [previewPhotoId, setPreviewPhotoId] = useState<string | null>(null);
  const [shutterFlash, setShutterFlash] = useState(false);
  const [photoFeedback, setPhotoFeedback] = useState<string | null>(null);
  const [savedOnlyFilter, setSavedOnlyFilter] = useState(false);
  const [showFoodBag, setShowFoodBag] = useState(false);
  const [foodFeedback, setFoodFeedback] = useState<string | null>(null);

  const mapCanvasRef = useRef<HTMLCanvasElement>(null);

  const settings = manager.getSettings();
  const theme = THEME_ACCENTS[settings.theme];
  const callState = manager.getCallState();
  const activeCallContact = manager.getContact(callState.contactId);
  const unreadCount = manager.getUnreadCount();
  const photos = manager.getPhotos();
  const deliveryCooldown = manager.getDeliveryCooldown();
  const deliveryStatus = manager.getDeliveryStatus();
  const callHistory = manager.getCallHistory();

  const destinations = useMemo(
    () => buildPhoneDestinations(hud.mission.missionList, hud.mission.minimapMarkers),
    [hud.mission.missionList, hud.mission.minimapMarkers],
  );

  const filteredDestinations = useMemo(() => {
    if (mapFilter === 'all') return destinations;
    if (mapFilter === 'shop') {
      return destinations.filter((d) => d.category === 'shop' || d.category === 'garage' || d.category === 'hospital');
    }
    return destinations.filter((d) => d.category === mapFilter);
  }, [destinations, mapFilter]);

  const ownedVehicles = useMemo(
    () =>
      hud.economy.ownedVehicleIds
        .map((id) => findVehicleCatalogItem(id))
        .filter((v): v is NonNullable<typeof v> => Boolean(v)),
    [hud.economy.ownedVehicleIds],
  );

  const ownedFood = useMemo(
    () =>
      FOOD_CATALOG.map((food) => ({
        food,
        qty: hud.inventory.items[food.id] ?? 0,
      })).filter((entry) => entry.qty > 0),
    [hud.inventory.items],
  );
  const totalFoodCount = useMemo(
    () => ownedFood.reduce((sum, entry) => sum + entry.qty, 0),
    [ownedFood],
  );

  // Mark thread read when opened in Messages
  useEffect(() => {
    if (open && activeApp === 'messages' && selectedThreadId) {
      manager.markThreadRead(selectedThreadId);
    }
  }, [open, activeApp, selectedThreadId, manager]);

  // Draw interactive city map inside Phone Map app
  useEffect(() => {
    if (!open || activeApp !== 'map' || !minimapData) return;
    const canvas = mapCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const half = w / 2;
    const scale = (w - 14) / (minimapData.worldHalfSize * 2);
    const toX = (wx: number) => half + wx * scale;
    const toY = (wz: number) => half + wz * scale;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#18241d';
    ctx.fillRect(0, 0, w, h);

    // Roads
    ctx.fillStyle = '#475569';
    minimapData.roads.forEach((r) => {
      const rw = Math.max(2, r.width * scale);
      const rd = Math.max(2, r.depth * scale);
      ctx.fillRect(toX(r.x) - rw / 2, toY(r.z) - rd / 2, rw, rd);
    });

    // Roundabout
    ctx.beginPath();
    ctx.arc(half, half, (minimapData.roundaboutRadius + 4) * scale, 0, Math.PI * 2);
    ctx.fill();

    // Buildings
    minimapData.buildings.forEach((b) => {
      ctx.fillStyle = b.color;
      const bw = Math.max(2, b.width * scale);
      const bd = Math.max(2, b.depth * scale);
      ctx.fillRect(toX(b.x) - bw / 2, toY(b.z) - bd / 2, bw, bd);
    });

    // Active GPS route line & pin
    if (hud.phoneDestination) {
      const px = toX(hud.playerX);
      const py = toY(hud.playerZ);
      const dx = toX(hud.phoneDestination.x);
      const dy = toY(hud.phoneDestination.z);
      ctx.save();
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(dx, dy);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#22d3ee';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(dx, dy, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Filtered destinations
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 8px sans-serif';
    filteredDestinations.forEach((d) => {
      const mx = toX(d.x);
      const my = toY(d.z);
      ctx.fillStyle = '#0e151d';
      ctx.beginPath();
      ctx.arc(mx, my, 5.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.arc(mx, my, 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0b1219';
      const glyph =
        d.category === 'house'
          ? 'H'
          : d.category === 'hospital'
            ? '+'
            : d.category === 'garage'
              ? 'G'
              : d.category === 'shop'
                ? 'S'
                : d.category === 'mission'
                  ? '!'
                  : '•';
      ctx.fillText(glyph, mx, my + 0.5);
    });

    // Player marker
    const px = toX(hud.playerX);
    const py = toY(hud.playerZ);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(Math.atan2(Math.cos(hud.playerYaw), Math.sin(hud.playerYaw)));
    ctx.fillStyle = '#f97316';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(6.5, 0);
    ctx.lineTo(-4.5, -4);
    ctx.lineTo(-4.5, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }, [open, activeApp, minimapData, hud, filteredDestinations]);

  if (!open) return null;

  const handleCapture = () => {
    const dataUrl = onCapturePhoto();
    if (!dataUrl) {
      setPhotoFeedback('Snapshot unavailable');
      window.setTimeout(() => setPhotoFeedback(null), 1600);
      return;
    }
    setShutterFlash(true);
    window.setTimeout(() => setShutterFlash(false), 140);
    manager.savePhoto(dataUrl, hud.districtName);
    setPhotoFeedback('Saved to Gallery!');
    window.setTimeout(() => setPhotoFeedback(null), 1400);
  };

  // --- Fullscreen In-Game Camera Viewfinder (live 3D canvas visible behind!) ---
  if (activeApp === 'camera' && !showGalleryInCamera) {
    const latest = photos[0];
    return (
      <div className="pointer-events-none fixed inset-0 z-40">
        {shutterFlash && <div className="fixed inset-0 bg-white/75" />}

        {/* Viewfinder corner brackets */}
        <div className="fixed inset-5 rounded-xl border border-white/25 sm:inset-8">
          <div className="absolute top-0 left-0 h-7 w-7 border-t-2 border-l-2 border-amber-300" />
          <div className="absolute top-0 right-0 h-7 w-7 border-t-2 border-r-2 border-amber-300" />
          <div className="absolute bottom-0 left-0 h-7 w-7 border-b-2 border-l-2 border-amber-300" />
          <div className="absolute bottom-0 right-0 h-7 w-7 border-b-2 border-r-2 border-amber-300" />
          <div className="absolute top-2.5 left-1/2 -translate-x-1/2 rounded bg-black/70 px-2.5 py-0.5 text-[10px] font-semibold tracking-wider text-amber-200">
            IN-GAME CAMERA · {hud.districtName.toUpperCase()}
          </div>
          {photoFeedback && (
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded bg-emerald-600/92 px-3 py-1 text-xs font-bold text-white shadow">
              {photoFeedback}
            </div>
          )}
        </div>

        {/* Right-edge shutter controls */}
        <div className="pointer-events-auto fixed top-1/2 right-[max(1rem,env(safe-area-inset-right))] flex -translate-y-1/2 flex-col items-center gap-3">
          <button
            type="button"
            onClick={() => onChangeApp('home')}
            className="cursor-pointer flex h-10 w-10 items-center justify-center rounded-full border border-white/30 bg-[#0c131b]/90 text-white hover:bg-[#1a2533]"
            aria-label="Back to phone"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={handleCapture}
            className="cursor-pointer flex h-16 w-16 items-center justify-center rounded-full border-4 border-white bg-amber-400 text-slate-950 shadow-xl active:scale-95"
            aria-label="Take photo"
          >
            <Camera className="h-7 w-7" />
          </button>

          <button
            type="button"
            onClick={() => setShowGalleryInCamera(true)}
            className="cursor-pointer flex h-11 w-11 items-center justify-center overflow-hidden rounded-lg border border-white/40 bg-[#0c131b]/90 text-white hover:bg-[#1a2533]"
            aria-label="Open photo gallery"
          >
            {latest ? (
              <img src={latest.dataUrl} alt="Latest snapshot" className="h-full w-full object-cover" />
            ) : (
              <ImageIcon className="h-5 w-5 text-white/75" />
            )}
          </button>

          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-[#0c131b]/90 text-white/80 hover:text-white"
            aria-label="Close phone"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  const handleTapMapCanvas = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = mapCanvasRef.current;
    if (!canvas || !minimapData) return;
    const rect = canvas.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const cy = ((e.clientY - rect.top) / rect.height) * canvas.height;
    const half = canvas.width / 2;
    const scale = (canvas.width - 14) / (minimapData.worldHalfSize * 2);
    const wx = (cx - half) / scale;
    const wz = (cy - half) / scale;

    // Snap to closest destination if within 16m, else drop custom pin
    let closest: PhoneDestination | null = null;
    let bestDist = 16;
    for (const d of filteredDestinations) {
      const dist = Math.hypot(d.x - wx, d.z - wz);
      if (dist < bestDist) {
        bestDist = dist;
        closest = d;
      }
    }
    if (closest) {
      onSetDestination(closest);
    } else {
      const clampedX = Math.max(-108, Math.min(108, Math.round(wx)));
      const clampedZ = Math.max(-108, Math.min(108, Math.round(wz)));
      onSetDestination({
        id: 'dest_custom',
        label: 'Custom Pin',
        subtitle: 'Map Waypoint',
        category: 'landmark',
        x: clampedX,
        z: clampedZ,
        color: '#22d3ee',
      });
    }
  };

  const selectedContact = manager.getContact(selectedThreadId);
  const selectedMessages = selectedThreadId
    ? manager
        .getMessagesForContact(selectedThreadId)
        .filter((m) => (savedOnlyFilter ? m.saved : true))
    : [];

  const appTitle: Record<PhoneAppId, string> = {
    home: 'NagarPhone',
    calls: 'Calls & Contacts',
    messages: selectedContact ? selectedContact.name : 'Messages',
    map: 'City Map & GPS',
    delivery: 'Vehicle Delivery',
    camera: 'Photo Gallery',
    missions: 'Missions',
    settings: 'Settings',
  };

  return (
    <div
      className="phone-panel-enter pointer-events-auto fixed right-[max(0.65rem,env(safe-area-inset-right))] bottom-[max(0.5rem,env(safe-area-inset-bottom))] z-40 flex flex-col overflow-hidden rounded-[22px] border-2 bg-[#0a1017]/97 text-white shadow-2xl"
      style={{
        width: 'clamp(248px, 34vw, 300px)',
        height: 'min(86dvh, 440px)',
        borderColor: 'rgba(255,255,255,0.22)',
        transformOrigin: 'bottom right',
      }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      {/* Status Bar */}
      <div className="flex shrink-0 items-center justify-between border-b border-white/10 bg-[#060a0f] px-3 py-1.5 text-[10px] font-semibold text-white/85">
        <div className="flex items-center gap-1.5">
          <Signal className={`h-3 w-3 ${theme.text}`} />
          <span>{manager.carrierName}</span>
        </div>
        <span className="tabular-nums text-white">{formatInGameClock(hud.timeOfDay)}</span>
        <div className="flex items-center gap-1.5">
          <span className="tabular-nums">{manager.getBattery()}%</span>
          <BatteryCharging className="h-3.5 w-3.5 text-emerald-400" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close smartphone"
            className="cursor-pointer ml-1 rounded bg-white/10 p-0.5 text-white/75 hover:bg-white/20 hover:text-white"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* App Header (shown inside apps) */}
      {activeApp !== 'home' && (
        <div className="flex shrink-0 items-center justify-between border-b border-white/10 bg-[#101822] px-2.5 py-1.5">
          <button
            type="button"
            onClick={() => {
              if (activeApp === 'messages' && selectedThreadId) {
                setSelectedThreadId(null);
              } else if (activeApp === 'camera' && showGalleryInCamera) {
                setShowGalleryInCamera(false);
                setPreviewPhotoId(null);
              } else {
                onChangeApp('home');
              }
            }}
            className="cursor-pointer flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-semibold text-white/85 hover:bg-white/10"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            <span>Back</span>
          </button>
          <span className="truncate text-[11px] font-bold tracking-wide text-white">
            {appTitle[activeApp]}
          </span>
          <div className="w-10" />
        </div>
      )}

      {/* Main Screen Body */}
      <div className="flex-1 overflow-y-auto px-2.5 py-2">
        {/* --- ACTIVE / INCOMING CALL VIEW --- */}
        {callState.status !== 'idle' && activeCallContact ? (
          <div className="flex h-full flex-col items-center justify-between py-3 text-center">
            <div className="flex flex-col items-center">
              <div
                className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-white/30 text-lg font-extrabold text-white shadow-lg"
                style={{ backgroundColor: activeCallContact.avatarBg }}
              >
                {activeCallContact.avatarText}
              </div>
              <div className="mt-2 text-sm font-bold text-white">{activeCallContact.name}</div>
              <div className="text-[10px] text-white/65">
                {activeCallContact.role} · {activeCallContact.number}
              </div>
              <div className={`mt-1 text-[11px] font-semibold ${theme.text}`}>
                {callState.status === 'incoming'
                  ? callState.reason || 'Incoming Call...'
                  : `On Call · ${formatCallDuration(callState.elapsedSec)}`}
              </div>
            </div>

            {callState.status === 'active' && (
              <div className="w-full rounded-lg border border-white/15 bg-white/8 p-2.5 text-left text-[11px] leading-snug text-amber-50">
                {activeCallContact.callLines[callState.lineIndex] ??
                  activeCallContact.callLines[0]}
                <div className="mt-1.5 flex items-center justify-between text-[9px] text-white/55">
                  <span>
                    Line {callState.lineIndex + 1}/{activeCallContact.callLines.length}
                  </span>
                  {activeCallContact.missionId && (
                    <span className="font-semibold text-emerald-300">Mission Linked</span>
                  )}
                </div>
              </div>
            )}

            <div className="flex w-full items-center justify-center gap-2.5">
              {callState.status === 'incoming' ? (
                <>
                  <button
                    type="button"
                    onClick={() => manager.rejectCall()}
                    className="cursor-pointer flex flex-1 items-center justify-center gap-1 rounded-lg bg-red-600 py-2 text-xs font-bold text-white hover:bg-red-500"
                  >
                    <PhoneOff className="h-3.5 w-3.5" />
                    <span>Reject</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      manager.answerCall();
                      onPlayTone('ring');
                    }}
                    className="cursor-pointer flex flex-1 items-center justify-center gap-1 rounded-lg bg-emerald-600 py-2 text-xs font-bold text-white hover:bg-emerald-500"
                  >
                    <PhoneIncoming className="h-3.5 w-3.5" />
                    <span>Answer</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => manager.advanceCallLine()}
                    className={`cursor-pointer flex-1 rounded-lg py-2 text-xs font-bold ${theme.button}`}
                  >
                    {callState.lineIndex + 1 < activeCallContact.callLines.length
                      ? 'Next Line'
                      : 'Finish'}
                  </button>
                  <button
                    type="button"
                    onClick={() => manager.endCall()}
                    className="cursor-pointer flex items-center justify-center gap-1 rounded-lg bg-red-600 px-3 py-2 text-xs font-bold text-white hover:bg-red-500"
                  >
                    <PhoneOff className="h-3.5 w-3.5" />
                    <span>End</span>
                  </button>
                </>
              )}
            </div>
          </div>
        ) : activeApp === 'home' ? (
          /* --- HOME SCREEN --- */
          <div className="flex h-full flex-col justify-between gap-2">
            {/* Compact Hero Widget */}
            <div className={`rounded-xl border ${theme.ring} bg-[#121c27] px-3 py-2`}>
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-white/60">
                    Location
                  </div>
                  <div className="text-xs font-bold text-white">{hud.districtName}</div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-white/60">
                    Coins
                  </div>
                  <div className="tabular-nums text-xs font-extrabold text-amber-300">
                    {hud.economy.coins.toLocaleString()}
                  </div>
                </div>
              </div>
              {hud.phoneDestination && (
                <div className="mt-1.5 flex items-center justify-between border-t border-white/10 pt-1 text-[10px] text-sky-200">
                  <span className="flex items-center gap-1 truncate">
                    <Navigation className="h-3 w-3 shrink-0" />
                    {hud.phoneDestination.label}
                  </span>
                  <span className="tabular-nums font-bold">{hud.phoneDestination.distance}m</span>
                </div>
              )}
            </div>

            {/* 2x4 Original App Icon Grid */}
            <div className="grid grid-cols-4 gap-x-1.5 gap-y-2.5 py-1">
              {[
                { id: 'calls' as PhoneAppId, label: 'Calls', icon: Phone, bg: 'bg-emerald-600' },
                {
                  id: 'messages' as PhoneAppId,
                  label: 'Messages',
                  icon: MessageSquare,
                  bg: 'bg-sky-600',
                  badge: unreadCount,
                },
                { id: 'map' as PhoneAppId, label: 'Map', icon: MapPin, bg: 'bg-cyan-600' },
                {
                  id: 'delivery' as PhoneAppId,
                  label: 'Delivery',
                  icon: Car,
                  bg: 'bg-amber-600',
                  badge: deliveryCooldown > 0 ? deliveryCooldown : 0,
                },
                { id: 'camera' as PhoneAppId, label: 'Camera', icon: Camera, bg: 'bg-rose-600' },
                {
                  id: 'missions' as PhoneAppId,
                  label: 'Missions',
                  icon: Flag,
                  bg: 'bg-orange-600',
                },
                {
                  id: 'camera' as PhoneAppId,
                  label: 'Gallery',
                  icon: ImageIcon,
                  bg: 'bg-violet-600',
                  openGallery: true,
                },
                { id: 'settings' as PhoneAppId, label: 'Settings', icon: Settings, bg: 'bg-slate-600' },
              ].map((app) => {
                const Icon = app.icon;
                return (
                  <button
                    key={app.label}
                    type="button"
                    onClick={() => {
                      if (app.openGallery) {
                        setShowGalleryInCamera(true);
                        onChangeApp('camera');
                      } else {
                        setShowGalleryInCamera(false);
                        onChangeApp(app.id);
                      }
                    }}
                    className="cursor-pointer group relative flex flex-col items-center gap-1"
                  >
                    <div
                      className={`relative flex h-11 w-11 items-center justify-center rounded-xl ${app.bg} shadow-md transition-transform group-active:scale-95`}
                    >
                      <Icon className="h-5 w-5 text-white" />
                      {app.badge && app.badge > 0 ? (
                        <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white shadow">
                          {app.badge}
                        </span>
                      ) : null}
                    </div>
                    <span className="text-[10px] font-medium text-white/90">{app.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Part 14 Quick Shortcut: Character Customization Wardrobe */}
            <button
              type="button"
              onClick={onOpenCustomization}
              className="cursor-pointer flex w-full items-center justify-between rounded-lg border border-pink-300/40 bg-gradient-to-r from-pink-600/35 to-amber-500/25 px-2.5 py-2 text-left transition-colors hover:from-pink-600/50 hover:to-amber-500/35 active:scale-[0.98]"
            >
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-pink-500 text-white shadow">
                  <Shirt className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-[11px] font-bold text-white">Sheru Wardrobe</div>
                  <div className="text-[9px] text-pink-100/80">Outfits, hoodies, shades &amp; chains</div>
                </div>
              </div>
              <span className="rounded bg-white/15 px-1.5 py-0.5 text-[9px] font-bold text-amber-200">
                OPEN
              </span>
            </button>

            {/* Part 15 Needs Status & Quick Food Bag */}
            <div className="rounded-lg border border-amber-300/25 bg-[#111923] px-2.5 py-1.5">
              <div className="flex items-center justify-between gap-2 text-[9px]">
                <div className="flex flex-1 items-center gap-1">
                  <Flame className={`h-3 w-3 shrink-0 ${hud.lowHunger ? 'text-orange-400' : 'text-amber-300'}`} />
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/15">
                    <div
                      className={`h-full transition-all ${hud.lowHunger ? 'bg-orange-400' : 'bg-amber-400'}`}
                      style={{ width: `${hud.hunger}%` }}
                    />
                  </div>
                  <span className="tabular-nums font-bold text-amber-100">{hud.hunger}%</span>
                </div>
                <div className="flex flex-1 items-center gap-1">
                  <Zap className={`h-3 w-3 shrink-0 ${hud.exhausted ? 'text-red-400' : 'text-emerald-300'}`} />
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/15">
                    <div
                      className={`h-full transition-all ${hud.exhausted ? 'bg-red-400' : 'bg-emerald-400'}`}
                      style={{ width: `${hud.energy}%` }}
                    />
                  </div>
                  <span className="tabular-nums font-bold text-emerald-100">{hud.energy}%</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowFoodBag((v) => !v)}
                  className="cursor-pointer flex shrink-0 items-center gap-0.5 rounded bg-amber-500/25 px-1.5 py-0.5 font-bold text-amber-200 hover:bg-amber-500/40"
                >
                  <Utensils className="h-2.5 w-2.5" />
                  <span>{totalFoodCount}</span>
                </button>
              </div>
              {hud.lowHunger && (
                <div className="mt-1 text-[8px] font-semibold text-orange-300">
                  Hungry — eat a snack or visit Royal Café / Spice Restaurant
                </div>
              )}
              {foodFeedback && (
                <div className="mt-1 text-[8px] font-semibold text-emerald-300">
                  {foodFeedback}
                </div>
              )}
              {showFoodBag && (
                <div className="mt-1.5 flex max-h-28 flex-col gap-1 overflow-y-auto border-t border-white/10 pt-1.5">
                  {ownedFood.length === 0 ? (
                    <div className="text-[9px] text-white/55">
                      No food in bag. Visit a café, restaurant, or food shop!
                    </div>
                  ) : (
                    ownedFood.map(({ food, qty }) => (
                      <div
                        key={food.id}
                        className="flex items-center justify-between gap-1.5 rounded bg-white/5 px-1.5 py-1 text-[9px]"
                      >
                        <div className="min-w-0">
                          <div className="truncate font-bold text-white">
                            {food.shortLabel} <span className="text-emerald-300">x{qty}</span>
                          </div>
                          <div className="text-[8px] text-white/60">
                            +{food.hungerRestore}H · +{food.energyRestore}E
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const res = onEatFood(food.id);
                            setFoodFeedback(res.message);
                            window.setTimeout(() => setFoodFeedback(null), 2200);
                          }}
                          className="cursor-pointer shrink-0 rounded bg-emerald-600 px-2 py-0.5 font-bold text-white hover:bg-emerald-500 active:scale-95"
                        >
                          Eat
                        </button>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Active Mission Quick Peek */}
            <div className="rounded-lg border border-white/12 bg-black/35 px-2.5 py-1.5 text-[10px]">
              <div className="font-bold text-amber-200">
                {hud.mission.phase === 'active'
                  ? `Active: ${hud.mission.title}`
                  : `${hud.mission.completedCount}/${hud.mission.totalCount} Missions Complete`}
              </div>
              <div className="truncate text-white/70">
                {hud.mission.phase === 'active'
                  ? hud.mission.objective
                  : 'Open Missions or answer calls to start jobs'}
              </div>
            </div>
          </div>
        ) : activeApp === 'calls' ? (
          /* --- CALLS & CONTACTS APP --- */
          <div className="flex flex-col gap-2">
            <div className="flex flex-col gap-1.5">
              {manager.contacts.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/5 px-2 py-1.5"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <div
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold text-white"
                      style={{ backgroundColor: c.avatarBg }}
                    >
                      {c.avatarText}
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-[11px] font-bold text-white">{c.name}</div>
                      <div className="truncate text-[9px] text-white/60">
                        {c.role} · {c.number}
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedThreadId(c.id);
                        onChangeApp('messages');
                      }}
                      className="cursor-pointer rounded-md border border-white/15 bg-white/8 p-1.5 text-sky-300 hover:bg-white/15"
                      aria-label={`Message ${c.name}`}
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        manager.startOutgoingCall(c.id);
                        onPlayTone('ring');
                      }}
                      className="cursor-pointer rounded-md bg-emerald-600 p-1.5 text-white hover:bg-emerald-500"
                      aria-label={`Call ${c.name}`}
                    >
                      <PhoneCall className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {callHistory.length > 0 && (
              <div className="mt-1 border-t border-white/10 pt-1.5">
                <div className="mb-1 text-[9px] font-bold uppercase tracking-wider text-white/50">
                  Recent Calls
                </div>
                <div className="flex flex-col gap-1">
                  {callHistory.slice(0, 4).map((item, idx) => {
                    const c = manager.getContact(item.contactId);
                    return (
                      <div
                        key={`${item.contactId}_${idx}`}
                        className="flex items-center justify-between text-[10px] text-white/75"
                      >
                        <span>
                          {c?.name ?? 'Unknown'}{' '}
                          <span className="text-[9px] uppercase text-white/45">
                            ({item.direction})
                          </span>
                        </span>
                        <span className="text-[9px] text-white/50">{item.timestamp}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        ) : activeApp === 'messages' ? (
          /* --- MESSAGES APP --- */
          !selectedThreadId || !selectedContact ? (
            <div className="flex flex-col gap-1.5">
              {manager.contacts.map((c) => {
                const msgs = manager.getMessagesForContact(c.id);
                const last = msgs[msgs.length - 1];
                const unread = msgs.filter((m) => !m.read && m.from === 'contact').length;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedThreadId(c.id)}
                    className="cursor-pointer flex w-full items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-2 py-2 text-left hover:bg-white/10"
                  >
                    <div
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
                      style={{ backgroundColor: c.avatarBg }}
                    >
                      {c.avatarText}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between">
                        <span className="truncate text-[11px] font-bold text-white">{c.name}</span>
                        <span className="text-[9px] text-white/45">{last?.timestamp ?? ''}</span>
                      </div>
                      <div className="truncate text-[10px] text-white/65">
                        {last ? last.text : 'No messages yet'}
                      </div>
                    </div>
                    {unread > 0 && (
                      <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-sky-500 px-1 text-[9px] font-bold text-white">
                        {unread}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex h-full flex-col gap-2">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setSavedOnlyFilter((v) => !v)}
                  className={`cursor-pointer flex items-center gap-1 rounded border px-2 py-0.5 text-[9px] font-semibold ${
                    savedOnlyFilter
                      ? theme.activePill
                      : 'border-white/15 bg-white/5 text-white/70'
                  }`}
                >
                  <Bookmark className="h-2.5 w-2.5" />
                  <span>{savedOnlyFilter ? 'Showing Saved' : 'Saved Filter'}</span>
                </button>
                <span className="text-[9px] text-white/50">{selectedMessages.length} msgs</span>
              </div>

              <div className="flex flex-1 flex-col gap-1.5 overflow-y-auto pr-0.5">
                {selectedMessages.map((m) => (
                  <div
                    key={m.id}
                    className={`rounded-lg px-2.5 py-1.5 text-[10px] leading-snug ${
                      m.from === 'player'
                        ? 'ml-6 bg-sky-600/85 text-white'
                        : 'mr-4 border border-white/10 bg-white/10 text-white/95'
                    }`}
                  >
                    <div>{m.text}</div>
                    <div className="mt-1 flex items-center justify-between text-[8px] text-white/60">
                      <span>{m.timestamp}</span>
                      <button
                        type="button"
                        onClick={() => manager.toggleMessageSaved(m.id)}
                        className={`cursor-pointer flex items-center gap-0.5 ${
                          m.saved ? 'font-bold text-amber-300' : 'text-white/45 hover:text-white'
                        }`}
                      >
                        <Bookmark className="h-2.5 w-2.5" />
                        <span>{m.saved ? 'Saved' : 'Save'}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Predefined Reply Buttons */}
              <div className="flex shrink-0 flex-wrap gap-1 border-t border-white/10 pt-1.5">
                {selectedContact.replies.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() =>
                      manager.sendQuickReply(selectedContact.id, r.id, () =>
                        onPlayTone('message'),
                      )
                    }
                    className="cursor-pointer rounded-md border border-sky-300/40 bg-sky-500/20 px-2 py-1 text-[10px] font-semibold text-sky-100 hover:bg-sky-500/35"
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>
          )
        ) : activeApp === 'map' ? (
          /* --- MAP & NAVIGATION APP --- */
          <div className="flex flex-col gap-2">
            <div className="relative overflow-hidden rounded-lg border border-white/20">
              <canvas
                ref={mapCanvasRef}
                width={236}
                height={158}
                onClick={handleTapMapCanvas}
                className="block h-auto w-full cursor-crosshair"
              />
              <span className="pointer-events-none absolute top-1 left-1.5 rounded bg-black/65 px-1.5 py-0.5 text-[8px] font-bold text-sky-200">
                Tap map or list to set GPS
              </span>
            </div>

            {hud.phoneDestination && (
              <div className="flex items-center justify-between rounded-md border border-sky-300/50 bg-sky-500/20 px-2 py-1 text-[10px]">
                <span className="truncate font-semibold text-sky-100">
                  Route: {hud.phoneDestination.label} ({hud.phoneDestination.distance}m)
                </span>
                <button
                  type="button"
                  onClick={() => onSetDestination(null)}
                  className="cursor-pointer ml-2 rounded bg-white/15 px-1.5 py-0.5 text-[9px] font-bold text-white hover:bg-white/25"
                >
                  Clear
                </button>
              </div>
            )}

            <div className="grid grid-cols-4 gap-1">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'house', label: 'Homes' },
                  { id: 'shop', label: 'Services' },
                  { id: 'mission', label: 'Jobs' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMapFilter(tab.id)}
                  className={`cursor-pointer rounded border py-1 text-[9px] font-bold ${
                    mapFilter === tab.id
                      ? theme.activePill
                      : 'border-white/15 bg-white/5 text-white/75'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-col gap-1">
              {filteredDestinations.map((d) => {
                const dist = Math.round(Math.hypot(d.x - hud.playerX, d.z - hud.playerZ));
                const active = hud.phoneDestination?.id === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => onSetDestination(d)}
                    className={`cursor-pointer flex items-center justify-between rounded-md border px-2 py-1 text-left ${
                      active
                        ? 'border-sky-300 bg-sky-500/25'
                        : 'border-white/10 bg-white/5 hover:bg-white/12'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: d.color }}
                      />
                      <div className="min-w-0">
                        <div className="truncate text-[10px] font-bold text-white">{d.label}</div>
                        <div className="truncate text-[8px] text-white/55">{d.subtitle}</div>
                      </div>
                    </div>
                    <span className="ml-2 shrink-0 tabular-nums text-[9px] font-semibold text-sky-200">
                      {dist}m
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : activeApp === 'delivery' ? (
          /* --- VEHICLE DELIVERY APP --- */
          <div className="flex flex-col gap-2">
            <div className="rounded-lg border border-white/12 bg-white/5 px-2.5 py-2 text-[10px]">
              <div className="font-bold text-white">Vikram Express Delivery</div>
              <div className="text-white/70">
                {deliveryCooldown > 0
                  ? `Next delivery ready in ${deliveryCooldown}s`
                  : hud.interior.isInside
                    ? 'Will park your ride outside at Bhai Garage'
                    : 'Delivers safely to a nearby road curb'}
              </div>
              {deliveryStatus && (
                <div className="mt-1 font-semibold text-emerald-300">{deliveryStatus}</div>
              )}
            </div>

            {/* Part 13 Roadside Assistance: Fuel & Mechanic Help */}
            <div className="rounded-lg border border-amber-300/30 bg-amber-500/10 p-2 space-y-1.5">
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-bold text-amber-200">Roadside Assistance</span>
                <span className="tabular-nums text-[9px] text-amber-100/80">
                  {hud.economy.coins}c
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const res = onRequestFuel();
                    manager.setDeliveryStatus(res.message);
                    if (res.ok) {
                      manager.addMessage('contact_vikram', 'contact', res.message, false, false);
                    }
                  }}
                  className="cursor-pointer flex items-center justify-center gap-1 rounded-md border border-red-300/45 bg-red-600/80 px-1.5 py-1.5 text-[9px] font-bold text-white hover:bg-red-500 active:scale-95"
                >
                  <Fuel className="h-3 w-3 shrink-0" />
                  <span>Fuel Help</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const res = onRequestRepair();
                    manager.setDeliveryStatus(res.message);
                    if (res.ok) {
                      manager.addMessage('contact_vikram', 'contact', res.message, false, false);
                    }
                  }}
                  className="cursor-pointer flex items-center justify-center gap-1 rounded-md border border-cyan-300/45 bg-cyan-600/80 px-1.5 py-1.5 text-[9px] font-bold text-white hover:bg-cyan-500 active:scale-95"
                >
                  <Wrench className="h-3 w-3 shrink-0" />
                  <span>Mechanic</span>
                </button>
              </div>
              <p className="text-[8px] leading-tight text-white/65">
                Fuel canister: 25c (free reserve at 0%). Tow/repair: repair + 25c (free patch at 0% HP).
              </p>
            </div>

            {ownedVehicles.map((v) => {
              const hp = hud.economy.vehicleHealth[v.id] ?? 100;
              const fuelPct = hud.economy.vehicleFuel[v.id] ?? 100;
              return (
                <div
                  key={v.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-white/12 bg-white/5 px-2 py-1.5"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-6 w-6 shrink-0 rounded border border-white/30"
                      style={{ backgroundColor: v.swatchHex }}
                    />
                    <div className="min-w-0">
                      <div className="truncate text-[10px] font-bold text-white">{v.name}</div>
                      <div className="text-[9px] text-white/65">
                        {v.kind.toUpperCase()} · {hp}% HP ·{' '}
                        <span className={fuelPct <= 20 ? 'text-red-300 font-bold' : 'text-sky-200'}>
                          {fuelPct}% Fuel
                        </span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={deliveryCooldown > 0}
                    onClick={() => {
                      const res = onDeliverVehicle(v.id);
                      if (res.ok) {
                        manager.setDeliveryStatus(res.message);
                        manager.startDeliveryCooldown();
                        manager.addMessage('contact_vikram', 'contact', res.message, false, false);
                      } else {
                        manager.setDeliveryStatus(res.message);
                      }
                    }}
                    className={`cursor-pointer shrink-0 rounded-md px-2 py-1 text-[10px] font-bold disabled:cursor-not-allowed disabled:opacity-45 ${theme.button}`}
                  >
                    {deliveryCooldown > 0 ? `${deliveryCooldown}s` : 'Deliver'}
                  </button>
                </div>
              );
            })}
          </div>
        ) : activeApp === 'camera' && showGalleryInCamera ? (
          /* --- LOCAL PHOTO GALLERY --- */
          <div className="flex flex-col gap-2">
            {previewPhotoId ? (
              (() => {
                const p = photos.find((x) => x.id === previewPhotoId);
                if (!p) return null;
                return (
                  <div className="flex flex-col gap-2">
                    <img
                      src={p.dataUrl}
                      alt={p.caption}
                      className="w-full rounded-lg border border-white/20 object-cover"
                    />
                    <div className="flex items-center justify-between text-[10px]">
                      <div>
                        <div className="font-bold text-white">{p.caption}</div>
                        <div className="text-white/55">{p.timestamp}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          manager.deletePhoto(p.id);
                          setPreviewPhotoId(null);
                        }}
                        className="cursor-pointer flex items-center gap-1 rounded bg-red-600/85 px-2 py-1 text-[10px] font-bold text-white hover:bg-red-500"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                );
              })()
            ) : photos.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 py-8 text-center text-[11px] text-white/60">
                <ImageIcon className="h-7 w-7 opacity-50" />
                <div>No snapshots yet.</div>
                <button
                  type="button"
                  onClick={() => setShowGalleryInCamera(false)}
                  className={`cursor-pointer rounded-md px-3 py-1.5 text-[10px] font-bold ${theme.button}`}
                >
                  Open Camera
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-1.5">
                {photos.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPreviewPhotoId(p.id)}
                    className="cursor-pointer overflow-hidden rounded-lg border border-white/20 bg-black text-left"
                  >
                    <img src={p.dataUrl} alt={p.caption} className="h-20 w-full object-cover" />
                    <div className="truncate px-1.5 py-0.5 text-[8px] font-semibold text-white/80">
                      {p.caption}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : activeApp === 'missions' ? (
          /* --- MISSIONS & NOTIFICATIONS APP --- */
          <div className="flex flex-col gap-1.5">
            {hud.mission.phase === 'active' && (
              <div className="rounded-lg border border-amber-300/50 bg-amber-500/15 px-2.5 py-1.5 text-[10px]">
                <div className="font-bold text-amber-200">Active: {hud.mission.title}</div>
                <div className="text-white/85">{hud.mission.objective}</div>
                <div className="mt-0.5 font-semibold text-amber-100">
                  Progress: {hud.mission.progressLabel}
                </div>
              </div>
            )}

            {hud.mission.missionList.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/5 px-2 py-1.5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1 text-[10px] font-bold text-white">
                    {m.status === 'completed' ? (
                      <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-400" />
                    ) : m.status === 'locked' ? (
                      <Lock className="h-3 w-3 shrink-0 text-white/40" />
                    ) : (
                      <Flag className="h-3 w-3 shrink-0 text-amber-300" />
                    )}
                    <span className="truncate">{m.title}</span>
                  </div>
                  <div className="truncate text-[9px] text-white/60">
                    +{m.rewardCoins} coins · {m.subtitle}
                  </div>
                </div>
                {m.status !== 'locked' && hud.mission.phase === 'idle' && (
                  <button
                    type="button"
                    onClick={() => onAcceptMission(m.id)}
                    className={`cursor-pointer shrink-0 rounded-md px-2 py-1 text-[9px] font-bold ${theme.button}`}
                  >
                    Accept
                  </button>
                )}
              </div>
            ))}
          </div>
        ) : (
          /* --- SETTINGS APP --- */
          <div className="flex flex-col gap-2.5 text-[11px]">
            <div className="rounded-lg border border-white/12 bg-white/5 p-2.5">
              <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-white/60">
                Accent Theme
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['amber', 'cyan', 'emerald'] as PhoneThemeId[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => manager.setTheme(t)}
                    className={`cursor-pointer rounded border py-1 text-[10px] font-bold capitalize ${
                      settings.theme === t
                        ? THEME_ACCENTS[t].activePill
                        : 'border-white/15 bg-white/5 text-white/75'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => manager.setSilentMode(!settings.silentMode)}
              className="cursor-pointer flex items-center justify-between rounded-lg border border-white/12 bg-white/5 px-2.5 py-2 hover:bg-white/10"
            >
              <span>Silent / No Incoming Calls</span>
              <span className={`font-bold ${settings.silentMode ? 'text-amber-300' : 'text-emerald-300'}`}>
                {settings.silentMode ? 'ON' : 'OFF'}
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              className="cursor-pointer flex items-center justify-between rounded-lg border border-white/12 bg-white/5 px-2.5 py-2 hover:bg-white/10"
            >
              <span className="flex items-center gap-1.5">
                {muted ? <VolumeX className="h-3.5 w-3.5 text-red-300" /> : <Volume2 className="h-3.5 w-3.5 text-emerald-300" />}
                Phone & Game Audio
              </span>
              <span className="font-bold text-white/85">{muted ? 'Muted' : 'On'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                manager.resetPhoneData();
                setSelectedThreadId(null);
                setPreviewPhotoId(null);
              }}
              className="cursor-pointer flex items-center justify-center gap-1.5 rounded-lg border border-red-400/40 bg-red-500/15 px-2.5 py-2 text-[10px] font-bold text-red-200 hover:bg-red-500/25"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Messages & Gallery</span>
            </button>
          </div>
        )}
      </div>

      {/* Bottom Home Pill Navigation Bar */}
      <div className="flex shrink-0 items-center justify-center border-t border-white/10 bg-[#060a0f] py-1.5">
        <button
          type="button"
          onClick={() => {
            setShowGalleryInCamera(false);
            setPreviewPhotoId(null);
            onChangeApp('home');
          }}
          aria-label="Smartphone home"
          className="cursor-pointer h-1.5 w-20 rounded-full bg-white/40 transition-colors hover:bg-white/75"
        />
      </div>
    </div>
  );
}
