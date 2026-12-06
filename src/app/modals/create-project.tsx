import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ModalHeader } from '../../components/ModalHeader';
import {
  DraftPhoto,
  OptionalPhotosField,
  uploadOrQueueOptionalPhotos,
} from '../../components/OptionalPhotosField';
import { AppButton, AppCard, BodyText, FormField, StatusBadge, TitleText } from '../../components/ui';
import { apiClient, extractApiError } from '../../services/api';
import { API_ENDPOINTS } from '../../services/endpoints';
import { selectActiveProjectThunk } from '../../store/authSlice';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { syncAllProjectViews } from '../../store/mutationSync';
import { addProjectOptimistic } from '../../store/projectSlice';
import { useTheme } from '../../theme/ThemeProvider';
import { formatCurrency } from '../../utils/format';

export default function CreateProjectModal() {
  const { theme } = useTheme();
  const dispatch = useAppDispatch();
  const activeProjectId = useAppSelector((s) => s.auth.activeProjectId);
  const isOnline = useAppSelector((s) => s.network.isOnline);

  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [areaSqFt, setAreaSqFt] = useState('');
  const [totalBudget, setTotalBudget] = useState('');
  const [currency, setCurrency] = useState('INR');
  const [description, setDescription] = useState('');
  const [photos, setPhotos] = useState<DraftPhoto[]>([]);
  const [error, setError] = useState<string | null>(null);

  const projectsQuery = useQuery({
    queryKey: ['projects'],
    queryFn: async () => {
      const res = await apiClient.get(API_ENDPOINTS.projects.list);
      return res.data.data as Array<{
        _id: string;
        name: string;
        location?: string;
        totalBudget: number;
        currency: string;
      }>;
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await apiClient.post(API_ENDPOINTS.projects.list, {
        name: name.trim(),
        location: location.trim() || undefined,
        areaSqFt: areaSqFt ? Number(areaSqFt) : undefined,
        totalBudget: Number(totalBudget) || 0,
        currency: currency.trim().toUpperCase() || 'INR',
        description: description.trim() || undefined,
      });
      const proj = res.data.data;

      if (photos.length > 0) {
        const attachmentIds = await uploadOrQueueOptionalPhotos({
          projectId: proj._id,
          entityType: 'project',
          folder: 'photos',
          photoStage: 'general',
          photos,
          isOnline,
        });
        if (attachmentIds.length > 0) {
          await apiClient.patch(API_ENDPOINTS.projects.detail(proj._id), {
            attachments: attachmentIds,
          });
        }
      }
      return proj;
    },
    onSuccess: async (proj) => {
      dispatch(addProjectOptimistic(proj));
      await dispatch(selectActiveProjectThunk(proj._id));
      await syncAllProjectViews(proj._id);
      router.back();
    },
    onError: (err) => setError(extractApiError(err)),
  });

  const handleCreate = () => {
    if (name.trim().length < 2) {
      setError('Project name is required (min 2 characters).');
      return;
    }
    setError(null);
    createMutation.mutate();
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ModalHeader title="Projects" subtitle="Create or switch active house project" onClose={() => router.back()} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
        {(projectsQuery.data ?? []).length > 0 ? (
          <View style={{ gap: 8 }}>
            <TitleText variant="cardTitle">Your Projects</TitleText>
            {projectsQuery.data!.map((p) => (
              <AppCard
                key={p._id}
                onPress={async () => {
                  await dispatch(selectActiveProjectThunk(p._id));
                  await syncAllProjectViews(p._id);
                  router.back();
                }}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <TitleText variant="cardTitle">{p.name}</TitleText>
                  {p._id === activeProjectId ? <StatusBadge label="Active" tone="success" /> : null}
                </View>
                <BodyText variant="caption" muted>
                  {p.location || 'No location'} • Budget: {formatCurrency(p.totalBudget, p.currency)}
                </BodyText>
              </AppCard>
            ))}
          </View>
        ) : null}

        <AppCard>
          <TitleText variant="cardTitle" style={{ marginBottom: 10 }}>
            Create New House Project
          </TitleText>
          {error ? (
            <BodyText style={{ color: theme.colors.error, marginBottom: 10 }}>{error}</BodyText>
          ) : null}
          <FormField label="Project Name *" placeholder="e.g. Sharma Villa G+2" value={name} onChangeText={setName} />
          <FormField label="Site Location" placeholder="City / Plot address" value={location} onChangeText={setLocation} />
          <FormField label="Built-up Area (sq. ft.)" placeholder="2400" keyboardType="numeric" value={areaSqFt} onChangeText={setAreaSqFt} />
          <FormField label="Estimated Total Budget" placeholder="5000000" keyboardType="numeric" value={totalBudget} onChangeText={setTotalBudget} />
          <FormField label="Currency Code" placeholder="INR" value={currency} onChangeText={setCurrency} />
          <FormField label="Description" placeholder="Scope & architectural notes" multiline value={description} onChangeText={setDescription} />

          <OptionalPhotosField
            label="Site / Plan / Budget Reference Photos (Optional)"
            helperText="Attach plot photos, elevation sketches, or overall budget sheets"
            photos={photos}
            onChange={setPhotos}
          />

          <AppButton title="Create Project" loading={createMutation.isPending} onPress={handleCreate} />
        </AppCard>
      </ScrollView>
    </SafeAreaView>
  );
}
