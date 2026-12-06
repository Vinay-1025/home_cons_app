import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ModalHeader } from '../../components/ModalHeader';
import {
  DraftPhoto,
  OptionalPhotosField,
  uploadOrQueueOptionalPhotos,
} from '../../components/OptionalPhotosField';
import { AppButton, AppCard, BodyText, FormField, LoadingState, TitleText } from '../../components/ui';
import { apiClient, extractApiError } from '../../services/api';
import { API_ENDPOINTS } from '../../services/endpoints';
import { useAppSelector } from '../../store/hooks';
import { syncAllProjectViews } from '../../store/mutationSync';
import { useTheme } from '../../theme/ThemeProvider';
import { formatCurrency, todayIsoDate } from '../../utils/format';

export default function CompleteSectionModal() {
  const { sectionId } = useLocalSearchParams<{ sectionId: string }>();
  const { theme } = useTheme();
  const activeProjectId = useAppSelector((s) => s.auth.activeProjectId);
  const isOnline = useAppSelector((s) => s.network.isOnline);

  const [actualCompletionDate, setActualCompletionDate] = useState(todayIsoDate());
  const [finalDescription, setFinalDescription] = useState('');
  const [finalObservations, setFinalObservations] = useState('');
  const [issuesResolved, setIssuesResolved] = useState('');
  const [outstandingIssues, setOutstandingIssues] = useState('');
  const [completionNotes, setCompletionNotes] = useState('');
  const [finalPhotos, setFinalPhotos] = useState<DraftPhoto[]>([]);
  const [error, setError] = useState<string | null>(null);

  const overviewQuery = useQuery({
    queryKey: ['section-overview', activeProjectId, sectionId],
    enabled: Boolean(activeProjectId && sectionId),
    queryFn: async () => {
      const res = await apiClient.get(
        API_ENDPOINTS.projects.sectionOverview(activeProjectId!, sectionId!)
      );
      return res.data.data;
    },
  });

  const completeMutation = useMutation({
    mutationFn: async () => {
      const uploadedPhotoIds = await uploadOrQueueOptionalPhotos({
        projectId: activeProjectId!,
        sectionId,
        entityType: 'completion',
        folder: 'photos',
        photoStage: 'final',
        photos: finalPhotos,
        isOnline,
      });

      const res = await apiClient.post(
        API_ENDPOINTS.projects.sectionComplete(activeProjectId!, sectionId!),
        {
          actualCompletionDate,
          finalDescription: finalDescription.trim() || undefined,
          finalObservations: finalObservations.trim() || undefined,
          issuesResolved: issuesResolved.trim() || undefined,
          outstandingIssues: outstandingIssues.trim() || undefined,
          finalPhotos: uploadedPhotoIds,
          completionNotes: completionNotes.trim() || undefined,
        }
      );
      return res.data.data;
    },
    onSuccess: async () => {
      await syncAllProjectViews(activeProjectId);
      router.back();
    },
    onError: (err) => setError(extractApiError(err)),
  });

  const m = overviewQuery.data?.metrics;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ModalHeader
        title="Complete Construction Section"
        subtitle="Review costs, timeline & generate final summary"
        onClose={() => router.back()}
      />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 12 }}>
        {overviewQuery.isLoading ? (
          <LoadingState />
        ) : m ? (
          <AppCard>
            <TitleText variant="cardTitle" style={{ marginBottom: 6 }}>
              Section Totals Review
            </TitleText>
            <View style={{ gap: 4 }}>
              <BodyText>Working Days: {m.workdaysCount} | Stopped Days: {m.stoppedDaysCount}</BodyText>
              <BodyText>Material Expense: {formatCurrency(m.materialCost)}</BodyText>
              <BodyText>Labour Expense: {formatCurrency(m.labourCost)}</BodyText>
              <BodyText>Other Expense: {formatCurrency(m.otherExpenses)}</BodyText>
              <BodyText variant="bodyStrong">
                Total Section Cost: {formatCurrency(m.expensesIncurred)} (Budget:{' '}
                {formatCurrency(m.budget)})
              </BodyText>
              <BodyText
                style={{
                  color: m.remainingBudget >= 0 ? theme.colors.success : theme.colors.error,
                }}
              >
                Budget Variance: {formatCurrency(m.remainingBudget)}
              </BodyText>
            </View>
          </AppCard>
        ) : null}

        {error ? <BodyText style={{ color: theme.colors.error }}>{error}</BodyText> : null}

        <FormField
          label="Actual Completion Date (YYYY-MM-DD)"
          value={actualCompletionDate}
          onChangeText={setActualCompletionDate}
        />
        <FormField
          label="Final Work Description (Optional)"
          multiline
          value={finalDescription}
          onChangeText={setFinalDescription}
        />
        <FormField
          label="Final Observations (Optional)"
          multiline
          value={finalObservations}
          onChangeText={setFinalObservations}
        />
        <FormField
          label="Issues Resolved (Optional)"
          multiline
          value={issuesResolved}
          onChangeText={setIssuesResolved}
        />
        <FormField
          label="Outstanding Issues (Optional)"
          multiline
          value={outstandingIssues}
          onChangeText={setOutstandingIssues}
        />
        <FormField
          label="Completion Notes (Optional)"
          multiline
          value={completionNotes}
          onChangeText={setCompletionNotes}
        />

        <OptionalPhotosField
          label="Final Inspection Photos (Optional)"
          helperText="Attach finished work photos for the completion report"
          photos={finalPhotos}
          onChange={setFinalPhotos}
        />

        <AppButton
          title="Confirm & Mark Completed"
          loading={completeMutation.isPending}
          onPress={() => completeMutation.mutate()}
        />
      </ScrollView>
    </SafeAreaView>
  );
}
