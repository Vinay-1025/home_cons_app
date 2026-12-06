import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ModalHeader } from '../../components/ModalHeader';
import {
  DraftPhoto,
  OptionalPhotosField,
  uploadOrQueueOptionalPhotos,
} from '../../components/OptionalPhotosField';
import { AppButton, BodyText, FormField, SubtitleText } from '../../components/ui';
import { apiClient, extractApiError } from '../../services/api';
import { API_ENDPOINTS } from '../../services/endpoints';
import { enqueueOfflineOperation, generateClientId } from '../../services/offlineSync';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { syncAllProjectViews } from '../../store/mutationSync';
import { refreshSyncCountsThunk } from '../../store/networkSlice';
import { addStoppageOptimistic } from '../../store/projectSlice';
import { useTheme } from '../../theme/ThemeProvider';
import { statusLabel, todayIsoDate } from '../../utils/format';

const STOPPAGE_REASONS = [
  'rain',
  'material_shortage',
  'labour_unavailable',
  'contractor_unavailable',
  'payment_delay',
  'govt_approval_delay',
  'equipment_failure',
  'planned_holiday',
  'personal',
  'other',
] as const;

export default function MarkStoppageModal() {
  const { sectionId: initialSectionId } = useLocalSearchParams<{ sectionId?: string }>();
  const { theme } = useTheme();
  const dispatch = useAppDispatch();
  const activeProjectId = useAppSelector((s) => s.auth.activeProjectId);
  const isOnline = useAppSelector((s) => s.network.isOnline);

  const [sectionId, setSectionId] = useState<string | null>(initialSectionId || null);
  const [date, setDate] = useState(todayIsoDate());
  const [reason, setReason] = useState<(typeof STOPPAGE_REASONS)[number]>('rain');
  const [description, setDescription] = useState('');
  const [expectedRestartDate, setExpectedRestartDate] = useState('');
  const [unavoidableExpenseTitle, setUnavoidableExpenseTitle] = useState('');
  const [unavoidableExpenseAmount, setUnavoidableExpenseAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [photos, setPhotos] = useState<DraftPhoto[]>([]);
  const [error, setError] = useState<string | null>(null);

  const sectionsQuery = useQuery({
    queryKey: ['sections', activeProjectId, false],
    enabled: Boolean(activeProjectId),
    queryFn: async () => {
      const res = await apiClient.get(API_ENDPOINTS.projects.sections(activeProjectId!));
      return res.data.data as Array<{ _id: string; name: string }>;
    },
  });

  const submitMutation = useMutation({
    mutationFn: async () => {
      const photoIds = await uploadOrQueueOptionalPhotos({
        projectId: activeProjectId!,
        sectionId,
        entityType: 'stoppage',
        folder: 'photos',
        photoStage: 'general',
        photos,
        isOnline,
      });

      const payload = {
        sectionId,
        date: date.trim(),
        reason,
        description: description.trim() || undefined,
        expectedRestartDate: expectedRestartDate.trim() || undefined,
        photos: photoIds,
        notes: notes.trim() || undefined,
        clientGeneratedId: generateClientId('stop'),
      };

      if (!isOnline) {
        await enqueueOfflineOperation(activeProjectId!, 'stoppage', payload);
        if (Number(unavoidableExpenseAmount) > 0) {
          await enqueueOfflineOperation(activeProjectId!, 'expense', {
            sectionId,
            date: date.trim(),
            category: 'other',
            title: unavoidableExpenseTitle.trim() || 'Stoppage day expense',
            amount: Number(unavoidableExpenseAmount),
            clientGeneratedId: generateClientId('exp'),
          });
        }
        await dispatch(refreshSyncCountsThunk());
        dispatch(
          addStoppageOptimistic({
            _id: payload.clientGeneratedId,
            date: payload.date,
            reason: payload.reason,
          })
        );
        return;
      }

      const stopRes = await apiClient.post(API_ENDPOINTS.projects.stoppages(activeProjectId!), payload);
      dispatch(addStoppageOptimistic(stopRes.data.data));
      if (Number(unavoidableExpenseAmount) > 0) {
        await apiClient.post(API_ENDPOINTS.projects.expenses(activeProjectId!), {
          sectionId,
          workStoppageId: stopRes.data.data._id,
          date: date.trim(),
          category: 'equipment_rental',
          title: unavoidableExpenseTitle.trim() || 'Unavoidable stoppage day cost',
          amount: Number(unavoidableExpenseAmount),
          initialAmountPaid: Number(unavoidableExpenseAmount),
          receiptAttachments: photoIds,
        });
      }
    },
    onSuccess: async () => {
      await syncAllProjectViews(activeProjectId);
      router.back();
    },
    onError: (err) => setError(extractApiError(err)),
  });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ModalHeader
        title="Mark Work Stopped"
        subtitle="Record site interruptions & optional unavoidable expenses"
        onClose={() => router.back()}
      />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        {error ? (
          <BodyText style={{ color: theme.colors.error, marginBottom: 10 }}>{error}</BodyText>
        ) : null}

        <SubtitleText small style={{ marginBottom: 6 }}>
          Scope (Section or Entire Project)
        </SubtitleText>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Pressable
              onPress={() => setSectionId(null)}
              style={[
                styles.chip,
                {
                  backgroundColor:
                    sectionId === null ? theme.colors.warning : theme.colors.secondaryBackground,
                },
              ]}
            >
              <BodyText
                variant="caption"
                style={{
                  color: sectionId === null ? theme.colors.onPrimary : theme.colors.textSecondary,
                }}
              >
                Entire Project
              </BodyText>
            </Pressable>
            {(sectionsQuery.data ?? []).map((sec) => (
              <Pressable
                key={sec._id}
                onPress={() => setSectionId(sec._id)}
                style={[
                  styles.chip,
                  {
                    backgroundColor:
                      sectionId === sec._id
                        ? theme.colors.warning
                        : theme.colors.secondaryBackground,
                  },
                ]}
              >
                <BodyText
                  variant="caption"
                  style={{
                    color:
                      sectionId === sec._id ? theme.colors.onPrimary : theme.colors.textSecondary,
                  }}
                >
                  {sec.name}
                </BodyText>
              </Pressable>
            ))}
          </View>
        </ScrollView>

        <FormField label="Date (YYYY-MM-DD) *" value={date} onChangeText={setDate} />

        <SubtitleText small style={{ marginBottom: 6 }}>
          Stoppage Reason *
        </SubtitleText>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
          {STOPPAGE_REASONS.map((r) => (
            <Pressable
              key={r}
              onPress={() => setReason(r)}
              style={[
                styles.chip,
                {
                  backgroundColor:
                    reason === r ? theme.colors.primary : theme.colors.secondaryBackground,
                },
              ]}
            >
              <BodyText
                variant="caption"
                style={{
                  color: reason === r ? theme.colors.onPrimary : theme.colors.textSecondary,
                }}
              >
                {statusLabel(r)}
              </BodyText>
            </Pressable>
          ))}
        </View>

        <FormField
          label="Description"
          placeholder="Details about why work stopped"
          multiline
          value={description}
          onChangeText={setDescription}
        />
        <FormField
          label="Expected Restart Date (YYYY-MM-DD)"
          placeholder="2026-12-08"
          value={expectedRestartDate}
          onChangeText={setExpectedRestartDate}
        />
        <FormField
          label="Unavoidable Expense Today (Optional)"
          placeholder="e.g. Generator rental / Standby labour"
          value={unavoidableExpenseTitle}
          onChangeText={setUnavoidableExpenseTitle}
        />
        <FormField
          label="Unavoidable Expense Amount (Optional)"
          placeholder="0"
          keyboardType="numeric"
          value={unavoidableExpenseAmount}
          onChangeText={setUnavoidableExpenseAmount}
        />
        <FormField label="Notes" multiline value={notes} onChangeText={setNotes} />

        <OptionalPhotosField
          label="Stoppage Evidence Photos (Optional)"
          helperText="Attach weather, site condition, or standby equipment receipt photos"
          photos={photos}
          onChange={setPhotos}
        />

        <AppButton
          title="Save Work Stoppage"
          loading={submitMutation.isPending}
          onPress={() => {
            if (!activeProjectId) return;
            submitMutation.mutate();
          }}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
});
