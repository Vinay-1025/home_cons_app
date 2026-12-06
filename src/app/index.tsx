import { Redirect } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { LoadingState } from '../components/ui';
import { useAppSelector } from '../store/hooks';
import { useTheme } from '../theme/ThemeProvider';

export default function IndexScreen() {
  const { isHydrated, isAuthenticated } = useAppSelector((s) => s.auth);
  const { theme } = useTheme();

  if (!isHydrated) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: theme.colors.background }}>
        <LoadingState label="Preparing BuildLedger..." />
      </View>
    );
  }

  if (!isAuthenticated) {
    return <Redirect href="/(auth)/login" />;
  }

  return <Redirect href="/(tabs)/home" />;
}
