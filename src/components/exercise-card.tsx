import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import * as Haptics from 'expo-haptics';
import type { ExerciseSetEntry } from '../data/workout-plans';
import { type ThemePalette, radius, spacing } from '../theme';
import {
  type TextInputInstance,
  useKeyboardScroll,
} from './keyboard-scroll-view';
import { TextInput } from 'react-native';

interface ExerciseCardProps {
  name: string;
  ek: string;
  sv: ExerciseSetEntry;
  prev: ExerciseSetEntry;
  theme: ThemePalette;
  isSkipped: boolean;
  showRenameBtn?: boolean;
  onChange: (
    ek: string,
    field: keyof ExerciseSetEntry,
    value: number | boolean | null
  ) => void;
  onRename: (ek: string, nextName: string) => void;
  onOpenDemo: (exerciseName: string) => void;
}

function toInputText(val: number | undefined): string {
  return val !== undefined && val !== 0 ? String(val) : '';
}

/**
 * Native exercise logging card with Done/Skip toggles, Sets/Reps/KG inputs,
 * previous-session placeholders, daily rename, and form-demo modal trigger.
 */
export function ExerciseCard({
  name,
  ek,
  sv,
  prev,
  theme,
  isSkipped,
  showRenameBtn = true,
  onChange,
  onRename,
  onOpenDemo,
}: ExerciseCardProps) {
  const { registerFocusedInput } = useKeyboardScroll();
  const renameRef = useRef<TextInputInstance | null>(null);
  const setsRef = useRef<TextInputInstance | null>(null);
  const repsRef = useRef<TextInputInstance | null>(null);
  const weightRef = useRef<TextInputInstance | null>(null);

  const [renameOpen, setRenameOpen] = useState(false);
  const [renameDraft, setRenameDraft] = useState(name);
  const [focusedField, setFocusedField] = useState<'s' | 'r' | 'w' | null>(
    null
  );
  const [setsDraft, setSetsDraft] = useState(() => toInputText(sv.s));
  const [repsDraft, setRepsDraft] = useState(() => toInputText(sv.r));
  const [weightDraft, setWeightDraft] = useState(() => toInputText(sv.w));

  useEffect(() => {
    if (focusedField !== 's') setSetsDraft(toInputText(sv.s));
  }, [sv.s, focusedField]);

  useEffect(() => {
    if (focusedField !== 'r') setRepsDraft(toInputText(sv.r));
  }, [sv.r, focusedField]);

  useEffect(() => {
    if (focusedField !== 'w') setWeightDraft(toInputText(sv.w));
  }, [sv.w, focusedField]);

  useEffect(() => {
    if (!renameOpen) setRenameDraft(name);
  }, [name, renameOpen]);

  const isDone = sv.done;
  const vol =
    sv.s && sv.r && sv.w ? Math.round(sv.s * sv.r * sv.w) : 0;
  const lower = name.toLowerCase();
  const isTimeBased =
    lower.includes('plank') ||
    lower.includes('hold') ||
    lower.includes('cardio');

  const handleToggleDone = () => {
    if (isSkipped) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onChange(ek, 'done', isDone === true ? null : true);
  };

  const handleToggleSkip = () => {
    if (isSkipped) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onChange(ek, 'done', isDone === false ? null : false);
  };

  const handleNumericChange = (
    field: 's' | 'r' | 'w',
    raw: string,
    setDraft: (val: string) => void
  ) => {
    const cleaned =
      field === 'w'
        ? raw.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1')
        : raw.replace(/[^0-9]/g, '');
    setDraft(cleaned);
    const parsed = parseFloat(cleaned);
    onChange(ek, field, Number.isFinite(parsed) ? parsed : 0);
  };

  const handleApplyRename = () => {
    if (isSkipped || !renameDraft.trim()) return;
    void Haptics.selectionAsync();
    onRename(ek, renameDraft.trim());
    setRenameOpen(false);
  };

  const cardOpacity = isDone === false ? 0.45 : isDone === true ? 0.86 : 1;

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.bg2,
          borderColor:
            isDone === true ? `${theme.accent}66` : theme.border,
          opacity: cardOpacity,
        },
      ]}
    >
      <View style={styles.headerRow}>
        <View style={styles.statusBtns}>
          <Pressable
            onPress={handleToggleDone}
            disabled={isSkipped}
            hitSlop={6}
            accessibilityLabel={`Mark ${name} done`}
          >
            <MaterialIcons
              name={isDone === true ? 'check-circle' : 'radio-button-unchecked'}
              size={24}
              color={isDone === true ? theme.accent : theme.text3}
            />
          </Pressable>
          <Pressable
            onPress={handleToggleSkip}
            disabled={isSkipped}
            hitSlop={6}
            accessibilityLabel={`Skip ${name}`}
          >
            <MaterialIcons
              name="cancel"
              size={22}
              color={isDone === false ? theme.red : `${theme.red}44`}
            />
          </Pressable>
        </View>

        <Text
          numberOfLines={2}
          style={[
            styles.title,
            {
              color: isDone === true ? theme.accent : theme.text,
              textDecorationLine: isDone === false ? 'line-through' : 'none',
            },
          ]}
        >
          {name}
        </Text>

        <View style={styles.headerActions}>
          <Pressable
            onPress={() => {
              void Haptics.selectionAsync();
              onOpenDemo(name);
            }}
            style={({ pressed }) => [
              styles.iconPill,
              {
                backgroundColor: theme.bg3,
                borderColor: theme.border2,
                opacity: pressed ? 0.75 : 1,
              },
            ]}
          >
            <MaterialIcons name="play-circle-outline" size={14} color={theme.text2} />
            <Text style={[styles.iconPillText, { color: theme.text2 }]}>Demo</Text>
          </Pressable>

          {showRenameBtn ? (
            <Pressable
              onPress={() => !isSkipped && setRenameOpen((open) => !open)}
              disabled={isSkipped}
              hitSlop={6}
              style={({ pressed }) => [
                styles.renameIconBtn,
                {
                  backgroundColor: renameOpen ? theme.accentDim : theme.bg3,
                  borderColor: renameOpen ? theme.accent : theme.border2,
                  opacity: isSkipped ? 0.4 : pressed ? 0.75 : 1,
                },
              ]}
              accessibilityLabel={`Rename ${name} for today`}
            >
              <MaterialIcons
                name="edit"
                size={14}
                color={renameOpen ? theme.accent : theme.text2}
              />
            </Pressable>
          ) : null}
        </View>
      </View>

      {showRenameBtn && renameOpen ? (
        <View style={styles.renameRow}>
          <TextInput
            ref={renameRef}
            value={renameDraft}
            onChangeText={setRenameDraft}
            onFocus={() => registerFocusedInput(renameRef)}
            placeholder="Rename for today only"
            placeholderTextColor={theme.text3}
            editable={!isSkipped}
            multiline={false}
            numberOfLines={1}
            disableFullscreenUI
            returnKeyType="done"
            onSubmitEditing={handleApplyRename}
            style={[
              styles.renameInput,
              {
                backgroundColor: theme.bg,
                borderColor: theme.border2,
                color: theme.text,
              },
            ]}
          />
          <Pressable
            onPress={handleApplyRename}
            disabled={isSkipped}
            style={({ pressed }) => [
              styles.applyBtn,
              { backgroundColor: theme.accent, opacity: pressed ? 0.85 : 1 },
            ]}
          >
            <Text style={[styles.applyBtnText, { color: theme.onAccent }]}>Apply</Text>
          </Pressable>
        </View>
      ) : null}

      <View style={styles.inputsRow}>
        <View
          style={[
            styles.inputBox,
            { backgroundColor: theme.bg, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.inputLabel, { color: theme.text3 }]}>SETS</Text>
          <TextInput
            ref={setsRef}
            value={setsDraft}
            onChangeText={(t) => handleNumericChange('s', t, setSetsDraft)}
            onFocus={() => {
              setFocusedField('s');
              registerFocusedInput(setsRef);
            }}
            onBlur={() => setFocusedField(null)}
            placeholder={prev.s ? String(prev.s) : '0'}
            placeholderTextColor={theme.text3}
            keyboardType="number-pad"
            maxLength={3}
            multiline={false}
            numberOfLines={1}
            scrollEnabled={false}
            disableFullscreenUI
            selectTextOnFocus
            editable={!isSkipped}
            style={[styles.numInput, { color: theme.text }]}
          />
        </View>

        <View
          style={[
            styles.inputBox,
            { backgroundColor: theme.bg, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.inputLabel, { color: theme.text3 }]}>
            {isTimeBased ? 'TIME (s)' : 'REPS'}
          </Text>
          <TextInput
            ref={repsRef}
            value={repsDraft}
            onChangeText={(t) => handleNumericChange('r', t, setRepsDraft)}
            onFocus={() => {
              setFocusedField('r');
              registerFocusedInput(repsRef);
            }}
            onBlur={() => setFocusedField(null)}
            placeholder={prev.r ? String(prev.r) : '0'}
            placeholderTextColor={theme.text3}
            keyboardType="number-pad"
            maxLength={4}
            multiline={false}
            numberOfLines={1}
            scrollEnabled={false}
            disableFullscreenUI
            selectTextOnFocus
            editable={!isSkipped}
            style={[styles.numInput, { color: theme.text }]}
          />
        </View>

        <View
          style={[
            styles.inputBox,
            { backgroundColor: theme.bg, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.inputLabel, { color: theme.text3 }]}>
            {isTimeBased ? 'LEVEL' : 'KG'}
          </Text>
          <TextInput
            ref={weightRef}
            value={weightDraft}
            onChangeText={(t) => handleNumericChange('w', t, setWeightDraft)}
            onFocus={() => {
              setFocusedField('w');
              registerFocusedInput(weightRef);
            }}
            onBlur={() => setFocusedField(null)}
            placeholder={prev.w ? String(prev.w) : '0'}
            placeholderTextColor={theme.text3}
            keyboardType="decimal-pad"
            maxLength={6}
            multiline={false}
            numberOfLines={1}
            scrollEnabled={false}
            disableFullscreenUI
            selectTextOnFocus
            editable={!isSkipped}
            style={[styles.numInput, { color: theme.text }]}
          />
        </View>
      </View>

      <View style={styles.footerRow}>
        <Text style={[styles.volLabel, { color: theme.text3 }]}>Volume</Text>
        <Text
          style={[
            styles.volVal,
            { color: vol ? theme.accent : theme.text3 },
          ]}
        >
          {vol ? `${vol} kg` : '—'}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  statusBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  iconPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  renameIconBtn: {
    borderWidth: 1,
    borderRadius: radius.sm,
    padding: 6,
  },
  renameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  renameInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
  },
  applyBtn: {
    borderRadius: radius.sm,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  applyBtnText: {
    color: '#09090b',
    fontSize: 12,
    fontWeight: '800',
  },
  inputsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  inputBox: {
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
    letterSpacing: 0.7,
    marginBottom: 2,
  },
  numInput: {
    width: '100%',
    height: 38,
    textAlign: 'center',
    textAlignVertical: 'center',
    includeFontPadding: false,
    fontSize: 17,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    paddingVertical: 0,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  volLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  volVal: {
    fontSize: 12,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
});
