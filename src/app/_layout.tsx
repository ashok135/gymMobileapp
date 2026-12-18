import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  DarkTheme,
  ThemeProvider,
  router,
  useSegments,
} from 'expo-router';
import { Stack } from 'expo-router/stack';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GymAppProvider, useGymApp } from '../context/gym-app-context';
import {
  type AppUpdateInfo,
  checkForAppUpdate,
  dismissVersionPrompt,
  openAppUpdateUrl,
  wasVersionDismissed,
} from '../services/appUpdater';
import { configureNotificationHandler } from '../services/notifications';

configureNotificationHandler();

function RootNavigator() {
  const { ready, session, theme } = useGymApp();
  const segments = useSegments();
  const [updateInfo, setUpdateInfo] = useState<AppUpdateInfo | null>(null);

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    void (async () => {
      const info = await checkForAppUpdate();
      if (!cancelled && info?.hasUpdate) {
        const dismissed = await wasVersionDismissed(info.latestVersion);
        if (!cancelled && !dismissed) {
          setUpdateInfo(info);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [ready]);

  useEffect(() => {
    if (!ready) return;
    const inSignIn = segments[0] === 'sign-in';
    if (!session && !inSignIn) {
      router.replace('/sign-in');
    } else if (session && inSignIn) {
      router.replace('/(tabs)');
    }
  }, [ready, session, segments]);

  if (!ready) {
    return (
      <View style={[styles.splash, { backgroundColor: theme.bg }]}>
        <StatusBar style="light" />
        <ActivityIndicator size="large" color={theme.accent} />
      </View>
    );
  }

  const subScreenHeaderOptions = {
    headerShown: true,
    headerStyle: { backgroundColor: theme.bg2 },
    headerTintColor: theme.text,
    headerShadowVisible: false,
    contentStyle: { backgroundColor: theme.bg },
  };

  return (
    <ThemeProvider value={DarkTheme}>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.bg },
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="sign-in" />
        <Stack.Screen
          name="settings/splits"
          options={{ ...subScreenHeaderOptions, title: 'Workout Split Builder' }}
        />
        <Stack.Screen
          name="settings/schedule"
          options={{
            ...subScreenHeaderOptions,
            title: 'Weekly Schedule Planner',
          }}
        />
        <Stack.Screen
          name="settings/geofence"
          options={{
            ...subScreenHeaderOptions,
            title: 'Smart Check-In & GPS (10m)',
          }}
        />
        <Stack.Screen
          name="settings/profile"
          options={{
            ...subScreenHeaderOptions,
            title: 'Profile, Targets & Mood',
          }}
        />
        <Stack.Screen
          name="settings/workspace"
          options={{
            ...subScreenHeaderOptions,
            title: 'Workspace Settings',
          }}
        />
        <Stack.Screen
          name="settings/ai-guide"
          options={{
            ...subScreenHeaderOptions,
            title: 'AI Database Connection',
          }}
        />
      </Stack>

      <Modal
        visible={Boolean(updateInfo)}
        transparent
        animationType="fade"
        onRequestClose={() => setUpdateInfo(null)}
      >
        <View style={styles.updateBackdrop}>
          <View
            style={[
              styles.updateCard,
              { backgroundColor: theme.bg2, borderColor: theme.border2 },
            ]}
          >
            <Text style={[styles.updateEyebrow, { color: theme.accent }]}>
              NEW VERSION AVAILABLE
            </Text>
            <Text style={[styles.updateTitle, { color: theme.text }]}>
              LifeTraker Gym v{updateInfo?.latestVersion}
            </Text>
            <Text style={[styles.updateBody, { color: theme.text2 }]}>
              You are currently on v{updateInfo?.currentVersion}. Download the
              latest APK release from GitHub to get the newest fixes and
              features.
            </Text>
            <View style={styles.updateActions}>
              <Pressable
                onPress={() => {
                  const ver = updateInfo?.latestVersion;
                  setUpdateInfo(null);
                  if (ver) void dismissVersionPrompt(ver);
                }}
                style={({ pressed }) => [
                  styles.updateLaterBtn,
                  {
                    borderColor: theme.border2,
                    opacity: pressed ? 0.75 : 1,
                  },
                ]}
              >
                <Text style={[styles.updateLaterText, { color: theme.text2 }]}>
                  Later
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  const url = updateInfo?.downloadUrl;
                  setUpdateInfo(null);
                  if (url) void openAppUpdateUrl(url);
                }}
                style={({ pressed }) => [
                  styles.updateNowBtn,
                  {
                    backgroundColor: theme.accent,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                <Text style={[styles.updateNowText, { color: theme.onAccent }]}>
                  Update Now
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <GymAppProvider>
        <RootNavigator />
      </GymAppProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  updateBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  updateCard: {
    width: '100%',
    maxWidth: 380,
    borderWidth: 1,
    borderRadius: 20,
    padding: 20,
    gap: 10,
  },
  updateEyebrow: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  updateTitle: {
    fontSize: 20,
    fontWeight: '800',
  },
  updateBody: {
    fontSize: 13,
    lineHeight: 19,
  },
  updateActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  updateLaterBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  updateLaterText: {
    fontSize: 14,
    fontWeight: '700',
  },
  updateNowBtn: {
    flex: 1.4,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  updateNowText: {
    fontSize: 14,
    fontWeight: '800',
  },
});
