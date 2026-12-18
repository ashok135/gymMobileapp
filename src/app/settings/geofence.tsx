import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Switch as RNSwitch,
  Text,
  View,
} from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import {
  FocusableInput,
  KeyboardScrollView,
} from '../../components/keyboard-scroll-view';
import { useGymApp } from '../../context/gym-app-context';
import {
  finishWorkoutOnExitInFirestore,
  writeBackgroundArrivalToFirestore,
} from '../../services/firebaseSync';
import {
  type PermissionSummary,
  getPermissionSummary,
  requestLocationPermissions,
} from '../../services/geofenceTask';
import {
  requestNotificationPermission,
  sendGymArrivalNotification,
  sendGymExitFinishedNotification,
} from '../../services/notifications';
import {
  calculateDistanceMeters,
  clearActiveWorkoutState,
  clearLastNotifiedDate,
  formatMinutesToHHMM,
  getLastNotifiedDate,
  getTodayDateKey,
  parseHHMMToMinutes,
  savePendingCheckIn,
} from '../../storage/settings';
import { radius, spacing } from '../../theme';

const RADIUS_PRESETS = [10, 15, 25, 50] as const;

export default function GeofenceConfigScreen() {
  const {
    session,
    settings,
    doc,
    theme,
    updateSettings,
    consumePendingCheckIn,
  } = useGymApp();

  const [latDraft, setLatDraft] = useState(
    settings.latitude !== null ? String(settings.latitude) : ''
  );
  const [lngDraft, setLngDraft] = useState(
    settings.longitude !== null ? String(settings.longitude) : ''
  );
  const [radiusDraft, setRadiusDraft] = useState(String(settings.radiusMeters));
  const [startDraft, setStartDraft] = useState(
    formatMinutesToHHMM(settings.morningStartMinutes)
  );
  const [endDraft, setEndDraft] = useState(
    formatMinutesToHHMM(settings.morningEndMinutes)
  );
  const [enabledDraft, setEnabledDraft] = useState(settings.enabled);
  const [askPromptDraft, setAskPromptDraft] = useState(
    settings.askBeforeStarting
  );
  const [autoExitDraft, setAutoExitDraft] = useState(settings.autoFinishOnExit);

  const [permissions, setPermissions] = useState<PermissionSummary | null>(
    null
  );
  const [lastNotified, setLastNotified] = useState<string | null>(null);
  const [liveDistance, setLiveDistance] = useState<{
    meters: number;
    accuracy: number;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  const refreshStatus = useCallback(async () => {
    const [summary, lastDate] = await Promise.all([
      getPermissionSummary(),
      getLastNotifiedDate(),
    ]);
    setPermissions(summary);
    setLastNotified(lastDate);
  }, []);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus, settings]);

  useEffect(() => {
    setLatDraft(settings.latitude !== null ? String(settings.latitude) : '');
    setLngDraft(settings.longitude !== null ? String(settings.longitude) : '');
    setRadiusDraft(String(settings.radiusMeters));
    setStartDraft(formatMinutesToHHMM(settings.morningStartMinutes));
    setEndDraft(formatMinutesToHHMM(settings.morningEndMinutes));
    setEnabledDraft(settings.enabled);
    setAskPromptDraft(settings.askBeforeStarting);
    setAutoExitDraft(settings.autoFinishOnExit);
  }, [settings]);

  const handleCaptureExactSpot = async () => {
    setBusy(true);
    try {
      const fg = await Location.requestForegroundPermissionsAsync();
      if (!fg.granted) {
        Alert.alert(
          'Location Needed',
          'Allow precise GPS permission to capture your exact 10m gym location.'
        );
        return;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Highest,
      });
      const lat = Number(pos.coords.latitude.toFixed(6));
      const lng = Number(pos.coords.longitude.toFixed(6));
      const acc = Math.round(pos.coords.accuracy ?? 0);

      setLatDraft(String(lat));
      setLngDraft(String(lng));
      setLiveDistance({ meters: 0, accuracy: acc });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert(
        'GPS Spot Captured',
        `Coordinates: ${lat}, ${lng} (±${acc}m accuracy).\nTap "Save Configuration" below to apply.`
      );
    } catch (err) {
      Alert.alert(
        'GPS Error',
        err instanceof Error ? err.message : 'Unable to lock GPS fix.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleCheckCurrentDistance = async () => {
    const targetLat = Number(latDraft.trim());
    const targetLng = Number(lngDraft.trim());
    if (
      !latDraft.trim() ||
      !lngDraft.trim() ||
      Number.isNaN(targetLat) ||
      Number.isNaN(targetLng)
    ) {
      Alert.alert(
        'No Coordinates Entered',
        'Capture or enter your gym coordinates first.'
      );
      return;
    }

    setBusy(true);
    try {
      const fg = await Location.requestForegroundPermissionsAsync();
      if (!fg.granted) return;
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Highest,
      });
      const dist = calculateDistanceMeters(
        pos.coords.latitude,
        pos.coords.longitude,
        targetLat,
        targetLng
      );
      setLiveDistance({
        meters: Math.round(dist),
        accuracy: Math.round(pos.coords.accuracy ?? 0),
      });
      void Haptics.selectionAsync();
    } catch (err) {
      Alert.alert(
        'Distance Check Failed',
        err instanceof Error ? err.message : 'Unable to read GPS.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSave = async () => {
    const parsedLat = latDraft.trim() ? Number(latDraft.trim()) : null;
    const parsedLng = lngDraft.trim() ? Number(lngDraft.trim()) : null;

    if (enabledDraft && (parsedLat === null || parsedLng === null)) {
      Alert.alert(
        'Gym Spot Required',
        'Tap "Capture Exact Spot Now" at your gym before enabling.'
      );
      return;
    }
    if (
      (parsedLat !== null &&
        (Number.isNaN(parsedLat) || Math.abs(parsedLat) > 90)) ||
      (parsedLng !== null &&
        (Number.isNaN(parsedLng) || Math.abs(parsedLng) > 180))
    ) {
      Alert.alert('Invalid Coordinates', 'Check Latitude and Longitude values.');
      return;
    }

    const parsedRadius = Number(radiusDraft.trim());
    if (Number.isNaN(parsedRadius) || parsedRadius < 5 || parsedRadius > 1000) {
      Alert.alert(
        'Invalid Radius',
        'Exact arrival radius must be between 5 and 1000 meters.'
      );
      return;
    }

    const startMins = parseHHMMToMinutes(startDraft);
    const endMins = parseHHMMToMinutes(endDraft);
    if (startMins === null || endMins === null) {
      Alert.alert(
        'Invalid Time Window',
        'Use 24-hour HH:MM format (e.g. 06:00 and 10:00).'
      );
      return;
    }

    setBusy(true);
    try {
      if (enabledDraft) {
        const loc = await requestLocationPermissions();
        if (!loc.foreground || !loc.background) {
          Alert.alert(
            'Always-Allow Location Required',
            'Android requires "Allow all the time" location access so arrival detection works while closed.'
          );
          await refreshStatus();
          return;
        }
        const notifOk = await requestNotificationPermission();
        if (!notifOk) {
          Alert.alert(
            'Notifications Needed',
            'Allow notifications so the "Shall I start?" prompt pops cleanly.'
          );
          await refreshStatus();
          return;
        }
      }

      await updateSettings({
        ...settings,
        latitude: parsedLat,
        longitude: parsedLng,
        radiusMeters: Math.round(parsedRadius),
        morningStartMinutes: startMins,
        morningEndMinutes: endMins,
        enabled: enabledDraft,
        askBeforeStarting: askPromptDraft,
        autoFinishOnExit: autoExitDraft,
      });

      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await refreshStatus();
      Alert.alert(
        'Saved',
        enabledDraft
          ? `Morning check-in active ${startDraft}–${endDraft} within ${Math.round(
              parsedRadius
            )}m.`
          : 'Geofence settings saved cleanly (monitoring paused).'
      );
    } catch (err) {
      Alert.alert(
        'Save Failed',
        err instanceof Error ? err.message : 'Unable to save geofence settings.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleTestPromptNotification = async () => {
    const ok = await requestNotificationPermission();
    if (!ok) {
      Alert.alert('Notifications Blocked', 'Enable notifications first.');
      return;
    }
    const now = new Date();
    const hhmm = formatMinutesToHHMM(now.getHours() * 60 + now.getMinutes());
    await sendGymArrivalNotification(settings.websiteUrl, {
      isTest: true,
      arrivalTime: hhmm,
      distanceMeters: 6,
      radiusMeters: Number(radiusDraft) || settings.radiusMeters,
      askConfirmation: askPromptDraft,
    });
  };

  const handleSimulateArrivalPrompt = async () => {
    setBusy(true);
    try {
      const now = new Date();
      const todayKey = getTodayDateKey(now);
      const startTime = formatMinutesToHHMM(
        now.getHours() * 60 + now.getMinutes()
      );
      const arrivedAt = now.getTime();

      if (askPromptDraft) {
        await savePendingCheckIn({
          dateKey: todayKey,
          startTime,
          arrivedAt,
          syncedToFirestore: false,
          action: 'prompt',
          awaitingConfirmation: true,
          distanceMeters: Number(radiusDraft) || settings.radiusMeters,
        });
      } else {
        await savePendingCheckIn({
          dateKey: todayKey,
          startTime,
          arrivedAt,
          syncedToFirestore: false,
          action: 'start',
          awaitingConfirmation: false,
          distanceMeters: Number(radiusDraft) || settings.radiusMeters,
        });
        if (session) {
          await writeBackgroundArrivalToFirestore(
            session,
            todayKey,
            startTime,
            arrivedAt
          ).catch(() => {});
        }
      }

      await consumePendingCheckIn();
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.navigate('/(tabs)');
    } finally {
      setBusy(false);
    }
  };

  const handleSimulateExitFinish = async () => {
    setBusy(true);
    try {
      const now = new Date();
      const todayKey = getTodayDateKey(now);
      const endTime = formatMinutesToHHMM(
        now.getHours() * 60 + now.getMinutes()
      );
      const todayMeta = doc.meta[todayKey];
      const elapsed =
        todayMeta?.timerRunning && todayMeta.timerStartedAt
          ? Math.max(
              0,
              Math.floor((now.getTime() - todayMeta.timerStartedAt) / 1000)
            )
          : Number(todayMeta?.timerElapsedSeconds || 0);

      if (elapsed <= 0 && !todayMeta?.timerRunning) {
        Alert.alert(
          'No Active Session',
          'Start or pause the workout timer on Today first, then test exit auto-finish.'
        );
        return;
      }

      let finalSeconds = elapsed;
      if (session) {
        const res = await finishWorkoutOnExitInFirestore(
          session,
          todayKey,
          endTime,
          elapsed
        );
        finalSeconds = res.finalSeconds;
      }

      await savePendingCheckIn({
        dateKey: todayKey,
        startTime: todayMeta?.start || endTime,
        arrivedAt: now.getTime(),
        syncedToFirestore: Boolean(session),
        action: 'finish',
        endTime,
        finalElapsedSeconds: finalSeconds,
      });
      await clearActiveWorkoutState();
      await sendGymExitFinishedNotification(endTime, finalSeconds);
      await consumePendingCheckIn();
      router.navigate('/(tabs)');
    } catch (err) {
      Alert.alert(
        'Test Error',
        err instanceof Error ? err.message : 'Unable to finish test session.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleResetLock = async () => {
    await clearLastNotifiedDate();
    await refreshStatus();
    void Haptics.selectionAsync();
    Alert.alert('Lock Cleared', "Today's once-per-day arrival lock was cleared.");
  };

  const numericRadius = Number(radiusDraft) || 10;

  return (
    <View style={[styles.root, { backgroundColor: theme.bg }]}>
      <KeyboardScrollView
        contentContainerStyle={styles.scrollContent}
        extraBottomPadding={spacing.xxxl + 24}
      >
        {/* Battery Optimization Callout */}
        <View
          style={[
            styles.batteryCard,
            {
              backgroundColor: theme.accentContainer,
              borderColor: `${theme.accent}55`,
            },
          ]}
        >
          <MaterialIcons name="bolt" size={22} color={theme.accent} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[styles.batteryTitle, { color: theme.onAccentContainer }]}>
              Zero-Drain Windowed GPS
            </Text>
            <Text style={[styles.batteryBody, { color: theme.text2 }]}>
              OS wake fence sleeps passively outside {startDraft}–{endDraft}. Precision GPS only checks inside that window to confirm within {radiusDraft}m, and turns off immediately on exit or notification.
            </Text>
          </View>
        </View>

        {/* Exact Spot & Live Distance Tester */}
        <View
          style={[
            styles.card,
            { backgroundColor: theme.bg2, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.sectionLabel, { color: theme.accent }]}>
            1. EXACT GYM COORDINATES
          </Text>

          <View style={styles.btnPairRow}>
            <Pressable
              onPress={() => void handleCaptureExactSpot()}
              disabled={busy}
              style={({ pressed }) => [
                styles.primaryActionBtn,
                {
                  backgroundColor: theme.accent,
                  opacity: busy || pressed ? 0.8 : 1,
                },
              ]}
            >
              <MaterialIcons
                name="my-location"
                size={16}
                color={theme.onAccent}
              />
              <Text style={[styles.primaryActionText, { color: theme.onAccent }]}>
                Set Current Spot
              </Text>
            </Pressable>

            <Pressable
              onPress={() => void handleCheckCurrentDistance()}
              disabled={busy}
              style={({ pressed }) => [
                styles.secondaryActionBtn,
                {
                  backgroundColor: theme.bg3,
                  borderColor: theme.border2,
                  opacity: busy || pressed ? 0.75 : 1,
                },
              ]}
            >
              <MaterialIcons name="straighten" size={16} color={theme.text} />
              <Text style={[styles.secondaryActionText, { color: theme.text }]}>
                Test Distance
              </Text>
            </Pressable>
          </View>

          {liveDistance ? (
            <View
              style={[
                styles.distanceBadge,
                {
                  backgroundColor:
                    liveDistance.meters <= numericRadius
                      ? theme.greenDim
                      : theme.amberDim,
                  borderColor:
                    liveDistance.meters <= numericRadius
                      ? `${theme.green}55`
                      : `${theme.amber}55`,
                },
              ]}
            >
              <Text
                style={{
                  color:
                    liveDistance.meters <= numericRadius
                      ? theme.green
                      : theme.amber,
                  fontSize: 12,
                  fontWeight: '800',
                }}
              >
                {liveDistance.meters <= numericRadius
                  ? `INSIDE ${numericRadius}m ZONE (${liveDistance.meters}m away · GPS ±${liveDistance.accuracy}m)`
                  : `${liveDistance.meters}m away from saved gym spot (GPS ±${liveDistance.accuracy}m)`}
              </Text>
            </View>
          ) : null}

          <View style={styles.pairRow}>
            <View style={styles.pairCol}>
              <Text style={[styles.fieldLabel, { color: theme.text3 }]}>
                LATITUDE
              </Text>
              <FocusableInput
                value={latDraft}
                onChangeText={setLatDraft}
                placeholder="Stand at gym & capture"
                placeholderTextColor={theme.text3}
                keyboardType="numbers-and-punctuation"
                style={[
                  styles.input,
                  {
                    backgroundColor: theme.bg,
                    borderColor: theme.border2,
                    color: theme.text,
                  },
                ]}
              />
            </View>
            <View style={styles.pairCol}>
              <Text style={[styles.fieldLabel, { color: theme.text3 }]}>
                LONGITUDE
              </Text>
              <FocusableInput
                value={lngDraft}
                onChangeText={setLngDraft}
                placeholder="Stand at gym & capture"
                placeholderTextColor={theme.text3}
                keyboardType="numbers-and-punctuation"
                style={[
                  styles.input,
                  {
                    backgroundColor: theme.bg,
                    borderColor: theme.border2,
                    color: theme.text,
                  },
                ]}
              />
            </View>
          </View>
        </View>

        {/* Window & Exact 10m Radius */}
        <View
          style={[
            styles.card,
            { backgroundColor: theme.bg2, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.sectionLabel, { color: theme.accent }]}>
            2. MORNING GPS WINDOW & RADIUS
          </Text>

          <View style={styles.pairRow}>
            <View style={styles.pairCol}>
              <Text style={[styles.fieldLabel, { color: theme.text3 }]}>
                START (24H)
              </Text>
              <FocusableInput
                value={startDraft}
                onChangeText={setStartDraft}
                placeholder="06:00"
                placeholderTextColor={theme.text3}
                style={[
                  styles.input,
                  {
                    backgroundColor: theme.bg,
                    borderColor: theme.border2,
                    color: theme.text,
                  },
                ]}
              />
            </View>
            <View style={styles.pairCol}>
              <Text style={[styles.fieldLabel, { color: theme.text3 }]}>
                END (24H)
              </Text>
              <FocusableInput
                value={endDraft}
                onChangeText={setEndDraft}
                placeholder="10:00"
                placeholderTextColor={theme.text3}
                style={[
                  styles.input,
                  {
                    backgroundColor: theme.bg,
                    borderColor: theme.border2,
                    color: theme.text,
                  },
                ]}
              />
            </View>
          </View>

          <View style={styles.chipsRow}>
            {[
              { label: '06:00 – 10:00', s: '06:00', e: '10:00' },
              { label: '05:30 – 09:30', s: '05:30', e: '09:30' },
              { label: '06:00 – 11:00', s: '06:00', e: '11:00' },
            ].map((w) => (
              <Pressable
                key={w.label}
                onPress={() => {
                  setStartDraft(w.s);
                  setEndDraft(w.e);
                }}
                style={[
                  styles.presetChip,
                  {
                    backgroundColor:
                      startDraft === w.s && endDraft === w.e
                        ? theme.accentContainer
                        : theme.bg3,
                    borderColor:
                      startDraft === w.s && endDraft === w.e
                        ? theme.accent
                        : theme.border2,
                  },
                ]}
              >
                <Text
                  style={{
                    color:
                      startDraft === w.s && endDraft === w.e
                        ? theme.accent
                        : theme.text2,
                    fontSize: 11,
                    fontWeight: '700',
                  }}
                >
                  {w.label}
                </Text>
              </Pressable>
            ))}
          </View>

          <View style={{ gap: 6 }}>
            <Text style={[styles.fieldLabel, { color: theme.text3 }]}>
              EXACT TRIGGER RADIUS (METERS)
            </Text>
            <View style={styles.chipsRow}>
              {RADIUS_PRESETS.map((m) => (
                <Pressable
                  key={m}
                  onPress={() => setRadiusDraft(String(m))}
                  style={[
                    styles.presetChip,
                    {
                      backgroundColor:
                        radiusDraft === String(m)
                          ? theme.accentContainer
                          : theme.bg3,
                      borderColor:
                        radiusDraft === String(m)
                          ? theme.accent
                          : theme.border2,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color:
                        radiusDraft === String(m) ? theme.accent : theme.text2,
                      fontSize: 12,
                      fontWeight: '800',
                    }}
                  >
                    {m}m
                  </Text>
                </Pressable>
              ))}
              <FocusableInput
                value={radiusDraft}
                onChangeText={setRadiusDraft}
                keyboardType="number-pad"
                style={[
                  styles.radiusInput,
                  {
                    backgroundColor: theme.bg,
                    borderColor: theme.border2,
                    color: theme.text,
                  },
                ]}
              />
            </View>
          </View>
        </View>

        {/* Toggles */}
        <View
          style={[
            styles.card,
            { backgroundColor: theme.bg2, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.sectionLabel, { color: theme.accent }]}>
            3. AUTOMATION BEHAVIOR
          </Text>

          <View style={styles.switchRow}>
            <View style={styles.switchTextCol}>
              <Text style={[styles.switchTitle, { color: theme.text }]}>
                Enable Morning Geofence
              </Text>
              <Text style={[styles.switchSub, { color: theme.text2 }]}>
                Turns on 06:00–10:00 battery-safe detection
              </Text>
            </View>
            <RNSwitch
              value={enabledDraft}
              onValueChange={setEnabledDraft}
              trackColor={{ false: theme.bg4, true: `${theme.accent}88` }}
              thumbColor={enabledDraft ? theme.accent : theme.text3}
            />
          </View>

          <View style={styles.switchRow}>
            <View style={styles.switchTextCol}>
              <Text style={[styles.switchTitle, { color: theme.text }]}>
                Ask &ldquo;Shall I start?&rdquo; Prompt
              </Text>
              <Text style={[styles.switchSub, { color: theme.text2 }]}>
                Pops interactive Start/Dismiss notification at ≤{radiusDraft}m
              </Text>
            </View>
            <RNSwitch
              value={askPromptDraft}
              onValueChange={setAskPromptDraft}
              trackColor={{ false: theme.bg4, true: `${theme.accent}88` }}
              thumbColor={askPromptDraft ? theme.accent : theme.text3}
            />
          </View>

          <View style={styles.switchRow}>
            <View style={styles.switchTextCol}>
              <Text style={[styles.switchTitle, { color: theme.text }]}>
                Auto-Finish When Leaving Gym
              </Text>
              <Text style={[styles.switchSub, { color: theme.text2 }]}>
                Stamps end time & logs duration when you exit the gym
              </Text>
            </View>
            <RNSwitch
              value={autoExitDraft}
              onValueChange={setAutoExitDraft}
              trackColor={{ false: theme.bg4, true: `${theme.accent}88` }}
              thumbColor={autoExitDraft ? theme.accent : theme.text3}
            />
          </View>

          <Pressable
            onPress={() => void handleSave()}
            disabled={busy}
            style={({ pressed }) => [
              styles.saveFullBtn,
              {
                backgroundColor: theme.accent,
                opacity: busy || pressed ? 0.82 : 1,
              },
            ]}
          >
            {busy ? (
              <ActivityIndicator size="small" color={theme.onAccent} />
            ) : (
              <Text style={[styles.saveFullText, { color: theme.onAccent }]}>
                Save & Apply Geofence
              </Text>
            )}
          </Pressable>
        </View>

        {/* Permissions & Testing */}
        <View
          style={[
            styles.card,
            { backgroundColor: theme.bg2, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.sectionLabel, { color: theme.accent }]}>
            4. PERMISSIONS & LIVE TESTS
          </Text>

          <Text style={[styles.permText, { color: theme.text2 }]}>
            {permissions
              ? `Precise GPS: ${permissions.foregroundLocation ? 'OK' : 'Off'}  ·  Always-Allow BG: ${
                  permissions.backgroundLocation ? 'OK' : 'Off'
                }  ·  Notifications: ${
                  permissions.notifications ? 'OK' : 'Off'
                }  ·  Geofence: ${permissions.geofenceActive ? 'Active' : 'Idle'}`
              : 'Checking Android permissions...'}
          </Text>
          <Text style={[styles.permText, { color: theme.text3 }]}>
            Daily arrival lock: {lastNotified ? `Triggered (${lastNotified})` : 'Ready'}
          </Text>

          <View style={styles.diagStack}>
            <Pressable
              onPress={() => void handleTestPromptNotification()}
              style={[
                styles.diagBtn,
                { backgroundColor: theme.bg3, borderColor: theme.border2 },
              ]}
            >
              <MaterialIcons
                name="notifications-active"
                size={18}
                color={theme.accent}
              />
              <Text style={[styles.diagBtnText, { color: theme.text }]}>
                Test &ldquo;Shall I start?&rdquo; Notification
              </Text>
            </Pressable>

            <Pressable
              onPress={() => void handleSimulateArrivalPrompt()}
              style={[
                styles.diagBtn,
                { backgroundColor: theme.bg3, borderColor: theme.border2 },
              ]}
            >
              <MaterialIcons name="play-circle" size={18} color={theme.green} />
              <Text style={[styles.diagBtnText, { color: theme.text }]}>
                Simulate 10m Arrival Prompt on Today
              </Text>
            </Pressable>

            <Pressable
              onPress={() => void handleSimulateExitFinish()}
              style={[
                styles.diagBtn,
                { backgroundColor: theme.bg3, borderColor: theme.border2 },
              ]}
            >
              <MaterialIcons name="logout" size={18} color={theme.blue} />
              <Text style={[styles.diagBtnText, { color: theme.text }]}>
                Simulate Leaving Gym (Auto-Finish Timer)
              </Text>
            </Pressable>

            <Pressable
              onPress={() => void handleResetLock()}
              style={[
                styles.diagBtn,
                { backgroundColor: theme.bg3, borderColor: theme.border2 },
              ]}
            >
              <MaterialIcons name="lock-open" size={18} color={theme.amber} />
              <Text style={[styles.diagBtnText, { color: theme.text }]}>
                Clear Today&apos;s Once-Per-Day Lock
              </Text>
            </Pressable>
          </View>
        </View>
      </KeyboardScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scrollContent: {
    padding: spacing.lg,
    paddingBottom: spacing.xxxl + 24,
    gap: spacing.lg,
  },
  batteryCard: {
    flexDirection: 'row',
    gap: spacing.md,
    borderWidth: 1,
    borderRadius: radius.xl,
    padding: spacing.lg,
    alignItems: 'flex-start',
  },
  batteryTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  batteryBody: {
    fontSize: 12,
    lineHeight: 18,
  },
  card: {
    borderWidth: 1,
    borderRadius: radius.xxl,
    padding: spacing.lg,
    gap: spacing.md,
  },
  sectionLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  btnPairRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  primaryActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: radius.full,
    paddingVertical: 11,
  },
  primaryActionText: {
    fontSize: 13,
    fontWeight: '800',
  },
  secondaryActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: radius.full,
    paddingVertical: 11,
  },
  secondaryActionText: {
    fontSize: 13,
    fontWeight: '700',
  },
  distanceBadge: {
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  pairRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  pairCol: {
    flex: 1,
    gap: 5,
  },
  fieldLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  input: {
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    fontSize: 14,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  presetChip: {
    borderWidth: 1,
    borderRadius: radius.full,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  radiusInput: {
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 6,
    fontSize: 13,
    minWidth: 66,
    textAlign: 'center',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  switchTextCol: {
    flex: 1,
    gap: 2,
  },
  switchTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  switchSub: {
    fontSize: 12,
    lineHeight: 16,
  },
  saveFullBtn: {
    marginTop: 4,
    borderRadius: radius.full,
    paddingVertical: 14,
    alignItems: 'center',
  },
  saveFullText: {
    fontSize: 14,
    fontWeight: '800',
  },
  permText: {
    fontSize: 12,
    lineHeight: 18,
  },
  diagStack: {
    gap: spacing.sm,
  },
  diagBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
  },
  diagBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
