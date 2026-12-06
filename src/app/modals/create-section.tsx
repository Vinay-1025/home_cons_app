import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ModalHeader } from '../../components/ModalHeader';
import { AppButton, BodyText, FormField, SubtitleText } from '../../components/ui';
import { apiClient, extractApiError } from '../../services/api';
import { API_ENDPOINTS } from '../../services/endpoints';
import { enqueueOfflineOperation, generateClientId } from '../../services/offlineSync';
import { useAuthStore } from '../../store/authStore';
import { useNetworkStore } from '../../store/networkStore';
import { useTheme } from '../../theme/ThemeProvider';
import { sectionColorOptions } from '../../theme/tokens';

export default function CreateSectionModal() {
  const { theme } = useTheme();
  const queryClient = useQueryClient();
  const activeProjectId = useAuthStore((s) => s.activeProjectId);
  const { isOnline, refreshCounts } = useNetworkStore();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [estimatedBudget, setEstimatedBudget] = useState('');
  const [startDate, setStartDate] = useState('');
  const [expectedCompletionDate, setExpectedCompletionDate] = useState('');
  const [parentSectionId, setParentSectionId] = useState<string | null>(null);
  const [color, setColor] = useState<string>(sectionColorOptions[0]);
  const [error, setError] = useState<string | null>(null);

  const sectionsQuery = useQuery({
    queryKey: ['sections', activeProjectId, false],
    enabled: Boolean(activeProjectId),
    queryFn: async () => {
      const res = await apiClient.get(API_ENDPOINTS.projects.sections(activeProjectId!));
      return res.data.data as Array<{ _id: string; name: string }>;
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name: name.trim(),
        description: description.trim() || undefined,
        estimatedBudget: Number(estimatedBudget) || 0,
        startDate: startDate.trim() || undefined,
        expectedCompletionDate: expectedCompletionDate.trim() || undefined,
        parentSectionId,
        color,
        clientGeneratedId: generateClientId('sec'),
      };
      if (!isOnline) {
        await enqueueOfflineOperation(activeProjectId!, 'section', payload);
        await refreshCounts();
        return { offlineQueued: true };
      }
      const res = await apiClient.post(API_ENDPOINTS.projects.sections(activeProjectId!), payload);
      return res.data.data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['sections', activeProjectId] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard', activeProjectId] });
      router.back();
    },
    onError: (err) => setError(extractApiError(err)),
  });

  const handleSubmit = () => {
    if (!activeProjectId) {
      setError('Select or create a project first.');
      return;
    }
    if (name.trim().length === 0) {
      setError('Section name is required.');
      return;
    }
    setError(null);
    createMutation.mutate();
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ModalHeader
        title="Create Construction Section"
        subtitle="Define any stage or custom work area"
        onClose={() => router.back()}
      />
      <ScrollView contentContainerStyle={{ padding: 16 }}>
        {error ? (
          <BodyText style={{ color: theme.colors.error, marginBottom: 10 }}>{error}</BodyText>
        ) : null}

        <FormField
          label="Section Name *"
          placeholder="e.g. Basement, Slab, Electrical, Custom"
          value={name}
          onChangeText={setName}
        />
        <FormField
          label="Description"
          placeholder="Scope of work for this section"
          multiline
          value={description}
          onChangeText={setDescription}
        />
        <FormField
          label="Estimated Budget"
          placeholder="0"
          keyboardType="numeric"
          value={estimatedBudget}
          onChangeText={setEstimatedBudget}
        />
        <FormField
          label="Start Date (YYYY-MM-DD)"
          placeholder="2026-12-06"
          value={startDate}
          onChangeText={setStartDate}
        />
        <FormField
          label="Expected Completion (YYYY-MM-DD)"
          placeholder="2027-02-15"
          value={expectedCompletionDate}
          onChangeText={setExpectedCompletionDate}
        />

        <SubtitleText small style={{ marginBottom: 8 }}>
          Section Color
        </SubtitleText>
        <View style={styles.colorRow}>
          {sectionColorOptions.map((c) => (
            <Pressable
              key={c}
              onPress={() => setColor(c)}
              style={[
                styles.colorDot,
                {
                  backgroundColor: c,
                  borderWidth: color === c ? 3 : 0,
                  borderColor: theme.colors.textPrimary,
                },
              ]}
            />
          ))}
        </View>

        {(sectionsQuery.data ?? []).length > 0 ? (
          <View style={{ marginBottom: 16 }}>
            <SubtitleText small style={{ marginBottom: 6 }}>
              Optional Parent Section
            </SubtitleText>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Pressable
                  onPress={() => setParentSectionId(null)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor:
                        parentSectionId === null
                          ? theme.colors.primary
                          : theme.colors.secondaryBackground,
                    },
                  ]}
                >
                  <BodyText
                    variant="caption"
                    style={{
                      color:
                        parentSectionId === null
                          ? theme.colors.onPrimary
                          : theme.colors.textSecondary,
                    }}
                  >
                    Top-Level
                  </BodyText>
                </Pressable>
                {sectionsQuery.data!.map((s) => (
                  <Pressable
                    key={s._id}
                    onPress={() => setParentSectionId(s._id)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor:
                          parentSectionId === s._id
                            ? theme.colors.primary
                            : theme.colors.secondaryBackground,
                      },
                    ]}
                  >
                    <BodyText
                      variant="caption"
                      style={{
                        color:
                          parentSectionId === s._id
                            ? theme.colors.onPrimary
                            : theme.colors.textSecondary,
                      }}
                    >
                      {s.name}
                    </BodyText>
                  </Pressable>
                ))}
              </View>
            </ScrollView>
          </View>
        ) : null}

        <AppButton
          title={isOnline ? 'Create Section' : 'Save Section Offline'}
          loading={createMutation.isPending}
          onPress={handleSubmit}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  colorRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  colorDot: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
});
