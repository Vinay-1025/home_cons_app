import { router } from 'expo-router';
import {
  Camera,
  FolderPlus,
  Hammer,
  OctagonAlert,
  PackagePlus,
  Receipt,
  Users,
  X,
} from 'lucide-react-native';
import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';
import { BodyText, SubtitleText, TitleText } from './ui';

export function QuickActionsSheet({
  visible,
  onClose,
  sectionId,
}: {
  visible: boolean;
  onClose: () => void;
  sectionId?: string;
}) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();

  const actions = [
    {
      label: 'Add Daily Work',
      subtitle: 'Log progress, quantity, notes & photos',
      icon: Hammer,
      color: theme.colors.primary,
      route: `/modals/add-work-log${sectionId ? `?sectionId=${sectionId}` : ''}`,
    },
    {
      label: 'Add Purchase',
      subtitle: 'Record material invoice & supplier payment',
      icon: PackagePlus,
      color: theme.colors.accent,
      route: `/modals/add-purchase${sectionId ? `?sectionId=${sectionId}` : ''}`,
    },
    {
      label: 'Add Expense / Payment',
      subtitle: 'Log expense or pay pending balance',
      icon: Receipt,
      color: theme.colors.success,
      route: `/modals/add-expense${sectionId ? `?sectionId=${sectionId}` : ''}`,
    },
    {
      label: 'Worker Attendance',
      subtitle: 'Mark full/half day or custom hours',
      icon: Users,
      color: theme.colors.accent,
      route: `/modals/add-attendance${sectionId ? `?sectionId=${sectionId}` : ''}`,
    },
    {
      label: 'Mark Work Stopped',
      subtitle: 'Rain, shortage, or site interruption',
      icon: OctagonAlert,
      color: theme.colors.warning,
      route: `/modals/mark-stoppage${sectionId ? `?sectionId=${sectionId}` : ''}`,
    },
    {
      label: 'Upload Photos / Docs',
      subtitle: 'Camera or gallery to Cloudinary',
      icon: Camera,
      color: theme.colors.primary,
      route: `/modals/upload-evidence${sectionId ? `?sectionId=${sectionId}` : ''}`,
    },
    {
      label: 'Create Section',
      subtitle: 'Add a custom construction phase',
      icon: FolderPlus,
      color: theme.colors.primaryHover,
      route: '/modals/create-section',
    },
  ];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        style={[styles.backdrop, { backgroundColor: theme.colors.overlay }]}
        onPress={onClose}
      >
        <Pressable
          style={[
            styles.sheet,
            {
              backgroundColor: theme.colors.card,
              borderTopColor: theme.colors.border,
              borderTopWidth: 1,
              paddingBottom: Math.max(24, insets.bottom + 12),
            },
          ]}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={[styles.handle, { backgroundColor: theme.colors.border }]} />
          <View style={styles.header}>
            <TitleText variant="sectionTitle">Quick Site Actions</TitleText>
            <Pressable onPress={onClose} hitSlop={8} style={styles.closeBtn}>
              <X size={20} color={theme.colors.textSecondary} />
            </Pressable>
          </View>

          <ScrollView style={{ maxHeight: 440 }} showsVerticalScrollIndicator={false}>
            <View style={{ gap: 10 }}>
              {actions.map((act) => {
                const Icon = act.icon;
                return (
                  <Pressable
                    key={act.label}
                    onPress={() => {
                      onClose();
                      router.push(act.route as never);
                    }}
                    style={({ pressed }) => [
                      styles.actionRow,
                      {
                        backgroundColor: theme.colors.secondaryBackground,
                        borderColor: theme.colors.border,
                        borderRadius: theme.radii.md,
                        opacity: pressed ? 0.85 : 1,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.iconWrap,
                        { backgroundColor: `${act.color}20`, borderRadius: theme.radii.sm },
                      ]}
                    >
                      <Icon size={20} color={act.color} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <SubtitleText>{act.label}</SubtitleText>
                      <BodyText variant="caption" muted>
                        {act.subtitle}
                      </BodyText>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 20,
    paddingTop: 10,
    maxHeight: '84%',
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 10,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  closeBtn: {
    padding: 8,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderWidth: 1,
    gap: 12,
  },
  iconWrap: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
