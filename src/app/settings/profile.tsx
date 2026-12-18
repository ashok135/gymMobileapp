import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import {
  FocusableInput,
  KeyboardScrollView,
} from '../../components/keyboard-scroll-view';
import { useGymApp } from '../../context/gym-app-context';
import {
  DEFAULT_ENERGY_STAGES,
  DEFAULT_MOOD_STAGES,
  type StageConfigItem,
} from '../../data/workout-plans';
import { radius, spacing } from '../../theme';

const EXP_LEVELS = ['Fresher', 'Intermediate', 'Experienced'] as const;

export default function ProfileTargetsScreen() {
  const { doc, theme, saveProfileInfo, saveMoodEnergyConfig } = useGymApp();

  const [nameDraft, setNameDraft] = useState(doc.profileInfo.name || '');
  const [proteinDraft, setProteinDraft] = useState(
    String(doc.profileInfo.dailyProteinTarget || 100)
  );
  const [waterDraft, setWaterDraft] = useState(
    String(doc.profileInfo.dailyWaterTarget || 4)
  );
  const [sleepDraft, setSleepDraft] = useState(
    String(doc.profileInfo.dailySleepTarget || 8)
  );
  const [expLevel, setExpLevel] = useState(
    doc.profileInfo.experienceLevel || 'Fresher'
  );
  const [notesDraft, setNotesDraft] = useState(
    doc.profileInfo.customLifeNotes || ''
  );

  const [moodStages, setMoodStages] = useState<StageConfigItem[]>(() =>
    doc.moodEnergyConfig?.mood?.length === 5
      ? doc.moodEnergyConfig.mood
      : DEFAULT_MOOD_STAGES
  );
  const [energyStages, setEnergyStages] = useState<StageConfigItem[]>(() =>
    doc.moodEnergyConfig?.energy?.length === 5
      ? doc.moodEnergyConfig.energy
      : DEFAULT_ENERGY_STAGES
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setNameDraft(doc.profileInfo.name || '');
    setProteinDraft(String(doc.profileInfo.dailyProteinTarget || 100));
    setWaterDraft(String(doc.profileInfo.dailyWaterTarget || 4));
    setSleepDraft(String(doc.profileInfo.dailySleepTarget || 8));
    setExpLevel(doc.profileInfo.experienceLevel || 'Fresher');
    setNotesDraft(doc.profileInfo.customLifeNotes || '');
    if (doc.moodEnergyConfig?.mood?.length === 5) {
      setMoodStages(doc.moodEnergyConfig.mood);
    }
    if (doc.moodEnergyConfig?.energy?.length === 5) {
      setEnergyStages(doc.moodEnergyConfig.energy);
    }
  }, [doc.profileInfo, doc.moodEnergyConfig]);

  const handleSaveProfileAndMood = async () => {
    setSaving(true);
    try {
      await saveProfileInfo({
        ...doc.profileInfo,
        name: nameDraft.trim(),
        experienceLevel: expLevel,
        customLifeNotes: notesDraft.trim(),
        dailyProteinTarget: Number(proteinDraft) || 100,
        dailyWaterTarget: Number(waterDraft) || 4,
        dailySleepTarget: Number(sleepDraft) || 8,
      });
      await saveMoodEnergyConfig({
        mood: moodStages,
        energy: energyStages,
      });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert(
        'Saved',
        'Profile goals and Mood & Energy stage labels synced to cloud.'
      );
    } catch (err) {
      Alert.alert(
        'Save Failed',
        err instanceof Error ? err.message : 'Unable to save profile.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.bg }]}>
      <KeyboardScrollView
        contentContainerStyle={styles.scrollContent}
        extraBottomPadding={spacing.xxxl + 24}
      >
        <View
          style={[
            styles.card,
            { backgroundColor: theme.bg2, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.sectionLabel, { color: theme.accent }]}>
            ATHLETE PROFILE & DAILY TARGETS
          </Text>

          <View style={styles.field}>
            <Text style={[styles.fieldLabel, { color: theme.text2 }]}>
              DISPLAY NAME
            </Text>
            <FocusableInput
              value={nameDraft}
              onChangeText={setNameDraft}
              placeholder="Your name"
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

          <View style={styles.pairRow}>
            <View style={styles.pairCol}>
              <Text style={[styles.fieldLabel, { color: theme.text2 }]}>
                PROTEIN (g)
              </Text>
              <FocusableInput
                value={proteinDraft}
                onChangeText={setProteinDraft}
                keyboardType="number-pad"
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
              <Text style={[styles.fieldLabel, { color: theme.text2 }]}>
                WATER (L)
              </Text>
              <FocusableInput
                value={waterDraft}
                onChangeText={setWaterDraft}
                keyboardType="decimal-pad"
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
              <Text style={[styles.fieldLabel, { color: theme.text2 }]}>
                SLEEP (h)
              </Text>
              <FocusableInput
                value={sleepDraft}
                onChangeText={setSleepDraft}
                keyboardType="decimal-pad"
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

          <View style={styles.field}>
            <Text style={[styles.fieldLabel, { color: theme.text2 }]}>
              EXPERIENCE LEVEL
            </Text>
            <View style={styles.chipsRow}>
              {EXP_LEVELS.map((lvl) => {
                const active = expLevel === lvl;
                return (
                  <Pressable
                    key={lvl}
                    onPress={() => setExpLevel(lvl)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active
                          ? theme.accentContainer
                          : theme.bg3,
                        borderColor: active ? theme.accent : theme.border2,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: active ? theme.accent : theme.text2,
                        fontSize: 12,
                        fontWeight: '700',
                      }}
                    >
                      {lvl}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.field}>
            <Text style={[styles.fieldLabel, { color: theme.text2 }]}>
              LIFE & WORKOUT CONTEXT NOTES
            </Text>
            <FocusableInput
              value={notesDraft}
              onChangeText={setNotesDraft}
              placeholder="Goals, injuries, routine focus..."
              placeholderTextColor={theme.text3}
              multiline
              numberOfLines={3}
              style={[
                styles.notesInput,
                {
                  backgroundColor: theme.bg,
                  borderColor: theme.border2,
                  color: theme.text,
                },
              ]}
            />
          </View>
        </View>

        {/* Mood Stage Labels */}
        <View
          style={[
            styles.card,
            { backgroundColor: theme.bg2, borderColor: theme.border },
          ]}
        >
          <View style={styles.rowBetween}>
            <Text style={[styles.sectionLabel, { color: theme.accent }]}>
              MOOD STAGE LABELS (1–5)
            </Text>
            <Pressable
              onPress={() => setMoodStages(DEFAULT_MOOD_STAGES)}
              hitSlop={6}
            >
              <Text style={{ color: theme.text3, fontSize: 11, fontWeight: '700' }}>
                Reset Defaults
              </Text>
            </Pressable>
          </View>
          {moodStages.map((stage, i) => (
            <View key={`m-${i}`} style={styles.stageEditRow}>
              <Text style={[styles.stageIndex, { color: stage.color }]}>
                {i + 1}/5
              </Text>
              <FocusableInput
                value={stage.label}
                onChangeText={(txt) =>
                  setMoodStages((prev) =>
                    prev.map((item, idx) =>
                      idx === i ? { ...item, label: txt } : item
                    )
                  )
                }
                style={[
                  styles.stageInput,
                  {
                    backgroundColor: theme.bg,
                    borderColor: theme.border2,
                    color: theme.text,
                  },
                ]}
              />
            </View>
          ))}
        </View>

        {/* Energy Stage Labels */}
        <View
          style={[
            styles.card,
            { backgroundColor: theme.bg2, borderColor: theme.border },
          ]}
        >
          <View style={styles.rowBetween}>
            <Text style={[styles.sectionLabel, { color: theme.accent }]}>
              ENERGY STAGE LABELS (1–5)
            </Text>
            <Pressable
              onPress={() => setEnergyStages(DEFAULT_ENERGY_STAGES)}
              hitSlop={6}
            >
              <Text style={{ color: theme.text3, fontSize: 11, fontWeight: '700' }}>
                Reset Defaults
              </Text>
            </Pressable>
          </View>
          {energyStages.map((stage, i) => (
            <View key={`e-${i}`} style={styles.stageEditRow}>
              <Text style={[styles.stageIndex, { color: stage.color }]}>
                {i + 1}/5
              </Text>
              <FocusableInput
                value={stage.label}
                onChangeText={(txt) =>
                  setEnergyStages((prev) =>
                    prev.map((item, idx) =>
                      idx === i ? { ...item, label: txt } : item
                    )
                  )
                }
                style={[
                  styles.stageInput,
                  {
                    backgroundColor: theme.bg,
                    borderColor: theme.border2,
                    color: theme.text,
                  },
                ]}
              />
            </View>
          ))}
        </View>

        <Pressable
          onPress={() => void handleSaveProfileAndMood()}
          disabled={saving}
          style={({ pressed }) => [
            styles.saveBtn,
            {
              backgroundColor: theme.accent,
              opacity: saving || pressed ? 0.82 : 1,
            },
          ]}
        >
          {saving ? (
            <ActivityIndicator size="small" color={theme.onAccent} />
          ) : (
            <Text style={[styles.saveBtnText, { color: theme.onAccent }]}>
              Save Profile & Slider Config
            </Text>
          )}
        </Pressable>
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
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  field: {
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
  notesInput: {
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    minHeight: 74,
    textAlignVertical: 'top',
    fontSize: 14,
  },
  pairRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  pairCol: {
    flex: 1,
    gap: 5,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    borderWidth: 1,
    borderRadius: radius.full,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  stageEditRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  stageIndex: {
    fontSize: 12,
    fontWeight: '800',
    width: 30,
  },
  stageInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 9,
    fontSize: 13,
  },
  saveBtn: {
    borderRadius: radius.full,
    paddingVertical: 15,
    alignItems: 'center',
  },
  saveBtnText: {
    fontSize: 15,
    fontWeight: '800',
  },
});
