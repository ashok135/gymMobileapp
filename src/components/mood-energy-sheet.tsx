import React, { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { SegmentedControl } from '@expo/ui/community/segmented-control';
import { Slider } from '@expo/ui/community/slider';
import * as Haptics from 'expo-haptics';
import {
  DEFAULT_ENERGY_STAGES,
  DEFAULT_MOOD_STAGES,
  type StageConfigItem,
  getStageIdx,
  resolveStageImageUrl,
} from '../data/workout-plans';
import type { DayMeta, MoodEnergyConfig } from '../services/firebaseSync';
import { type ThemePalette, radius, spacing } from '../theme';
import {
  type TextInputInstance,
  useKeyboardScroll,
} from './keyboard-scroll-view';

const STATUS_OPTIONS = ['Completed', 'Partial', 'Skipped'] as const;
const MOOD_EMOJI_MAP: Record<string, number> = {
  '😴': 5,
  '😐': 25,
  '🙂': 55,
  '🔥': 80,
  '💪': 100,
};

interface MoodEnergySheetProps {
  meta: DayMeta;
  moodEnergyConfig: MoodEnergyConfig | null;
  websiteUrl: string;
  theme: ThemePalette;
  onUpdateMeta: (
    updates: Partial<DayMeta>,
    options?: { immediate?: boolean }
  ) => void;
}

function normalizeMood(raw: DayMeta['mood']): number {
  if (typeof raw === 'number' && !Number.isNaN(raw)) return raw;
  if (typeof raw === 'string' && raw in MOOD_EMOJI_MAP) {
    return MOOD_EMOJI_MAP[raw];
  }
  return 50;
}

function normalizeEnergy(raw: DayMeta['energy']): number {
  if (typeof raw === 'number' && !Number.isNaN(raw)) {
    return raw <= 5 ? Math.round((raw / 5) * 100) : raw;
  }
  return 50;
}

/**
 * Native session metadata, body weight, timestamps, and Mood/Energy slider card
 * backed by @expo/ui SegmentedControl and Material 3 Sliders.
 */
export function SessionMetaCard({
  meta,
  moodEnergyConfig,
  websiteUrl,
  theme,
  onUpdateMeta,
}: MoodEnergySheetProps) {
  const { registerFocusedInput } = useKeyboardScroll();
  const bwRef = useRef<TextInputInstance | null>(null);
  const startRef = useRef<TextInputInstance | null>(null);
  const endRef = useRef<TextInputInstance | null>(null);
  const notesRef = useRef<TextInputInstance | null>(null);

  const [expanded, setExpanded] = useState(false);
  const [focusedField, setFocusedField] = useState<'bw' | 'start' | 'end' | 'notes' | null>(null);
  const [bwDraft, setBwDraft] = useState(() =>
    meta.bw !== undefined && meta.bw !== null ? String(meta.bw) : ''
  );
  const [startDraft, setStartDraft] = useState(meta.start || '06:30');
  const [endDraft, setEndDraft] = useState(meta.end || '');
  const [notesDraft, setNotesDraft] = useState(meta.notes || '');

  const isSkipped = meta.status === 'Skipped';

  useEffect(() => {
    if (focusedField !== 'bw') {
      setBwDraft(meta.bw !== undefined && meta.bw !== null ? String(meta.bw) : '');
    }
  }, [meta.bw, focusedField]);

  useEffect(() => {
    if (focusedField !== 'start') {
      setStartDraft(meta.start || '06:30');
    }
  }, [meta.start, focusedField]);

  useEffect(() => {
    if (focusedField !== 'end') {
      setEndDraft(meta.end || '');
    }
  }, [meta.end, focusedField]);

  useEffect(() => {
    if (focusedField !== 'notes') {
      setNotesDraft(meta.notes || '');
    }
  }, [meta.notes, focusedField]);

  const moodStages: StageConfigItem[] =
    moodEnergyConfig?.mood?.length === 5
      ? moodEnergyConfig.mood
      : DEFAULT_MOOD_STAGES;
  const energyStages: StageConfigItem[] =
    moodEnergyConfig?.energy?.length === 5
      ? moodEnergyConfig.energy
      : DEFAULT_ENERGY_STAGES;

  const moodVal = normalizeMood(meta.mood);
  const energyVal = normalizeEnergy(meta.energy);

  const moodStage = moodStages[getStageIdx(moodVal)] || DEFAULT_MOOD_STAGES[2];
  const energyStage =
    energyStages[getStageIdx(energyVal)] || DEFAULT_ENERGY_STAGES[2];

  const moodImg = resolveStageImageUrl(moodStage.img, websiteUrl);
  const energyImg = resolveStageImageUrl(energyStage.img, websiteUrl);

  const selectedStatusIndex = Math.max(
    0,
    STATUS_OPTIONS.findIndex((s) => s === (meta.status || 'Completed'))
  );

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.bg2,
          borderColor: isSkipped ? theme.border : `${moodStage.color}77`,
        },
      ]}
    >
      <View style={styles.sectionHeader}>
        <Text style={[styles.microLabel, { color: theme.text3 }]}>
          SESSION STATUS
        </Text>
        <Text style={[styles.statusSummary, { color: theme.text2 }]}>
          Mood {moodVal}% · Energy {energyVal}%
        </Text>
      </View>

      <SegmentedControl
        values={[...STATUS_OPTIONS]}
        selectedIndex={selectedStatusIndex}
        appearance="dark"
        tintColor={theme.accentContainer}
        onChange={(event) => {
          void Haptics.selectionAsync();
          const chosen = STATUS_OPTIONS[event.nativeEvent.selectedSegmentIndex];
          if (chosen) {
            onUpdateMeta({ status: chosen }, { immediate: true });
          }
        }}
      />

      <View style={styles.quickRow}>
        <View
          style={[
            styles.metaInputBox,
            { backgroundColor: theme.bg, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.inputLabel, { color: theme.text3 }]}>
            WEIGHT (KG)
          </Text>
          <TextInput
            ref={bwRef}
            value={bwDraft}
            onChangeText={(text) => {
              setBwDraft(text);
              onUpdateMeta({ bw: text });
            }}
            onFocus={() => {
              setFocusedField('bw');
              registerFocusedInput(bwRef);
            }}
            onBlur={() => setFocusedField(null)}
            placeholder="0.0"
            placeholderTextColor={theme.text3}
            keyboardType="decimal-pad"
            maxLength={7}
            multiline={false}
            disableFullscreenUI
            editable={!isSkipped}
            style={[styles.metaInput, { color: theme.text }]}
          />
        </View>

        <View
          style={[
            styles.metaInputBox,
            { backgroundColor: theme.bg, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.inputLabel, { color: theme.text3 }]}>START</Text>
          <TextInput
            ref={startRef}
            value={startDraft}
            onChangeText={(text) => {
              setStartDraft(text);
              onUpdateMeta({ start: text });
            }}
            onFocus={() => {
              setFocusedField('start');
              registerFocusedInput(startRef);
            }}
            onBlur={() => setFocusedField(null)}
            placeholder="06:30"
            placeholderTextColor={theme.text3}
            maxLength={5}
            multiline={false}
            disableFullscreenUI
            editable={!isSkipped}
            style={[styles.metaInput, { color: theme.text }]}
          />
        </View>

        <View
          style={[
            styles.metaInputBox,
            { backgroundColor: theme.bg, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.inputLabel, { color: theme.text3 }]}>END</Text>
          <TextInput
            ref={endRef}
            value={endDraft}
            onChangeText={(text) => {
              setEndDraft(text);
              onUpdateMeta({ end: text });
            }}
            onFocus={() => {
              setFocusedField('end');
              registerFocusedInput(endRef);
            }}
            onBlur={() => setFocusedField(null)}
            placeholder="--:--"
            placeholderTextColor={theme.text3}
            maxLength={5}
            multiline={false}
            disableFullscreenUI
            editable={!isSkipped}
            style={[styles.metaInput, { color: theme.text }]}
          />
        </View>
      </View>

      <Pressable
        onPress={() => {
          void Haptics.selectionAsync();
          setExpanded((v) => !v);
        }}
        style={({ pressed }) => [
          styles.expandToggle,
          {
            backgroundColor: theme.bg3,
            borderColor: theme.border,
            opacity: pressed ? 0.8 : 1,
          },
        ]}
      >
        <View style={styles.previewRow}>
          {moodImg ? (
            <Image
              source={{ uri: moodImg }}
              style={[styles.miniAvatar, { borderColor: moodStage.color }]}
              contentFit="cover"
            />
          ) : null}
          {energyImg ? (
            <Image
              source={{ uri: energyImg }}
              style={[styles.miniAvatar, { borderColor: energyStage.color }]}
              contentFit="cover"
            />
          ) : null}
          <Text numberOfLines={1} style={[styles.expandTitle, { color: theme.text }]}>
            {expanded ? 'Hide Mood, Energy & Notes' : 'Mood, Energy & Notes'}
          </Text>
        </View>
        <MaterialIcons
          name={expanded ? 'expand-less' : 'expand-more'}
          size={20}
          color={theme.text2}
        />
      </Pressable>

      {expanded ? (
        <View style={styles.slidersWrap}>
          <View
            style={[
              styles.sliderBlock,
              { backgroundColor: theme.bg, borderColor: theme.border },
            ]}
          >
            <View style={styles.sliderTop}>
              {moodImg ? (
                <Image
                  source={{ uri: moodImg }}
                  style={[styles.stageAvatar, { borderColor: moodStage.color }]}
                  contentFit="cover"
                />
              ) : null}
              <View style={styles.stageMeta}>
                <Text style={[styles.microLabel, { color: theme.text3 }]}>
                  MOOD ({getStageIdx(moodVal) + 1}/5)
                </Text>
                <Text style={[styles.stageLabel, { color: moodStage.color }]}>
                  {moodStage.label}
                </Text>
              </View>
              <Text style={[styles.scoreBadge, { color: theme.text }]}>
                {moodVal}%
              </Text>
            </View>
            <Slider
              value={moodVal}
              minimumValue={0}
              maximumValue={100}
              step={5}
              disabled={isSkipped}
              minimumTrackTintColor={moodStage.color}
              maximumTrackTintColor={theme.bg4}
              thumbTintColor={moodStage.color}
              onValueChange={(val) => onUpdateMeta({ mood: Math.round(val) })}
            />
          </View>

          <View
            style={[
              styles.sliderBlock,
              { backgroundColor: theme.bg, borderColor: theme.border },
            ]}
          >
            <View style={styles.sliderTop}>
              {energyImg ? (
                <Image
                  source={{ uri: energyImg }}
                  style={[styles.stageAvatar, { borderColor: energyStage.color }]}
                  contentFit="cover"
                />
              ) : null}
              <View style={styles.stageMeta}>
                <Text style={[styles.microLabel, { color: theme.text3 }]}>
                  ENERGY ({getStageIdx(energyVal) + 1}/5)
                </Text>
                <Text style={[styles.stageLabel, { color: energyStage.color }]}>
                  {energyStage.label}
                </Text>
              </View>
              <Text style={[styles.scoreBadge, { color: theme.text }]}>
                {energyVal}%
              </Text>
            </View>
            <Slider
              value={energyVal}
              minimumValue={0}
              maximumValue={100}
              step={5}
              disabled={isSkipped}
              minimumTrackTintColor={energyStage.color}
              maximumTrackTintColor={theme.bg4}
              thumbTintColor={energyStage.color}
              onValueChange={(val) => onUpdateMeta({ energy: Math.round(val) })}
            />
          </View>

          <View>
            <Text
              style={[
                styles.microLabel,
                { color: theme.text3, marginBottom: 6 },
              ]}
            >
              WORKOUT NOTES
            </Text>
            <TextInput
              ref={notesRef}
              value={notesDraft}
              onChangeText={(text) => {
                setNotesDraft(text);
                onUpdateMeta({ notes: text });
              }}
              onFocus={() => {
                setFocusedField('notes');
                registerFocusedInput(notesRef);
              }}
              onBlur={() => setFocusedField(null)}
              placeholder="PR notes, pump, sleep quality..."
              placeholderTextColor={theme.text3}
              multiline
              numberOfLines={3}
              disableFullscreenUI
              editable={!isSkipped}
              style={[
                styles.notesInput,
                {
                  backgroundColor: theme.bg,
                  borderColor: theme.border,
                  color: theme.text,
                },
              ]}
            />
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: radius.xl,
    padding: spacing.lg,
    gap: spacing.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  microLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  statusSummary: {
    fontSize: 11,
    fontWeight: '600',
  },
  quickRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  metaInputBox: {
    flex: 1,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingVertical: 8,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  inputLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
    marginBottom: 2,
  },
  metaInput: {
    width: '100%',
    height: 36,
    textAlign: 'center',
    textAlignVertical: 'center',
    includeFontPadding: false,
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    paddingVertical: 0,
  },
  expandToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  miniAvatar: {
    width: 24,
    height: 24,
    borderRadius: radius.full,
    borderWidth: 1.5,
  },
  expandTitle: {
    fontSize: 13,
    fontWeight: '700',
    flex: 1,
  },
  slidersWrap: {
    gap: spacing.md,
  },
  sliderBlock: {
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
  sliderTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  stageAvatar: {
    width: 48,
    height: 48,
    borderRadius: radius.full,
    borderWidth: 2,
  },
  stageMeta: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  stageLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  scoreBadge: {
    fontSize: 14,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  notesInput: {
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    minHeight: 74,
    textAlignVertical: 'top',
    fontSize: 13,
  },
});
