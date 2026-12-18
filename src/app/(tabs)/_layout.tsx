import React from 'react';
import { NativeTabs } from 'expo-router/native-tabs';
import { useGymApp } from '../../context/gym-app-context';

export default function TabLayout() {
  const { theme } = useGymApp();

  return (
    <NativeTabs
      backgroundColor={theme.bg2}
      tintColor={theme.accent}
      iconColor={{ default: theme.text3, selected: theme.accent }}
      indicatorColor={theme.accentDim}
      labelVisibilityMode="labeled"
      labelStyle={{
        default: { color: theme.text3, fontSize: 11, fontWeight: '600' },
        selected: { color: theme.accent, fontSize: 11, fontWeight: '800' },
      }}
    >
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Icon sf="dumbbell.fill" md="fitness_center" />
        <NativeTabs.Trigger.Label>Today</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="diet">
        <NativeTabs.Trigger.Icon sf="fork.knife" md="restaurant" />
        <NativeTabs.Trigger.Label>Diet</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="budget">
        <NativeTabs.Trigger.Icon
          sf="indianrupeesign.circle"
          md="account_balance_wallet"
        />
        <NativeTabs.Trigger.Label>Budget</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="study">
        <NativeTabs.Trigger.Icon sf="chart.bar.fill" md="insights" />
        <NativeTabs.Trigger.Label>Progress</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="settings">
        <NativeTabs.Trigger.Icon sf="gearshape.fill" md="settings" />
        <NativeTabs.Trigger.Label>Settings</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
