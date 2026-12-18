import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

export const GYM_NOTIFICATION_CHANNEL_ID = 'gym-checkin-reminders';
export const GYM_START_PROMPT_CATEGORY = 'gym_start_prompt';
export const ACTION_START_WORKOUT = 'START_GYM_TIMER';
export const ACTION_DISMISS_PROMPT = 'DISMISS_GYM_PROMPT';

/** Configures foreground notification presentation behavior. */
export function configureNotificationHandler(): void {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

/** Registers interactive notification buttons ("Start Workout" / "Not Now"). */
export async function ensureNotificationCategory(): Promise<void> {
  try {
    await Notifications.setNotificationCategoryAsync(GYM_START_PROMPT_CATEGORY, [
      {
        identifier: ACTION_START_WORKOUT,
        buttonTitle: 'Start Timer',
        options: { opensAppToForeground: true },
      },
      {
        identifier: ACTION_DISMISS_PROMPT,
        buttonTitle: 'Not Now',
        options: { opensAppToForeground: false },
      },
    ]);
  } catch {
    // Non-fatal on unsupported environments
  }
}

/** Creates the high-priority Android notification channel and interactive category. */
export async function ensureNotificationChannel(): Promise<void> {
  await ensureNotificationCategory();
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(GYM_NOTIFICATION_CHANNEL_ID, {
    name: 'Gym Arrival Reminders',
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: '#8AB4F8',
  });
}

/** Requests notification permission from the user. */
export async function requestNotificationPermission(): Promise<boolean> {
  await ensureNotificationChannel();
  const existing = await Notifications.getPermissionsAsync();
  if (existing.granted) return true;
  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted;
}

/**
 * Dispatches an arrival confirmation prompt asking "Shall I start today's workout timer?"
 * (or auto-started confirmation when askBeforeStarting is false).
 */
export async function sendGymArrivalNotification(
  websiteUrl: string,
  options?: {
    isTest?: boolean;
    arrivalTime?: string;
    distanceMeters?: number;
    radiusMeters?: number;
    askConfirmation?: boolean;
  }
): Promise<void> {
  await ensureNotificationChannel();
  const isTest = Boolean(options?.isTest);
  const arrivalTime = options?.arrivalTime;
  const distanceMeters = options?.distanceMeters;
  const radiusMeters = options?.radiusMeters ?? 10;
  const askConfirmation = options?.askConfirmation ?? true;

  const distLabel =
    typeof distanceMeters === 'number'
      ? ` (${Math.round(distanceMeters)}m away)`
      : '';

  const title = isTest
    ? 'Gym Check-In: Shall I Start?'
    : askConfirmation
      ? `At Gym${distLabel} — Shall I start?`
      : `Arrived at Gym (${arrivalTime || 'Now'})`;

  const body = isTest
    ? `Within ${radiusMeters}m zone. Tap "Start Timer" to begin today's workout.`
    : askConfirmation
      ? `Detected within ${radiusMeters}m at ${arrivalTime || 'now'}. Tap Start Timer to begin tracking.`
      : `Confirmed within ${radiusMeters}m at ${arrivalTime || 'now'}. Your workout timer is running.`;

  await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      categoryIdentifier: askConfirmation ? GYM_START_PROMPT_CATEGORY : undefined,
      data: {
        openUrl: websiteUrl,
        actionType: 'GYM_START_PROMPT',
        arrivalTime,
        distanceMeters,
      },
      sound: 'default',
    },
    trigger:
      Platform.OS === 'android'
        ? { channelId: GYM_NOTIFICATION_CHANNEL_ID }
        : null,
  });
}

/** Dispatches a completion notification when leaving the gym auto-finishes the session. */
export async function sendGymExitFinishedNotification(
  endTime: string,
  totalSeconds: number
): Promise<void> {
  await ensureNotificationChannel();
  const mins = Math.max(0, Math.round(totalSeconds / 60));
  await Notifications.scheduleNotificationAsync({
    content: {
      title: `Workout Finished (${endTime})`,
      body: `Detected exit from gym. Logged ${mins} min total session duration to cloud.`,
      data: { actionType: 'GYM_EXIT_FINISHED', endTime, totalSeconds },
      sound: 'default',
    },
    trigger:
      Platform.OS === 'android'
        ? { channelId: GYM_NOTIFICATION_CHANNEL_ID }
        : null,
  });
}
