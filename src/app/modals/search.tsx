import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ModalHeader } from '../../components/ModalHeader';
import { AppCard, BodyText, EmptyState, FormField, LoadingState, TitleText } from '../../components/ui';
import { apiClient } from '../../services/api';
import { API_ENDPOINTS } from '../../services/endpoints';
import { useAppSelector } from '../../store/hooks';
import { useTheme } from '../../theme/ThemeProvider';

export default function GlobalSearchModal() {
  const { theme } = useTheme();
  const activeProjectId = useAppSelector((s) => s.auth.activeProjectId);
  const [query, setQuery] = useState('');

  const searchQuery = useQuery({
    queryKey: ['global-search', activeProjectId, query],
    enabled: Boolean(activeProjectId) && query.trim().length >= 2,
    queryFn: async () => {
      const res = await apiClient.get(
        `${API_ENDPOINTS.projects.search(activeProjectId!)}?q=${encodeURIComponent(query.trim())}`
      );
      return res.data.data;
    },
  });

  const data = searchQuery.data;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ModalHeader title="Global Project Search" onClose={() => router.back()} />
      <View style={{ padding: 16 }}>
        <FormField
          label="Search sections, logs, materials, workers, suppliers, documents..."
          placeholder="Type at least 2 characters (e.g. Cement, Basement)"
          value={query}
          onChangeText={setQuery}
        />
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40, gap: 10 }}>
        {searchQuery.isLoading ? (
          <LoadingState label="Searching..." />
        ) : !data ? (
          <EmptyState
            title="Search your construction project"
            description="Find any section, daily activity, bill, supplier, worker, document, or photo."
          />
        ) : (
          <>
            {(data.sections ?? []).map((s: { _id: string; name: string }) => (
              <AppCard key={s._id} onPress={() => router.replace(`/section/${s._id}` as never)}>
                <TitleText variant="cardTitle">Section: {s.name}</TitleText>
              </AppCard>
            ))}
            {(data.dailyLogs ?? []).map((l: { _id: string; title: string; workDate: string }) => (
              <AppCard key={l._id}>
                <TitleText variant="cardTitle">Work Log: {l.title}</TitleText>
                <BodyText variant="caption" muted>{l.workDate}</BodyText>
              </AppCard>
            ))}
            {(data.purchases ?? []).map((p: { _id: string; supplierName?: string; totalAmount: number }) => (
              <AppCard key={p._id}>
                <TitleText variant="cardTitle">Purchase: {p.supplierName || 'Supplier'}</TitleText>
                <BodyText variant="caption" muted>Amount: {p.totalAmount}</BodyText>
              </AppCard>
            ))}
            {(data.workers ?? []).map((w: { _id: string; name: string; workCategory: string }) => (
              <AppCard key={w._id}>
                <TitleText variant="cardTitle">Worker: {w.name}</TitleText>
                <BodyText variant="caption" muted>{w.workCategory}</BodyText>
              </AppCard>
            ))}
            {(data.documents ?? []).map((d: { _id: string; title: string }) => (
              <AppCard key={d._id}>
                <TitleText variant="cardTitle">Document: {d.title}</TitleText>
              </AppCard>
            ))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
