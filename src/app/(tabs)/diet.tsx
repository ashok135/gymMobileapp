import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebEmbedView } from '../../components/web-embed-view';
import { useGymApp } from '../../context/gym-app-context';

export default function DietTab() {
  const insets = useSafeAreaInsets();
  const { theme } = useGymApp();

  return (
    <View
      style={[
        styles.root,
        { backgroundColor: theme.bg, paddingTop: insets.top },
      ]}
    >
      <WebEmbedView tab="diet" />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
