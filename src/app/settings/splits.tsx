import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import * as Haptics from 'expo-haptics';
import {
  FocusableInput,
  KeyboardScrollView,
} from '../../components/keyboard-scroll-view';
import { useGymApp } from '../../context/gym-app-context';
import {
  DAYS_FULL,
  EXERCISE_GIFS,
  type WorkoutPlanDay,
} from '../../data/workout-plans';
import { radius, spacing } from '../../theme';

interface SplitWithId extends WorkoutPlanDay {
  id: number;
}

function getSplitTag(id: number): string {
  if (id >= 0 && id <= 6) return DAYS_FULL[id];
  if (id === 7) return 'Full Body';
  return 'Custom';
}

export default function WorkoutSplitsScreen() {
  const {
    doc,
    resolvedWorkoutPlans,
    theme,
    saveWorkoutPlans,
  } = useGymApp();

  const plansList = useMemo<SplitWithId[]>(() => {
    const entries = Object.entries(resolvedWorkoutPlans).map(([k, v]) => ({
      ...v,
      id: typeof v.id === 'number' ? v.id : Number(k),
      muscles: Array.isArray(v.muscles) ? v.muscles : [],
    }));
    // Sort built-ins Mon..Sun, Full Body, then custom timestamps
    const order = [1, 2, 3, 4, 5, 6, 0, 7];
    return entries.sort((a, b) => {
      const ia = order.indexOf(a.id);
      const ib = order.indexOf(b.id);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.id - b.id;
    });
  }, [resolvedWorkoutPlans]);

  const [selectedSplitId, setSelectedSplitId] = useState<number>(() => {
    const dow = new Date().getDay();
    return resolvedWorkoutPlans[dow] ? dow : 1;
  });
  const [newSplitName, setNewSplitName] = useState('');
  const [renameDraft, setRenameDraft] = useState('');
  const [newMuscleName, setNewMuscleName] = useState('');
  const [exerciseDrafts, setExerciseDrafts] = useState<Record<string, string>>(
    {}
  );
  const [saving, setSaving] = useState(false);

  const selectedPlan = useMemo(
    () =>
      plansList.find((p) => p.id === selectedSplitId) ||
      plansList[0] ||
      null,
    [plansList, selectedSplitId]
  );

  useEffect(() => {
    if (selectedPlan) {
      setRenameDraft(selectedPlan.label);
    }
  }, [selectedPlan]);

  const scheduledDaysForSelected = useMemo(() => {
    if (!selectedPlan) return [];
    const ft = doc.schedule?.fullTime || {};
    const days: string[] = [];
    for (let d = 0; d < 7; d++) {
      const raw = ft[String(d)] ?? ft[d as unknown as keyof typeof ft];
      const assigned = raw !== undefined ? Number(raw) : d;
      if (assigned === selectedPlan.id) {
        days.push(DAYS_FULL[d]);
      }
    }
    return days;
  }, [doc.schedule?.fullTime, selectedPlan]);

  const exerciseCatalog = useMemo(
    () =>
      Object.keys(EXERCISE_GIFS).map((k) =>
        k
          .split(' ')
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
          .join(' ')
      ),
    []
  );

  const persistUpdatedPlans = async (nextList: SplitWithId[]) => {
    setSaving(true);
    try {
      if (Array.isArray(doc.workoutPlans)) {
        await saveWorkoutPlans(nextList);
      } else {
        const obj: Record<string, WorkoutPlanDay> = {};
        nextList.forEach((p) => {
          obj[String(p.id)] = {
            id: p.id,
            label: p.label,
            muscles: p.muscles,
          };
        });
        await saveWorkoutPlans(obj);
      }
      void Haptics.selectionAsync();
    } catch (err) {
      Alert.alert(
        'Save Error',
        err instanceof Error ? err.message : 'Unable to save workout splits.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleCreateSplit = async () => {
    const trimmed = newSplitName.trim();
    if (!trimmed) return;
    const newId = Date.now();
    const created: SplitWithId = {
      id: newId,
      label: trimmed,
      muscles: [],
    };
    const nextList = [...plansList, created];
    setNewSplitName('');
    setSelectedSplitId(newId);
    await persistUpdatedPlans(nextList);
  };

  const handleRenameSplit = async () => {
    if (!selectedPlan) return;
    const trimmed = renameDraft.trim();
    if (!trimmed || trimmed === selectedPlan.label) return;
    const nextList = plansList.map((p) =>
      p.id === selectedPlan.id ? { ...p, label: trimmed } : p
    );
    await persistUpdatedPlans(nextList);
  };

  const handleDeleteCustomSplit = () => {
    if (!selectedPlan || selectedPlan.id <= 7) return;
    Alert.alert(
      'Delete Custom Split',
      `Delete "${selectedPlan.label}"? Built-in schedule days remain intact.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            const nextList = plansList.filter((p) => p.id !== selectedPlan.id);
            setSelectedSplitId(1);
            void persistUpdatedPlans(nextList);
          },
        },
      ]
    );
  };

  const handleAddMuscleGroup = async () => {
    if (!selectedPlan) return;
    const trimmed = newMuscleName.trim();
    if (!trimmed) return;
    if (
      selectedPlan.muscles.some(
        (m) => m.name.toLowerCase() === trimmed.toLowerCase()
      )
    ) {
      Alert.alert('Duplicate Group', `${trimmed} is already in this split.`);
      return;
    }
    const nextList = plansList.map((p) =>
      p.id === selectedPlan.id
        ? { ...p, muscles: [...p.muscles, { name: trimmed, exercises: [] }] }
        : p
    );
    setNewMuscleName('');
    await persistUpdatedPlans(nextList);
  };

  const handleRemoveMuscleGroup = (muscleName: string) => {
    if (!selectedPlan) return;
    Alert.alert(
      'Remove Muscle Group',
      `Remove "${muscleName}" and all its exercises from ${selectedPlan.label}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            const nextList = plansList.map((p) =>
              p.id === selectedPlan.id
                ? {
                    ...p,
                    muscles: p.muscles.filter((m) => m.name !== muscleName),
                  }
                : p
            );
            void persistUpdatedPlans(nextList);
          },
        },
      ]
    );
  };

  const handleAddExercise = async (muscleName: string, rawName?: string) => {
    if (!selectedPlan) return;
    const text = (rawName ?? exerciseDrafts[muscleName] ?? '').trim();
    if (!text) return;

    const targetMuscle = selectedPlan.muscles.find(
      (m) => m.name === muscleName
    );
    if (
      targetMuscle?.exercises.some(
        (ex) => ex.toLowerCase() === text.toLowerCase()
      )
    ) {
      Alert.alert('Already Exists', `"${text}" is already in ${muscleName}.`);
      return;
    }

    const nextList = plansList.map((p) =>
      p.id === selectedPlan.id
        ? {
            ...p,
            muscles: p.muscles.map((m) =>
              m.name === muscleName
                ? { ...m, exercises: [...m.exercises, text] }
                : m
            ),
          }
        : p
    );
    setExerciseDrafts((prev) => ({ ...prev, [muscleName]: '' }));
    await persistUpdatedPlans(nextList);
  };

  const handleDeleteExercise = async (
    muscleName: string,
    exerciseName: string
  ) => {
    if (!selectedPlan) return;
    const nextList = plansList.map((p) =>
      p.id === selectedPlan.id
        ? {
            ...p,
            muscles: p.muscles.map((m) =>
              m.name === muscleName
                ? {
                    ...m,
                    exercises: m.exercises.filter((ex) => ex !== exerciseName),
                  }
                : m
            ),
          }
        : p
    );
    await persistUpdatedPlans(nextList);
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.bg }]}>
      <KeyboardScrollView
        contentContainerStyle={styles.scrollContent}
        extraBottomPadding={spacing.xxxl + 24}
      >
        {/* Create New Custom Split */}
        <View
          style={[
            styles.createCard,
            { backgroundColor: theme.bg2, borderColor: theme.border2 },
          ]}
        >
          <View style={styles.createHeaderRow}>
            <Text style={[styles.microLabel, { color: theme.accent }]}>
              CREATE NEW WORKOUT SPLIT
            </Text>
            {saving ? (
              <ActivityIndicator size="small" color={theme.accent} />
            ) : null}
          </View>
          <View style={styles.inputRow}>
            <FocusableInput
              value={newSplitName}
              onChangeText={setNewSplitName}
              placeholder="e.g. Push Day, Arnold Upper..."
              placeholderTextColor={theme.text3}
              returnKeyType="done"
              onSubmitEditing={() => void handleCreateSplit()}
              style={[
                styles.textInput,
                {
                  backgroundColor: theme.bg,
                  borderColor: theme.border,
                  color: theme.text,
                },
              ]}
            />
            <Pressable
              onPress={() => void handleCreateSplit()}
              style={({ pressed }) => [
                styles.accentBtn,
                { backgroundColor: theme.accent, opacity: pressed ? 0.8 : 1 },
              ]}
            >
              <MaterialIcons name="add" size={18} color={theme.onAccent} />
              <Text style={[styles.accentBtnText, { color: theme.onAccent }]}>
                Create
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Horizontal Selector of ALL Splits */}
        <View style={styles.selectorBlock}>
          <Text style={[styles.microLabel, { color: theme.text2 }]}>
            SELECT SPLIT TO VIEW & MODIFY ({plansList.length})
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.pillsScroll}
          >
            {plansList.map((split) => {
              const active = split.id === selectedPlan?.id;
              return (
                <Pressable
                  key={split.id}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    setSelectedSplitId(split.id);
                  }}
                  style={[
                    styles.splitChip,
                    {
                      backgroundColor: active
                        ? theme.accentContainer
                        : theme.bg2,
                      borderColor: active ? theme.accent : theme.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.splitChipTag,
                      { color: active ? theme.accent : theme.text3 },
                    ]}
                  >
                    {getSplitTag(split.id).toUpperCase()}
                  </Text>
                  <Text
                    style={[
                      styles.splitChipTitle,
                      {
                        color: active ? theme.onAccentContainer : theme.text,
                      },
                    ]}
                  >
                    {split.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Active Split Details & Editor */}
        {selectedPlan ? (
          <View
            style={[
              styles.editorCard,
              { backgroundColor: theme.bg2, borderColor: theme.border },
            ]}
          >
            <View style={styles.editorHeader}>
              <View style={styles.editorTitleCol}>
                <Text style={[styles.microLabel, { color: theme.accent }]}>
                  EDITING {getSplitTag(selectedPlan.id).toUpperCase()} SPLIT
                </Text>
                <Text style={[styles.scheduledText, { color: theme.text2 }]}>
                  {scheduledDaysForSelected.length > 0
                    ? `Scheduled on ${scheduledDaysForSelected.join(', ')}`
                    : 'Not scheduled on any weekday yet'}
                </Text>
              </View>
              {selectedPlan.id > 7 ? (
                <Pressable
                  onPress={handleDeleteCustomSplit}
                  style={[
                    styles.deleteSplitBtn,
                    { backgroundColor: theme.redDim },
                  ]}
                >
                  <MaterialIcons
                    name="delete-outline"
                    size={16}
                    color={theme.red}
                  />
                  <Text style={[styles.deleteSplitText, { color: theme.red }]}>
                    Delete
                  </Text>
                </Pressable>
              ) : null}
            </View>

            {/* Rename Split Row */}
            <View style={styles.inputRow}>
              <FocusableInput
                value={renameDraft}
                onChangeText={setRenameDraft}
                placeholder="Split name"
                placeholderTextColor={theme.text3}
                returnKeyType="done"
                onSubmitEditing={() => void handleRenameSplit()}
                style={[
                  styles.textInput,
                  {
                    backgroundColor: theme.bg,
                    borderColor: theme.border2,
                    color: theme.text,
                  },
                ]}
              />
              <Pressable
                onPress={() => void handleRenameSplit()}
                style={({ pressed }) => [
                  styles.tonalBtn,
                  {
                    backgroundColor: theme.bg3,
                    borderColor: theme.border2,
                    opacity: pressed ? 0.75 : 1,
                  },
                ]}
              >
                <Text style={[styles.tonalBtnText, { color: theme.text }]}>
                  Rename
                </Text>
              </Pressable>
            </View>

            {/* Muscle Groups */}
            {selectedPlan.muscles.length === 0 ? (
              <View
                style={[
                  styles.emptyMuscles,
                  { backgroundColor: theme.bg, borderColor: theme.border },
                ]}
              >
                <Text style={[styles.emptyMusclesText, { color: theme.text3 }]}>
                  No muscle groups in this split (Rest Day or blank template). Add a muscle group below to add exercises.
                </Text>
              </View>
            ) : (
              selectedPlan.muscles.map((muscle) => {
                const draft = exerciseDrafts[muscle.name] || '';
                const matchingSuggestions = draft.trim()
                  ? exerciseCatalog
                      .filter(
                        (s) =>
                          s.toLowerCase().includes(draft.trim().toLowerCase()) &&
                          !muscle.exercises.some(
                            (ex) => ex.toLowerCase() === s.toLowerCase()
                          )
                      )
                      .slice(0, 6)
                  : [];

                return (
                  <View
                    key={muscle.name}
                    style={[
                      styles.muscleBox,
                      { backgroundColor: theme.bg, borderColor: theme.border },
                    ]}
                  >
                    <View style={styles.muscleBoxHeader}>
                      <View style={styles.muscleNameWrap}>
                        <View
                          style={[
                            styles.dot,
                            { backgroundColor: theme.accent },
                          ]}
                        />
                        <Text
                          style={[styles.muscleName, { color: theme.text }]}
                        >
                          {muscle.name}
                        </Text>
                        <Text
                          style={[
                            styles.muscleCount,
                            { color: theme.text3 },
                          ]}
                        >
                          ({muscle.exercises.length})
                        </Text>
                      </View>
                      <Pressable
                        onPress={() => handleRemoveMuscleGroup(muscle.name)}
                        hitSlop={8}
                      >
                        <Text
                          style={[styles.removeLink, { color: theme.red }]}
                        >
                          Remove Group
                        </Text>
                      </Pressable>
                    </View>

                    {/* Existing Exercises */}
                    <View style={styles.exercisesList}>
                      {muscle.exercises.map((ex, idx) => (
                        <View
                          key={`${ex}-${idx}`}
                          style={[
                            styles.exerciseRow,
                            {
                              backgroundColor: theme.bg2,
                              borderColor: theme.border,
                            },
                          ]}
                        >
                          <Text
                            style={[styles.exerciseName, { color: theme.text }]}
                          >
                            {ex}
                          </Text>
                          <Pressable
                            onPress={() =>
                              void handleDeleteExercise(muscle.name, ex)
                            }
                            hitSlop={8}
                            style={[
                              styles.delExBtn,
                              { backgroundColor: theme.redDim },
                            ]}
                          >
                            <MaterialIcons
                              name="close"
                              size={15}
                              color={theme.red}
                            />
                          </Pressable>
                        </View>
                      ))}
                    </View>

                    {/* Add Exercise Input + Autocomplete */}
                    <View style={styles.inputRow}>
                      <FocusableInput
                        value={draft}
                        onChangeText={(text) =>
                          setExerciseDrafts((prev) => ({
                            ...prev,
                            [muscle.name]: text,
                          }))
                        }
                        placeholder={`Add exercise to ${muscle.name}...`}
                        placeholderTextColor={theme.text3}
                        returnKeyType="done"
                        onSubmitEditing={() =>
                          void handleAddExercise(muscle.name)
                        }
                        style={[
                          styles.textInput,
                          {
                            backgroundColor: theme.bg2,
                            borderColor: theme.border2,
                            color: theme.text,
                          },
                        ]}
                      />
                      <Pressable
                        onPress={() => void handleAddExercise(muscle.name)}
                        style={({ pressed }) => [
                          styles.tonalBtn,
                          {
                            backgroundColor: theme.accentContainer,
                            borderColor: `${theme.accent}55`,
                            opacity: pressed ? 0.75 : 1,
                          },
                        ]}
                      >
                        <Text
                          style={[styles.tonalBtnText, { color: theme.accent }]}
                        >
                          + Add
                        </Text>
                      </Pressable>
                    </View>

                    {matchingSuggestions.length > 0 ? (
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.suggestionsRow}
                      >
                        {matchingSuggestions.map((sug) => (
                          <Pressable
                            key={sug}
                            onPress={() =>
                              void handleAddExercise(muscle.name, sug)
                            }
                            style={[
                              styles.sugChip,
                              {
                                backgroundColor: theme.bg3,
                                borderColor: theme.border2,
                              },
                            ]}
                          >
                            <MaterialIcons
                              name="add"
                              size={13}
                              color={theme.accent}
                            />
                            <Text
                              style={[styles.sugText, { color: theme.text2 }]}
                            >
                              {sug}
                            </Text>
                          </Pressable>
                        ))}
                      </ScrollView>
                    ) : null}
                  </View>
                );
              })
            )}

            {/* Add New Muscle Group */}
            <View
              style={[
                styles.addGroupBox,
                { borderTopColor: theme.border },
              ]}
            >
              <Text style={[styles.microLabel, { color: theme.text3 }]}>
                ADD MUSCLE GROUP TO SPLIT
              </Text>
              <View style={styles.inputRow}>
                <FocusableInput
                  value={newMuscleName}
                  onChangeText={setNewMuscleName}
                  placeholder="e.g. Forearms, Abs, Shoulders..."
                  placeholderTextColor={theme.text3}
                  returnKeyType="done"
                  onSubmitEditing={() => void handleAddMuscleGroup()}
                  style={[
                    styles.textInput,
                    {
                      backgroundColor: theme.bg,
                      borderColor: theme.border2,
                      color: theme.text,
                    },
                  ]}
                />
                <Pressable
                  onPress={() => void handleAddMuscleGroup()}
                  style={({ pressed }) => [
                    styles.accentBtn,
                    {
                      backgroundColor: theme.accent,
                      opacity: pressed ? 0.8 : 1,
                    },
                  ]}
                >
                  <Text style={[styles.accentBtnText, { color: theme.onAccent }]}>
                    + Group
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        ) : null}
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
  createCard: {
    borderWidth: 1,
    borderRadius: radius.xl,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  createHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  microLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  textInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    fontSize: 14,
  },
  accentBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  accentBtnText: {
    fontSize: 13,
    fontWeight: '800',
  },
  tonalBtn: {
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  tonalBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  selectorBlock: {
    gap: spacing.sm,
  },
  pillsScroll: {
    gap: spacing.sm,
    paddingVertical: 2,
  },
  splitChip: {
    borderWidth: 1.5,
    borderRadius: radius.lg,
    paddingHorizontal: 14,
    paddingVertical: 10,
    minWidth: 130,
    gap: 2,
  },
  splitChipTag: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  splitChipTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  editorCard: {
    borderWidth: 1,
    borderRadius: radius.xxl,
    padding: spacing.lg,
    gap: spacing.md,
  },
  editorHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  editorTitleCol: {
    flex: 1,
    gap: 3,
  },
  scheduledText: {
    fontSize: 12,
    fontWeight: '500',
  },
  deleteSplitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: radius.full,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  deleteSplitText: {
    fontSize: 11,
    fontWeight: '800',
  },
  emptyMuscles: {
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  emptyMusclesText: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  muscleBox: {
    borderWidth: 1,
    borderRadius: radius.xl,
    padding: spacing.md,
    gap: spacing.sm,
  },
  muscleBoxHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  muscleNameWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: radius.full,
  },
  muscleName: {
    fontSize: 15,
    fontWeight: '800',
  },
  muscleCount: {
    fontSize: 12,
    fontWeight: '600',
  },
  removeLink: {
    fontSize: 11,
    fontWeight: '800',
  },
  exercisesList: {
    gap: 6,
  },
  exerciseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
  },
  exerciseName: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
  },
  delExBtn: {
    width: 26,
    height: 26,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggestionsRow: {
    gap: 6,
    paddingTop: 2,
  },
  sugChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: radius.full,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  sugText: {
    fontSize: 12,
    fontWeight: '600',
  },
  addGroupBox: {
    marginTop: spacing.xs,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: spacing.sm,
  },
});
