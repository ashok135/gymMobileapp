import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SegmentedControl } from '@expo/ui/community/segmented-control';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebEmbedView } from '../../components/web-embed-view';
import { useGymApp } from '../../context/gym-app-context';
import { spacing } from '../../theme';

const PROGRESS_MODES = ['Study Tracker', 'Reports'] as const;

export default function StudyProgressTab() {
  const insets = useSafeAreaInsets();
  const { theme } = useGymApp();
  const [selectedIndex, setSelectedIndex] = useState(0);

  return (
    <View
      style={[
        styles.root,
        { backgroundColor: theme.bg, paddingTop: insets.top },
      ]}
    >
      <View
        style={[
          styles.headerBar,
          { backgroundColor: theme.bg, borderBottomColor: theme.border },
        ]}
      >
        <SegmentedControl
          values={[...PROGRESS_MODES]}
          selectedIndex={selectedIndex}
          appearance="dark"
          tintColor={theme.accentContainer}
          onChange={(event) => {
            void Haptics.selectionAsync();
            setSelectedIndex(event.nativeEvent.selectedSegmentIndex);
          }}
        />
      </View>

      <WebEmbedView tab={selectedIndex === 0 ? 'study' : 'report'} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  headerBar: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
