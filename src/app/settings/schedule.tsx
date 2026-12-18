import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import {
  BottomSheet,
  Button,
  Column,
  ListItem,
  RNHostView,
  Text as UIText,
} from '@expo/ui';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import * as Haptics from 'expo-haptics';
import { useGymApp } from '../../context/gym-app-context';
import {
  DAYS_FULL,
  DEFAULT_PLAN,
  type WorkoutPlanDay,
  dateKey,
} from '../../data/workout-plans';
import { radius, spacing } from '../../theme';

const ORDERED_WEEKDAYS = [1, 2, 3, 4, 5, 6, 0] as const;

interface SplitOption extends WorkoutPlanDay {
  id: number;
}

function buildScheduleMap(
  fullTime?: Record<string, number>
): Record<number, number> {
  const result: Record<number, number> = {};
  ORDERED_WEEKDAYS.forEach((dow) => {
    const raw =
      fullTime?.[String(dow)] ??
      fullTime?.[dow as unknown as keyof typeof fullTime];
    result[dow] = raw !== undefined ? Number(raw) : dow;
  });
  return result;
}

export default function WeeklyScheduleScreen() {
  const { width: windowWidth } = useWindowDimensions();
  const { doc, resolvedWorkoutPlans, theme, saveSchedule } = useGymApp();
  const sheetWidth = Math.max(240, windowWidth - 32);
  const [localSchedule, setLocalSchedule] = useState<Record<number, number>>(
    () => buildScheduleMap(doc.schedule?.fullTime)
  );
  const [pickingDow, setPickingDow] = useState<number | null>(null);
  const [applyModalOpen, setApplyModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (doc.schedule?.fullTime) {
      setLocalSchedule(buildScheduleMap(doc.schedule.fullTime));
    }
  }, [doc.schedule?.fullTime]);

  const splitOptions = useMemo<SplitOption[]>(() => {
    return Object.entries(resolvedWorkoutPlans).map(([k, val]) => ({
      ...val,
      id: typeof val.id === 'number' ? val.id : Number(k),
    }));
  }, [resolvedWorkoutPlans]);

  const hasThisWeekOverride = Boolean(
    doc.schedule?.thisWeek && Object.keys(doc.schedule.thisWeek).length > 0
  );

  const getSplitLabel = (splitId: number): string => {
    const found = splitOptions.find((s) => s.id === splitId);
    if (found) return found.label;
    return DEFAULT_PLAN[splitId]?.label || `Split #${splitId}`;
  };

  const applyScheduleToCloud = async (mode: 'fullTime' | 'thisWeek') => {
    setSaving(true);
    try {
      const nextFullTime: Record<string, number> = {};
      ORDERED_WEEKDAYS.forEach((dow) => {
        const val = localSchedule[dow] ?? dow;
        nextFullTime[String(dow)] = Number(val);
      });

      const nextThisWeek: Record<string, number> = {
        ...(doc.schedule?.thisWeek || {}),
      };

      if (mode === 'thisWeek') {
        const today = new Date();
        const currentDow = today.getDay();
        const mondayOffset = currentDow === 0 ? -6 : 1 - currentDow;
        const monday = new Date(today);
        monday.setDate(today.getDate() + mondayOffset);
        for (let i = 0; i < 7; i++) {
          const d = new Date(monday);
          d.setDate(monday.getDate() + i);
          const dk = dateKey(d);
          const dow = d.getDay();
          nextThisWeek[dk] = Number(localSchedule[dow] ?? dow);
        }
      }

      await saveSchedule({
        fullTime:
          mode === 'fullTime'
            ? nextFullTime
            : { ...(doc.schedule?.fullTime || {}) },
        thisWeek: nextThisWeek,
      });

      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setApplyModalOpen(false);
      Alert.alert(
        'Schedule Saved',
        mode === 'fullTime'
          ? 'Permanent weekday workout schedule synced across mobile & web.'
          : 'Temporary This-Week schedule applied and synced.'
      );
    } catch (err) {
      Alert.alert(
        'Save Failed',
        err instanceof Error ? err.message : 'Could not update schedule.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleClearThisWeek = async () => {
    setSaving(true);
    try {
      await saveSchedule({
        fullTime: { ...(doc.schedule?.fullTime || {}) },
        thisWeek: {},
      });
      void Haptics.selectionAsync();
    } catch (err) {
      Alert.alert(
        'Error',
        err instanceof Error ? err.message : 'Unable to clear week override.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.bg }]}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={[styles.intro, { color: theme.text2 }]}>
          Tap any day of the week to assign its workout split. Changes sync to Firestore and apply on Today&apos;s screen immediately.
        </Text>

        {hasThisWeekOverride ? (
          <View
            style={[
              styles.overrideCard,
              {
                backgroundColor: theme.amberDim,
                borderColor: `${theme.amber}55`,
              },
            ]}
          >
            <MaterialIcons name="warning-amber" size={20} color={theme.amber} />
            <View style={styles.overrideTextCol}>
              <Text style={[styles.overrideTitle, { color: theme.amber }]}>
                This Week Only Override Active
              </Text>
              <Text style={[styles.overrideSub, { color: theme.text2 }]}>
                Your temporary weekly split is currently overriding your permanent schedule.
              </Text>
            </View>
            <Pressable
              onPress={() => void handleClearThisWeek()}
              style={[styles.clearBtn, { backgroundColor: theme.bg3 }]}
            >
              <Text style={[styles.clearBtnText, { color: theme.amber }]}>
                Clear
              </Text>
            </Pressable>
          </View>
        ) : null}

        <View style={styles.daysList}>
          {ORDERED_WEEKDAYS.map((dow) => {
            const assignedId = localSchedule[dow] ?? dow;
            const label = getSplitLabel(assignedId);
            const isToday = new Date().getDay() === dow;

            return (
              <Pressable
                key={dow}
                onPress={() => {
                  void Haptics.selectionAsync();
                  setPickingDow(dow);
                }}
                style={({ pressed }) => [
                  styles.dayRow,
                  {
                    backgroundColor: isToday ? theme.accentContainer : theme.bg2,
                    borderColor: isToday ? `${theme.accent}66` : theme.border,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
              >
                <View style={styles.dayLeft}>
                  <Text
                    style={[
                      styles.dayName,
                      {
                        color: isToday ? theme.onAccentContainer : theme.text,
                      },
                    ]}
                  >
                    {DAYS_FULL[dow]}
                  </Text>
                  {isToday ? (
                    <Text style={[styles.todayTag, { color: theme.accent }]}>
                      TODAY
                    </Text>
                  ) : null}
                </View>

                <View style={styles.dayRight}>
                  <Text
                    style={[styles.assignedLabel, { color: theme.accent }]}
                  >
                    {label}
                  </Text>
                  <MaterialIcons
                    name="unfold-more"
                    size={18}
                    color={theme.text3}
                  />
                </View>
              </Pressable>
            );
          })}
        </View>

        <Pressable
          onPress={() => {
            void Haptics.selectionAsync();
            setApplyModalOpen(true);
          }}
          disabled={saving}
          style={({ pressed }) => [
            styles.saveMainBtn,
            {
              backgroundColor: theme.accent,
              opacity: saving || pressed ? 0.82 : 1,
            },
          ]}
        >
          {saving ? (
            <ActivityIndicator size="small" color={theme.onAccent} />
          ) : (
            <Text style={[styles.saveMainBtnText, { color: theme.onAccent }]}>
              Save Weekly Schedule
            </Text>
          )}
        </Pressable>
      </ScrollView>

      {/* Pick Split BottomSheet */}
      <BottomSheet
        isPresented={pickingDow !== null}
        onDismiss={() => setPickingDow(null)}
        containerColor={theme.bg2}
        contentColor={theme.text}
      >
        <RNHostView matchContents>
          <View style={{ width: sheetWidth, maxHeight: 420, paddingBottom: 16 }}>
            <Text style={[styles.sheetHeaderTitle, { color: theme.text }]}>
              {pickingDow !== null
                ? `Choose Split for ${DAYS_FULL[pickingDow]}`
                : 'Choose Split'}
            </Text>
            <ScrollView style={{ marginVertical: 12 }}>
              <View style={{ gap: 8 }}>
                {splitOptions.map((opt) => {
                  const isCurrent =
                    pickingDow !== null &&
                    (localSchedule[pickingDow] ?? pickingDow) === opt.id;
                  return (
                    <Pressable
                      key={opt.id}
                      onPress={() => {
                        if (pickingDow === null) return;
                        void Haptics.selectionAsync();
                        setLocalSchedule((prev) => ({
                          ...prev,
                          [pickingDow]: opt.id,
                        }));
                        setPickingDow(null);
                      }}
                      style={[
                        styles.pickerOptionRow,
                        {
                          backgroundColor: isCurrent
                            ? theme.accentContainer
                            : theme.bg3,
                          borderColor: isCurrent ? theme.accent : theme.border,
                        },
                      ]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text
                          style={{
                            color: isCurrent
                              ? theme.onAccentContainer
                              : theme.text,
                            fontSize: 14,
                            fontWeight: '800',
                          }}
                        >
                          {opt.label}
                        </Text>
                        <Text style={{ color: theme.text2, fontSize: 11 }}>
                          {opt.muscles?.length || 0} muscle groups
                        </Text>
                      </View>
                      {isCurrent ? (
                        <MaterialIcons
                          name="check-circle"
                          size={18}
                          color={theme.accent}
                        />
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>
            <Pressable
              onPress={() => setPickingDow(null)}
              style={[
                styles.cancelSheetBtn,
                { backgroundColor: theme.bg3, borderColor: theme.border2 },
              ]}
            >
              <Text style={{ color: theme.text2, fontSize: 13, fontWeight: '700' }}>
                Cancel
              </Text>
            </Pressable>
          </View>
        </RNHostView>
      </BottomSheet>

      {/* Permanent vs This Week Modal Sheet */}
      <BottomSheet
        isPresented={applyModalOpen}
        onDismiss={() => setApplyModalOpen(false)}
        containerColor={theme.bg2}
        contentColor={theme.text}
      >
        <Column spacing={10}>
          <UIText
            textStyle={{
              fontSize: 18,
              fontWeight: '700',
              color: theme.text,
            }}
          >
            Apply Schedule Options
          </UIText>
          <UIText
            textStyle={{
              fontSize: 13,
              color: theme.text2,
            }}
          >
            Save permanently across all future weeks or override only this current week (Monday–Sunday).
          </UIText>

          <ListItem
            colors={{
              containerColor: theme.accentContainer,
              contentColor: theme.onAccentContainer,
              supportingContentColor: theme.text2,
            }}
            supportingText="Updates your default repeating split"
            onPress={() => void applyScheduleToCloud('fullTime')}
          >
            Permanent Split (All Weeks)
          </ListItem>

          <ListItem
            colors={{
              containerColor: theme.bg3,
              contentColor: theme.text,
              supportingContentColor: theme.text2,
            }}
            supportingText="Overrides splits only through Sunday"
            onPress={() => void applyScheduleToCloud('thisWeek')}
          >
            This Week Only (Temporary)
          </ListItem>

          <Button
            variant="outlined"
            label="Cancel"
            onPress={() => setApplyModalOpen(false)}
          />
        </Column>
      </BottomSheet>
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
  intro: {
    fontSize: 13,
    lineHeight: 19,
  },
  overrideCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radius.xl,
    padding: spacing.md,
  },
  overrideTextCol: {
    flex: 1,
    gap: 2,
  },
  overrideTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  overrideSub: {
    fontSize: 11,
    lineHeight: 16,
  },
  clearBtn: {
    borderRadius: radius.full,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  clearBtnText: {
    fontSize: 12,
    fontWeight: '800',
  },
  daysList: {
    gap: spacing.sm,
  },
  dayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: radius.xl,
    paddingHorizontal: spacing.lg,
    paddingVertical: 15,
  },
  dayLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dayName: {
    fontSize: 15,
    fontWeight: '800',
  },
  todayTag: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  dayRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  assignedLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  saveMainBtn: {
    borderRadius: radius.full,
    paddingVertical: 15,
    alignItems: 'center',
  },
  saveMainBtnText: {
    fontSize: 15,
    fontWeight: '800',
  },
  sheetHeaderTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  pickerOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    gap: spacing.sm,
  },
  cancelSheetBtn: {
    borderWidth: 1,
    borderRadius: radius.full,
    paddingVertical: 11,
    alignItems: 'center',
  },
});
