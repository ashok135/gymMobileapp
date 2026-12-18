import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import {
  type GymSettings,
  calculateDistanceMeters,
  clearActiveWorkoutState,
  formatMinutesToHHMM,
  getApproachWatchStartedAt,
  getLastNotifiedDate,
  getTodayDateKey,
  isWithinMorningWindow,
  loadActiveWorkoutState,
  loadFirebaseSession,
  loadSettings,
  savePendingCheckIn,
  setApproachWatchStartedAt,
  setLastNotifiedDate,
} from '../storage/settings';
import {
  finishWorkoutOnExitInFirestore,
  writeBackgroundArrivalToFirestore,
} from './firebaseSync';
import {
  sendGymArrivalNotification,
  sendGymExitFinishedNotification,
} from './notifications';

export const GYM_GEOFENCE_TASK = 'GYM_MORNING_GEOFENCE_TASK';
export const GYM_APPROACH_WATCH_TASK = 'GYM_APPROACH_PRECISION_TASK';

const MAX_APPROACH_WATCH_MS = 3 * 60 * 1000;

interface GeofenceTaskData {
  eventType: Location.GeofencingEventType;
  region: Location.LocationRegion;
}

interface LocationUpdatesTaskData {
  locations: Location.LocationObject[];
}

export async function stopApproachWatch(): Promise<void> {
  await setApproachWatchStartedAt(null);
  try {
    const active = await Location.hasStartedLocationUpdatesAsync(
      GYM_APPROACH_WATCH_TASK
    );
    if (active) {
      await Location.stopLocationUpdatesAsync(GYM_APPROACH_WATCH_TASK);
    }
  } catch {
    // Task might not be active
  }
}

async function handleConfirmedArrival(
  settings: GymSettings,
  distanceMeters: number
): Promise<void> {
  const now = new Date();
  const todayKey = getTodayDateKey(now);
  const startTime = formatMinutesToHHMM(
    now.getHours() * 60 + now.getMinutes()
  );
  const arrivedAt = now.getTime();
  const askConfirmation = settings.askBeforeStarting ?? true;

  await setLastNotifiedDate(todayKey);

  if (askConfirmation) {
    // Store prompt state so tapping notification or Start button in-app starts cleanly
    await savePendingCheckIn({
      dateKey: todayKey,
      startTime,
      arrivedAt,
      syncedToFirestore: false,
      action: 'prompt',
      awaitingConfirmation: true,
      distanceMeters,
    });
    await sendGymArrivalNotification(settings.websiteUrl, {
      isTest: false,
      arrivalTime: startTime,
      distanceMeters,
      radiusMeters: settings.radiusMeters,
      askConfirmation: true,
    });
    return;
  }

  // Instant auto-start path when user disables prompt confirmation
  let syncedToFirestore = false;
  await savePendingCheckIn({
    dateKey: todayKey,
    startTime,
    arrivedAt,
    syncedToFirestore: false,
    action: 'start',
    awaitingConfirmation: false,
    distanceMeters,
  });

  const session = await loadFirebaseSession();
  if (session) {
    try {
      await writeBackgroundArrivalToFirestore(
        session,
        todayKey,
        startTime,
        arrivedAt
      );
      syncedToFirestore = true;
      await savePendingCheckIn({
        dateKey: todayKey,
        startTime,
        arrivedAt,
        syncedToFirestore: true,
        action: 'start',
        awaitingConfirmation: false,
        distanceMeters,
      });
    } catch (syncErr) {
      console.warn('Background Firestore check-in failed:', syncErr);
    }
  }

  await sendGymArrivalNotification(settings.websiteUrl, {
    isTest: false,
    arrivalTime: startTime,
    distanceMeters,
    radiusMeters: settings.radiusMeters,
    askConfirmation: false,
  });
  console.log(
    `[GymGeofence] Instant arrival (${Math.round(distanceMeters)}m, synced=${syncedToFirestore})`
  );
}

/**
 * Battery-optimized background geofence handler:
 * - Outer wake fence triggers Enter ONLY inside 06:00-10:00 morning window.
 * - Verifies exact <=10m distance before popping "Shall I start?" prompt.
 * - Exit event finishes any active or paused today workout timer cleanly.
 */
TaskManager.defineTask<GeofenceTaskData>(
  GYM_GEOFENCE_TASK,
  async ({ data, error }) => {
    if (error) {
      console.warn('Geofence task error:', error.message);
      return;
    }
    if (!data) return;

    const settings = await loadSettings();
    if (
      !settings.enabled ||
      settings.latitude === null ||
      settings.longitude === null
    ) {
      await stopApproachWatch();
      return;
    }

    const now = new Date();
    const todayKey = getTodayDateKey(now);

    if (data.eventType === Location.GeofencingEventType.Exit) {
      await stopApproachWatch();

      if (!settings.autoFinishOnExit) return;

      const activeWorkout = await loadActiveWorkoutState();
      if (
        !activeWorkout ||
        activeWorkout.dateKey !== todayKey ||
        (!activeWorkout.timerRunning && activeWorkout.timerElapsedSeconds <= 0)
      ) {
        return;
      }

      // Confirm user genuinely left gym perimeter (> max(radius + 45, 75)m) before finishing
      try {
        const fix = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        const dist = calculateDistanceMeters(
          fix.coords.latitude,
          fix.coords.longitude,
          settings.latitude,
          settings.longitude
        );
        if (dist <= Math.max(settings.radiusMeters + 45, 75)) {
          return;
        }
      } catch {
        // Proceed with OS exit signal if single GPS read timed out indoors/exiting
      }

      const endTime = formatMinutesToHHMM(
        now.getHours() * 60 + now.getMinutes()
      );
      const elapsedSeconds =
        activeWorkout.timerRunning && activeWorkout.timerStartedAt
          ? Math.max(
              0,
              Math.floor((now.getTime() - activeWorkout.timerStartedAt) / 1000)
            )
          : activeWorkout.timerElapsedSeconds;

      let finalSeconds = elapsedSeconds;
      const session = await loadFirebaseSession();
      if (session) {
        try {
          const res = await finishWorkoutOnExitInFirestore(
            session,
            todayKey,
            endTime,
            elapsedSeconds
          );
          finalSeconds = res.finalSeconds;
        } catch (err) {
          console.warn('Exit finish Firestore sync failed:', err);
        }
      }

      await savePendingCheckIn({
        dateKey: todayKey,
        startTime: activeWorkout.startTime,
        arrivedAt: now.getTime(),
        syncedToFirestore: Boolean(session),
        action: 'finish',
        endTime,
        finalElapsedSeconds: finalSeconds,
      });
      await clearActiveWorkoutState();
      await sendGymExitFinishedNotification(endTime, finalSeconds);
      return;
    }

    if (data.eventType !== Location.GeofencingEventType.Enter) {
      return;
    }

    // Morning-only GPS gate (06:00 - 10:00): zero GPS fixes outside this window
    if (
      !isWithinMorningWindow(
        now,
        settings.morningStartMinutes,
        settings.morningEndMinutes
      )
    ) {
      await stopApproachWatch();
      return;
    }

    const lastNotified = await getLastNotifiedDate();
    const activeWorkout = await loadActiveWorkoutState();
    if (
      lastNotified === todayKey ||
      (activeWorkout?.dateKey === todayKey &&
        (activeWorkout.timerRunning || activeWorkout.timerElapsedSeconds > 0))
    ) {
      return;
    }

    try {
      const fix = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Highest,
      });
      const dist = calculateDistanceMeters(
        fix.coords.latitude,
        fix.coords.longitude,
        settings.latitude,
        settings.longitude
      );

      if (dist <= settings.radiusMeters) {
        await stopApproachWatch();
        await handleConfirmedArrival(settings, dist);
        return;
      }

      // Entered 100m outer fence during morning window; watch briefly (<= 3m) for <= 10m entry
      await setApproachWatchStartedAt(Date.now());
      await Location.startLocationUpdatesAsync(GYM_APPROACH_WATCH_TASK, {
        accuracy: Location.Accuracy.BestForNavigation,
        timeInterval: 5000,
        distanceInterval: 3,
        foregroundService: {
          notificationTitle: 'LifeTraker Gym',
          notificationBody: `Checking arrival within ${settings.radiusMeters}m of gym...`,
          notificationColor: '#8AB4F8',
        },
      });
    } catch (err) {
      console.warn('10m arrival confirmation check failed:', err);
    }
  }
);

/**
 * Short-lived high-precision approach watcher active ONLY between 06:00-10:00
 * for max 3 minutes after crossing the 100m wake perimeter.
 */
TaskManager.defineTask<LocationUpdatesTaskData>(
  GYM_APPROACH_WATCH_TASK,
  async ({ data, error }) => {
    if (error || !data?.locations?.length) {
      return;
    }

    const settings = await loadSettings();
    const now = new Date();
    const todayKey = getTodayDateKey(now);
    const startedAt = await getApproachWatchStartedAt();
    const lastNotified = await getLastNotifiedDate();

    const expired =
      !startedAt || Date.now() - startedAt > MAX_APPROACH_WATCH_MS;

    if (
      !settings.enabled ||
      settings.latitude === null ||
      settings.longitude === null ||
      !isWithinMorningWindow(
        now,
        settings.morningStartMinutes,
        settings.morningEndMinutes
      ) ||
      lastNotified === todayKey ||
      expired
    ) {
      await stopApproachWatch();
      return;
    }

    const latest = data.locations[data.locations.length - 1];
    const dist = calculateDistanceMeters(
      latest.coords.latitude,
      latest.coords.longitude,
      settings.latitude,
      settings.longitude
    );

    if (dist <= settings.radiusMeters) {
      await stopApproachWatch();
      await handleConfirmedArrival(settings, dist);
    }
  }
);

export interface PermissionSummary {
  foregroundLocation: boolean;
  backgroundLocation: boolean;
  notifications: boolean;
  geofenceActive: boolean;
}

export async function getPermissionSummary(): Promise<PermissionSummary> {
  const [fg, bg, notif, geofenceActive] = await Promise.all([
    Location.getForegroundPermissionsAsync(),
    Location.getBackgroundPermissionsAsync(),
    Notifications.getPermissionsAsync(),
    Location.hasStartedGeofencingAsync(GYM_GEOFENCE_TASK),
  ]);

  return {
    foregroundLocation: fg.granted,
    backgroundLocation: bg.granted,
    notifications: notif.granted,
    geofenceActive,
  };
}

export async function requestLocationPermissions(): Promise<{
  foreground: boolean;
  background: boolean;
}> {
  const fg = await Location.requestForegroundPermissionsAsync();
  if (!fg.granted) {
    return { foreground: false, background: false };
  }
  const bg = await Location.requestBackgroundPermissionsAsync();
  return { foreground: fg.granted, background: bg.granted };
}

/**
 * Registers the battery-saving outer OS wake fence (~100m minimum on Android)
 * so Play Services sleeps cleanly at near-zero power outside 06:00-10:00.
 */
export async function syncGeofenceRegistration(
  settings: GymSettings
): Promise<void> {
  const hasStarted =
    await Location.hasStartedGeofencingAsync(GYM_GEOFENCE_TASK);

  if (
    !settings.enabled ||
    settings.latitude === null ||
    settings.longitude === null
  ) {
    await stopApproachWatch();
    if (hasStarted) {
      await Location.stopGeofencingAsync(GYM_GEOFENCE_TASK);
    }
    return;
  }

  const outerWakeRadius = Math.max(100, settings.radiusMeters + 90);

  await Location.startGeofencingAsync(GYM_GEOFENCE_TASK, [
    {
      identifier: 'gym-location',
      latitude: settings.latitude,
      longitude: settings.longitude,
      radius: outerWakeRadius,
      notifyOnEnter: true,
      notifyOnExit: true,
    },
  ]);
}
