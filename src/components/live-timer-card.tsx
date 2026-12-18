import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import * as Haptics from 'expo-haptics';
import type { DayMeta } from '../services/firebaseSync';
import { type ThemePalette, radius, spacing } from '../theme';

interface LiveTimerCardProps {
  meta: DayMeta;
  isSkipped: boolean;
  theme: ThemePalette;
  onUpdateMeta: (
    updates: Partial<DayMeta>,
    options?: { immediate?: boolean }
  ) => void;
}

function formatTimerDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds || 0));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function getCurrentHHMM(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(
    now.getMinutes()
  ).padStart(2, '0')}`;
}

/**
 * Google Material 3 live workout timer supporting Start, Pause, Resume, Manual Finish,
 * Reset, and automatic finish on gym exit.
 */
export function LiveTimerCard({
  meta,
  isSkipped,
  theme,
  onUpdateMeta,
}: LiveTimerCardProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const isTimerRunning = Boolean(
    meta.timerRunning && meta.timerStartedAt && !isSkipped
  );

  useEffect(() => {
    if (!isTimerRunning) return;
    setNowMs(Date.now());
    const id = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(id);
  }, [isTimerRunning]);

  const elapsedSeconds = isTimerRunning
    ? Math.max(0, Math.floor((nowMs - Number(meta.timerStartedAt)) / 1000))
    : Number(meta.timerElapsedSeconds || 0);

  const isPaused = !isTimerRunning && elapsedSeconds > 0 && !meta.end;

  const handleStartOrResume = () => {
    if (isSkipped) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const now = Date.now();
    const priorMs = Number(meta.timerElapsedSeconds || 0) * 1000;
    const shouldReplaceStart =
      !meta.start ||
      (meta.start === '06:30' &&
        !meta.autoCheckedIn &&
        !meta.timerElapsedSeconds);

    setNowMs(now);
    onUpdateMeta(
      {
        status:
          meta.status === 'Skipped' ? 'Completed' : meta.status || 'Completed',
        start: shouldReplaceStart ? getCurrentHHMM() : meta.start,
        end: '',
        autoFinishedOnExit: false,
        timerStartedAt: now - priorMs,
        timerRunning: true,
      },
      { immediate: true }
    );
  };

  const handlePause = () => {
    if (!isTimerRunning) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const pausedSeconds = meta.timerStartedAt
      ? Math.max(
          0,
          Math.floor((Date.now() - Number(meta.timerStartedAt)) / 1000)
        )
      : elapsedSeconds;

    onUpdateMeta(
      {
        timerRunning: false,
        timerStartedAt: null,
        timerElapsedSeconds: pausedSeconds,
        end: '',
      },
      { immediate: true }
    );
  };

  const handleFinish = () => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const finalSeconds = meta.timerStartedAt
      ? Math.max(
          0,
          Math.floor((Date.now() - Number(meta.timerStartedAt)) / 1000)
        )
      : elapsedSeconds;
    onUpdateMeta(
      {
        end: getCurrentHHMM(),
        timerRunning: false,
        timerStartedAt: null,
        timerElapsedSeconds: finalSeconds,
        autoFinishedOnExit: false,
      },
      { immediate: true }
    );
  };

  const handleReset = () => {
    void Haptics.selectionAsync();
    onUpdateMeta(
      {
        timerRunning: false,
        timerStartedAt: null,
        timerElapsedSeconds: 0,
        end: '',
        autoFinishedOnExit: false,
      },
      { immediate: true }
    );
  };

  const formatted = formatTimerDuration(elapsedSeconds);

  const statusLabel = isTimerRunning
    ? 'LIVE WORKOUT TIMER'
    : isPaused
      ? 'TIMER PAUSED'
      : meta.end
        ? 'SESSION COMPLETE'
        : 'WORKOUT TIMER';

  const statusColor = isTimerRunning
    ? theme.accent
    : isPaused
      ? theme.amber
      : meta.end
        ? theme.green
        : theme.text3;

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: isTimerRunning
            ? theme.accentContainer
            : theme.bg2,
          borderColor: isTimerRunning ? `${theme.accent}66` : theme.border,
          opacity: isSkipped ? 0.55 : 1,
        },
      ]}
    >
      <View style={styles.topRow}>
        <View style={styles.badgeRow}>
          <View style={[styles.dot, { backgroundColor: statusColor }]} />
          <Text style={[styles.label, { color: statusColor }]}>
            {statusLabel}
          </Text>
          {meta.autoCheckedIn ? (
            <View
              style={[
                styles.chip,
                {
                  backgroundColor: theme.greenDim,
                  borderColor: `${theme.green}55`,
                },
              ]}
            >
              <Text style={[styles.chipText, { color: theme.green }]}>
                10M CHECK-IN
              </Text>
            </View>
          ) : null}
          {meta.autoFinishedOnExit ? (
            <View
              style={[
                styles.chip,
                {
                  backgroundColor: theme.blueDim,
                  borderColor: `${theme.blue}55`,
                },
              ]}
            >
              <Text style={[styles.chipText, { color: theme.blue }]}>
                AUTO-EXIT FINISHED
              </Text>
            </View>
          ) : null}
        </View>
      </View>

      <View style={styles.mainRow}>
        <View style={styles.clockCol}>
          <Text
            style={[
              styles.clockText,
              {
                color: isTimerRunning
                  ? theme.onAccentContainer
                  : theme.text,
              },
            ]}
          >
            {formatted}
          </Text>
          <Text style={[styles.subText, { color: theme.text2 }]}>
            {isSkipped
              ? 'Marked as Skipped today'
              : meta.start
                ? `Started ${meta.start}${meta.end ? `  ·  Ended ${meta.end}` : ''}`
                : 'Auto-prompts at gym (6–10 AM) or tap Start'}
          </Text>
        </View>

        <View style={styles.actionsWrap}>
          {!isTimerRunning ? (
            <Pressable
              onPress={handleStartOrResume}
              disabled={isSkipped}
              style={({ pressed }) => [
                styles.primaryBtn,
                {
                  backgroundColor: theme.accent,
                  opacity: isSkipped ? 0.45 : pressed ? 0.85 : 1,
                },
              ]}
            >
              <MaterialIcons
                name="play-arrow"
                size={18}
                color={theme.onAccent}
              />
              <Text style={[styles.primaryBtnText, { color: theme.onAccent }]}>
                {elapsedSeconds > 0 ? 'Resume' : 'Start'}
              </Text>
            </Pressable>
          ) : (
            <Pressable
              onPress={handlePause}
              style={({ pressed }) => [
                styles.primaryBtn,
                {
                  backgroundColor: theme.amber,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <MaterialIcons name="pause" size={18} color="#271A00" />
              <Text style={[styles.primaryBtnText, { color: '#271A00' }]}>
                Pause
              </Text>
            </Pressable>
          )}
        </View>
      </View>

      {(isTimerRunning || elapsedSeconds > 0) && (
        <View style={styles.secondaryRow}>
          {!meta.end ? (
            <Pressable
              onPress={handleFinish}
              disabled={isSkipped}
              style={({ pressed }) => [
                styles.secondaryBtn,
                {
                  backgroundColor: theme.greenDim,
                  borderColor: `${theme.green}55`,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <MaterialIcons name="check-circle" size={16} color={theme.green} />
              <Text style={[styles.secondaryBtnText, { color: theme.green }]}>
                Finish Session
              </Text>
            </Pressable>
          ) : null}

          <Pressable
            onPress={handleReset}
            disabled={isSkipped}
            style={({ pressed }) => [
              styles.secondaryBtn,
              {
                backgroundColor: theme.bg3,
                borderColor: theme.border2,
                opacity: pressed ? 0.75 : 1,
              },
            ]}
          >
            <MaterialIcons name="restart-alt" size={16} color={theme.text2} />
            <Text style={[styles.secondaryBtnText, { color: theme.text2 }]}>
              Reset
            </Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: radius.xxl,
    padding: spacing.lg,
    gap: spacing.md,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: radius.full,
  },
  label: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  chip: {
    borderWidth: 1,
    borderRadius: radius.full,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  chipText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  mainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  clockCol: {
    flex: 1,
    minWidth: 0,
  },
  clockText: {
    fontSize: 34,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.6,
  },
  subText: {
    marginTop: 2,
    fontSize: 12,
    fontWeight: '500',
  },
  actionsWrap: {
    alignItems: 'flex-end',
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderRadius: radius.full,
    paddingHorizontal: 18,
    paddingVertical: 11,
    minWidth: 104,
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '800',
  },
  secondaryRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: radius.full,
    paddingVertical: 9,
  },
  secondaryBtnText: {
    fontSize: 12,
    fontWeight: '800',
  },
});
