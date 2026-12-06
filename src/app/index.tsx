import { Redirect } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { LoadingState } from '../components/ui';
import { useAuthStore } from '../store/authStore';
import { useTheme } from '../theme/ThemeProvider';

export default function IndexScreen() {
  const { isHydrated, isAuthenticated } = useAuthStore();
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
