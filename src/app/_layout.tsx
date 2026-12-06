import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
} from '@expo-google-fonts/inter';
import {
  Outfit_600SemiBold,
  Outfit_700Bold,
} from '@expo-google-fonts/outfit';
import {
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useAuthStore } from '../store/authStore';
import { useNetworkStore } from '../store/networkStore';
import { ThemeProvider, useTheme } from '../theme/ThemeProvider';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
    },
  },
});

function RootNavigator() {
  const { mode, theme } = useTheme();
  const hydrate = useAuthStore((s) => s.hydrate);
  const activeProjectId = useAuthStore((s) => s.activeProjectId);
  const initNetwork = useNetworkStore((s) => s.initListener);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    const unsub = initNetwork(() => useAuthStore.getState().activeProjectId);
    return unsub;
  }, [initNetwork, activeProjectId]);

  return (
    <>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.colors.background },
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)/login" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="section/[sectionId]" />
        <Stack.Screen name="modals/create-project" options={{ presentation: 'modal' }} />
        <Stack.Screen name="modals/create-section" options={{ presentation: 'modal' }} />
        <Stack.Screen name="modals/add-work-log" options={{ presentation: 'modal' }} />
        <Stack.Screen name="modals/mark-stoppage" options={{ presentation: 'modal' }} />
        <Stack.Screen name="modals/add-purchase" options={{ presentation: 'modal' }} />
        <Stack.Screen name="modals/add-expense" options={{ presentation: 'modal' }} />
        <Stack.Screen name="modals/add-attendance" options={{ presentation: 'modal' }} />
        <Stack.Screen name="modals/upload-evidence" options={{ presentation: 'modal' }} />
        <Stack.Screen name="modals/complete-section" options={{ presentation: 'modal' }} />
        <Stack.Screen name="modals/search" options={{ presentation: 'modal' }} />
        <Stack.Screen name="modals/notifications" options={{ presentation: 'modal' }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Outfit_600SemiBold,
    Outfit_700Bold,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
  });

  if (!fontsLoaded) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <RootNavigator />
        </ThemeProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
