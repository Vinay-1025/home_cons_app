import { useMutation, useQuery } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { X } from 'lucide-react-native';
import React, { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ModalHeader } from '../../components/ModalHeader';
import { AppButton, BodyText, FormField, SubtitleText } from '../../components/ui';
import { apiClient, extractApiError } from '../../services/api';
import { API_ENDPOINTS } from '../../services/endpoints';
import { useAppSelector } from '../../store/hooks';
import { syncAllProjectViews } from '../../store/mutationSync';
import { useTheme } from '../../theme/ThemeProvider';
import { statusLabel } from '../../utils/format';

interface SelectedEvidenceFile {
  uri: string;
  name: string;
  mimeType: string;
  isImage: boolean;
}

export default function UploadEvidenceModal() {
  const { sectionId: initialSectionId } = useLocalSearchParams<{ sectionId?: string }>();
  const { theme } = useTheme();
  const activeProjectId = useAppSelector((s) => s.auth.activeProjectId);

  const [sectionId, setSectionId] = useState<string | null>(initialSectionId || null);
  const [caption, setCaption] = useState('');
  const [photoStage, setPhotoStage] = useState<
    'before' | 'during' | 'after' | 'final' | 'receipt' | 'general'
  >('during');
  const [docCategory, setDocCategory] = useState<
    | 'construction_photo'
    | 'purchase_receipt'
    | 'supplier_invoice'
    | 'agreement'
    | 'approval'
    | 'design_plan'
  >('construction_photo');
  const [selectedFiles, setSelectedFiles] = useState<SelectedEvidenceFile[]>([]);
  const [error, setError] = useState<string | null>(null);

  const sectionsQuery = useQuery({
    queryKey: ['sections', activeProjectId, false],
    enabled: Boolean(activeProjectId),
    queryFn: async () => {
      const res = await apiClient.get(API_ENDPOINTS.projects.sections(activeProjectId!));
      return res.data.data as Array<{ _id: string; name: string }>;
    },
  });

  const pickPhoto = async (fromCamera: boolean) => {
    const res = fromCamera
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.85 })
      : await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsMultipleSelection: true,
          quality: 0.85,
        });
    if (!res.canceled && res.assets.length > 0) {
      const added: SelectedEvidenceFile[] = res.assets.map((a) => ({
        uri: a.uri,
        name: a.fileName || `photo_${Date.now()}_${Math.random().toString(36).slice(2, 6)}.jpg`,
        mimeType: a.mimeType || 'image/jpeg',
        isImage: true,
      }));
      setSelectedFiles((prev) => [...prev, ...added]);
    }
  };

  const pickDocument = async () => {
    const res = await DocumentPicker.getDocumentAsync({
      copyToCacheDirectory: true,
      multiple: true,
    });
    if (!res.canceled && res.assets.length > 0) {
      const added: SelectedEvidenceFile[] = res.assets.map((a) => ({
        uri: a.uri,
        name: a.name,
        mimeType: a.mimeType || 'application/pdf',
        isImage: (a.mimeType || '').startsWith('image/'),
      }));
      setSelectedFiles((prev) => [...prev, ...added]);
    }
  };

  const removeFileAt = (idx: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (selectedFiles.length === 0) throw new Error('Select at least one photo or document');

      for (const file of selectedFiles) {
        const form = new FormData();
        form.append('file', {
          uri: file.uri,
          name: file.name,
          type: file.mimeType,
        } as unknown as Blob);
        form.append('folder', file.isImage ? 'photos' : 'documents');
        form.append('entityType', file.isImage ? 'section' : 'document');
        if (sectionId) form.append('sectionId', sectionId);
        form.append('photoStage', photoStage);
        if (caption.trim()) form.append('caption', caption.trim());

        const upRes = await apiClient.post(
          API_ENDPOINTS.projects.attachmentsUpload(activeProjectId!),
          form,
          { headers: { 'Content-Type': 'multipart/form-data' } }
        );
        const attachment = upRes.data.data.attachment;

        await apiClient.post(API_ENDPOINTS.projects.documents(activeProjectId!), {
          sectionId,
          title: caption.trim() || file.name,
          category: docCategory,
          attachmentId: attachment._id,
          documentDate: new Date().toISOString().slice(0, 10),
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
        title="Upload Photos & Documents"
        subtitle="Multi-image & document upload to Cloudinary"
        onClose={() => router.back()}
      />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        {error ? (
          <BodyText style={{ color: theme.colors.error, marginBottom: 10 }}>{error}</BodyText>
        ) : null}

        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
          <AppButton title="Camera" variant="outline" onPress={() => void pickPhoto(true)} style={{ flex: 1 }} />
          <AppButton title="Gallery (Multi)" variant="outline" onPress={() => void pickPhoto(false)} style={{ flex: 1 }} />
          <AppButton title="PDF / Doc" variant="outline" onPress={() => void pickDocument()} style={{ flex: 1 }} />
        </View>

        {selectedFiles.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {selectedFiles.map((file, idx) => (
                <View key={`${file.uri}-${idx}`} style={styles.previewWrap}>
                  {file.isImage ? (
                    <Image source={{ uri: file.uri }} style={styles.thumb} />
                  ) : (
                    <View
                      style={[
                        styles.thumb,
                        {
                          backgroundColor: theme.colors.secondaryBackground,
                          borderColor: theme.colors.border,
                          borderWidth: 1,
                          alignItems: 'center',
                          justifyContent: 'center',
                          padding: 6,
                        },
                      ]}
                    >
                      <BodyText variant="caption" numberOfLines={2}>
                        {file.name}
                      </BodyText>
                    </View>
                  )}
                  <Pressable
                    onPress={() => removeFileAt(idx)}
                    style={[styles.removeBadge, { backgroundColor: theme.colors.error }]}
                  >
                    <X size={12} color="#FFFFFF" />
                  </Pressable>
                </View>
              ))}
            </View>
          </ScrollView>
        ) : null}

        <SubtitleText small style={{ marginBottom: 6 }}>
          Section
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
              <BodyText variant="caption" style={{ color: sectionId === null ? '#FFF' : theme.colors.textSecondary }}>
                Project-Wide
              </BodyText>
            </Pressable>
            {(sectionsQuery.data ?? []).map((s) => (
              <Pressable
                key={s._id}
                onPress={() => setSectionId(s._id)}
                style={[
                  styles.chip,
                  {
                    backgroundColor:
                      sectionId === s._id ? theme.colors.primary : theme.colors.secondaryBackground,
                  },
                ]}
              >
                <BodyText variant="caption" style={{ color: sectionId === s._id ? '#FFF' : theme.colors.textSecondary }}>
                  {s.name}
                </BodyText>
              </Pressable>
            ))}
          </View>
        </ScrollView>

        <SubtitleText small style={{ marginBottom: 6 }}>
          Stage / Document Category
        </SubtitleText>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
          {(['before', 'during', 'after', 'final', 'receipt'] as const).map((st) => (
            <Pressable
              key={st}
              onPress={() => setPhotoStage(st)}
              style={[
                styles.chip,
                {
                  backgroundColor:
                    photoStage === st ? theme.colors.accent : theme.colors.secondaryBackground,
                },
              ]}
            >
              <BodyText variant="caption" style={{ color: photoStage === st ? '#FFF' : theme.colors.textSecondary }}>
                {statusLabel(st)}
              </BodyText>
            </Pressable>
          ))}
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
          {(
            [
              'construction_photo',
              'purchase_receipt',
              'supplier_invoice',
              'agreement',
              'approval',
              'design_plan',
            ] as const
          ).map((dc) => (
            <Pressable
              key={dc}
              onPress={() => setDocCategory(dc)}
              style={[
                styles.chip,
                {
                  backgroundColor:
                    docCategory === dc ? theme.colors.primary : theme.colors.secondaryBackground,
                },
              ]}
            >
              <BodyText variant="caption" style={{ color: docCategory === dc ? '#FFF' : theme.colors.textSecondary }}>
                {statusLabel(dc)}
              </BodyText>
            </Pressable>
          ))}
        </View>

        <FormField
          label="Caption / Document Title"
          placeholder="e.g. East retaining wall waterproofing"
          value={caption}
          onChangeText={setCaption}
        />

        <AppButton
          title={`Upload ${selectedFiles.length > 0 ? `(${selectedFiles.length}) ` : ''}to Cloudinary`}
          loading={uploadMutation.isPending}
          disabled={selectedFiles.length === 0}
          onPress={() => uploadMutation.mutate()}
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
  previewWrap: {
    position: 'relative',
  },
  thumb: {
    width: 86,
    height: 86,
    borderRadius: 10,
  },
  removeBadge: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
