import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import React from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ModalHeader } from '../../components/ModalHeader';
import { AppButton, AppCard, BodyText, EmptyState, LoadingState, StatusBadge, TitleText } from '../../components/ui';
import { apiClient } from '../../services/api';
import { API_ENDPOINTS } from '../../services/endpoints';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { triggerSyncThunk } from '../../store/networkSlice';
import { useTheme } from '../../theme/ThemeProvider';
import { formatShortDate } from '../../utils/format';

export default function NotificationsModal() {
  const { theme } = useTheme();
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const activeProjectId = useAppSelector((s) => s.auth.activeProjectId);
  const { pendingSyncCount, isSyncing } = useAppSelector((s) => s.network);

  const notificationsQuery = useQuery({
    queryKey: ['notifications', activeProjectId],
    enabled: Boolean(activeProjectId),
    queryFn: async () => {
      const res = await apiClient.get(API_ENDPOINTS.projects.notifications(activeProjectId!));
      return res.data.data as Array<{
        _id: string;
        title: string;
        message: string;
        isRead: boolean;
        createdAt: string;
      }>;
    },
  });

  const markReadMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiClient.patch(API_ENDPOINTS.projects.notificationRead(activeProjectId!, id));
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['notifications', activeProjectId] }),
  });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ModalHeader title="Notifications & Sync" onClose={() => router.back()} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 10 }}>
        {pendingSyncCount > 0 ? (
          <AppCard>
            <TitleText variant="cardTitle">Offline Sync Queue ({pendingSyncCount})</TitleText>
            <BodyText muted style={{ marginVertical: 6 }}>
              Queued construction logs or financial entries waiting to sync.
            </BodyText>
            <AppButton
              title={isSyncing ? 'Syncing...' : 'Retry Sync Now'}
              onPress={() => activeProjectId && void dispatch(triggerSyncThunk(activeProjectId))}
            />
          </AppCard>
        ) : null}

        {notificationsQuery.isLoading ? (
          <LoadingState />
        ) : (notificationsQuery.data ?? []).length === 0 ? (
          <EmptyState
            title="All caught up"
            description="Alerts for budget thresholds, upcoming milestones, and pending dues will appear here."
          />
        ) : (
          notificationsQuery.data!.map((n) => (
            <AppCard
              key={n._id}
              onPress={() => !n.isRead && markReadMutation.mutate(n._id)}
            >
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <TitleText variant="cardTitle">{n.title}</TitleText>
                <StatusBadge label={n.isRead ? 'Read' : 'New'} tone={n.isRead ? 'neutral' : 'warning'} />
              </View>
              <BodyText style={{ marginTop: 4 }}>{n.message}</BodyText>
              <BodyText variant="caption" muted style={{ marginTop: 4 }}>
                {formatShortDate(n.createdAt)}
              </BodyText>
            </AppCard>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
