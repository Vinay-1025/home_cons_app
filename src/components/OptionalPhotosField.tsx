import * as ImagePicker from 'expo-image-picker';
import { Camera, ImagePlus, X } from 'lucide-react-native';
import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { apiClient } from '../services/api';
import { API_ENDPOINTS } from '../services/endpoints';
import { enqueueOfflinePhoto } from '../services/offlineSync';
import { useTheme } from '../theme/ThemeProvider';
import { AppButton, BodyText, SubtitleText } from './ui';

export interface DraftPhoto {
  uri: string;
  fileName: string;
  mimeType: string;
  caption?: string;
}

export async function uploadOrQueueOptionalPhotos(params: {
  projectId: string;
  sectionId?: string | null;
  entityType: string;
  folder?: 'photos' | 'receipts' | 'documents';
  photoStage?: 'before' | 'during' | 'after' | 'final' | 'receipt' | 'general';
  photos: DraftPhoto[];
  isOnline: boolean;
}): Promise<string[]> {
  if (!params.photos || params.photos.length === 0) return [];

  if (!params.isOnline) {
    for (const p of params.photos) {
      await enqueueOfflinePhoto({
        projectId: params.projectId,
        sectionId: params.sectionId ?? undefined,
        entityType: params.entityType,
        localUri: p.uri,
        fileName: p.fileName,
        mimeType: p.mimeType,
        caption: p.caption,
        photoStage: params.photoStage ?? 'general',
      });
    }
    return [];
  }

  const uploadedIds: string[] = [];
  for (const p of params.photos) {
    const form = new FormData();
    form.append('file', {
      uri: p.uri,
      name: p.fileName,
      type: p.mimeType,
    } as unknown as Blob);
    form.append('folder', params.folder ?? 'photos');
    form.append('entityType', params.entityType);
    if (params.sectionId) form.append('sectionId', params.sectionId);
    form.append('photoStage', params.photoStage ?? 'general');
    if (p.caption) form.append('caption', p.caption);

    const res = await apiClient.post(
      API_ENDPOINTS.projects.attachmentsUpload(params.projectId),
      form,
      { headers: { 'Content-Type': 'multipart/form-data' } }
    );
    uploadedIds.push(res.data.data.attachment._id as string);
  }
  return uploadedIds;
}

export function OptionalPhotosField({
  label = 'Photos (Optional)',
  helperText = 'Attach site photos, bills, estimates, or supporting proof',
  photos,
  onChange,
}: {
  label?: string;
  helperText?: string;
  photos: DraftPhoto[];
  onChange: (next: DraftPhoto[]) => void;
}) {
  const { theme } = useTheme();

  const pick = async (fromCamera: boolean) => {
    const res = fromCamera
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8 })
      : await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsMultipleSelection: true,
          quality: 0.8,
        });
    if (res.canceled) return;
    const added: DraftPhoto[] = res.assets.map((a) => ({
      uri: a.uri,
      fileName: a.fileName || `photo_${Date.now()}_${Math.random().toString(36).slice(2, 6)}.jpg`,
      mimeType: a.mimeType || 'image/jpeg',
    }));
    onChange([...photos, ...added]);
  };

  const removeAt = (idx: number) => {
    onChange(photos.filter((_, i) => i !== idx));
  };

  return (
    <View style={{ marginBottom: 14 }}>
      <SubtitleText small style={{ marginBottom: 2 }}>
        {label}
      </SubtitleText>
      <BodyText variant="caption" muted style={{ marginBottom: 8 }}>
        {helperText}
      </BodyText>

      <View style={styles.btnRow}>
        <Pressable
          onPress={() => void pick(true)}
          style={[
            styles.pickBtn,
            {
              borderColor: theme.colors.border,
              backgroundColor: theme.colors.secondaryBackground,
            },
          ]}
        >
          <Camera size={16} color={theme.colors.primary} />
          <BodyText variant="bodyMedium">Camera</BodyText>
        </Pressable>
        <Pressable
          onPress={() => void pick(false)}
          style={[
            styles.pickBtn,
            {
              borderColor: theme.colors.border,
              backgroundColor: theme.colors.secondaryBackground,
            },
          ]}
        >
          <ImagePlus size={16} color={theme.colors.accent} />
          <BodyText variant="bodyMedium">Gallery</BodyText>
        </Pressable>
      </View>

      {photos.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {photos.map((p, idx) => (
              <View key={`${p.uri}-${idx}`} style={styles.thumbWrap}>
                <Image source={{ uri: p.uri }} style={styles.thumb} />
                <Pressable
                  onPress={() => removeAt(idx)}
                  style={[styles.removeBadge, { backgroundColor: theme.colors.error }]}
                >
                  <X size={12} color="#FFFFFF" />
                </Pressable>
              </View>
            ))}
          </View>
        </ScrollView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  btnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  pickBtn: {
    flex: 1,
    minHeight: 42,
    borderWidth: 1,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  thumbWrap: {
    position: 'relative',
  },
  thumb: {
    width: 72,
    height: 72,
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
