import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import React from 'react';
import { Text } from 'react-native';
import { AppButton, AppCard, StatusBadge, TitleText } from '../components/ui';
import { apiClient } from '../services/api';
import {
  enqueueOfflineOperation,
  flushOfflineSyncQueue,
  getSyncQueue,
} from '../services/offlineSync';
import { ThemeProvider, useTheme } from '../theme/ThemeProvider';
import { buildTheme, fontFamilies } from '../theme/tokens';
import projectDataReducer, {
  addBudgetOptimistic,
  addSectionOptimistic,
} from '../store/projectSlice';

jest.mock('@react-native-async-storage/async-storage', () => {
  const store = new Map<string, string>();
  return {
    getItem: jest.fn(async (k: string) => store.get(k) ?? null),
    setItem: jest.fn(async (k: string, v: string) => {
      store.set(k, v);
    }),
    removeItem: jest.fn(async (k: string) => {
      store.delete(k);
    }),
    clear: jest.fn(async () => store.clear()),
  };
});

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));

function ThemeHarness() {
  const { mode, theme, toggleTheme } = useTheme();
  return (
    <AppCard>
      <TitleText testID="title-text">Basement</TitleText>
      <Text testID="theme-mode">{mode}</Text>
      <Text testID="bg-color">{theme.colors.background}</Text>
      <StatusBadge label="Active" tone="success" />
      <AppButton testID="toggle-btn" title="Toggle Theme" onPress={() => void toggleTheme()} />
    </AppCard>
  );
}

describe('Client Design System, Theme Switching & Offline Sync', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('uses authoritative design-system palette and distinct title, subtitle, and body font families', () => {
    const light = buildTheme('light');
    const dark = buildTheme('dark');

    expect(light.colors.primary).toBe('#EE8E46');
    expect(light.colors.accent).toBe('#4E8BC3');
    expect(light.colors.background).toBe('#FFFFFF');
    expect(light.colors.textPrimary).toBe('#20252D');

    expect(dark.colors.background).toBe('#15191F');
    expect(dark.colors.card).toBe('#202731');
    expect(dark.colors.textPrimary).toBe('#F4F6F8');

    // Verify distinct font families for Title, Subtitle, and Rest (Body)
    expect(fontFamilies.titleBold).toContain('Outfit');
    expect(fontFamilies.subtitleSemiBold).toContain('PlusJakartaSans');
    expect(fontFamilies.bodyRegular).toContain('Inter');
    expect(light.typography.pageTitle.fontFamily).not.toBe(light.typography.subtitle.fontFamily);
    expect(light.typography.subtitle.fontFamily).not.toBe(light.typography.body.fontFamily);
  });

  it('switches cleanly between light and dark themes in React Native UI (Scenario 14)', async () => {
    await render(
      <ThemeProvider>
        <ThemeHarness />
      </ThemeProvider>
    );

    expect(screen.getByTestId('theme-mode').props.children).toBe('light');
    expect(screen.getByTestId('bg-color').props.children).toBe('#FFFFFF');

    fireEvent.press(screen.getByTestId('toggle-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('theme-mode').props.children).toBe('dark');
      expect(screen.getByTestId('bg-color').props.children).toBe('#15191F');
    });
  });

  it('queues offline daily work records and syncs them with idempotent clientGeneratedId (Scenario 15)', async () => {
    const op = await enqueueOfflineOperation('proj-1', 'daily_work', {
      sectionId: 'sec-1',
      workDate: '2026-12-06',
      title: 'Offline excavation log',
    });

    let queue = await getSyncQueue();
    expect(queue).toHaveLength(1);
    expect(queue[0].status).toBe('pending');
    expect(queue[0].payload.clientGeneratedId).toBe(op.opId);

    const postSpy = jest.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: {
        data: {
          results: [{ opId: op.opId, status: 'synced', serverId: 'srv-123' }],
        },
      },
    });

    const summary = await flushOfflineSyncQueue('proj-1');
    expect(summary.synced).toBe(1);
    expect(summary.remaining).toBe(0);

    queue = await getSyncQueue();
    expect(queue[0].status).toBe('synced');
    postSpy.mockRestore();
  });

  it('immediately updates Redux Toolkit store state when adding sections or budgets', () => {
    let state = projectDataReducer(undefined, { type: '@@INIT' });
    expect(state.sections).toHaveLength(0);
    expect(state.revision).toBe(0);

    state = projectDataReducer(
      state,
      addSectionOptimistic({
        _id: 'sec-new',
        name: 'Basement',
        order: 0,
        status: 'not_started',
        progress: 0,
        estimatedBudget: 500000,
        isArchived: false,
      })
    );
    expect(state.sections).toHaveLength(1);
    expect(state.sections[0].name).toBe('Basement');
    expect(state.revision).toBe(1);

    state = projectDataReducer(
      state,
      addBudgetOptimistic({ _id: 'bud-1', allocatedAmount: 250000, category: 'Materials' })
    );
    expect(state.budgets).toHaveLength(1);
    expect(state.revision).toBe(2);
  });
});
