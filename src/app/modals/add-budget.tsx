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
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { syncAllProjectViews } from '../../store/mutationSync';
import { addBudgetOptimistic } from '../../store/projectSlice';
import { useTheme } from '../../theme/ThemeProvider';

export default function AddBudgetModal() {
  const { sectionId: initialSectionId } = useLocalSearchParams<{ sectionId?: string }>();
  const { theme } = useTheme();
  const dispatch = useAppDispatch();
  const activeProjectId = useAppSelector((s) => s.auth.activeProjectId);
  const isOnline = useAppSelector((s) => s.network.isOnline);

  const [sectionId, setSectionId] = useState<string | null>(initialSectionId || null);
  const [category, setCategory] = useState('');
  const [allocatedAmount, setAllocatedAmount] = useState('');
  const [alertThresholdPercent, setAlertThresholdPercent] = useState('85');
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
      const attachmentIds = await uploadOrQueueOptionalPhotos({
        projectId: activeProjectId!,
        sectionId,
        entityType: 'budget',
        folder: 'documents',
        photoStage: 'general',
        photos,
        isOnline,
      });

      const res = await apiClient.post(API_ENDPOINTS.projects.budgets(activeProjectId!), {
        sectionId,
        category: category.trim() || undefined,
        allocatedAmount: Number(allocatedAmount),
        alertThresholdPercent: Number(alertThresholdPercent) || 85,
        notes: notes.trim() || undefined,
        attachments: attachmentIds,
      });
      return res.data.data;
    },
    onSuccess: async (budget) => {
      dispatch(addBudgetOptimistic(budget));
      await syncAllProjectViews(activeProjectId);
      router.back();
    },
    onError: (err) => setError(extractApiError(err)),
  });

  const handleSave = () => {
    if (!activeProjectId) return;
    if (!(Number(allocatedAmount) >= 0) || allocatedAmount.trim() === '') {
      setError('Enter a valid allocated budget amount.');
      return;
    }
    setError(null);
    submitMutation.mutate();
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ModalHeader
        title="Add Budget Allocation"
        subtitle="Allocate budget by section or category"
        onClose={() => router.back()}
      />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        {error ? (
          <BodyText style={{ color: theme.colors.error, marginBottom: 10 }}>{error}</BodyText>
        ) : null}

        <SubtitleText small style={{ marginBottom: 6 }}>
          Section (Optional)
        </SubtitleText>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Pressable
              onPress={() => setSectionId(null)}
              style={[
                styles.chip,
                {
                  backgroundColor:
                    sectionId === null ? theme.colors.primary : theme.colors.secondaryBackground,
                },
              ]}
            >
              <BodyText
                variant="caption"
                style={{
                  color: sectionId === null ? theme.colors.onPrimary : theme.colors.textSecondary,
                }}
              >
                Project-Wide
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
                        ? theme.colors.primary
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

        <FormField
          label="Category (Optional)"
          placeholder="e.g. Materials, Labour, Electrical"
          value={category}
          onChangeText={setCategory}
        />
        <FormField
          label="Allocated Budget Amount *"
          placeholder="500000"
          keyboardType="numeric"
          value={allocatedAmount}
          onChangeText={setAllocatedAmount}
        />
        <FormField
          label="Alert Threshold (%)"
          placeholder="85"
          keyboardType="numeric"
          value={alertThresholdPercent}
          onChangeText={setAlertThresholdPercent}
        />
        <FormField label="Notes" multiline value={notes} onChangeText={setNotes} />

        <OptionalPhotosField
          label="Estimate / Quote Photos (Optional)"
          helperText="Attach contractor quote, BOQ, or budget sheet photos"
          photos={photos}
          onChange={setPhotos}
        />

        <AppButton
          title="Save Budget Allocation"
          loading={submitMutation.isPending}
          onPress={handleSave}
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
