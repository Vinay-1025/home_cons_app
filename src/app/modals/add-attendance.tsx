import { useMutation, useQuery } from '@tanstack/react-query';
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
import { AppButton, AppCard, BodyText, FormField, SubtitleText, TitleText } from '../../components/ui';
import { apiClient, extractApiError } from '../../services/api';
import { API_ENDPOINTS } from '../../services/endpoints';
import { enqueueOfflineOperation, generateClientId } from '../../services/offlineSync';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { syncAllProjectViews } from '../../store/mutationSync';
import { refreshSyncCountsThunk } from '../../store/networkSlice';
import { addWorkerOptimistic } from '../../store/projectSlice';
import { useTheme } from '../../theme/ThemeProvider';
import { formatCurrency, statusLabel, todayIsoDate } from '../../utils/format';

export default function AddAttendanceModal() {
  const { sectionId: initialSectionId } = useLocalSearchParams<{ sectionId?: string }>();
  const { theme } = useTheme();
  const dispatch = useAppDispatch();
  const activeProjectId = useAppSelector((s) => s.auth.activeProjectId);
  const isOnline = useAppSelector((s) => s.network.isOnline);
  const revision = useAppSelector((s) => s.projectData.revision);

  const [sectionId, setSectionId] = useState(initialSectionId || '');
  const [workerId, setWorkerId] = useState('');
  const [date, setDate] = useState(todayIsoDate());
  const [attendanceType, setAttendanceType] = useState<
    'full_day' | 'half_day' | 'custom_hours' | 'absent' | 'paid_leave'
  >('full_day');
  const [hoursWorked, setHoursWorked] = useState('8');
  const [overrideWage, setOverrideWage] = useState('');
  const [overrideReason, setOverrideReason] = useState('');
  const [photos, setPhotos] = useState<DraftPhoto[]>([]);

  const [showNewWorker, setShowNewWorker] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('Mason');
  const [newWage, setNewWage] = useState('900');
  const [error, setError] = useState<string | null>(null);

  const sectionsQuery = useQuery({
    queryKey: ['sections', activeProjectId, false, revision],
    enabled: Boolean(activeProjectId),
    queryFn: async () => {
      const res = await apiClient.get(API_ENDPOINTS.projects.sections(activeProjectId!));
      return res.data.data as Array<{ _id: string; name: string }>;
    },
  });

  const workersQuery = useQuery({
    queryKey: ['workers', activeProjectId, revision],
    enabled: Boolean(activeProjectId),
    queryFn: async () => {
      const res = await apiClient.get(API_ENDPOINTS.projects.workers(activeProjectId!));
      return res.data.data as Array<{
        _id: string;
        name: string;
        workCategory: string;
        dailyWage: number;
      }>;
    },
  });

  const addWorkerMutation = useMutation({
    mutationFn: async () => {
      const res = await apiClient.post(API_ENDPOINTS.projects.workers(activeProjectId!), {
        name: newName.trim(),
        workCategory: newCategory.trim(),
        dailyWage: Number(newWage) || 0,
      });
      return res.data.data;
    },
    onSuccess: async (worker) => {
      dispatch(addWorkerOptimistic(worker));
      setShowNewWorker(false);
      setNewName('');
      setWorkerId(worker._id);
      await syncAllProjectViews(activeProjectId);
    },
    onError: (err) => setError(extractApiError(err)),
  });

  const attendanceMutation = useMutation({
    mutationFn: async () => {
      const attachmentIds = await uploadOrQueueOptionalPhotos({
        projectId: activeProjectId!,
        sectionId,
        entityType: 'attendance',
        folder: 'photos',
        photoStage: 'general',
        photos,
        isOnline,
      });

      const payload = {
        sectionId,
        workerId,
        date,
        attendanceType,
        hoursWorked: attendanceType === 'custom_hours' ? Number(hoursWorked) : undefined,
        overrideWage: overrideWage ? Number(overrideWage) : undefined,
        overrideReason: overrideWage ? overrideReason.trim() : undefined,
        attachments: attachmentIds,
        clientGeneratedId: generateClientId('att'),
      };

      if (!isOnline) {
        await enqueueOfflineOperation(activeProjectId!, 'attendance', payload);
        await dispatch(refreshSyncCountsThunk());
        return;
      }

      await apiClient.post(API_ENDPOINTS.projects.attendance(activeProjectId!), payload);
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
        title="Worker Attendance"
        subtitle="Auto-calculates wages with optional audited override"
        onClose={() => router.back()}
      />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        {error ? (
          <BodyText style={{ color: theme.colors.error, marginBottom: 10 }}>{error}</BodyText>
        ) : null}

        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 8,
          }}
        >
          <SubtitleText small>Select Worker *</SubtitleText>
          <AppButton
            title={showNewWorker ? 'Cancel' : '+ New Worker'}
            variant="outline"
            onPress={() => setShowNewWorker((v) => !v)}
            style={{ minHeight: 34, paddingHorizontal: 10 }}
          />
        </View>

        {showNewWorker ? (
          <AppCard style={{ marginBottom: 14 }}>
            <TitleText variant="cardTitle" style={{ marginBottom: 8 }}>
              Add Worker Profile
            </TitleText>
            <FormField label="Worker Name *" value={newName} onChangeText={setNewName} />
            <FormField label="Category *" value={newCategory} onChangeText={setNewCategory} />
            <FormField
              label="Daily Wage *"
              keyboardType="numeric"
              value={newWage}
              onChangeText={setNewWage}
            />
            <AppButton
              title="Save Worker"
              loading={addWorkerMutation.isPending}
              onPress={() => addWorkerMutation.mutate()}
            />
          </AppCard>
        ) : null}

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {(workersQuery.data ?? []).map((w) => (
              <Pressable
                key={w._id}
                onPress={() => setWorkerId(w._id)}
                style={[
                  styles.chip,
                  {
                    backgroundColor:
                      workerId === w._id ? theme.colors.primary : theme.colors.secondaryBackground,
                  },
                ]}
              >
                <BodyText
                  variant="caption"
                  style={{
                    color: workerId === w._id ? theme.colors.onPrimary : theme.colors.textSecondary,
                  }}
                >
                  {w.name} ({formatCurrency(w.dailyWage)})
                </BodyText>
              </Pressable>
            ))}
          </View>
        </ScrollView>

        <SubtitleText small style={{ marginBottom: 6 }}>
          Section *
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
                        ? theme.colors.accent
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
          Attendance Type
        </SubtitleText>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
          {(['full_day', 'half_day', 'custom_hours', 'absent', 'paid_leave'] as const).map((t) => (
            <Pressable
              key={t}
              onPress={() => setAttendanceType(t)}
              style={[
                styles.chip,
                {
                  backgroundColor:
                    attendanceType === t ? theme.colors.primary : theme.colors.secondaryBackground,
                },
              ]}
            >
              <BodyText
                variant="caption"
                style={{
                  color:
                    attendanceType === t ? theme.colors.onPrimary : theme.colors.textSecondary,
                }}
              >
                {statusLabel(t)}
              </BodyText>
            </Pressable>
          ))}
        </View>

        {attendanceType === 'custom_hours' ? (
          <FormField
            label="Hours Worked"
            keyboardType="numeric"
            value={hoursWorked}
            onChangeText={setHoursWorked}
          />
        ) : null}

        <FormField
          label="Override Wage (Optional)"
          placeholder="Leave blank to auto-calculate"
          keyboardType="numeric"
          value={overrideWage}
          onChangeText={setOverrideWage}
        />
        {overrideWage ? (
          <FormField
            label="Override Reason (Required for audit trail)"
            placeholder="e.g. Overtime bonus"
            value={overrideReason}
            onChangeText={setOverrideReason}
          />
        ) : null}

        <OptionalPhotosField
          label="Site Crew / Wage Sheet Photos (Optional)"
          helperText="Attach attendance muster roll or site crew photo"
          photos={photos}
          onChange={setPhotos}
        />

        <AppButton
          title="Save Attendance"
          loading={attendanceMutation.isPending}
          onPress={() => {
            if (!sectionId || !workerId) {
              setError('Select both a worker and a section.');
              return;
            }
            if (overrideWage && !overrideReason.trim()) {
              setError('Provide a reason when overriding wage.');
              return;
            }
            setError(null);
            attendanceMutation.mutate();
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
