import React, { useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch as RNSwitch,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { BottomSheet, RNHostView } from '@expo/ui';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useGymApp } from '../../context/gym-app-context';
import {
  checkForAppUpdate,
  getCurrentAppVersion,
  openAppUpdateUrl,
} from '../../services/appUpdater';
import { requestLocationPermissions } from '../../services/geofenceTask';
import { requestNotificationPermission } from '../../services/notifications';
import { formatMinutesToHHMM } from '../../storage/settings';
import { THEME_LIST, radius, spacing } from '../../theme';

interface SettingsNavRowProps {
  icon: keyof typeof MaterialIcons.glyphMap;
  iconBg: string;
  iconColor: string;
  title: string;
  subtitle: string;
  badgeText?: string;
  onPress: () => void;
  bgColor: string;
  borderColor: string;
  textColor: string;
  subTextColor: string;
}

function SettingsNavRow({
  icon,
  iconBg,
  iconColor,
  title,
  subtitle,
  badgeText,
  onPress,
  bgColor,
  borderColor,
  textColor,
  subTextColor,
}: SettingsNavRowProps) {
  return (
    <Pressable
      onPress={() => {
        void Haptics.selectionAsync();
        onPress();
      }}
      style={({ pressed }) => [
        styles.navCard,
        {
          backgroundColor: bgColor,
          borderColor,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      <View style={[styles.iconTile, { backgroundColor: iconBg }]}>
        <MaterialIcons name={icon} size={21} color={iconColor} />
      </View>
      <View style={styles.navTextCol}>
        <View style={styles.navTitleRow}>
          <Text style={[styles.navTitle, { color: textColor }]}>{title}</Text>
          {badgeText ? (
            <View style={[styles.navBadge, { backgroundColor: iconBg }]}>
              <Text style={[styles.navBadgeText, { color: iconColor }]}>
                {badgeText}
              </Text>
            </View>
          ) : null}
        </View>
        <Text numberOfLines={2} style={[styles.navSub, { color: subTextColor }]}>
          {subtitle}
        </Text>
      </View>
      <MaterialIcons name="chevron-right" size={22} color={subTextColor} />
    </Pressable>
  );
}

export default function SettingsHubTab() {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const {
    session,
    settings,
    doc,
    theme,
    resolvedWorkoutPlans,
    syncStatus,
    lastSyncedAt,
    refreshing,
    refreshFromCloud,
    updateSettings,
    saveActiveTheme,
    signOut,
  } = useGymApp();

  const [busy, setBusy] = useState(false);
  const [urlSheetOpen, setUrlSheetOpen] = useState(false);
  const [urlDraft, setUrlDraft] = useState(settings.websiteUrl);

  const splitCount = useMemo(
    () => Object.keys(resolvedWorkoutPlans).length,
    [resolvedWorkoutPlans]
  );

  const displayName =
    doc.profileInfo?.name?.trim() ||
    session?.email?.split('@')[0] ||
    'Athlete';
  const avatarInitial = displayName.charAt(0).toUpperCase() || 'L';

  const handleToggleMorningGeofence = async (enable: boolean) => {
    if (busy) return;
    if (enable && (settings.latitude === null || settings.longitude === null)) {
      Alert.alert(
        'Set Gym Location First',
        'Stand at your gym and tap "Capture Exact Gym Spot" first so Android knows your 10m target.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Open GPS Setup',
            onPress: () => router.push('/settings/geofence'),
          },
        ]
      );
      return;
    }

    setBusy(true);
    try {
      if (enable) {
        const loc = await requestLocationPermissions();
        if (!loc.foreground || !loc.background) {
          Alert.alert(
            'Always-Allow Location Needed',
            'Select "Allow all the time" in Location settings so morning gym detection works while closed with zero daytime polling.'
          );
          return;
        }
        const notifOk = await requestNotificationPermission();
        if (!notifOk) {
          Alert.alert(
            'Notification Permission Needed',
            'Enable notifications so we can ask "Shall I start?" when you arrive at the gym.'
          );
          return;
        }
      }
      await updateSettings({ ...settings, enabled: enable });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err) {
      Alert.alert(
        'Setup Error',
        err instanceof Error ? err.message : 'Could not update geofence.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleCheckUpdates = async () => {
    const current = getCurrentAppVersion();
    const info = await checkForAppUpdate();
    if (!info) {
      Alert.alert(
        'Update Check',
        `Current version: v${current}\nCould not reach GitHub Releases right now.`
      );
      return;
    }
    if (info.hasUpdate) {
      Alert.alert(
        'New Update Available',
        `LifeTraker Gym v${info.latestVersion} is available (you have v${info.currentVersion}).`,
        [
          { text: 'Later', style: 'cancel' },
          {
            text: 'Update Now',
            onPress: () => void openAppUpdateUrl(info.downloadUrl),
          },
        ]
      );
    } else {
      Alert.alert(
        'Up to Date',
        `You are running the latest version (v${info.currentVersion}).`
      );
    }
  };

  const handleQuickCaptureSpot = async () => {
    setBusy(true);
    try {
      const fg = await Location.requestForegroundPermissionsAsync();
      if (!fg.granted) {
        Alert.alert(
          'Location Required',
          'Allow precise location access to record your exact gym spot.'
        );
        return;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Highest,
      });
      const lat = Number(pos.coords.latitude.toFixed(6));
      const lng = Number(pos.coords.longitude.toFixed(6));
      const acc = Math.round(pos.coords.accuracy ?? 0);

      await updateSettings({
        ...settings,
        latitude: lat,
        longitude: lng,
      });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert(
        'Exact Gym Spot Saved',
        `Saved ${lat}, ${lng} (GPS accuracy ±${acc}m).\nTrigger radius: ${settings.radiusMeters}m between ${formatMinutesToHHMM(
          settings.morningStartMinutes
        )}–${formatMinutesToHHMM(settings.morningEndMinutes)}.`
      );
    } catch (err) {
      Alert.alert(
        'GPS Error',
        err instanceof Error ? err.message : 'Unable to lock GPS coordinates.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSelectTheme = async (themeId: string) => {
    void Haptics.selectionAsync();
    try {
      await saveActiveTheme(themeId);
    } catch {
      // Theme applied locally cleanly; cloud sync retryable
    }
  };

  const handleSaveServerUrl = async () => {
    const trimmed = urlDraft.trim();
    if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
      Alert.alert('Invalid URL', 'URL must start with https:// or http://');
      return;
    }
    await updateSettings({ ...settings, websiteUrl: trimmed });
    void Haptics.selectionAsync();
    setUrlSheetOpen(false);
  };

  const handleConfirmSignOut = () => {
    Alert.alert(
      'Sign Out',
      'Sign out of this mobile session? Geofence arrival sync will pause until you sign back in.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: () => {
            void signOut();
          },
        },
      ]
    );
  };

  const morningWindowStr = `${formatMinutesToHHMM(
    settings.morningStartMinutes
  )} – ${formatMinutesToHHMM(settings.morningEndMinutes)}`;

  const sheetContentWidth = Math.max(240, windowWidth - 32);

  return (
    <View
      style={[
        styles.root,
        { backgroundColor: theme.bg, paddingTop: insets.top },
      ]}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void refreshFromCloud()}
            tintColor={theme.accent}
            colors={[theme.accent]}
          />
        }
      >
        {/* Header */}
        <View style={styles.headerRow}>
          <View>
            <Text style={[styles.eyebrow, { color: theme.accent }]}>
              WORKSPACE & AUTOMATION
            </Text>
            <Text style={[styles.pageTitle, { color: theme.text }]}>
              Settings
            </Text>
          </View>
          <Pressable
            onPress={() => {
              void Haptics.selectionAsync();
              void refreshFromCloud();
            }}
            style={({ pressed }) => [
              styles.syncChipBtn,
              {
                backgroundColor: theme.bg2,
                borderColor: theme.border2,
                opacity: pressed ? 0.75 : 1,
              },
            ]}
          >
            <MaterialIcons name="sync" size={16} color={theme.accent} />
            <Text style={[styles.syncChipText, { color: theme.text }]}>
              {syncStatus === 'syncing' ? 'Syncing' : 'Sync'}
            </Text>
          </Pressable>
        </View>

        {/* Google Material 3 Account & KPI Card */}
        <View
          style={[
            styles.heroCard,
            {
              backgroundColor: theme.bg2,
              borderColor: theme.border,
            },
          ]}
        >
          <View style={styles.profileRow}>
            <View
              style={[
                styles.avatarCircle,
                { backgroundColor: theme.accentContainer, borderColor: theme.accent },
              ]}
            >
              <Text
                style={[
                  styles.avatarText,
                  { color: theme.onAccentContainer },
                ]}
              >
                {avatarInitial}
              </Text>
            </View>
            <View style={styles.profileInfoCol}>
              <Text style={[styles.profileName, { color: theme.text }]}>
                {displayName}
              </Text>
              <Text numberOfLines={1} style={[styles.profileEmail, { color: theme.text2 }]}>
                {session?.email || 'Cloud Account'}
              </Text>
              <Text style={[styles.profileSyncMeta, { color: theme.text3 }]}>
                {lastSyncedAt
                  ? `Synced at ${new Date(lastSyncedAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}`
                  : 'Connected to gymplaner-e45e0'}
              </Text>
            </View>
          </View>

          <View style={styles.kpiRow}>
            <View style={[styles.kpiPill, { backgroundColor: theme.bg3 }]}>
              <Text style={[styles.kpiVal, { color: theme.accent }]}>
                {splitCount}
              </Text>
              <Text style={[styles.kpiLabel, { color: theme.text2 }]}>
                Splits
              </Text>
            </View>
            <View style={[styles.kpiPill, { backgroundColor: theme.bg3 }]}>
              <Text style={[styles.kpiVal, { color: theme.green }]}>
                {morningWindowStr}
              </Text>
              <Text style={[styles.kpiLabel, { color: theme.text2 }]}>
                GPS Window
              </Text>
            </View>
            <View style={[styles.kpiPill, { backgroundColor: theme.bg3 }]}>
              <Text style={[styles.kpiVal, { color: theme.blue }]}>
                {settings.radiusMeters}m
              </Text>
              <Text style={[styles.kpiLabel, { color: theme.text2 }]}>
                Exact Zone
              </Text>
            </View>
          </View>
        </View>

        {/* Smart Battery-Optimized 10m Geofence Control Card */}
        <View
          style={[
            styles.featureCard,
            {
              backgroundColor: settings.enabled
                ? theme.accentContainer
                : theme.bg2,
              borderColor: settings.enabled ? `${theme.accent}66` : theme.border,
            },
          ]}
        >
          <View style={styles.featureHeaderRow}>
            <View
              style={[
                styles.iconTile,
                {
                  backgroundColor: settings.enabled
                    ? `${theme.accent}24`
                    : theme.bg3,
                },
              ]}
            >
              <MaterialIcons
                name="battery-saver"
                size={22}
                color={settings.enabled ? theme.accent : theme.text2}
              />
            </View>
            <View style={styles.featureTitleCol}>
              <Text
                style={[
                  styles.featureTitle,
                  {
                    color: settings.enabled
                      ? theme.onAccentContainer
                      : theme.text,
                  },
                ]}
              >
                Morning Gym Auto-Check-In
              </Text>
              <Text style={[styles.featureSub, { color: theme.text2 }]}>
                {settings.enabled
                  ? `GPS active only ${morningWindowStr} · Prompts at ≤${settings.radiusMeters}m & auto-finishes on exit`
                  : `Battery saver ready · Enable to prompt at ≤${settings.radiusMeters}m (${morningWindowStr})`}
              </Text>
            </View>
            <RNSwitch
              value={settings.enabled}
              disabled={busy}
              onValueChange={(v) => void handleToggleMorningGeofence(v)}
              trackColor={{ false: theme.bg4, true: `${theme.accent}88` }}
              thumbColor={settings.enabled ? theme.accent : theme.text3}
            />
          </View>

          <View style={styles.featureBtnsRow}>
            <Pressable
              onPress={() => void handleQuickCaptureSpot()}
              disabled={busy}
              style={({ pressed }) => [
                styles.featurePrimaryBtn,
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
              <Text
                style={[styles.featurePrimaryText, { color: theme.onAccent }]}
              >
                {settings.latitude !== null ? 'Update 10m Spot' : 'Set Gym Spot'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => router.push('/settings/geofence')}
              style={({ pressed }) => [
                styles.featureSecondaryBtn,
                {
                  backgroundColor: theme.bg3,
                  borderColor: theme.border2,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <MaterialIcons name="tune" size={16} color={theme.text} />
              <Text style={[styles.featureSecondaryText, { color: theme.text }]}>
                Configure & Test
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Live Color Theme Picker */}
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.sectionTitle, { color: theme.text2 }]}>
              APPEARANCE & MATERIAL THEME
            </Text>
            <Text style={[styles.sectionHint, { color: theme.text3 }]}>
              {theme.name}
            </Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.themeScrollRow}
          >
            {THEME_LIST.map((preset) => {
              const isSelected = preset.id === theme.id;
              return (
                <Pressable
                  key={preset.id}
                  onPress={() => void handleSelectTheme(preset.id)}
                  style={({ pressed }) => [
                    styles.themeCard,
                    {
                      backgroundColor: preset.bg2,
                      borderColor: isSelected ? preset.accent : theme.border,
                      opacity: pressed ? 0.8 : 1,
                    },
                  ]}
                >
                  <View style={styles.swatchRow}>
                    <View
                      style={[
                        styles.swatchDot,
                        { backgroundColor: preset.accent },
                      ]}
                    />
                    <View
                      style={[
                        styles.swatchDot,
                        { backgroundColor: preset.secondary },
                      ]}
                    />
                    {isSelected ? (
                      <MaterialIcons
                        name="check-circle"
                        size={16}
                        color={preset.accent}
                      />
                    ) : null}
                  </View>
                  <Text
                    style={[
                      styles.themeCardName,
                      { color: isSelected ? preset.accent : theme.text },
                    ]}
                  >
                    {preset.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Workouts & Splits Section (Native Editors matching Web) */}
        <View style={styles.sectionBlock}>
          <Text style={[styles.sectionTitle, { color: theme.text2 }]}>
            WORKOUTS & SPLITS
          </Text>

          <SettingsNavRow
            icon="fitness-center"
            iconBg={theme.accentContainer}
            iconColor={theme.accent}
            title="Workout Split Builder"
            badgeText={`${splitCount} splits`}
            subtitle="Inspect & modify every split, create custom routines, add/remove muscle groups & exercises"
            onPress={() => router.push('/settings/splits')}
            bgColor={theme.bg2}
            borderColor={theme.border}
            textColor={theme.text}
            subTextColor={theme.text2}
          />

          <SettingsNavRow
            icon="calendar-month"
            iconBg={theme.blueDim}
            iconColor={theme.blue}
            title="Weekly Schedule Planner"
            subtitle="Customize Monday–Sunday split assignments permanently or for This Week Only"
            onPress={() => router.push('/settings/schedule')}
            bgColor={theme.bg2}
            borderColor={theme.border}
            textColor={theme.text}
            subTextColor={theme.text2}
          />
        </View>

        {/* Lifestyle, Profile & Workspace Settings */}
        <View style={styles.sectionBlock}>
          <Text style={[styles.sectionTitle, { color: theme.text2 }]}>
            PROFILE, TARGETS & WORKSPACE
          </Text>

          <SettingsNavRow
            icon="person"
            iconBg={theme.greenDim}
            iconColor={theme.green}
            title="Profile, Daily Goals & Mood Slider"
            subtitle={`Protein ${doc.profileInfo.dailyProteinTarget}g · Water ${doc.profileInfo.dailyWaterTarget}L · Sleep ${doc.profileInfo.dailySleepTarget}h · Stage labels`}
            onPress={() => router.push('/settings/profile')}
            bgColor={theme.bg2}
            borderColor={theme.border}
            textColor={theme.text}
            subTextColor={theme.text2}
          />

          <SettingsNavRow
            icon="dashboard-customize"
            iconBg={theme.amberDim}
            iconColor={theme.amber}
            title="Full Workspace Settings"
            subtitle="Diet Plan Builder, Budget & Split Categories, Study Subjects, Lucy AI Coach & Backup Export"
            onPress={() => router.push('/settings/workspace')}
            bgColor={theme.bg2}
            borderColor={theme.border}
            textColor={theme.text}
            subTextColor={theme.text2}
          />

          <SettingsNavRow
            icon="smart-toy"
            iconBg={theme.accentContainer}
            iconColor={theme.accent}
            title="Connect External AI Assistant"
            subtitle="Copy Firestore UID, schema rules & AI system prompt for your personal assistant"
            onPress={() => router.push('/settings/ai-guide')}
            bgColor={theme.bg2}
            borderColor={theme.border}
            textColor={theme.text}
            subTextColor={theme.text2}
          />
        </View>

        {/* App Server & Sign Out */}
        <View style={styles.sectionBlock}>
          <Text style={[styles.sectionTitle, { color: theme.text2 }]}>
            APP & ACCOUNT
          </Text>

          <SettingsNavRow
            icon="system-update"
            iconBg={theme.blueDim}
            iconColor={theme.blue}
            title="Check for App Updates"
            subtitle={`Installed version v${getCurrentAppVersion()} · GitHub Releases`}
            onPress={() => void handleCheckUpdates()}
            bgColor={theme.bg2}
            borderColor={theme.border}
            textColor={theme.text}
            subTextColor={theme.text2}
          />

          <SettingsNavRow
            icon="dns"
            iconBg={theme.bg3}
            iconColor={theme.text2}
            title="LifeTraker Server URL"
            subtitle={settings.websiteUrl}
            onPress={() => {
              setUrlDraft(settings.websiteUrl);
              setUrlSheetOpen(true);
            }}
            bgColor={theme.bg2}
            borderColor={theme.border}
            textColor={theme.text}
            subTextColor={theme.text2}
          />

          <Pressable
            onPress={handleConfirmSignOut}
            style={({ pressed }) => [
              styles.signOutCard,
              {
                backgroundColor: theme.redDim,
                borderColor: `${theme.red}55`,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <MaterialIcons name="logout" size={20} color={theme.red} />
            <Text style={[styles.signOutText, { color: theme.red }]}>
              Sign Out of LifeTraker
            </Text>
          </Pressable>
        </View>
      </ScrollView>

      {/* Server URL BottomSheet */}
      <BottomSheet
        isPresented={urlSheetOpen}
        onDismiss={() => setUrlSheetOpen(false)}
        containerColor={theme.bg2}
        contentColor={theme.text}
      >
        <RNHostView matchContents>
          <View style={[styles.sheetBody, { width: sheetContentWidth }]}>
            <View style={styles.sheetHeader}>
              <Text style={[styles.sheetTitle, { color: theme.text }]}>
                LifeTraker Server URL
              </Text>
              <Pressable onPress={() => setUrlSheetOpen(false)} hitSlop={8}>
                <MaterialIcons name="close" size={20} color={theme.text2} />
              </Pressable>
            </View>

            <TextInput
              value={urlDraft}
              onChangeText={setUrlDraft}
              placeholder="https://gym-planer.vercel.app"
              placeholderTextColor={theme.text3}
              autoCapitalize="none"
              keyboardType="url"
              disableFullscreenUI
              style={[
                styles.urlInput,
                {
                  backgroundColor: theme.bg,
                  borderColor: theme.border2,
                  color: theme.text,
                },
              ]}
            />

            <Pressable
              onPress={() => void handleSaveServerUrl()}
              style={({ pressed }) => [
                styles.saveUrlBtn,
                { backgroundColor: theme.accent, opacity: pressed ? 0.85 : 1 },
              ]}
            >
              <Text style={[styles.saveUrlText, { color: theme.onAccent }]}>
                Save Website URL
              </Text>
            </Pressable>
          </View>
        </RNHostView>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.lg,
    paddingBottom: spacing.xxxl + 20,
    gap: spacing.xl,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  pageTitle: {
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  syncChipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: radius.full,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  syncChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  heroCard: {
    borderWidth: 1,
    borderRadius: radius.xxl,
    padding: spacing.lg,
    gap: spacing.lg,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  avatarCircle: {
    width: 52,
    height: 52,
    borderRadius: radius.full,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 22,
    fontWeight: '900',
  },
  profileInfoCol: {
    flex: 1,
    gap: 2,
  },
  profileName: {
    fontSize: 18,
    fontWeight: '800',
  },
  profileEmail: {
    fontSize: 13,
    fontWeight: '500',
  },
  profileSyncMeta: {
    fontSize: 11,
    fontWeight: '600',
  },
  kpiRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  kpiPill: {
    flex: 1,
    borderRadius: radius.lg,
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 2,
  },
  kpiVal: {
    fontSize: 13,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  kpiLabel: {
    fontSize: 10,
    fontWeight: '600',
  },
  featureCard: {
    borderWidth: 1,
    borderRadius: radius.xxl,
    padding: spacing.lg,
    gap: spacing.md,
  },
  featureHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  featureTitleCol: {
    flex: 1,
    gap: 2,
  },
  featureTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  featureSub: {
    fontSize: 12,
    lineHeight: 17,
  },
  featureBtnsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  featurePrimaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: radius.full,
    paddingVertical: 11,
  },
  featurePrimaryText: {
    fontSize: 13,
    fontWeight: '800',
  },
  featureSecondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: radius.full,
    paddingVertical: 11,
  },
  featureSecondaryText: {
    fontSize: 13,
    fontWeight: '700',
  },
  sectionBlock: {
    gap: spacing.sm,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.9,
    paddingHorizontal: 4,
    marginBottom: 2,
  },
  sectionHint: {
    fontSize: 11,
    fontWeight: '600',
  },
  themeScrollRow: {
    gap: spacing.sm,
    paddingVertical: 2,
  },
  themeCard: {
    width: 124,
    borderWidth: 1.5,
    borderRadius: radius.xl,
    padding: spacing.md,
    gap: spacing.sm,
  },
  swatchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  swatchDot: {
    width: 14,
    height: 14,
    borderRadius: radius.full,
  },
  themeCardName: {
    fontSize: 12,
    fontWeight: '800',
  },
  navCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderWidth: 1,
    borderRadius: radius.xl,
    padding: spacing.md,
  },
  iconTile: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navTextCol: {
    flex: 1,
    gap: 3,
  },
  navTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  navTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  navBadge: {
    borderRadius: radius.full,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  navBadgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  navSub: {
    fontSize: 12,
    lineHeight: 17,
  },
  signOutCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: radius.xl,
    paddingVertical: 14,
    marginTop: 4,
  },
  signOutText: {
    fontSize: 14,
    fontWeight: '800',
  },
  sheetBody: {
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  urlInput: {
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    fontSize: 14,
  },
  saveUrlBtn: {
    borderRadius: radius.full,
    paddingVertical: 13,
    alignItems: 'center',
  },
  saveUrlText: {
    fontSize: 14,
    fontWeight: '800',
  },
});
