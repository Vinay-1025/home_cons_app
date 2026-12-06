import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ModalHeader } from '../../components/ModalHeader';
import { AppButton, BodyText, FormField, SubtitleText } from '../../components/ui';
import { apiClient, extractApiError } from '../../services/api';
import { API_ENDPOINTS } from '../../services/endpoints';
import { useAuthStore } from '../../store/authStore';
import { useTheme } from '../../theme/ThemeProvider';
import { statusLabel } from '../../utils/format';

export default function UploadEvidenceModal() {
  const { sectionId: initialSectionId } = useLocalSearchParams<{ sectionId?: string }>();
  const { theme } = useTheme();
  const queryClient = useQueryClient();
  const activeProjectId = useAuthStore((s) => s.activeProjectId);

  const [sectionId, setSectionId] = useState<string | null>(initialSectionId || null);
  const [caption, setCaption] = useState('');
  const [photoStage, setPhotoStage] = useState<'before' | 'during' | 'after' | 'final' | 'receipt' | 'general'>('during');
  const [docCategory, setDocCategory] = useState<'construction_photo' | 'purchase_receipt' | 'supplier_invoice' | 'agreement' | 'approval' | 'design_plan'>('construction_photo');
  const [selectedFile, setSelectedFile] = useState<{
    uri: string;
    name: string;
    mimeType: string;
    isImage: boolean;
  } | null>(null);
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
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85 });
    if (!res.canceled && res.assets[0]) {
      const a = res.assets[0];
      setSelectedFile({
        uri: a.uri,
        name: a.fileName || `photo_${Date.now()}.jpg`,
        mimeType: a.mimeType || 'image/jpeg',
        isImage: true,
      });
    }
  };

  const pickDocument = async () => {
    const res = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
    if (!res.canceled && res.assets[0]) {
      const a = res.assets[0];
      setSelectedFile({
        uri: a.uri,
        name: a.name,
        mimeType: a.mimeType || 'application/pdf',
        isImage: (a.mimeType || '').startsWith('image/'),
      });
    }
  };

  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (!selectedFile) throw new Error('Select a photo or document first');
      const form = new FormData();
      form.append('file', {
        uri: selectedFile.uri,
        name: selectedFile.name,
        type: selectedFile.mimeType,
      } as unknown as Blob);
      form.append('folder', selectedFile.isImage ? 'photos' : 'documents');
      form.append('entityType', selectedFile.isImage ? 'section' : 'document');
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
        title: caption.trim() || selectedFile.name,
        category: docCategory,
        attachmentId: attachment._id,
        documentDate: new Date().toISOString().slice(0, 10),
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['documents', activeProjectId] });
      if (sectionId) {
        await queryClient.invalidateQueries({ queryKey: ['section-photos', activeProjectId, sectionId] });
        await queryClient.invalidateQueries({ queryKey: ['section-tabs', activeProjectId, sectionId] });
      }
      router.back();
    },
    onError: (err) => setError(extractApiError(err)),
  });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ModalHeader
        title="Upload Photos & Documents"
        subtitle="Stored privately in Cloudinary with signed URLs"
        onClose={() => router.back()}
      />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        {error ? (
          <BodyText style={{ color: theme.colors.error, marginBottom: 10 }}>{error}</BodyText>
        ) : null}

        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
          <AppButton title="Camera" variant="outline" onPress={() => void pickPhoto(true)} style={{ flex: 1 }} />
          <AppButton title="Gallery" variant="outline" onPress={() => void pickPhoto(false)} style={{ flex: 1 }} />
          <AppButton title="PDF / Doc" variant="outline" onPress={() => void pickDocument()} style={{ flex: 1 }} />
        </View>

        {selectedFile ? (
          <View style={{ alignItems: 'center', marginBottom: 14 }}>
            {selectedFile.isImage ? (
              <Image source={{ uri: selectedFile.uri }} style={{ width: '100%', height: 180, borderRadius: 12 }} />
            ) : null}
            <BodyText variant="caption" muted style={{ marginTop: 6 }}>
              Selected: {selectedFile.name}
            </BodyText>
          </View>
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
          {(['construction_photo', 'purchase_receipt', 'supplier_invoice', 'agreement', 'approval', 'design_plan'] as const).map((dc) => (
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
          title="Upload to Cloudinary"
          loading={uploadMutation.isPending}
          disabled={!selectedFile}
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
});
