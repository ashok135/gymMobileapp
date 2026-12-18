import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Image } from 'expo-image';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { BottomSheet, Button, Column, ListItem, RNHostView, Text as UIText } from '@expo/ui';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ExerciseCard } from '../../components/exercise-card';
import { KeyboardScrollView } from '../../components/keyboard-scroll-view';
import { LiveTimerCard } from '../../components/live-timer-card';
import { SessionMetaCard } from '../../components/mood-energy-sheet';
import { useGymApp } from '../../context/gym-app-context';
import {
  ABS_MUSCLE,
  DAYS_SHORT,
  DEFAULT_PLAN,
  type ExerciseSetEntry,
  FULL_BODY_MUSCLES,
  PROGRESSIVE_MUSCLE,
  dateKey,
  formatFullDate,
  getDayVol,
  getExerciseGif,
  getHeroBgImage,
} from '../../data/workout-plans';
import { radius, spacing } from '../../theme';

export default function TodayScreen() {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const {
    cloudLoading,
    refreshing,
    doc,
    settings,
    theme,
    resolvedWorkoutPlans,
    syncStatus,
    cloudError,
    pendingPrompt,
    refreshFromCloud,
    confirmArrivalPrompt,
    dismissArrivalPrompt,
    updateTodayMeta,
    updateExercise,
    renameTodayExercise,
    enableExtraRoutine,
    removeExtraRoutine,
  } = useGymApp();

  const [demoExercise, setDemoExercise] = useState<string | null>(null);
  const [gifLoadFailed, setGifLoadFailed] = useState(false);
  const [extrasSheetOpen, setExtrasSheetOpen] = useState(false);

  const today = useMemo(() => new Date(), []);
  const dow = today.getDay();
  const todayKey = dateKey(today);

  const saved = doc.workouts[todayKey] || {};
  const todayMeta = doc.meta[todayKey] || {
    mood: 50,
    energy: 50,
    status: 'Completed',
    bw: '',
    start: '06:30',
    end: '08:10',
    notes: '',
  };
  const isSkipped = todayMeta.status === 'Skipped';

  const currentPlanId = useMemo(() => {
    let planId = dow;
    const ft = doc.schedule?.fullTime;
    if (ft) {
      const ftVal = ft[String(dow)] ?? ft[dow as unknown as keyof typeof ft];
      if (ftVal !== undefined) planId = Number(ftVal);
    }
    const tw = doc.schedule?.thisWeek;
    if (tw && tw[todayKey] !== undefined) {
      planId = Number(tw[todayKey]);
    }
    return Number.isNaN(planId) ? dow : planId;
  }, [doc.schedule, dow, todayKey]);

  const basePlan =
    resolvedWorkoutPlans[currentPlanId] ||
    resolvedWorkoutPlans[0] ||
    DEFAULT_PLAN[0];

  const fullBodySplit = resolvedWorkoutPlans[7];
  const fullBodyMuscles =
    fullBodySplit?.muscles && fullBodySplit.muscles.length > 0
      ? fullBodySplit.muscles
      : FULL_BODY_MUSCLES;

  const showAbs = Boolean(
    todayMeta.absEnabled ||
      Object.keys(saved).some((k) => k.startsWith('Abs_'))
  );
  const showProgressive = Boolean(
    todayMeta.progressiveEnabled ||
      Object.keys(saved).some((k) => k.startsWith('Progressive_'))
  );
  const showFullBody = Boolean(
    todayMeta.fullBodyEnabled ||
      Object.keys(saved).some((k) => k.startsWith('FullBodyMuscle_'))
  );

  const regularMuscles = useMemo(() => {
    if (showFullBody) return [];
    return (basePlan.muscles || []).map((m) => ({
      name: m.name,
      exercises: (m.exercises || []).map((ex, i) => {
        const nameKey = `${currentPlanId}_${m.name}_${i}`;
        const ek = `${m.name}_${i}`;
        return saved[ek]?.customName || doc.names[nameKey] || ex;
      }),
    }));
  }, [basePlan.muscles, currentPlanId, doc.names, saved, showFullBody]);

  const activeExtras = useMemo(() => {
    const groups: { kind: 'abs' | 'progressive'; name: string; exercises: string[] }[] = [];
    if (showAbs) {
      groups.push({
        kind: 'abs',
        name: ABS_MUSCLE.name,
        exercises: ABS_MUSCLE.exercises.map((ex, i) => {
          const nameKey = `${currentPlanId}_${ABS_MUSCLE.name}_${i}`;
          const ek = `${ABS_MUSCLE.name}_${i}`;
          return saved[ek]?.customName || doc.names[nameKey] || ex;
        }),
      });
    }
    if (showProgressive) {
      groups.push({
        kind: 'progressive',
        name: PROGRESSIVE_MUSCLE.name,
        exercises: PROGRESSIVE_MUSCLE.exercises.map((ex, i) => {
          const nameKey = `${currentPlanId}_${PROGRESSIVE_MUSCLE.name}_${i}`;
          const ek = `${PROGRESSIVE_MUSCLE.name}_${i}`;
          return saved[ek]?.customName || doc.names[nameKey] || ex;
        }),
      });
    }
    return groups;
  }, [currentPlanId, doc.names, saved, showAbs, showProgressive]);

  const getPrevStats = (ek: string): ExerciseSetEntry => {
    const prevKeys = Object.keys(doc.workouts)
      .filter((k) => k < todayKey && Boolean(doc.workouts[k]?.[ek]?.w))
      .sort();
    if (prevKeys.length === 0) return {};
    return doc.workouts[prevKeys[prevKeys.length - 1]]?.[ek] || {};
  };

  const dayVolume = getDayVol(saved);
  const totalExercises =
    regularMuscles.reduce((sum, m) => sum + m.exercises.length, 0) +
    (showFullBody
      ? fullBodyMuscles.reduce((sum, fm) => sum + fm.exercises.length, 0)
      : 0) +
    activeExtras.reduce((sum, m) => sum + m.exercises.length, 0);
  const totalMuscles =
    regularMuscles.length +
    (showFullBody ? fullBodyMuscles.length : 0) +
    activeExtras.length;

  const isPureRestDay =
    (basePlan.muscles || []).length === 0 &&
    !showAbs &&
    !showProgressive &&
    !showFullBody;

  const syncChip = useMemo(() => {
    switch (syncStatus) {
      case 'syncing':
        return { label: 'Syncing...', color: theme.amber, bg: 'rgba(251, 191, 36, 0.14)' };
      case 'offline':
        return { label: 'Offline cache', color: theme.amber, bg: 'rgba(251, 191, 36, 0.14)' };
      case 'error':
        return { label: 'Sync error', color: theme.red, bg: theme.redDim };
      case 'synced':
        return { label: 'Synced', color: theme.green, bg: theme.greenDim };
      default:
        return { label: 'Cloud ready', color: theme.text2, bg: theme.bg3 };
    }
  }, [syncStatus, theme]);

  const handleOpenDemo = useCallback((exName: string) => {
    setGifLoadFailed(false);
    setDemoExercise(exName);
  }, []);

  const handleRefresh = useCallback(() => {
    void refreshFromCloud();
  }, [refreshFromCloud]);

  const demoGifUrl = demoExercise ? getExerciseGif(demoExercise) : '';
  const sheetContentWidth = Math.max(240, windowWidth - 32);

  return (
    <View
      style={[
        styles.root,
        { backgroundColor: theme.bg, paddingTop: insets.top },
      ]}
    >
      <KeyboardScrollView
        contentContainerStyle={styles.scrollContent}
        refreshing={refreshing}
        onRefresh={handleRefresh}
        refreshTintColor={theme.accent}
        extraBottomPadding={spacing.xxxl + 16}
      >
        {/* Top bar: Date & Sync Badge */}
        <View style={styles.topRow}>
          <View>
            <Text style={[styles.dateWeekday, { color: theme.text3 }]}>
              {DAYS_SHORT[dow].toUpperCase()} · TODAY
            </Text>
            <Text style={[styles.dateFull, { color: theme.text }]}>
              {formatFullDate(today)}
            </Text>
          </View>

          <Pressable
            onPress={() => {
              void Haptics.selectionAsync();
              void refreshFromCloud();
            }}
            style={({ pressed }) => [
              styles.syncPill,
              {
                backgroundColor: syncChip.bg,
                borderColor: `${syncChip.color}44`,
                opacity: pressed ? 0.75 : 1,
              },
            ]}
          >
            <View
              style={[styles.syncDot, { backgroundColor: syncChip.color }]}
            />
            <Text style={[styles.syncText, { color: syncChip.color }]}>
              {syncChip.label}
            </Text>
          </Pressable>
        </View>

        {pendingPrompt ? (
          <View
            style={[
              styles.promptCard,
              {
                backgroundColor: theme.accentContainer,
                borderColor: `${theme.accent}77`,
              },
            ]}
          >
            <View style={styles.promptTopRow}>
              <View
                style={[
                  styles.promptIconBadge,
                  { backgroundColor: `${theme.accent}24` },
                ]}
              >
                <MaterialIcons name="location-on" size={20} color={theme.accent} />
              </View>
              <View style={styles.promptTextCol}>
                <Text
                  style={[
                    styles.promptTitle,
                    { color: theme.onAccentContainer },
                  ]}
                >
                  Arrived at Gym ({pendingPrompt.startTime})
                </Text>
                <Text style={[styles.promptSub, { color: theme.text2 }]}>
                  {typeof pendingPrompt.distanceMeters === 'number'
                    ? `Confirmed ${Math.round(pendingPrompt.distanceMeters)}m from gym · `
                    : ''}
                  Shall I start today&apos;s workout timer?
                </Text>
              </View>
            </View>
            <View style={styles.promptActionsRow}>
              <Pressable
                onPress={() => {
                  void Haptics.notificationAsync(
                    Haptics.NotificationFeedbackType.Success
                  );
                  void confirmArrivalPrompt();
                }}
                style={({ pressed }) => [
                  styles.promptStartBtn,
                  {
                    backgroundColor: theme.accent,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                <MaterialIcons
                  name="play-arrow"
                  size={18}
                  color={theme.onAccent}
                />
                <Text style={[styles.promptStartText, { color: theme.onAccent }]}>
                  Start Workout Timer
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  void Haptics.selectionAsync();
                  void dismissArrivalPrompt();
                }}
                style={({ pressed }) => [
                  styles.promptDismissBtn,
                  {
                    backgroundColor: theme.bg3,
                    borderColor: theme.border2,
                    opacity: pressed ? 0.75 : 1,
                  },
                ]}
              >
                <Text style={[styles.promptDismissText, { color: theme.text2 }]}>
                  Not Yet
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {cloudError ? (
          <Pressable
            onPress={() => void refreshFromCloud()}
            style={[
              styles.errorBanner,
              { backgroundColor: theme.redDim, borderColor: `${theme.red}55` },
            ]}
          >
            <MaterialIcons name="cloud-off" size={16} color={theme.red} />
            <Text style={[styles.errorBannerText, { color: theme.red }]}>
              {cloudError} · Tap to retry
            </Text>
          </Pressable>
        ) : null}

        {cloudLoading && totalExercises === 0 ? (
          <View style={styles.loadingCard}>
            <ActivityIndicator size="large" color={theme.accent} />
            <Text style={[styles.loadingText, { color: theme.text2 }]}>
              Loading your plan from Firebase...
            </Text>
          </View>
        ) : null}

        {/* Hero Banner */}
        <View
          style={[
            styles.heroCard,
            { backgroundColor: theme.bg2, borderColor: theme.border2 },
          ]}
        >
          <Image
            source={{ uri: getHeroBgImage(basePlan.label) }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
          />
          <View style={styles.heroScrim} />
          <View style={styles.heroInner}>
            <View style={styles.heroTopRow}>
              <Text style={[styles.heroEyebrow, { color: theme.accent }]}>
                TODAY&apos;S FOCUS
              </Text>
              <Pressable
                onPress={() => {
                  void Haptics.selectionAsync();
                  router.push('/settings/splits');
                }}
                style={({ pressed }) => [
                  styles.heroEditChip,
                  {
                    backgroundColor: `${theme.bg3}dd`,
                    borderColor: theme.border2,
                    opacity: pressed ? 0.75 : 1,
                  },
                ]}
              >
                <MaterialIcons name="tune" size={13} color={theme.accent} />
                <Text style={[styles.heroEditText, { color: theme.text }]}>
                  Edit Split
                </Text>
              </Pressable>
            </View>
            <Text style={[styles.heroTitle, { color: theme.text }]}>
              {showFullBody ? 'Full Body Swap' : basePlan.label}
            </Text>
            <Text numberOfLines={1} style={[styles.heroMeta, { color: theme.text2 }]}>
              {isPureRestDay
                ? 'Active recovery & rest day'
                : `${totalMuscles} Muscle Groups · ${totalExercises} Exercises${
                    dayVolume > 0 ? ` · ${dayVolume} kg vol` : ''
                  }`}
            </Text>
          </View>
        </View>

        {/* Live Workout Timer */}
        <LiveTimerCard
          meta={todayMeta}
          isSkipped={isSkipped}
          theme={theme}
          onUpdateMeta={updateTodayMeta}
        />

        {/* Session Status & Vibe Check-in */}
        {(!isPureRestDay || todayMeta.timerRunning || todayMeta.autoCheckedIn) && (
          <SessionMetaCard
            meta={todayMeta}
            moodEnergyConfig={doc.moodEnergyConfig}
            websiteUrl={settings.websiteUrl}
            theme={theme}
            onUpdateMeta={updateTodayMeta}
          />
        )}

        {/* Pure Rest Day empty card */}
        {isPureRestDay ? (
          <View
            style={[
              styles.restCard,
              { backgroundColor: theme.bg2, borderColor: theme.border },
            ]}
          >
            <MaterialIcons name="hotel" size={34} color={theme.accent} />
            <Text style={[styles.restTitle, { color: theme.text }]}>
              Rest & Recovery Day
            </Text>
            <Text style={[styles.restSub, { color: theme.text2 }]}>
              Your muscles grow while you recover. Want a quick session anyway? Add an extra routine below.
            </Text>
          </View>
        ) : null}

        {/* Regular Split Muscle Groups */}
        {regularMuscles.map((muscle) => (
          <View
            key={muscle.name}
            style={[styles.muscleSection, { opacity: isSkipped ? 0.5 : 1 }]}
          >
            <View style={styles.muscleHeader}>
              <View style={styles.muscleTitleRow}>
                <View
                  style={[styles.muscleDot, { backgroundColor: theme.accent }]}
                />
                <Text style={[styles.muscleTitle, { color: theme.text }]}>
                  {muscle.name}
                </Text>
              </View>
              <Text style={[styles.muscleCount, { color: theme.text3 }]}>
                {muscle.exercises.length} exercises
              </Text>
            </View>

            <View style={styles.cardsStack}>
              {muscle.exercises.map((ex, i) => {
                const ek = `${muscle.name}_${i}`;
                return (
                  <ExerciseCard
                    key={ek}
                    name={ex}
                    ek={ek}
                    sv={saved[ek] || {}}
                    prev={getPrevStats(ek)}
                    theme={theme}
                    isSkipped={isSkipped}
                    showRenameBtn
                    onChange={updateExercise}
                    onRename={renameTodayExercise}
                    onOpenDemo={handleOpenDemo}
                  />
                );
              })}
            </View>
          </View>
        ))}

        {/* Swapped Full Body Routine */}
        {showFullBody ? (
          <View style={[styles.muscleSection, { opacity: isSkipped ? 0.5 : 1 }]}>
            <View style={styles.muscleHeader}>
              <View style={styles.muscleTitleRow}>
                <View
                  style={[styles.muscleDot, { backgroundColor: theme.accent }]}
                />
                <Text style={[styles.muscleTitle, { color: theme.text }]}>
                  Full Body
                </Text>
              </View>
              <Pressable
                onPress={() => !isSkipped && removeExtraRoutine('fullBody')}
                disabled={isSkipped}
                hitSlop={8}
              >
                <Text style={[styles.removeText, { color: theme.red }]}>
                  REMOVE
                </Text>
              </Pressable>
            </View>

            {fullBodyMuscles.map((fm) => (
              <View key={`fb-${fm.name}`} style={styles.subMuscleWrap}>
                <Text style={[styles.subMuscleTitle, { color: theme.text2 }]}>
                  {fm.name}
                </Text>
                <View style={styles.cardsStack}>
                  {fm.exercises.map((ex, i) => {
                    const ek = `FullBodyMuscle_${fm.name}_${i}`;
                    const customKey = `7_${fm.name}_${i}`;
                    const displayName =
                      saved[ek]?.customName || doc.names[customKey] || ex;
                    return (
                      <ExerciseCard
                        key={ek}
                        name={displayName}
                        ek={ek}
                        sv={saved[ek] || {}}
                        prev={getPrevStats(ek)}
                        theme={theme}
                        isSkipped={isSkipped}
                        showRenameBtn={false}
                        onChange={updateExercise}
                        onRename={renameTodayExercise}
                        onOpenDemo={handleOpenDemo}
                      />
                    );
                  })}
                </View>
              </View>
            ))}
          </View>
        ) : null}

        {/* Extra Abs / Progressive Routines */}
        {activeExtras.map((extra) => (
          <View
            key={extra.name}
            style={[styles.muscleSection, { opacity: isSkipped ? 0.5 : 1 }]}
          >
            <View style={styles.muscleHeader}>
              <View style={styles.muscleTitleRow}>
                <View
                  style={[styles.muscleDot, { backgroundColor: theme.accent }]}
                />
                <Text style={[styles.muscleTitle, { color: theme.text }]}>
                  {extra.name}
                </Text>
              </View>
              <Pressable
                onPress={() => !isSkipped && removeExtraRoutine(extra.kind)}
                disabled={isSkipped}
                hitSlop={8}
              >
                <Text style={[styles.removeText, { color: theme.red }]}>
                  REMOVE
                </Text>
              </Pressable>
            </View>

            <View style={styles.cardsStack}>
              {extra.exercises.map((ex, i) => {
                const ek = `${extra.name}_${i}`;
                return (
                  <ExerciseCard
                    key={ek}
                    name={ex}
                    ek={ek}
                    sv={saved[ek] || {}}
                    prev={getPrevStats(ek)}
                    theme={theme}
                    isSkipped={isSkipped}
                    showRenameBtn
                    onChange={updateExercise}
                    onRename={renameTodayExercise}
                    onOpenDemo={handleOpenDemo}
                  />
                );
              })}
            </View>
          </View>
        ))}

        {/* Add Extra Routine Trigger */}
        {(!showAbs || !showProgressive || !showFullBody) && (
          <View style={styles.extraBtnWrap}>
            <Pressable
              onPress={() => {
                if (isSkipped) return;
                void Haptics.selectionAsync();
                setExtrasSheetOpen(true);
              }}
              disabled={isSkipped}
              style={({ pressed }) => [
                styles.extraBtn,
                {
                  backgroundColor: theme.bg2,
                  borderColor: theme.border2,
                  opacity: isSkipped ? 0.4 : pressed ? 0.8 : 1,
                },
              ]}
            >
              <MaterialIcons name="add" size={18} color={theme.accent} />
              <Text style={[styles.extraBtnText, { color: theme.text }]}>
                Add Extra Routine
              </Text>
            </Pressable>
          </View>
        )}
      </KeyboardScrollView>

      {/* @expo/ui Material 3 Extra Routine BottomSheet */}
      <BottomSheet
        isPresented={extrasSheetOpen}
        onDismiss={() => setExtrasSheetOpen(false)}
        containerColor={theme.bg2}
        contentColor={theme.text}
      >
        <Column spacing={12}>
          <UIText
            textStyle={{
              fontSize: 18,
              fontWeight: '700',
              color: theme.text,
            }}
          >
            Add Extra Routine
          </UIText>

          {!showAbs ? (
            <ListItem
              colors={{
                containerColor: theme.bg3,
                contentColor: theme.text,
                supportingContentColor: theme.text2,
              }}
              supportingText="Crunches, Leg Raises, Plank"
              onPress={() => {
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                enableExtraRoutine('abs');
                setExtrasSheetOpen(false);
              }}
            >
              Abs Finisher
            </ListItem>
          ) : null}

          {!showProgressive ? (
            <ListItem
              colors={{
                containerColor: theme.bg3,
                contentColor: theme.text,
                supportingContentColor: theme.text2,
              }}
              supportingText="Heavy compounds: Squat, Deadlift, OHP, Pull-ups, Row"
              onPress={() => {
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                enableExtraRoutine('progressive');
                setExtrasSheetOpen(false);
              }}
            >
              Progressive Overload
            </ListItem>
          ) : null}

          {!showFullBody ? (
            <ListItem
              colors={{
                containerColor: theme.bg3,
                contentColor: theme.text,
                supportingContentColor: theme.text2,
              }}
              supportingText="Swap today into a balanced 6-muscle Full Body session"
              onPress={() => {
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                enableExtraRoutine('fullBody');
                setExtrasSheetOpen(false);
              }}
            >
              Full Body Swap
            </ListItem>
          ) : null}

          <Button
            variant="outlined"
            label="Close"
            onPress={() => setExtrasSheetOpen(false)}
          />
        </Column>
      </BottomSheet>

      {/* @expo/ui Material 3 Exercise Form Demo BottomSheet */}
      <BottomSheet
        isPresented={Boolean(demoExercise)}
        onDismiss={() => setDemoExercise(null)}
        containerColor={theme.bg2}
        contentColor={theme.text}
      >
        <RNHostView matchContents>
          <View style={[styles.demoSheetBody, { width: sheetContentWidth }]}>
            <View style={styles.demoHeaderRow}>
              <View style={styles.demoTitleWrap}>
                <Text style={[styles.demoEyebrow, { color: theme.accent }]}>
                  FORM DEMO
                </Text>
                <Text style={[styles.demoTitle, { color: theme.text }]}>
                  {demoExercise || ''}
                </Text>
              </View>
              <Pressable
                onPress={() => setDemoExercise(null)}
                hitSlop={8}
                style={[styles.demoCloseBtn, { backgroundColor: theme.bg3 }]}
              >
                <MaterialIcons name="close" size={18} color={theme.text2} />
              </Pressable>
            </View>

            <View
              style={[
                styles.gifFrame,
                { backgroundColor: '#000000', borderColor: theme.border },
              ]}
            >
              {!gifLoadFailed && demoGifUrl ? (
                <Image
                  source={{ uri: demoGifUrl }}
                  style={styles.gifImage}
                  contentFit="contain"
                  onError={() => setGifLoadFailed(true)}
                />
              ) : (
                <View style={styles.gifFallback}>
                  <MaterialIcons
                    name="fitness-center"
                    size={36}
                    color={theme.accent}
                  />
                  <Text style={[styles.gifFallbackText, { color: theme.text2 }]}>
                    Preview GIF unavailable in library. Open the step-by-step form guide on YouTube.
                  </Text>
                </View>
              )}
            </View>

            <Pressable
              onPress={() => {
                if (!demoExercise) return;
                const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(
                  `${demoExercise} exercise form guide`
                )}`;
                void Linking.openURL(url);
              }}
              style={({ pressed }) => [
                styles.youtubeBtn,
                {
                  backgroundColor: theme.accent,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <MaterialIcons name="ondemand-video" size={18} color={theme.onAccent} />
              <Text style={[styles.youtubeBtnText, { color: theme.onAccent }]}>
                Watch Form Guide on YouTube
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
    paddingBottom: spacing.xxxl + 16,
    gap: spacing.lg,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  dateWeekday: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  dateFull: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  syncPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 100,
    gap: 6,
    borderWidth: 1,
    borderRadius: radius.full,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  syncDot: {
    width: 6,
    height: 6,
    borderRadius: radius.full,
  },
  syncText: {
    fontSize: 11,
    fontWeight: '700',
  },
  promptCard: {
    borderWidth: 1,
    borderRadius: radius.xxl,
    padding: spacing.lg,
    gap: spacing.md,
  },
  promptTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  promptIconBadge: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  promptTextCol: {
    flex: 1,
    gap: 2,
  },
  promptTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  promptSub: {
    fontSize: 12,
    lineHeight: 17,
  },
  promptActionsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  promptStartBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: radius.full,
    paddingVertical: 11,
  },
  promptStartText: {
    fontSize: 13,
    fontWeight: '800',
  },
  promptDismissBtn: {
    borderWidth: 1,
    borderRadius: radius.full,
    paddingHorizontal: 16,
    paddingVertical: 11,
    justifyContent: 'center',
  },
  promptDismissText: {
    fontSize: 13,
    fontWeight: '700',
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  heroEditChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: radius.full,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  heroEditText: {
    fontSize: 11,
    fontWeight: '700',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
  },
  loadingCard: {
    paddingVertical: spacing.xxl,
    alignItems: 'center',
    gap: spacing.sm,
  },
  loadingText: {
    fontSize: 13,
    fontWeight: '600',
  },
  heroCard: {
    borderWidth: 1,
    borderRadius: radius.xxl,
    overflow: 'hidden',
    minHeight: 116,
    justifyContent: 'flex-end',
  },
  heroScrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(10, 10, 12, 0.72)',
  },
  heroInner: {
    padding: spacing.lg,
    gap: 4,
  },
  heroEyebrow: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  heroTitle: {
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  heroMeta: {
    fontSize: 12,
    fontWeight: '600',
  },
  restCard: {
    borderWidth: 1,
    borderRadius: radius.xl,
    padding: spacing.xxl,
    alignItems: 'center',
    gap: spacing.sm,
  },
  restTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  restSub: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  muscleSection: {
    gap: spacing.sm,
  },
  muscleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  muscleTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  muscleDot: {
    width: 8,
    height: 8,
    borderRadius: radius.full,
  },
  muscleTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  muscleCount: {
    fontSize: 11,
    fontWeight: '600',
  },
  subMuscleWrap: {
    gap: 8,
    marginTop: 4,
  },
  subMuscleTitle: {
    fontSize: 13,
    fontWeight: '700',
    paddingLeft: 4,
  },
  cardsStack: {
    gap: spacing.sm,
  },
  removeText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  extraBtnWrap: {
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  extraBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: radius.full,
    paddingHorizontal: 18,
    paddingVertical: 11,
  },
  extraBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  demoSheetBody: {
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
  demoHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  demoTitleWrap: {
    flex: 1,
    gap: 2,
  },
  demoEyebrow: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  demoTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  demoCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gifFrame: {
    height: 240,
    borderWidth: 1,
    borderRadius: radius.lg,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  gifImage: {
    width: '100%',
    height: '100%',
  },
  gifFallback: {
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.sm,
  },
  gifFallbackText: {
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18,
  },
  youtubeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: radius.full,
    paddingVertical: 13,
  },
  youtubeBtnText: {
    color: '#09090b',
    fontSize: 14,
    fontWeight: '800',
  },
});
