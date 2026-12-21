import AsyncStorage from '@react-native-async-storage/async-storage';

export interface GymSettings {
  websiteUrl: string;
  latitude: number | null;
  longitude: number | null;
  /** Exact arrival confirmation threshold in meters (default 10m). */
  radiusMeters: number;
  /** Morning GPS check-in start minute since midnight (default 06:00 = 360). */
  morningStartMinutes: number;
  /** Morning GPS check-in end minute since midnight (default 10:00 = 600). */
  morningEndMinutes: number;
  enabled: boolean;
  /** Pop "Shall I start today's workout timer?" notification instead of silent auto-start. */
  askBeforeStarting: boolean;
  /** Automatically finish an active/paused workout timer when leaving the gym. */
  autoFinishOnExit: boolean;
  /** Cloud sync timestamp (ms) so AI/chat updates override older local settings safely. */
  updatedAt?: number;
}

export const DEFAULT_SETTINGS: GymSettings = {
  websiteUrl: process.env.EXPO_PUBLIC_WORKSPACE_URL?.trim() || 'https://gym-planer.vercel.app',
  latitude: null,
  longitude: null,
  radiusMeters: 10,
  morningStartMinutes: 6 * 60, // 06:00
  morningEndMinutes: 10 * 60, // 10:00
  enabled: false,
  askBeforeStarting: true,
  autoFinishOnExit: true,
};

export interface FirebaseSession {
  uid: string;
  email: string;
  refreshToken: string;
  updatedAt: number;
}

export interface PendingGymCheckIn {
  dateKey: string;
  startTime: string;
  arrivedAt: number;
  syncedToFirestore: boolean;
  action?: 'prompt' | 'start' | 'finish';
  awaitingConfirmation?: boolean;
  distanceMeters?: number;
  endTime?: string;
  finalElapsedSeconds?: number;
}

export interface ActiveWorkoutState {
  dateKey: string;
  startTime: string;
  timerRunning: boolean;
  timerStartedAt: number | null;
  timerElapsedSeconds: number;
}

const SETTINGS_STORAGE_KEY = 'gym_mobile_settings_v1';
const LAST_NOTIFIED_DATE_KEY = 'gym_mobile_last_notified_date_v1';
const FIREBASE_SESSION_KEY = 'gym_mobile_firebase_session_v1';
const PENDING_CHECKIN_KEY = 'gym_mobile_pending_checkin_v1';
const ACTIVE_WORKOUT_KEY = 'gym_mobile_active_workout_v1';
const APPROACH_WATCH_STARTED_KEY = 'gym_mobile_approach_started_v1';

/** Returns local calendar date as YYYY-MM-DD. */
export function getTodayDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Formats minutes since midnight into HH:MM (24-hour). */
export function formatMinutesToHHMM(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMinutes)));
  const hours = String(Math.floor(clamped / 60)).padStart(2, '0');
  const mins = String(clamped % 60).padStart(2, '0');
  return `${hours}:${mins}`;
}

/** Parses HH:MM (24-hour) into minutes since midnight, or null if invalid. */
export function parseHHMMToMinutes(value: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const mins = Number(match[2]);
  if (hours < 0 || hours > 23 || mins < 0 || mins > 59) return null;
  return hours * 60 + mins;
}

/** Checks whether a Date falls inside the configured morning window. */
export function isWithinMorningWindow(
  date: Date,
  startMinutes: number,
  endMinutes: number
): boolean {
  const currentMinutes = date.getHours() * 60 + date.getMinutes();
  if (startMinutes <= endMinutes) {
    return currentMinutes >= startMinutes && currentMinutes < endMinutes;
  }
  return currentMinutes >= startMinutes || currentMinutes < endMinutes;
}

/** Computes Haversine surface distance in meters between two GPS coordinates. */
export function calculateDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export async function loadSettings(): Promise<GymSettings> {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<GymSettings>;

    // Migrate first-time unconfigured v1 defaults (100m / 05:00-11:00) to 10m / 06:00-10:00
    const isUnsetLegacyDefault =
      parsed.latitude == null &&
      parsed.longitude == null &&
      parsed.radiusMeters === 100 &&
      parsed.morningStartMinutes === 5 * 60 &&
      parsed.morningEndMinutes === 11 * 60;

    if (isUnsetLegacyDefault) {
      return {
        ...DEFAULT_SETTINGS,
        websiteUrl: parsed.websiteUrl || DEFAULT_SETTINGS.websiteUrl,
      };
    }

    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      askBeforeStarting: parsed.askBeforeStarting ?? true,
      autoFinishOnExit: parsed.autoFinishOnExit ?? true,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: GymSettings): Promise<void> {
  await AsyncStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
}

export async function getLastNotifiedDate(): Promise<string | null> {
  return AsyncStorage.getItem(LAST_NOTIFIED_DATE_KEY);
}

export async function setLastNotifiedDate(dateKey: string): Promise<void> {
  await AsyncStorage.setItem(LAST_NOTIFIED_DATE_KEY, dateKey);
}

export async function clearLastNotifiedDate(): Promise<void> {
  await AsyncStorage.removeItem(LAST_NOTIFIED_DATE_KEY);
}

export async function loadFirebaseSession(): Promise<FirebaseSession | null> {
  try {
    const raw = await AsyncStorage.getItem(FIREBASE_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<FirebaseSession>;
    if (!parsed.uid || !parsed.refreshToken) return null;
    return {
      uid: parsed.uid,
      email: parsed.email || '',
      refreshToken: parsed.refreshToken,
      updatedAt: parsed.updatedAt || Date.now(),
    };
  } catch {
    return null;
  }
}

export async function saveFirebaseSession(
  session: FirebaseSession
): Promise<void> {
  await AsyncStorage.setItem(FIREBASE_SESSION_KEY, JSON.stringify(session));
}

export async function clearFirebaseSession(): Promise<void> {
  await AsyncStorage.removeItem(FIREBASE_SESSION_KEY);
}

export async function loadPendingCheckIn(): Promise<PendingGymCheckIn | null> {
  try {
    const raw = await AsyncStorage.getItem(PENDING_CHECKIN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingGymCheckIn>;
    if (!parsed.dateKey || !parsed.startTime || !parsed.arrivedAt) return null;
    return {
      dateKey: parsed.dateKey,
      startTime: parsed.startTime,
      arrivedAt: parsed.arrivedAt,
      syncedToFirestore: Boolean(parsed.syncedToFirestore),
      action: parsed.action || 'prompt',
      awaitingConfirmation: parsed.awaitingConfirmation,
      distanceMeters: parsed.distanceMeters,
      endTime: parsed.endTime,
      finalElapsedSeconds: parsed.finalElapsedSeconds,
    };
  } catch {
    return null;
  }
}

export async function savePendingCheckIn(
  checkIn: PendingGymCheckIn
): Promise<void> {
  await AsyncStorage.setItem(PENDING_CHECKIN_KEY, JSON.stringify(checkIn));
}

export async function clearPendingCheckIn(): Promise<void> {
  await AsyncStorage.removeItem(PENDING_CHECKIN_KEY);
}

export async function loadActiveWorkoutState(): Promise<ActiveWorkoutState | null> {
  try {
    const raw = await AsyncStorage.getItem(ACTIVE_WORKOUT_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as ActiveWorkoutState;
  } catch {
    return null;
  }
}

export async function saveActiveWorkoutState(
  state: ActiveWorkoutState
): Promise<void> {
  await AsyncStorage.setItem(ACTIVE_WORKOUT_KEY, JSON.stringify(state));
}

export async function clearActiveWorkoutState(): Promise<void> {
  await AsyncStorage.removeItem(ACTIVE_WORKOUT_KEY);
}

export async function getApproachWatchStartedAt(): Promise<number | null> {
  const raw = await AsyncStorage.getItem(APPROACH_WATCH_STARTED_KEY);
  if (!raw) return null;
  const num = Number(raw);
  return Number.isFinite(num) ? num : null;
}

export async function setApproachWatchStartedAt(ts: number | null): Promise<void> {
  if (ts === null) {
    await AsyncStorage.removeItem(APPROACH_WATCH_STARTED_KEY);
  } else {
    await AsyncStorage.setItem(APPROACH_WATCH_STARTED_KEY, String(ts));
  }
}
