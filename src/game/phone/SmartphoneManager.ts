import { PHONE_CONTACTS, type PhoneContact, type PhoneThemeId } from './phoneCatalog';

export interface PhoneMessage {
  id: string;
  contactId: string;
  from: 'contact' | 'player';
  text: string;
  timestamp: string;
  read: boolean;
  saved: boolean;
}

export interface PhonePhoto {
  id: string;
  dataUrl: string;
  caption: string;
  timestamp: string;
}

export type PhoneCallStatus = 'idle' | 'incoming' | 'outgoing' | 'active';

export interface PhoneCallState {
  status: PhoneCallStatus;
  contactId: string | null;
  lineIndex: number;
  elapsedSec: number;
  reason?: string;
}

export interface PhoneSettings {
  silentMode: boolean;
  theme: PhoneThemeId;
}

export interface PhonePersistedState {
  messages: PhoneMessage[];
  photos: PhonePhoto[];
  savedContactIds: string[];
  settings: PhoneSettings;
  battery: number;
  lastCallHistory: Array<{ contactId: string; direction: 'in' | 'out' | 'missed'; timestamp: string }>;
}

const STORAGE_KEY = 'sheru_bhai_smartphone_v1';
const MAX_MESSAGES = 60;
const MAX_PHOTOS = 8;
const MAX_CALL_LOG = 15;
export const VEHICLE_DELIVERY_COOLDOWN_SEC = 12;

function nowLabel(): string {
  const d = new Date();
  const hh = d.getHours();
  const mm = d.getMinutes().toString().padStart(2, '0');
  const ampm = hh >= 12 ? 'PM' : 'AM';
  const h12 = hh % 12 || 12;
  return `${h12}:${mm} ${ampm}`;
}

function createInitialMessages(): PhoneMessage[] {
  return [
    {
      id: 'msg_seed_ramesh',
      contactId: 'contact_ramesh',
      from: 'contact',
      text: PHONE_CONTACTS[0].greetingLine,
      timestamp: '10:30 AM',
      read: false,
      saved: true,
    },
    {
      id: 'msg_seed_vikram',
      contactId: 'contact_vikram',
      from: 'contact',
      text: PHONE_CONTACTS[1].greetingLine,
      timestamp: '10:32 AM',
      read: false,
      saved: false,
    },
    {
      id: 'msg_seed_priya',
      contactId: 'contact_priya',
      from: 'contact',
      text: PHONE_CONTACTS[2].greetingLine,
      timestamp: '10:35 AM',
      read: true,
      saved: false,
    },
    {
      id: 'msg_seed_sharma',
      contactId: 'contact_sharma',
      from: 'contact',
      text: PHONE_CONTACTS[3].greetingLine,
      timestamp: '10:38 AM',
      read: true,
      saved: false,
    },
  ];
}

function createDefaultPersistedState(): PhonePersistedState {
  return {
    messages: createInitialMessages(),
    photos: [],
    savedContactIds: PHONE_CONTACTS.map((c) => c.id),
    settings: {
      silentMode: false,
      theme: 'amber',
    },
    battery: 94,
    lastCallHistory: [],
  };
}

/**
 * Reusable in-game SmartphoneManager for NagarPhone OS (Part 12).
 * Handles contacts, scripted calls, message history, saved messages,
 * local photo gallery, delivery cooldown, fictional battery/network,
 * and localStorage persistence. Zero real telephony/camera/device access.
 */
export class SmartphoneManager {
  public readonly carrierName = 'NagarNet 5G';
  public readonly contacts: PhoneContact[] = PHONE_CONTACTS;

  private state: PhonePersistedState;
  private call: PhoneCallState = {
    status: 'idle',
    contactId: null,
    lineIndex: 0,
    elapsedSec: 0,
  };
  private deliveryCooldown = 0;
  private deliveryStatus = '';
  private deliveredOnceIds = new Set<string>();
  private listeners = new Set<() => void>();
  private replyTimers: number[] = [];

  constructor() {
    this.state = this.loadState();
  }

  private loadState(): PhonePersistedState {
    const fallback = createDefaultPersistedState();
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw) as Partial<PhonePersistedState>;
      return {
        messages: Array.isArray(parsed.messages) && parsed.messages.length > 0
          ? parsed.messages.slice(-MAX_MESSAGES)
          : fallback.messages,
        photos: Array.isArray(parsed.photos) ? parsed.photos.slice(-MAX_PHOTOS) : [],
        savedContactIds: Array.isArray(parsed.savedContactIds)
          ? parsed.savedContactIds
          : fallback.savedContactIds,
        settings: {
          silentMode: typeof parsed.settings?.silentMode === 'boolean'
            ? parsed.settings.silentMode
            : false,
          theme:
            parsed.settings?.theme === 'cyan' ||
            parsed.settings?.theme === 'emerald' ||
            parsed.settings?.theme === 'amber'
              ? parsed.settings.theme
              : 'amber',
        },
        battery:
          typeof parsed.battery === 'number'
            ? Math.max(18, Math.min(100, Math.round(parsed.battery)))
            : 94,
        lastCallHistory: Array.isArray(parsed.lastCallHistory)
          ? parsed.lastCallHistory.slice(-MAX_CALL_LOG)
          : [],
      };
    } catch {
      return fallback;
    }
  }

  private persist(): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // If quota fills up due to photos, trim oldest photo and retry once
      if (this.state.photos.length > 1) {
        this.state.photos = this.state.photos.slice(1);
        try {
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
        } catch {
          // Ignore storage quota failures gracefully
        }
      }
    }
  }

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private emit(): void {
    this.listeners.forEach((fn) => fn());
  }

  public getContact(id: string | null): PhoneContact | undefined {
    if (!id) return undefined;
    return this.contacts.find((c) => c.id === id);
  }

  public getMessages(): PhoneMessage[] {
    return this.state.messages;
  }

  public getMessagesForContact(contactId: string): PhoneMessage[] {
    return this.state.messages.filter((m) => m.contactId === contactId);
  }

  public getUnreadCount(): number {
    return this.state.messages.reduce((acc, m) => acc + (!m.read && m.from === 'contact' ? 1 : 0), 0);
  }

  public getPhotos(): PhonePhoto[] {
    return this.state.photos;
  }

  public getCallState(): PhoneCallState {
    return this.call;
  }

  public getCallHistory(): PhonePersistedState['lastCallHistory'] {
    return this.state.lastCallHistory;
  }

  public getSettings(): PhoneSettings {
    return this.state.settings;
  }

  public getBattery(): number {
    return this.state.battery;
  }

  public getDeliveryCooldown(): number {
    return Math.ceil(this.deliveryCooldown);
  }

  public getDeliveryStatus(): string {
    return this.deliveryStatus;
  }

  public setDeliveryStatus(msg: string): void {
    this.deliveryStatus = msg;
    this.emit();
  }

  public startDeliveryCooldown(): void {
    this.deliveryCooldown = VEHICLE_DELIVERY_COOLDOWN_SEC;
    this.drainBattery(1);
    this.emit();
  }

  public tick(dt: number): void {
    let changed = false;
    if (this.deliveryCooldown > 0) {
      const prev = Math.ceil(this.deliveryCooldown);
      this.deliveryCooldown = Math.max(0, this.deliveryCooldown - dt);
      if (Math.ceil(this.deliveryCooldown) !== prev) {
        changed = true;
      }
    }
    if (this.call.status === 'active') {
      const prevSec = Math.floor(this.call.elapsedSec);
      this.call = { ...this.call, elapsedSec: this.call.elapsedSec + dt };
      if (Math.floor(this.call.elapsedSec) !== prevSec) {
        changed = true;
      }
    }
    if (changed) this.emit();
  }

  private drainBattery(amount: number): void {
    this.state.battery = Math.max(18, this.state.battery - amount);
    this.persist();
  }

  // --- Calls ---
  public startOutgoingCall(contactId: string): boolean {
    const contact = this.getContact(contactId);
    if (!contact) return false;
    this.call = {
      status: 'active',
      contactId,
      lineIndex: 0,
      elapsedSec: 0,
      reason: 'Connected',
    };
    this.recordCall(contactId, 'out');
    this.drainBattery(1);
    this.emit();
    return true;
  }

  public triggerIncomingCall(contactId: string, reason = 'Incoming mission call'): boolean {
    if (this.state.settings.silentMode || this.call.status !== 'idle') return false;
    const contact = this.getContact(contactId);
    if (!contact) return false;
    this.call = {
      status: 'incoming',
      contactId,
      lineIndex: 0,
      elapsedSec: 0,
      reason,
    };
    this.emit();
    return true;
  }

  public answerCall(): void {
    const contactId = this.call.contactId;
    if (this.call.status !== 'incoming' || !contactId) return;
    this.call = {
      ...this.call,
      status: 'active',
      elapsedSec: 0,
      lineIndex: 0,
    };
    this.recordCall(contactId, 'in');
    this.drainBattery(1);
    this.emit();
  }

  public rejectCall(): void {
    if (this.call.status !== 'incoming') return;
    if (this.call.contactId) {
      this.recordCall(this.call.contactId, 'missed');
    }
    this.call = { status: 'idle', contactId: null, lineIndex: 0, elapsedSec: 0 };
    this.emit();
  }

  public endCall(): void {
    if (this.call.status === 'idle') return;
    this.call = { status: 'idle', contactId: null, lineIndex: 0, elapsedSec: 0 };
    this.emit();
  }

  public advanceCallLine(): void {
    if (this.call.status !== 'active' || !this.call.contactId) return;
    const contact = this.getContact(this.call.contactId);
    if (!contact) {
      this.endCall();
      return;
    }
    if (this.call.lineIndex + 1 >= contact.callLines.length) {
      this.endCall();
    } else {
      this.call = { ...this.call, lineIndex: this.call.lineIndex + 1 };
      this.emit();
    }
  }

  private recordCall(contactId: string, direction: 'in' | 'out' | 'missed'): void {
    this.state.lastCallHistory = [
      { contactId, direction, timestamp: nowLabel() },
      ...this.state.lastCallHistory,
    ].slice(0, MAX_CALL_LOG);
    this.persist();
  }

  // --- Messages ---
  public addMessage(
    contactId: string,
    from: 'contact' | 'player',
    text: string,
    read = from === 'player',
    saved = false,
  ): void {
    const msg: PhoneMessage = {
      id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      contactId,
      from,
      text,
      timestamp: nowLabel(),
      read,
      saved,
    };
    this.state.messages = [...this.state.messages, msg].slice(-MAX_MESSAGES);
    this.persist();
    this.emit();
  }

  public addMissionNotificationOnce(key: string, contactId: string, text: string): void {
    if (this.deliveredOnceIds.has(key)) return;
    this.deliveredOnceIds.add(key);
    this.addMessage(contactId, 'contact', text, false, true);
  }

  public markThreadRead(contactId: string): void {
    let changed = false;
    this.state.messages = this.state.messages.map((m) => {
      if (m.contactId === contactId && !m.read) {
        changed = true;
        return { ...m, read: true };
      }
      return m;
    });
    if (changed) {
      this.persist();
      this.emit();
    }
  }

  public toggleMessageSaved(messageId: string): void {
    this.state.messages = this.state.messages.map((m) =>
      m.id === messageId ? { ...m, saved: !m.saved } : m,
    );
    this.persist();
    this.emit();
  }

  public sendQuickReply(contactId: string, replyId: string, onPing?: () => void): void {
    const contact = this.getContact(contactId);
    const reply = contact?.replies.find((r) => r.id === replyId);
    if (!contact || !reply) return;

    this.addMessage(contactId, 'player', reply.label, true, false);
    this.drainBattery(1);

    const timer = window.setTimeout(() => {
      this.addMessage(contactId, 'contact', reply.response, false, Boolean(reply.triggerMissionId));
      onPing?.();
    }, 650);
    this.replyTimers.push(timer);
  }

  // --- Camera / Local Photo Gallery ---
  public savePhoto(dataUrl: string, caption: string): PhonePhoto {
    const photo: PhonePhoto = {
      id: `pic_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      dataUrl,
      caption,
      timestamp: nowLabel(),
    };
    this.state.photos = [photo, ...this.state.photos].slice(0, MAX_PHOTOS);
    this.drainBattery(1);
    this.persist();
    this.emit();
    return photo;
  }

  public deletePhoto(photoId: string): void {
    this.state.photos = this.state.photos.filter((p) => p.id !== photoId);
    this.persist();
    this.emit();
  }

  // --- Settings ---
  public setSilentMode(silent: boolean): void {
    this.state.settings = { ...this.state.settings, silentMode: silent };
    this.persist();
    this.emit();
  }

  public setTheme(theme: PhoneThemeId): void {
    this.state.settings = { ...this.state.settings, theme };
    this.persist();
    this.emit();
  }

  public resetPhoneData(): void {
    this.replyTimers.forEach((t) => window.clearTimeout(t));
    this.replyTimers = [];
    this.state = createDefaultPersistedState();
    this.call = { status: 'idle', contactId: null, lineIndex: 0, elapsedSec: 0 };
    this.deliveryCooldown = 0;
    this.deliveryStatus = '';
    this.persist();
    this.emit();
  }

  public dispose(): void {
    this.replyTimers.forEach((t) => window.clearTimeout(t));
    this.replyTimers = [];
    this.listeners.clear();
  }
}
