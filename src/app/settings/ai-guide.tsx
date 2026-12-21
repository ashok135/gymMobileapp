import React, { useMemo } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import * as Haptics from 'expo-haptics';
import { useGymApp } from '../../context/gym-app-context';
import { FIREBASE_PROJECT_ID } from '../../services/firebaseSync';
import { radius, spacing } from '../../theme';

const SCHEMA_SECTIONS = [
  {
    key: 'workouts / names / meta',
    desc: 'Daily logged sets (s), reps/time (r), kg (w), timer state, weight, mood/energy (0–100), and notes under YYYY-MM-DD.',
  },
  {
    key: 'schedule / workoutPlans',
    desc: 'Weekday split mapping (0=Sun..6=Sat), Temporary This-Week overrides, and custom splits/muscles/exercises.',
  },
  {
    key: 'food / dietPlan',
    desc: 'Daily water, sleep, junk flags, and meal item scores (0..3) paired with your protein diet template.',
  },
  {
    key: 'budget / budgetSettings / splitGroups',
    desc: 'Monthly entries (YYYY-MM), income, debts/lends, and shared split-expense groups.',
  },
  {
    key: 'study / studySettings / profileInfo',
    desc: 'Study session logs (subjectId, hours, learned notes), daily hour targets, resume & macro goals.',
  },
] as const;

export default function ExternalAiGuideScreen() {
  const { session, theme } = useGymApp();
  const uid = session?.uid || '<SIGN_IN_FOR_UID>';

  const aiPromptText = useMemo(() => {
    return [
      `Connect to my LifeTraker Firebase Firestore database:`,
      `- Project ID: ${FIREBASE_PROJECT_ID}`,
      `- User Document: users/${uid}`,
      `- Shared Split Groups Collection: splitGroups/{groupId}`,
      `- REST Endpoint: https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents/users/${uid}`,
      ``,
      `Database Rules:`,
      `1. Date keys use YYYY-MM-DD, budget month keys use YYYY-MM, weekdays use 0=Sunday..6=Saturday.`,
      `2. Resolve today's split via schedule.thisWeek[YYYY-MM-DD] ?? schedule.fullTime[String(dow)] ?? dow -> workoutPlans[splitId].`,
      `3. Workout exercises live at workouts[YYYY-MM-DD]["<Muscle>_<idx>"] with { s, r, w, done, customName }. Volume = s * r * w.`,
      `4. Daily status/timer/weight/mood/energy/notes live at meta[YYYY-MM-DD].`,
      `5. Nutrition logs live at food[YYYY-MM-DD] (items scored 0..3 of dietPlan[dow] protein).`,
      `6. Finance ledger lives at budget[YYYY-MM] (entries, extraIncome, debts, lends).`,
      `7. Study sessions live at study[YYYY-MM-DD].sessions ({ subjectId, hours, learned, time }).`,
      `8. SAFETY: An authenticated and authorized user session is required; a UID is not authorization. Never share refresh tokens, passwords, or service account credentials. Use scoped PATCH updates; never overwrite the entire users/{uid} doc.`,
    ].join('\n');
  }, [uid]);

  const handleSharePrompt = async () => {
    try {
      void Haptics.selectionAsync();
      await Share.share({
        title: 'LifeTraker AI Database Connection Prompt',
        message: aiPromptText,
      });
    } catch (err) {
      Alert.alert(
        'Share Error',
        err instanceof Error ? err.message : 'Unable to share AI connection prompt.'
      );
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.bg }]}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View
          style={[
            styles.card,
            {
              backgroundColor: theme.accentContainer,
              borderColor: `${theme.accent}66`,
            },
          ]}
        >
          <Text style={[styles.microLabel, { color: theme.accent }]}>
            EXTERNAL AI CONNECTION DETAILS
          </Text>
          <Text style={[styles.infoLine, { color: theme.onAccentContainer }]}>
            Project: {FIREBASE_PROJECT_ID}
          </Text>
          <Text
            selectable
            style={[styles.uidText, { color: theme.text }]}
          >
            Document: users/{uid}
          </Text>
          <Text style={[styles.subText, { color: theme.text2 }]}>
            Long-press to copy your UID or share the ready-to-use AI System Prompt + schema below directly to your external AI assistant. Share only with a trusted assistant. Never include passwords, refresh tokens, or service account keys. See AI_DATABASE_GUIDE.md in the repository.
          </Text>

          <Pressable
            onPress={() => void handleSharePrompt()}
            style={({ pressed }) => [
              styles.shareBtn,
              {
                backgroundColor: theme.accent,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <MaterialIcons name="share" size={18} color={theme.onAccent} />
            <Text style={[styles.shareBtnText, { color: theme.onAccent }]}>
              Share AI System Prompt & Schema
            </Text>
          </Pressable>
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: theme.bg2, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.microLabel, { color: theme.accent }]}>
            FIRESTORE COLLECTIONS & FIELDS
          </Text>
          {SCHEMA_SECTIONS.map((sec) => (
            <View
              key={sec.key}
              style={[
                styles.schemaItem,
                { backgroundColor: theme.bg, borderColor: theme.border },
              ]}
            >
              <Text style={[styles.schemaKey, { color: theme.text }]}>
                {sec.key}
              </Text>
              <Text style={[styles.schemaDesc, { color: theme.text2 }]}>
                {sec.desc}
              </Text>
            </View>
          ))}
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: theme.bg2, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.microLabel, { color: theme.accent }]}>
            COPYABLE AI SYSTEM PROMPT
          </Text>
          <Text
            selectable
            style={[
              styles.promptPreview,
              {
                backgroundColor: theme.bg,
                borderColor: theme.border,
                color: theme.text2,
              },
            ]}
          >
            {aiPromptText}
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scrollContent: {
    padding: spacing.lg,
    paddingBottom: spacing.xxxl + 20,
    gap: spacing.lg,
  },
  card: {
    borderWidth: 1,
    borderRadius: radius.xxl,
    padding: spacing.lg,
    gap: spacing.md,
  },
  microLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  infoLine: {
    fontSize: 15,
    fontWeight: '800',
  },
  uidText: {
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  subText: {
    fontSize: 12,
    lineHeight: 18,
  },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: radius.full,
    paddingVertical: 13,
  },
  shareBtnText: {
    fontSize: 14,
    fontWeight: '800',
  },
  schemaItem: {
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: 4,
  },
  schemaKey: {
    fontSize: 13,
    fontWeight: '800',
  },
  schemaDesc: {
    fontSize: 12,
    lineHeight: 17,
  },
  promptPreview: {
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.md,
    fontSize: 11,
    lineHeight: 17,
  },
});
