import React from 'react';
import { StyleSheet, View } from 'react-native';
import { WebEmbedView } from '../../components/web-embed-view';
import { useGymApp } from '../../context/gym-app-context';

export default function WorkspaceSettingsScreen() {
  const { theme } = useGymApp();

  return (
    <View style={[styles.root, { backgroundColor: theme.bg }]}>
      <WebEmbedView tab="settings" />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
