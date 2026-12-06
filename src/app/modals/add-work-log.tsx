import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ModalHeader } from '../../components/ModalHeader';
import { AppButton, BodyText, FormField, SubtitleText } from '../../components/ui';
import { apiClient, extractApiError } from '../../services/api';
import { API_ENDPOINTS } from '../../services/endpoints';
import { enqueueOfflineOperation, enqueueOfflinePhoto, generateClientId } from '../../services/offlineSync';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { syncAllProjectViews } from '../../store/mutationSync';
import { refreshSyncCountsThunk } from '../../store/networkSlice';
import { addWorkLogOptimistic } from '../../store/projectSlice';
import { useTheme } from '../../theme/ThemeProvider';
import { todayIsoDate } from '../../utils/format';

interface SelectedPhoto {
  uri: string;
  fileName: string;
  mimeType: string;
  stage: 'before' | 'during' | 'after';
  caption: string;
}

export default function AddWorkLogModal() {
  const { sectionId: initialSectionId } = useLocalSearchParams<{ sectionId?: string }>();
  const { theme } = useTheme();
  const dispatch = useAppDispatch();
  const activeProjectId = useAppSelector((s) => s.auth.activeProjectId);
  const isOnline = useAppSelector((s) => s.network.isOnline);

  const [sectionId, setSectionId] = useState(initialSectionId || '');
  const [workDate, setWorkDate] = useState(todayIsoDate());
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [quantityCompleted, setQuantityCompleted] = useState('');
  const [measurementUnit, setMeasurementUnit] = useState('');
  const [progressPercentage, setProgressPercentage] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [issues, setIssues] = useState('');
  const [nextDayPlan, setNextDayPlan] = useState('');
  const [notes, setNotes] = useState('');
  const [selectedWorkers, setSelectedWorkers] = useState<string[]>([]);
  const [photos, setPhotos] = useState<SelectedPhoto[]>([]);
  const [error, setError] = useState<string | null>(null);

  const sectionsQuery = useQuery({
    queryKey: ['sections', activeProjectId, false],
    enabled: Boolean(activeProjectId),
    queryFn: async () => {
      const res = await apiClient.get(API_ENDPOINTS.projects.sections(activeProjectId!));
      return res.data.data as Array<{ _id: string; name: string }>;
    },
  });

  const workersQuery = useQuery({
    queryKey: ['workers', activeProjectId],
    enabled: Boolean(activeProjectId),
    queryFn: async () => {
      const res = await apiClient.get(API_ENDPOINTS.projects.workers(activeProjectId!));
      return res.data.data as Array<{ _id: string; name: string; workCategory: string }>;
    },
  });

  const pickImages = async (stage: 'before' | 'during' | 'after', fromCamera: boolean) => {
    const res = fromCamera
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8 })
      : await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsMultipleSelection: true,
          quality: 0.8,
        });
    if (res.canceled) return;
    const added: SelectedPhoto[] = res.assets.map((a) => ({
      uri: a.uri,
      fileName: a.fileName || `site_${Date.now()}.jpg`,
      mimeType: a.mimeType || 'image/jpeg',
      stage,
      caption: `${stage.toUpperCase()} work photo`,
    }));
    setPhotos((prev) => [...prev, ...added]);
  };

  const toggleWorker = (id: string) => {
    setSelectedWorkers((prev) =>
      prev.includes(id) ? prev.filter((w) => w !== id) : [...prev, id]
    );
  };

  const submitMutation = useMutation({
    mutationFn: async () => {
      const beforeIds: string[] = [];
      const duringIds: string[] = [];
      const afterIds: string[] = [];

      if (isOnline) {
        for (const p of photos) {
          const form = new FormData();
          form.append('file', {
            uri: p.uri,
            name: p.fileName,
            type: p.mimeType,
          } as unknown as Blob);
          form.append('folder', 'photos');
          form.append('entityType', 'daily_work');
          form.append('sectionId', sectionId);
          form.append('photoStage', p.stage);
          form.append('caption', p.caption);

          const up = await apiClient.post(
            API_ENDPOINTS.projects.attachmentsUpload(activeProjectId!),
            form,
            { headers: { 'Content-Type': 'multipart/form-data' } }
          );
          const attId = up.data.data.attachment._id as string;
          if (p.stage === 'before') beforeIds.push(attId);
          else if (p.stage === 'during') duringIds.push(attId);
          else afterIds.push(attId);
        }
      } else {
        for (const p of photos) {
          await enqueueOfflinePhoto({
            projectId: activeProjectId!,
            sectionId,
            entityType: 'daily_work',
            localUri: p.uri,
            fileName: p.fileName,
            mimeType: p.mimeType,
            caption: p.caption,
            photoStage: p.stage,
          });
        }
      }

      const payload = {
        sectionId,
        workDate: workDate.trim(),
        title: title.trim(),
        category: category.trim() || undefined,
        description: description.trim() || undefined,
        location: location.trim() || undefined,
        quantityCompleted: quantityCompleted ? Number(quantityCompleted) : undefined,
        measurementUnit: measurementUnit.trim() || undefined,
        workersInvolved: selectedWorkers,
        progressPercentage: progressPercentage ? Number(progressPercentage) : undefined,
        startTime: startTime.trim() || undefined,
        endTime: endTime.trim() || undefined,
        issues: issues.trim() || undefined,
        nextDayPlan: nextDayPlan.trim() || undefined,
        notes: notes.trim() || undefined,
        beforePhotos: beforeIds,
        duringPhotos: duringIds,
        afterPhotos: afterIds,
        clientGeneratedId: generateClientId('work'),
      };

      if (!isOnline) {
        await enqueueOfflineOperation(activeProjectId!, 'daily_work', payload);
        dispatch(
          addWorkLogOptimistic({
            _id: payload.clientGeneratedId,
            workDate: payload.workDate,
            title: payload.title,
            sectionId: { _id: sectionId, name: 'Queued Offline' },
          })
        );
        await dispatch(refreshSyncCountsThunk());
        return { offlineQueued: true };
      }

      const res = await apiClient.post(API_ENDPOINTS.projects.workLogs(activeProjectId!), payload);
      dispatch(addWorkLogOptimistic(res.data.data));
      return res.data.data;
    },
    onSuccess: async () => {
      await syncAllProjectViews(activeProjectId);
      router.back();
    },
    onError: (err) => setError(extractApiError(err)),
  });

  const handleSave = () => {
    if (!activeProjectId || !sectionId) {
      setError('Please select a construction section.');
      return;
    }
    if (!title.trim()) {
      setError('Activity title is required.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(workDate.trim())) {
      setError('Work date must be YYYY-MM-DD.');
      return;
    }
    setError(null);
    submitMutation.mutate();
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ModalHeader
        title="Add Daily Work Entry"
        subtitle="Unlimited entries per date & section"
        onClose={() => router.back()}
      />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        {error ? (
          <BodyText style={{ color: theme.colors.error, marginBottom: 10 }}>{error}</BodyText>
        ) : null}

        <SubtitleText small style={{ marginBottom: 6 }}>
          Construction Section *
        </SubtitleText>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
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

        <FormField label="Work Date (YYYY-MM-DD) *" value={workDate} onChangeText={setWorkDate} />
        <FormField
          label="Activity Title *"
          placeholder="e.g. Excavation completed / Concrete pour"
          value={title}
          onChangeText={setTitle}
        />
        <FormField
          label="Activity Category"
          placeholder="e.g. Excavation, Masonry, RCC, Plumbing"
          value={category}
          onChangeText={setCategory}
        />
        <FormField
          label="Detailed Description"
          placeholder="Describe completed work, measurements, and observations"
          multiline
          value={description}
          onChangeText={setDescription}
        />
        <FormField label="Work Location" placeholder="e.g. North-East wall" value={location} onChangeText={setLocation} />

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <FormField
            label="Quantity"
            placeholder="120"
            keyboardType="numeric"
            value={quantityCompleted}
            onChangeText={setQuantityCompleted}
            style={{ flex: 1 }}
          />
          <FormField
            label="Unit"
            placeholder="sq.ft / bags"
            value={measurementUnit}
            onChangeText={setMeasurementUnit}
            style={{ flex: 1 }}
          />
        </View>

        <FormField
          label="Section Progress (%)"
          placeholder="0-100"
          keyboardType="numeric"
          value={progressPercentage}
          onChangeText={setProgressPercentage}
        />

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <FormField label="Start Time" placeholder="09:00" value={startTime} onChangeText={setStartTime} style={{ flex: 1 }} />
          <FormField label="End Time" placeholder="17:30" value={endTime} onChangeText={setEndTime} style={{ flex: 1 }} />
        </View>

        {(workersQuery.data ?? []).length > 0 ? (
          <View style={{ marginBottom: 14 }}>
            <SubtitleText small style={{ marginBottom: 6 }}>
              Workers Involved
            </SubtitleText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {workersQuery.data!.map((w) => {
                const selected = selectedWorkers.includes(w._id);
                return (
                  <Pressable
                    key={w._id}
                    onPress={() => toggleWorker(w._id)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: selected
                          ? theme.colors.accent
                          : theme.colors.secondaryBackground,
                      },
                    ]}
                  >
                    <BodyText
                      variant="caption"
                      style={{ color: selected ? theme.colors.onPrimary : theme.colors.textSecondary }}
                    >
                      {w.name}
                    </BodyText>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        <FormField label="Issues / Obstacles" multiline value={issues} onChangeText={setIssues} />
        <FormField label="Next-Day Plan" multiline value={nextDayPlan} onChangeText={setNextDayPlan} />
        <FormField label="Notes" multiline value={notes} onChangeText={setNotes} />

        <SubtitleText small style={{ marginBottom: 8 }}>
          Site Photos (Before / During / After)
        </SubtitleText>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
          {(['before', 'during', 'after'] as const).map((stage) => (
            <React.Fragment key={stage}>
              <AppButton
                title={`+ ${stage} (Gallery)`}
                variant="outline"
                onPress={() => void pickImages(stage, false)}
                style={{ minHeight: 38, paddingHorizontal: 10 }}
              />
              <AppButton
                title={`Cam`}
                variant="outline"
                onPress={() => void pickImages(stage, true)}
                style={{ minHeight: 38, paddingHorizontal: 10 }}
              />
            </React.Fragment>
          ))}
        </View>

        {photos.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {photos.map((p, idx) => (
                <View key={`${p.uri}-${idx}`} style={{ alignItems: 'center' }}>
                  <Image source={{ uri: p.uri }} style={{ width: 72, height: 72, borderRadius: 8 }} />
                  <BodyText variant="caption">{p.stage}</BodyText>
                </View>
              ))}
            </View>
          </ScrollView>
        ) : null}

        <AppButton
          title={isOnline ? 'Save Daily Work Log' : 'Queue Work Log Offline'}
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
