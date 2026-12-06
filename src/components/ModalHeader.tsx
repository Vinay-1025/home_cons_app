import { X } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { SubtitleText, TitleText } from './ui';

export function ModalHeader({
  title,
  subtitle,
  onClose,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
}) {
  const { theme } = useTheme();
  return (
    <View style={[styles.header, { borderBottomColor: theme.colors.border }]}>
      <View style={{ flex: 1 }}>
        <TitleText variant="sectionTitle">{title}</TitleText>
        {subtitle ? <SubtitleText small>{subtitle}</SubtitleText> : null}
      </View>
      <Pressable onPress={onClose} style={styles.closeBtn}>
        <X size={20} color={theme.colors.textSecondary} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    gap: 10,
  },
  closeBtn: {
    padding: 8,
  },
});
