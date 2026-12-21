import type {
  FirebaseSession,
  GymSettings,
} from '../storage/settings';
import { saveFirebaseSession } from '../storage/settings';
import type {
  ExerciseSetEntry,
  StageConfigItem,
  WorkoutPlanDay,
} from '../data/workout-plans';
import {
  FirestoreFields,
  fromFirestoreFields,
  toFirestoreValue,
} from './firestore-mapper';

const defaultFirebaseProjectId = 'gymplaner-e45e0';
const defaultFirebaseWebApiKey = 'AIzaSyDJ281EeeBaZ6JW8vdzyb0bKOPNclHdAZg';

// Expo CLI inlines statically named EXPO_PUBLIC variables into the client bundle.
const customProjectId = process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID?.trim();
const customWebApiKey = process.env.EXPO_PUBLIC_FIREBASE_WEB_API_KEY?.trim();

if (Boolean(customProjectId) !== Boolean(customWebApiKey)) {
  throw new Error('Set both EXPO_PUBLIC_FIREBASE_PROJECT_ID and EXPO_PUBLIC_FIREBASE_WEB_API_KEY.');
}

// Preserve existing release behavior when neither override is configured.
export const FIREBASE_PROJECT_ID = customProjectId || defaultFirebaseProjectId;
export const FIREBASE_WEB_API_KEY = customWebApiKey || defaultFirebaseWebApiKey;

export interface DayMeta {
  status?: 'Completed' | 'Partial' | 'Skipped' | string;
  mood?: number | string;
  energy?: number;
  bw?: string | number;
  start?: string;
  end?: string;
  notes?: string;
  timerRunning?: boolean;
  timerStartedAt?: number | null;
  timerElapsedSeconds?: number;
  autoCheckedIn?: boolean;
  autoFinishedOnExit?: boolean;
  arrivedAt?: number;
  absEnabled?: boolean;
  progressiveEnabled?: boolean;
  fullBodyEnabled?: boolean;
}

export type WorkoutsMap = Record<string, Record<string, ExerciseSetEntry>>;
export type NamesMap = Record<string, string>;
export type MetaMap = Record<string, DayMeta>;

export interface ScheduleData {
  fullTime?: Record<string, number>;
  thisWeek?: Record<string, number>;
}

export interface MoodEnergyConfig {
  mood?: StageConfigItem[];
  energy?: StageConfigItem[];
}

export interface ProfileInfo {
  name: string;
  resume: string;
  customLifeNotes: string;
  targetRoles: string[];
  preferredLocations: string[];
  workTypes: string[];
  experienceLevel: string;
  dailyProteinTarget: number;
  dailyWaterTarget: number;
  dailySleepTarget: number;
}

export const DEFAULT_PROFILE_INFO: ProfileInfo = {
  name: '',
  resume: '',
  customLifeNotes: '',
  targetRoles: ['React Developer', 'WordPress Developer', 'Frontend Developer'],
  preferredLocations: ['Bangalore', 'Chennai', 'Remote'],
  workTypes: ['Remote', 'Hybrid'],
  experienceLevel: 'Fresher',
  dailyProteinTarget: 100,
  dailyWaterTarget: 4,
  dailySleepTarget: 8,
};

export interface UserWorkoutDocument {
  workouts: WorkoutsMap;
  names: NamesMap;
  meta: MetaMap;
  schedule: ScheduleData;
  workoutPlans: Record<string, WorkoutPlanDay> | WorkoutPlanDay[] | null;
  moodEnergyConfig: MoodEnergyConfig | null;
  profileInfo: ProfileInfo;
  activeTheme: string;
  gymSettings?: Partial<GymSettings> | null;
}

interface FirestoreStringValue {
  stringValue: string;
}

interface FirestoreBooleanValue {
  booleanValue: boolean;
}

interface FirestoreIntegerValue {
  integerValue: string;
}

interface FirestoreGenericValue {
  stringValue?: string;
  booleanValue?: boolean;
  integerValue?: string;
  doubleValue?: number;
  nullValue?: null;
  mapValue?: { fields?: FirestoreFieldMap };
  arrayValue?: { values?: FirestoreGenericValue[] };
}

type FirestoreFieldMap = Record<string, FirestoreGenericValue>;

function mapFirebaseAuthError(code?: string): string {
  switch (code) {
    case 'EMAIL_NOT_FOUND':
    case 'INVALID_PASSWORD':
    case 'INVALID_LOGIN_CREDENTIALS':
      return 'Invalid email or password.';
    case 'EMAIL_EXISTS':
      return 'An account with this email already exists.';
    case 'WEAK_PASSWORD : Password should be at least 6 characters':
    case 'WEAK_PASSWORD':
      return 'Password must be at least 6 characters.';
    case 'INVALID_EMAIL':
      return 'Please enter a valid email address.';
    case 'TOO_MANY_ATTEMPTS_TRY_LATER':
      return 'Too many attempts. Please wait a moment and try again.';
    default:
      return code || 'Authentication request failed.';
  }
}

export async function signInWithEmailPassword(
  email: string,
  password: string
): Promise<FirebaseSession> {
  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${FIREBASE_WEB_API_KEY}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: email.trim(),
        password,
        returnSecureToken: true,
      }),
    }
  );

  const data = (await res.json()) as {
    localId?: string;
    email?: string;
    refreshToken?: string;
    error?: { message?: string };
  };

  if (!res.ok || !data.localId || !data.refreshToken) {
    throw new Error(mapFirebaseAuthError(data.error?.message));
  }

  const session: FirebaseSession = {
    uid: data.localId,
    email: data.email || email.trim(),
    refreshToken: data.refreshToken,
    updatedAt: Date.now(),
  };

  await saveFirebaseSession(session);
  return session;
}

export async function signUpWithEmailPassword(
  email: string,
  password: string
): Promise<FirebaseSession> {
  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${FIREBASE_WEB_API_KEY}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: email.trim(),
        password,
        returnSecureToken: true,
      }),
    }
  );

  const data = (await res.json()) as {
    localId?: string;
    email?: string;
    refreshToken?: string;
    error?: { message?: string };
  };

  if (!res.ok || !data.localId || !data.refreshToken) {
    throw new Error(mapFirebaseAuthError(data.error?.message));
  }

  const session: FirebaseSession = {
    uid: data.localId,
    email: data.email || email.trim(),
    refreshToken: data.refreshToken,
    updatedAt: Date.now(),
  };

  await saveFirebaseSession(session);
  return session;
}

export async function sendPasswordResetEmail(email: string): Promise<void> {
  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=${FIREBASE_WEB_API_KEY}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        requestType: 'PASSWORD_RESET',
        email: email.trim(),
      }),
    }
  );

  if (!res.ok) {
    const data = (await res.json()) as { error?: { message?: string } };
    throw new Error(mapFirebaseAuthError(data.error?.message));
  }
}

export async function exchangeRefreshToken(refreshToken: string): Promise<{
  idToken: string;
  refreshToken: string;
  uid: string;
}> {
  const res = await fetch(
    `https://securetoken.googleapis.com/v1/token?key=${FIREBASE_WEB_API_KEY}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(refreshToken)}`,
    }
  );

  const data = (await res.json()) as {
    id_token?: string;
    refresh_token?: string;
    user_id?: string;
    error?: { message?: string };
  };

  if (!res.ok || !data.id_token || !data.user_id) {
    throw new Error(data.error?.message || 'Failed to refresh Firebase session.');
  }

  return {
    idToken: data.id_token,
    refreshToken: data.refresh_token || refreshToken,
    uid: data.user_id,
  };
}

async function getValidSessionTokens(session: FirebaseSession): Promise<{
  idToken: string;
  uid: string;
  nextSession: FirebaseSession;
}> {
  const tokens = await exchangeRefreshToken(session.refreshToken);
  let nextSession = session;
  if (
    tokens.refreshToken !== session.refreshToken ||
    (tokens.uid && tokens.uid !== session.uid)
  ) {
    nextSession = {
      ...session,
      uid: tokens.uid || session.uid,
      refreshToken: tokens.refreshToken,
      updatedAt: Date.now(),
    };
    await saveFirebaseSession(nextSession);
  }
  return {
    idToken: tokens.idToken,
    uid: tokens.uid || session.uid,
    nextSession,
  };
}

function getUserDocUrl(uid: string): string {
  return `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents/users/${encodeURIComponent(uid)}`;
}

/** Fetches the user's cloud document from Firestore REST API. */
export async function fetchUserDocument(
  session: FirebaseSession
): Promise<{ doc: UserWorkoutDocument; session: FirebaseSession }> {
  const { idToken, uid, nextSession } = await getValidSessionTokens(session);
  const res = await fetch(getUserDocUrl(uid), {
    headers: { Authorization: `Bearer ${idToken}` },
  });

  if (res.status === 404) {
    return {
      doc: {
        workouts: {},
        names: {},
        meta: {},
        schedule: { fullTime: {}, thisWeek: {} },
        workoutPlans: null,
        moodEnergyConfig: null,
        profileInfo: DEFAULT_PROFILE_INFO,
        activeTheme: 'pixel-blue',
        gymSettings: null,
      },
      session: nextSession,
    };
  }

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Firestore read failed (${res.status}): ${errText}`);
  }

  const rawDoc = (await res.json()) as { fields?: FirestoreFields };
  const parsed = fromFirestoreFields(rawDoc.fields);
  const rawSched = parsed.schedule as ScheduleData | undefined;
  const rawProfile = parsed.profileInfo as Partial<ProfileInfo> | undefined;

  return {
    doc: {
      workouts: (parsed.workouts as WorkoutsMap) || {},
      names: (parsed.names as NamesMap) || {},
      meta: (parsed.meta as MetaMap) || {},
      schedule:
        rawSched && typeof rawSched === 'object'
          ? {
              fullTime: rawSched.fullTime || {},
              thisWeek: rawSched.thisWeek || {},
            }
          : { fullTime: {}, thisWeek: {} },
      workoutPlans:
        (parsed.workoutPlans as Record<string, WorkoutPlanDay> | WorkoutPlanDay[] | null) ??
        null,
      moodEnergyConfig: (parsed.moodEnergyConfig as MoodEnergyConfig | null) ?? null,
      profileInfo: {
        ...DEFAULT_PROFILE_INFO,
        ...(rawProfile || {}),
        dailyProteinTarget: Number(rawProfile?.dailyProteinTarget || 100),
        dailyWaterTarget: Number(rawProfile?.dailyWaterTarget || 4),
        dailySleepTarget: Number(rawProfile?.dailySleepTarget || 8),
      },
      activeTheme:
        typeof parsed.activeTheme === 'string' && parsed.activeTheme
          ? parsed.activeTheme
          : 'pixel-blue',
      gymSettings:
        parsed.gymSettings && typeof parsed.gymSettings === 'object'
          ? (parsed.gymSettings as Partial<GymSettings>)
          : null,
    },
    session: nextSession,
  };
}

/**
 * Selectively patches top-level fields in `users/{uid}` via Firestore `updateMask`
 * so unrelated collections (Diet, Budget, Study) remain untouched.
 */
export async function patchUserFields(
  session: FirebaseSession,
  updates: Partial<{
    workouts: WorkoutsMap;
    names: NamesMap;
    meta: MetaMap;
    schedule: ScheduleData;
    workoutPlans: Record<string, WorkoutPlanDay> | WorkoutPlanDay[];
    moodEnergyConfig: MoodEnergyConfig;
    profileInfo: ProfileInfo;
    activeTheme: string;
    gymSettings: Partial<GymSettings>;
  }>
): Promise<FirebaseSession> {
  const keys = Object.keys(updates).filter(
    (k) => updates[k as keyof typeof updates] !== undefined
  );
  if (keys.length === 0) return session;

  const { idToken, uid, nextSession } = await getValidSessionTokens(session);
  const maskQuery = keys
    .map((k) => `updateMask.fieldPaths=${encodeURIComponent(k)}`)
    .join('&');

  const fieldsPayload: FirestoreFields = {};
  for (const key of keys) {
    fieldsPayload[key] = toFirestoreValue(
      updates[key as keyof typeof updates]
    );
  }

  const res = await fetch(`${getUserDocUrl(uid)}?${maskQuery}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ fields: fieldsPayload }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Firestore sync failed (${res.status}): ${errText}`);
  }

  return nextSession;
}

/** Persists arrival metadata from the background geofence task cleanly. */
export async function writeBackgroundArrivalToFirestore(
  session: FirebaseSession,
  dateKey: string,
  startTime: string,
  arrivedAt: number
): Promise<{ ok: boolean; skipped?: boolean }> {
  const { idToken, uid } = await getValidSessionTokens(session);
  const docUrl = getUserDocUrl(uid);

  let existingMetaFields: FirestoreFieldMap = {};
  const getRes = await fetch(docUrl, {
    headers: { Authorization: `Bearer ${idToken}` },
  });

  if (getRes.ok) {
    const docJson = (await getRes.json()) as {
      fields?: {
        meta?: {
          mapValue?: {
            fields?: FirestoreFieldMap;
          };
        };
      };
    };
    existingMetaFields = docJson.fields?.meta?.mapValue?.fields || {};
  } else if (getRes.status !== 404) {
    const errText = await getRes.text();
    throw new Error(`Firestore read failed (${getRes.status}): ${errText}`);
  }

  const existingDayWrapper = existingMetaFields[dateKey];
  const existingDayFields: FirestoreFieldMap =
    existingDayWrapper?.mapValue?.fields || {};

  if (
    existingDayFields.autoCheckedIn?.booleanValue ||
    existingDayFields.timerRunning?.booleanValue
  ) {
    return { ok: true, skipped: true };
  }

  const existingStatus = existingDayFields.status?.stringValue;

  const mergedDayFields: FirestoreFieldMap = {
    ...existingDayFields,
    status: {
      stringValue:
        existingStatus && existingStatus !== 'Skipped'
          ? existingStatus
          : 'Completed',
    } satisfies FirestoreStringValue,
    start: { stringValue: startTime } satisfies FirestoreStringValue,
    arrivedAt: {
      integerValue: String(Math.round(arrivedAt)),
    } satisfies FirestoreIntegerValue,
    autoCheckedIn: { booleanValue: true } satisfies FirestoreBooleanValue,
  };

  const patchRes = await fetch(`${docUrl}?updateMask.fieldPaths=meta`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      fields: {
        meta: {
          mapValue: {
            fields: {
              ...existingMetaFields,
              [dateKey]: {
                mapValue: {
                  fields: mergedDayFields,
                },
              },
            },
          },
        },
      },
    }),
  });

  if (!patchRes.ok) {
    const errText = await patchRes.text();
    throw new Error(`Firestore update failed (${patchRes.status}): ${errText}`);
  }

  return { ok: true };
}

/**
 * Finishes today's active/paused workout timer in Firestore when exiting the gym geofence.
 */
export async function finishWorkoutOnExitInFirestore(
  session: FirebaseSession,
  dateKey: string,
  endTime: string,
  fallbackSeconds: number
): Promise<{ ok: boolean; finalSeconds: number }> {
  const { idToken, uid } = await getValidSessionTokens(session);
  const docUrl = getUserDocUrl(uid);

  let existingMetaFields: FirestoreFieldMap = {};
  const getRes = await fetch(docUrl, {
    headers: { Authorization: `Bearer ${idToken}` },
  });

  if (getRes.ok) {
    const docJson = (await getRes.json()) as {
      fields?: {
        meta?: { mapValue?: { fields?: FirestoreFieldMap } };
      };
    };
    existingMetaFields = docJson.fields?.meta?.mapValue?.fields || {};
  }

  const existingDayFields: FirestoreFieldMap =
    existingMetaFields[dateKey]?.mapValue?.fields || {};

  const startedAtRaw = existingDayFields.timerStartedAt?.integerValue;
  const isRunningInCloud = Boolean(existingDayFields.timerRunning?.booleanValue);
  let finalSeconds = Math.max(0, Math.round(fallbackSeconds));
  if (isRunningInCloud && startedAtRaw) {
    finalSeconds = Math.max(
      finalSeconds,
      Math.floor((Date.now() - Number(startedAtRaw)) / 1000)
    );
  }

  const mergedDayFields: FirestoreFieldMap = {
    ...existingDayFields,
    end: { stringValue: endTime } satisfies FirestoreStringValue,
    timerRunning: { booleanValue: false } satisfies FirestoreBooleanValue,
    timerStartedAt: { nullValue: null } as unknown as FirestoreGenericValue,
    timerElapsedSeconds: {
      integerValue: String(finalSeconds),
    } satisfies FirestoreIntegerValue,
    autoFinishedOnExit: { booleanValue: true } satisfies FirestoreBooleanValue,
  };

  const patchRes = await fetch(`${docUrl}?updateMask.fieldPaths=meta`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      fields: {
        meta: {
          mapValue: {
            fields: {
              ...existingMetaFields,
              [dateKey]: {
                mapValue: {
                  fields: mergedDayFields,
                },
              },
            },
          },
        },
      },
    }),
  });

  if (!patchRes.ok) {
    const errText = await patchRes.text();
    throw new Error(`Exit finish sync failed (${patchRes.status}): ${errText}`);
  }

  return { ok: true, finalSeconds };
}
