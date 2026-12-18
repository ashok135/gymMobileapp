import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useGymApp } from '../context/gym-app-context';
import { radius, spacing } from '../theme';

type AuthMode = 'signin' | 'signup';

export default function SignInScreen() {
  const insets = useSafeAreaInsets();
  const { theme, signIn, signUp, resetPassword } = useGymApp();

  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const handleSubmit = async () => {
    setErrorMsg(null);
    setInfoMsg(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setErrorMsg('Enter both email and password.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'signin') {
        await signIn(trimmedEmail, password);
      } else {
        await signUp(trimmedEmail, password);
      }
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to authenticate.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleForgotPassword = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrorMsg('Enter your email address first to reset your password.');
      return;
    }

    setBusy(true);
    try {
      await resetPassword(trimmedEmail);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setInfoMsg(`Password reset email sent to ${trimmedEmail}.`);
    } catch (err) {
      Alert.alert(
        'Reset Failed',
        err instanceof Error ? err.message : 'Unable to send reset email.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={[
        styles.root,
        {
          backgroundColor: theme.bg,
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
        },
      ]}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.brandBlock}>
          <View
            style={[
              styles.logoCircle,
              { backgroundColor: theme.accentDim, borderColor: theme.accent },
            ]}
          >
            <MaterialIcons
              name="fitness-center"
              size={30}
              color={theme.accent}
            />
          </View>
          <Text style={[styles.brandTitle, { color: theme.text }]}>
            LIFETRAKER
          </Text>
          <Text style={[styles.brandSub, { color: theme.text2 }]}>
            Native workout tracker, geofence auto-timer, and daily cloud sync
          </Text>
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: theme.bg2, borderColor: theme.border },
          ]}
        >
          <View
            style={[
              styles.modeTabs,
              { backgroundColor: theme.bg, borderColor: theme.border },
            ]}
          >
            <Pressable
              onPress={() => {
                setMode('signin');
                setErrorMsg(null);
              }}
              style={[
                styles.modeTab,
                mode === 'signin' && { backgroundColor: theme.accent },
              ]}
            >
              <Text
                style={[
                  styles.modeTabText,
                  { color: mode === 'signin' ? theme.onAccent : theme.text2 },
                ]}
              >
                Sign In
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setMode('signup');
                setErrorMsg(null);
              }}
              style={[
                styles.modeTab,
                mode === 'signup' && { backgroundColor: theme.accent },
              ]}
            >
              <Text
                style={[
                  styles.modeTabText,
                  { color: mode === 'signup' ? theme.onAccent : theme.text2 },
                ]}
              >
                Create Account
              </Text>
            </Pressable>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: theme.text2 }]}>
              EMAIL
            </Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              placeholderTextColor={theme.text3}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              editable={!busy}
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

          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: theme.text2 }]}>
              PASSWORD
            </Text>
            <View
              style={[
                styles.passwordWrap,
                { backgroundColor: theme.bg, borderColor: theme.border2 },
              ]}
            >
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="••••••••"
                placeholderTextColor={theme.text3}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                editable={!busy}
                onSubmitEditing={handleSubmit}
                style={[styles.passwordInput, { color: theme.text }]}
              />
              <Pressable
                onPress={() => setShowPassword((v) => !v)}
                hitSlop={8}
                style={styles.eyeBtn}
              >
                <MaterialIcons
                  name={showPassword ? 'visibility-off' : 'visibility'}
                  size={20}
                  color={theme.text3}
                />
              </Pressable>
            </View>
          </View>

          {errorMsg ? (
            <View
              style={[
                styles.alertBox,
                { backgroundColor: theme.redDim, borderColor: `${theme.red}55` },
              ]}
            >
              <Text style={[styles.alertText, { color: theme.red }]}>
                {errorMsg}
              </Text>
            </View>
          ) : null}

          {infoMsg ? (
            <View
              style={[
                styles.alertBox,
                {
                  backgroundColor: theme.greenDim,
                  borderColor: `${theme.green}55`,
                },
              ]}
            >
              <Text style={[styles.alertText, { color: theme.green }]}>
                {infoMsg}
              </Text>
            </View>
          ) : null}

          <Pressable
            onPress={handleSubmit}
            disabled={busy}
            style={({ pressed }) => [
              styles.submitBtn,
              {
                backgroundColor: theme.accent,
                opacity: busy || pressed ? 0.82 : 1,
              },
            ]}
          >
            {busy ? (
              <ActivityIndicator size="small" color={theme.onAccent} />
            ) : (
              <Text style={[styles.submitBtnText, { color: theme.onAccent }]}>
                {mode === 'signin' ? 'Sign In & Sync' : 'Create Account'}
              </Text>
            )}
          </Pressable>

          {mode === 'signin' ? (
            <Pressable
              onPress={handleForgotPassword}
              disabled={busy}
              style={styles.forgotBtn}
            >
              <Text style={[styles.forgotText, { color: theme.text2 }]}>
                Forgot password?
              </Text>
            </Pressable>
          ) : null}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.xxl,
  },
  brandBlock: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  logoCircle: {
    width: 64,
    height: 64,
    borderRadius: radius.full,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  brandTitle: {
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: 1.4,
  },
  brandSub: {
    fontSize: 13,
    textAlign: 'center',
    maxWidth: 290,
    lineHeight: 19,
  },
  card: {
    borderWidth: 1,
    borderRadius: radius.xxl,
    padding: spacing.xl,
    gap: spacing.lg,
  },
  modeTabs: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: radius.full,
    padding: 4,
    gap: 4,
  },
  modeTab: {
    flex: 1,
    borderRadius: radius.full,
    paddingVertical: 9,
    alignItems: 'center',
  },
  modeTabText: {
    fontSize: 13,
    fontWeight: '800',
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  input: {
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    fontSize: 15,
  },
  passwordWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: radius.md,
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    fontSize: 15,
  },
  eyeBtn: {
    paddingHorizontal: spacing.md,
  },
  alertBox: {
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  alertText: {
    fontSize: 13,
    fontWeight: '600',
  },
  submitBtn: {
    borderRadius: radius.full,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtnText: {
    color: '#09090b',
    fontSize: 15,
    fontWeight: '800',
  },
  forgotBtn: {
    alignItems: 'center',
    paddingVertical: 4,
  },
  forgotText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
