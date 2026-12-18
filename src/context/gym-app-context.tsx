import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import {
  DEFAULT_PLAN,
  type ExerciseSetEntry,
  type WorkoutPlanDay,
  dateKey,
} from '../data/workout-plans';
import {
  DEFAULT_PROFILE_INFO,
  type DayMeta,
  type MetaMap,
  type MoodEnergyConfig,
  type NamesMap,
  type ProfileInfo,
  type ScheduleData,
  type UserWorkoutDocument,
  type WorkoutsMap,
  fetchUserDocument,
  patchUserFields,
  sendPasswordResetEmail,
  signInWithEmailPassword,
  signUpWithEmailPassword,
} from '../services/firebaseSync';
import { syncGeofenceRegistration } from '../services/geofenceTask';
import {
  ACTION_DISMISS_PROMPT,
  ACTION_START_WORKOUT,
  ensureNotificationChannel,
} from '../services/notifications';
import {
  DEFAULT_SETTINGS,
  type FirebaseSession,
  type GymSettings,
  type PendingGymCheckIn,
  clearActiveWorkoutState,
  clearFirebaseSession,
  clearPendingCheckIn,
  getTodayDateKey,
  loadFirebaseSession,
  loadPendingCheckIn,
  loadSettings,
  saveActiveWorkoutState,
  saveFirebaseSession,
  saveSettings as persistSettings,
} from '../storage/settings';
import { type ThemePalette, resolveTheme } from '../theme';

const CACHED_DOC_KEY = 'gym_mobile_cached_doc_v1';

const EMPTY_DOC: UserWorkoutDocument = {
  workouts: {},
  names: {},
  meta: {},
  schedule: { fullTime: {}, thisWeek: {} },
  workoutPlans: null,
  moodEnergyConfig: null,
  profileInfo: DEFAULT_PROFILE_INFO,
  activeTheme: 'pixel-blue',
  gymSettings: null,
};

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'offline' | 'error';
export type ExtraRoutineKind = 'abs' | 'progressive' | 'fullBody';

interface GymAppContextValue {
  ready: boolean;
  cloudLoading: boolean;
  refreshing: boolean;
  session: FirebaseSession | null;
  settings: GymSettings;
  doc: UserWorkoutDocument;
  theme: ThemePalette;
  resolvedWorkoutPlans: Record<number, WorkoutPlanDay>;
  syncStatus: SyncStatus;
  syncError: string | null;
  cloudError: string | null;
  lastSyncedAt: number | null;
  webReloadToken: number;
  pendingPrompt: PendingGymCheckIn | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshFromCloud: (options?: { silent?: boolean }) => Promise<void>;
  updateSettings: (next: GymSettings) => Promise<void>;
  updateTodayMeta: (
    updates: Partial<DayMeta>,
    options?: { immediate?: boolean }
  ) => void;
  updateExercise: (
    ek: string,
    field: keyof ExerciseSetEntry,
    value: number | boolean | null,
    options?: { immediate?: boolean }
  ) => void;
  renameTodayExercise: (ek: string, customName: string) => void;
  enableExtraRoutine: (kind: ExtraRoutineKind) => void;
  removeExtraRoutine: (kind: ExtraRoutineKind) => void;
  saveSchedule: (nextSchedule: ScheduleData) => Promise<void>;
  saveWorkoutPlans: (
    nextPlans: Record<string, WorkoutPlanDay> | WorkoutPlanDay[]
  ) => Promise<void>;
  saveActiveTheme: (themeId: string) => Promise<void>;
  saveProfileInfo: (nextProfile: ProfileInfo) => Promise<void>;
  saveMoodEnergyConfig: (nextCfg: MoodEnergyConfig) => Promise<void>;
  confirmArrivalPrompt: () => Promise<void>;
  dismissArrivalPrompt: () => Promise<void>;
  consumePendingCheckIn: (options?: {
    actionIdentifier?: string;
  }) => Promise<void>;
  linkSessionFromWebView: (nextSession: FirebaseSession) => Promise<void>;
}

const GymAppContext = createContext<GymAppContextValue | null>(null);

async function loadCachedDoc(uid: string): Promise<UserWorkoutDocument | null> {
  try {
    const raw = await AsyncStorage.getItem(`${CACHED_DOC_KEY}:${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<UserWorkoutDocument>;
    return {
      ...EMPTY_DOC,
      ...parsed,
      profileInfo: {
        ...DEFAULT_PROFILE_INFO,
        ...(parsed.profileInfo || {}),
      },
    };
  } catch {
    return null;
  }
}

async function saveCachedDoc(
  uid: string,
  doc: UserWorkoutDocument
): Promise<void> {
  try {
    await AsyncStorage.setItem(`${CACHED_DOC_KEY}:${uid}`, JSON.stringify(doc));
  } catch {
    // Non-fatal storage cache error
  }
}

function normalizeWorkoutPlans(
  rawPlans: UserWorkoutDocument['workoutPlans']
): Record<number, WorkoutPlanDay> {
  if (!rawPlans) return DEFAULT_PLAN;

  const result: Record<number, WorkoutPlanDay> = { ...DEFAULT_PLAN };
  if (Array.isArray(rawPlans)) {
    rawPlans.forEach((plan, index) => {
      if (plan && typeof plan === 'object') {
        const key = typeof plan.id === 'number' ? plan.id : index;
        result[key] = plan;
      }
    });
    return result;
  }

  Object.entries(rawPlans).forEach(([k, plan]) => {
    const numericKey = Number(k);
    if (!Number.isNaN(numericKey) && plan && typeof plan === 'object') {
      result[numericKey] = plan;
    }
  });
  return result;
}

async function syncLocalActiveWorkout(todayMeta?: DayMeta): Promise<void> {
  const todayKey = getTodayDateKey();
  if (
    todayMeta &&
    todayMeta.status !== 'Skipped' &&
    !todayMeta.end &&
    (todayMeta.timerRunning || (todayMeta.timerElapsedSeconds || 0) > 0)
  ) {
    await saveActiveWorkoutState({
      dateKey: todayKey,
      startTime: todayMeta.start || '06:30',
      timerRunning: Boolean(todayMeta.timerRunning),
      timerStartedAt: todayMeta.timerStartedAt ?? null,
      timerElapsedSeconds: Number(todayMeta.timerElapsedSeconds || 0),
    });
  } else {
    await clearActiveWorkoutState();
  }
}

export function GymAppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [session, setSession] = useState<FirebaseSession | null>(null);
  const [settings, setSettings] = useState<GymSettings>(DEFAULT_SETTINGS);
  const [doc, setDoc] = useState<UserWorkoutDocument>(EMPTY_DOC);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [webReloadToken, setWebReloadToken] = useState(0);
  const [pendingPrompt, setPendingPrompt] = useState<PendingGymCheckIn | null>(
    null
  );

  const sessionRef = useRef<FirebaseSession | null>(null);
  const docRef = useRef<UserWorkoutDocument>(EMPTY_DOC);
  const settingsRef = useRef<GymSettings>(DEFAULT_SETTINGS);
  const lastSyncedAtRef = useRef<number>(0);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  useEffect(() => {
    docRef.current = doc;
  }, [doc]);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const flushCloudSync = useCallback(
    async (
      targetSession: FirebaseSession,
      snapshot: { workouts: WorkoutsMap; names: NamesMap; meta: MetaMap }
    ) => {
      setSyncStatus('syncing');
      setSyncError(null);
      try {
        const refreshedSession = await patchUserFields(targetSession, snapshot);
        if (refreshedSession.refreshToken !== targetSession.refreshToken) {
          setSession(refreshedSession);
          sessionRef.current = refreshedSession;
        }
        setSyncStatus('synced');
        setLastSyncedAt(Date.now());
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Cloud sync failed.';
        setSyncStatus(
          message.toLowerCase().includes('network') ? 'offline' : 'error'
        );
        setSyncError(message);
      }
    },
    []
  );

  const scheduleCloudSync = useCallback(
    (nextDoc: UserWorkoutDocument, immediate = false) => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }

      const activeSession = sessionRef.current;
      if (!activeSession) return;

      const snapshot = {
        workouts: nextDoc.workouts,
        names: nextDoc.names,
        meta: nextDoc.meta,
      };

      if (immediate) {
        void flushCloudSync(activeSession, snapshot);
        return;
      }

      setSyncStatus('syncing');
      debounceTimerRef.current = setTimeout(() => {
        const latestSession = sessionRef.current;
        const latestDoc = docRef.current;
        if (!latestSession) return;
        void flushCloudSync(latestSession, {
          workouts: latestDoc.workouts,
          names: latestDoc.names,
          meta: latestDoc.meta,
        });
      }, 420);
    },
    [flushCloudSync]
  );

  const applyDocMutation = useCallback(
    (
      updater: (prev: UserWorkoutDocument) => UserWorkoutDocument,
      immediate = false
    ) => {
      const next = updater(docRef.current);
      docRef.current = next;
      setDoc(next);
      const todayKey = dateKey();
      void syncLocalActiveWorkout(next.meta[todayKey]);
      if (sessionRef.current) {
        void saveCachedDoc(sessionRef.current.uid, next);
      }
      scheduleCloudSync(next, immediate);
    },
    [scheduleCloudSync]
  );

  const patchArbitraryCloudField = useCallback(
    async <K extends keyof UserWorkoutDocument>(
      key: K,
      value: UserWorkoutDocument[K]
    ) => {
      const next = { ...docRef.current, [key]: value };
      docRef.current = next;
      setDoc(next);
      const activeSession = sessionRef.current;
      if (!activeSession) return;
      await saveCachedDoc(activeSession.uid, next);
      setSyncStatus('syncing');
      setSyncError(null);
      try {
        const refreshedSession = await patchUserFields(activeSession, {
          [key]: value,
        } as Parameters<typeof patchUserFields>[1]);
        if (refreshedSession.refreshToken !== activeSession.refreshToken) {
          setSession(refreshedSession);
          sessionRef.current = refreshedSession;
        }
        setSyncStatus('synced');
        setLastSyncedAt(Date.now());
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Settings sync failed.';
        setSyncStatus(
          message.toLowerCase().includes('network') ? 'offline' : 'error'
        );
        setSyncError(message);
        throw err;
      }
    },
    []
  );

  const startTimerFromCheckIn = useCallback(
    (checkIn: PendingGymCheckIn) => {
      const todayKey = getTodayDateKey();
      const currentMeta = docRef.current.meta[todayKey] || {};
      if (currentMeta.status === 'Skipped' || currentMeta.timerRunning) {
        return;
      }
      const priorMs = Number(currentMeta.timerElapsedSeconds || 0) * 1000;
      const startedAt = checkIn.arrivedAt - priorMs;
      applyDocMutation((prev) => {
        const prevDay = prev.meta[todayKey] || {};
        return {
          ...prev,
          meta: {
            ...prev.meta,
            [todayKey]: {
              ...prevDay,
              status:
                prevDay.status && prevDay.status !== 'Skipped'
                  ? prevDay.status
                  : 'Completed',
              start: checkIn.startTime || prevDay.start || '06:30',
              end: '',
              arrivedAt: checkIn.arrivedAt,
              autoCheckedIn: true,
              autoFinishedOnExit: false,
              timerStartedAt: startedAt,
              timerRunning: true,
            },
          },
        };
      }, true);
    },
    [applyDocMutation]
  );

  const confirmArrivalPrompt = useCallback(async () => {
    const todayKey = getTodayDateKey();
    const prompt = pendingPrompt || (await loadPendingCheckIn());
    const now = Date.now();
    const d = new Date(now);
    const startHHMM = `${String(d.getHours()).padStart(2, '0')}:${String(
      d.getMinutes()
    ).padStart(2, '0')}`;

    startTimerFromCheckIn(
      prompt || {
        dateKey: todayKey,
        startTime: startHHMM,
        arrivedAt: now,
        syncedToFirestore: false,
        action: 'start',
      }
    );
    setPendingPrompt(null);
    await clearPendingCheckIn();
  }, [pendingPrompt, startTimerFromCheckIn]);

  const dismissArrivalPrompt = useCallback(async () => {
    setPendingPrompt(null);
    await clearPendingCheckIn();
  }, []);

  const consumePendingCheckIn = useCallback(
    async (options?: { actionIdentifier?: string }) => {
      const actionId = options?.actionIdentifier;
      const todayKey = getTodayDateKey();
      const pending = await loadPendingCheckIn();

      if (actionId === ACTION_DISMISS_PROMPT) {
        setPendingPrompt(null);
        await clearPendingCheckIn();
        return;
      }

      if (pending) {
        if (pending.dateKey !== todayKey) {
          setPendingPrompt(null);
          await clearPendingCheckIn();
          return;
        }

        if (pending.action === 'finish' && pending.endTime) {
          applyDocMutation((prev) => {
            const prevDay = prev.meta[todayKey] || {};
            return {
              ...prev,
              meta: {
                ...prev.meta,
                [todayKey]: {
                  ...prevDay,
                  end: pending.endTime,
                  timerRunning: false,
                  timerStartedAt: null,
                  timerElapsedSeconds:
                    pending.finalElapsedSeconds ??
                    prevDay.timerElapsedSeconds ??
                    0,
                  autoFinishedOnExit: true,
                },
              },
            };
          }, true);
          setPendingPrompt(null);
          await clearPendingCheckIn();
          return;
        }

        if (actionId === ACTION_START_WORKOUT || pending.action === 'start') {
          startTimerFromCheckIn(pending);
          setPendingPrompt(null);
          await clearPendingCheckIn();
          return;
        }

        if (pending.awaitingConfirmation || pending.action === 'prompt') {
          setPendingPrompt(pending);
          return;
        }
      }

      if (actionId === ACTION_START_WORKOUT) {
        const now = Date.now();
        const d = new Date(now);
        const hhmm = `${String(d.getHours()).padStart(2, '0')}:${String(
          d.getMinutes()
        ).padStart(2, '0')}`;
        startTimerFromCheckIn({
          dateKey: todayKey,
          startTime: hhmm,
          arrivedAt: now,
          syncedToFirestore: false,
          action: 'start',
        });
        return;
      }

      // Recover direct background arrival if timer hasn't started yet
      const activeDayMeta = docRef.current.meta[todayKey];
      if (
        activeDayMeta?.autoCheckedIn &&
        typeof activeDayMeta.arrivedAt === 'number' &&
        activeDayMeta.timerRunning === undefined &&
        !activeDayMeta.end &&
        !activeDayMeta.timerElapsedSeconds &&
        activeDayMeta.status !== 'Skipped'
      ) {
        applyDocMutation((prev) => {
          const prevDay = prev.meta[todayKey] || {};
          return {
            ...prev,
            meta: {
              ...prev.meta,
              [todayKey]: {
                ...prevDay,
                timerRunning: true,
                timerStartedAt: activeDayMeta.arrivedAt,
              },
            },
          };
        }, true);
      }
    },
    [applyDocMutation, startTimerFromCheckIn]
  );

  const loadCloudDataForSession = useCallback(
    async (targetSession: FirebaseSession, silent = false) => {
      if (!silent) setCloudLoading(true);
      setCloudError(null);
      try {
        const { doc: fetchedDoc, session: refreshedSession } =
          await fetchUserDocument(targetSession);
        if (refreshedSession.refreshToken !== targetSession.refreshToken) {
          setSession(refreshedSession);
          sessionRef.current = refreshedSession;
        }
        docRef.current = fetchedDoc;
        setDoc(fetchedDoc);
        const cloudGym = fetchedDoc.gymSettings;
        if (
          cloudGym &&
          typeof cloudGym === 'object' &&
          Number(cloudGym.updatedAt || 0) >
            Number(settingsRef.current.updatedAt || 0)
        ) {
          const mergedSettings: GymSettings = {
            ...DEFAULT_SETTINGS,
            ...settingsRef.current,
            ...cloudGym,
            websiteUrl:
              typeof cloudGym.websiteUrl === 'string' && cloudGym.websiteUrl
                ? cloudGym.websiteUrl
                : settingsRef.current.websiteUrl,
            radiusMeters:
              typeof cloudGym.radiusMeters === 'number'
                ? cloudGym.radiusMeters
                : settingsRef.current.radiusMeters,
            morningStartMinutes:
              typeof cloudGym.morningStartMinutes === 'number'
                ? cloudGym.morningStartMinutes
                : settingsRef.current.morningStartMinutes,
            morningEndMinutes:
              typeof cloudGym.morningEndMinutes === 'number'
                ? cloudGym.morningEndMinutes
                : settingsRef.current.morningEndMinutes,
          };
          const urlChanged =
            mergedSettings.websiteUrl !== settingsRef.current.websiteUrl;
          settingsRef.current = mergedSettings;
          setSettings(mergedSettings);
          await persistSettings(mergedSettings);
          try {
            await syncGeofenceRegistration(mergedSettings);
          } catch (geoErr) {
            console.warn('Cloud gymSettings geofence sync skipped:', geoErr);
          }
          if (urlChanged) {
            setWebReloadToken((n) => n + 1);
          }
        }
        await syncLocalActiveWorkout(fetchedDoc.meta[getTodayDateKey()]);
        await saveCachedDoc(refreshedSession.uid, fetchedDoc);
        setSyncStatus('synced');
        const syncedNow = Date.now();
        lastSyncedAtRef.current = syncedNow;
        setLastSyncedAt(syncedNow);
        await consumePendingCheckIn();
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unable to reach Firebase.';
        setCloudError(message);
        setSyncStatus(
          message.toLowerCase().includes('network') ? 'offline' : 'error'
        );
      } finally {
        setCloudLoading(false);
        setRefreshing(false);
      }
    },
    [consumePendingCheckIn]
  );

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      await ensureNotificationChannel();
      const [loadedSettings, loadedSession] = await Promise.all([
        loadSettings(),
        loadFirebaseSession(),
      ]);

      if (!active) return;

      setSettings(loadedSettings);
      settingsRef.current = loadedSettings;
      if (loadedSettings.enabled) {
        try {
          await syncGeofenceRegistration(loadedSettings);
        } catch (err) {
          console.warn('Geofence sync skipped on startup:', err);
        }
      }

      if (loadedSession) {
        setSession(loadedSession);
        sessionRef.current = loadedSession;

        const cached = await loadCachedDoc(loadedSession.uid);
        if (cached && active) {
          docRef.current = cached;
          setDoc(cached);
          await syncLocalActiveWorkout(cached.meta[getTodayDateKey()]);
        }
        if (active) {
          setReady(true);
          await loadCloudDataForSession(loadedSession, Boolean(cached));
        }
      } else {
        setReady(true);
      }

      const lastResponse =
        await Notifications.getLastNotificationResponseAsync();
      if (lastResponse && active) {
        await consumePendingCheckIn({
          actionIdentifier: lastResponse.actionIdentifier,
        });
      }
    }

    void bootstrap();

    const notifSub = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        void consumePendingCheckIn({
          actionIdentifier: response.actionIdentifier,
        });
      }
    );

    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void consumePendingCheckIn();
        if (
          sessionRef.current &&
          Date.now() - lastSyncedAtRef.current > 15_000
        ) {
          void loadCloudDataForSession(sessionRef.current, true);
        }
      }
    });

    return () => {
      active = false;
      notifSub.remove();
      appStateSub.remove();
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [consumePendingCheckIn, loadCloudDataForSession]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const nextSession = await signInWithEmailPassword(email, password);
      setSession(nextSession);
      sessionRef.current = nextSession;
      const cached = await loadCachedDoc(nextSession.uid);
      if (cached) {
        docRef.current = cached;
        setDoc(cached);
      }
      await loadCloudDataForSession(nextSession, Boolean(cached));
    },
    [loadCloudDataForSession]
  );

  const signUp = useCallback(
    async (email: string, password: string) => {
      const nextSession = await signUpWithEmailPassword(email, password);
      setSession(nextSession);
      sessionRef.current = nextSession;
      docRef.current = EMPTY_DOC;
      setDoc(EMPTY_DOC);
      await loadCloudDataForSession(nextSession, false);
    },
    [loadCloudDataForSession]
  );

  const resetPassword = useCallback(async (email: string) => {
    await sendPasswordResetEmail(email);
  }, []);

  const signOut = useCallback(async () => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    const uid = sessionRef.current?.uid;
    await clearFirebaseSession();
    await clearActiveWorkoutState();
    await clearPendingCheckIn();
    if (uid) {
      await AsyncStorage.removeItem(`${CACHED_DOC_KEY}:${uid}`);
    }
    sessionRef.current = null;
    docRef.current = EMPTY_DOC;
    setSession(null);
    setDoc(EMPTY_DOC);
    setPendingPrompt(null);
    setSyncStatus('idle');
    setSyncError(null);
    setCloudError(null);
    setLastSyncedAt(null);
  }, []);

  const refreshFromCloud = useCallback(
    async (options?: { silent?: boolean }) => {
      const currentSession = sessionRef.current;
      if (!currentSession) return;
      if (!options?.silent) setRefreshing(true);
      await loadCloudDataForSession(currentSession, true);
    },
    [loadCloudDataForSession]
  );

  const updateSettings = useCallback(
    async (next: GymSettings) => {
      const stampedNext: GymSettings = {
        ...next,
        updatedAt: Date.now(),
      };
      const urlChanged = stampedNext.websiteUrl !== settingsRef.current.websiteUrl;
      await persistSettings(stampedNext);
      await syncGeofenceRegistration(stampedNext);
      settingsRef.current = stampedNext;
      setSettings(stampedNext);
      if (urlChanged) {
        setWebReloadToken((n) => n + 1);
      }
      if (sessionRef.current) {
        void patchArbitraryCloudField('gymSettings', stampedNext).catch(
          () => {}
        );
      }
    },
    [patchArbitraryCloudField]
  );

  const updateTodayMeta = useCallback(
    (updates: Partial<DayMeta>, options?: { immediate?: boolean }) => {
      const todayKey = dateKey();
      applyDocMutation((prev) => {
        const current = prev.meta[todayKey] || {};
        const merged: DayMeta = { ...current, ...updates };
        if (updates.status === 'Skipped') {
          merged.start = '';
          merged.end = '';
          merged.timerRunning = false;
          merged.timerStartedAt = null;
          merged.timerElapsedSeconds = 0;
        }
        return {
          ...prev,
          meta: {
            ...prev.meta,
            [todayKey]: merged,
          },
        };
      }, Boolean(options?.immediate));
    },
    [applyDocMutation]
  );

  const updateExercise = useCallback(
    (
      ek: string,
      field: keyof ExerciseSetEntry,
      value: number | boolean | null,
      options?: { immediate?: boolean }
    ) => {
      const todayKey = dateKey();
      applyDocMutation((prev) => {
        const dayWorkouts = { ...(prev.workouts[todayKey] || {}) };
        const entry: ExerciseSetEntry = { ...(dayWorkouts[ek] || {}) };

        if (field === 'done') {
          entry.done = value as boolean | null;
        } else if (field === 's' || field === 'r' || field === 'w') {
          entry[field] = typeof value === 'number' ? value : 0;
          if (entry.done === undefined || entry.done === null) {
            entry.done = true;
          }
        }

        dayWorkouts[ek] = entry;
        return {
          ...prev,
          workouts: {
            ...prev.workouts,
            [todayKey]: dayWorkouts,
          },
        };
      }, Boolean(options?.immediate ?? field === 'done'));
    },
    [applyDocMutation]
  );

  const renameTodayExercise = useCallback(
    (ek: string, customName: string) => {
      const trimmed = customName.trim();
      if (!trimmed) return;
      const todayKey = dateKey();
      applyDocMutation((prev) => {
        const dayWorkouts = { ...(prev.workouts[todayKey] || {}) };
        const entry: ExerciseSetEntry = {
          ...(dayWorkouts[ek] || {}),
          customName: trimmed,
        };
        dayWorkouts[ek] = entry;
        return {
          ...prev,
          workouts: {
            ...prev.workouts,
            [todayKey]: dayWorkouts,
          },
        };
      }, true);
    },
    [applyDocMutation]
  );

  const enableExtraRoutine = useCallback(
    (kind: ExtraRoutineKind) => {
      const fieldMap: Record<ExtraRoutineKind, keyof DayMeta> = {
        abs: 'absEnabled',
        progressive: 'progressiveEnabled',
        fullBody: 'fullBodyEnabled',
      };
      updateTodayMeta({ [fieldMap[kind]]: true }, { immediate: true });
    },
    [updateTodayMeta]
  );

  const removeExtraRoutine = useCallback(
    (kind: ExtraRoutineKind) => {
      const todayKey = dateKey();
      const prefixMap: Record<ExtraRoutineKind, string> = {
        abs: 'Abs_',
        progressive: 'Progressive_',
        fullBody: 'FullBodyMuscle_',
      };
      const metaFieldMap: Record<ExtraRoutineKind, keyof DayMeta> = {
        abs: 'absEnabled',
        progressive: 'progressiveEnabled',
        fullBody: 'fullBodyEnabled',
      };

      const prefix = prefixMap[kind];
      const metaField = metaFieldMap[kind];

      applyDocMutation((prev) => {
        const prevDay = { ...(prev.workouts[todayKey] || {}) };
        Object.keys(prevDay).forEach((k) => {
          if (k.startsWith(prefix)) {
            delete prevDay[k];
          }
        });
        const prevMeta = { ...(prev.meta[todayKey] || {}) };
        return {
          ...prev,
          workouts: {
            ...prev.workouts,
            [todayKey]: prevDay,
          },
          meta: {
            ...prev.meta,
            [todayKey]: {
              ...prevMeta,
              [metaField]: false,
            },
          },
        };
      }, true);
    },
    [applyDocMutation]
  );

  const saveSchedule = useCallback(
    async (nextSchedule: ScheduleData) => {
      await patchArbitraryCloudField('schedule', nextSchedule);
    },
    [patchArbitraryCloudField]
  );

  const saveWorkoutPlans = useCallback(
    async (nextPlans: Record<string, WorkoutPlanDay> | WorkoutPlanDay[]) => {
      await patchArbitraryCloudField('workoutPlans', nextPlans);
    },
    [patchArbitraryCloudField]
  );

  const saveActiveTheme = useCallback(
    async (themeId: string) => {
      await patchArbitraryCloudField('activeTheme', themeId);
    },
    [patchArbitraryCloudField]
  );

  const saveProfileInfo = useCallback(
    async (nextProfile: ProfileInfo) => {
      await patchArbitraryCloudField('profileInfo', nextProfile);
    },
    [patchArbitraryCloudField]
  );

  const saveMoodEnergyConfig = useCallback(
    async (nextCfg: MoodEnergyConfig) => {
      await patchArbitraryCloudField('moodEnergyConfig', nextCfg);
    },
    [patchArbitraryCloudField]
  );

  const linkSessionFromWebView = useCallback(
    async (nextSession: FirebaseSession) => {
      await saveFirebaseSession(nextSession);
      setSession(nextSession);
      sessionRef.current = nextSession;
      await loadCloudDataForSession(nextSession, true);
    },
    [loadCloudDataForSession]
  );

  const theme = useMemo(() => resolveTheme(doc.activeTheme), [doc.activeTheme]);
  const resolvedWorkoutPlans = useMemo(
    () => normalizeWorkoutPlans(doc.workoutPlans),
    [doc.workoutPlans]
  );

  const value = useMemo<GymAppContextValue>(
    () => ({
      ready,
      cloudLoading,
      refreshing,
      session,
      settings,
      doc,
      theme,
      resolvedWorkoutPlans,
      syncStatus,
      syncError,
      cloudError,
      lastSyncedAt,
      webReloadToken,
      pendingPrompt,
      signIn,
      signUp,
      resetPassword,
      signOut,
      refreshFromCloud,
      updateSettings,
      updateTodayMeta,
      updateExercise,
      renameTodayExercise,
      enableExtraRoutine,
      removeExtraRoutine,
      saveSchedule,
      saveWorkoutPlans,
      saveActiveTheme,
      saveProfileInfo,
      saveMoodEnergyConfig,
      confirmArrivalPrompt,
      dismissArrivalPrompt,
      consumePendingCheckIn,
      linkSessionFromWebView,
    }),
    [
      ready,
      cloudLoading,
      refreshing,
      session,
      settings,
      doc,
      theme,
      resolvedWorkoutPlans,
      syncStatus,
      syncError,
      cloudError,
      lastSyncedAt,
      webReloadToken,
      pendingPrompt,
      signIn,
      signUp,
      resetPassword,
      signOut,
      refreshFromCloud,
      updateSettings,
      updateTodayMeta,
      updateExercise,
      renameTodayExercise,
      enableExtraRoutine,
      removeExtraRoutine,
      saveSchedule,
      saveWorkoutPlans,
      saveActiveTheme,
      saveProfileInfo,
      saveMoodEnergyConfig,
      confirmArrivalPrompt,
      dismissArrivalPrompt,
      consumePendingCheckIn,
      linkSessionFromWebView,
    ]
  );

  return (
    <GymAppContext.Provider value={value}>{children}</GymAppContext.Provider>
  );
}

export function useGymApp(): GymAppContextValue {
  const ctx = useContext(GymAppContext);
  if (!ctx) {
    throw new Error('useGymApp must be used inside GymAppProvider');
  }
  return ctx;
}
