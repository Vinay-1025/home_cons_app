import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { useTheme } from '../theme/ThemeProvider';

export function AppCard({
  children,
  style,
  onPress,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
}) {
  const { theme } = useTheme();
  const cardStyle: StyleProp<ViewStyle> = [
    {
      backgroundColor: theme.colors.card,
      borderColor: theme.colors.border,
      borderWidth: 1,
      borderRadius: theme.radii.lg,
      padding: theme.spacing.md,
    },
    theme.shadows.card,
    style,
  ];

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [cardStyle, pressed && { opacity: 0.92 }]}
      >
        {children}
      </Pressable>
    );
  }
  return <View style={cardStyle}>{children}</View>;
}

export function TitleText({
  children,
  variant = 'sectionTitle',
  style,
  numberOfLines,
  testID,
}: {
  children: React.ReactNode;
  variant?: 'pageTitle' | 'sectionTitle' | 'cardTitle' | 'metricValue';
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
  testID?: string;
}) {
  const { theme } = useTheme();
  return (
    <Text
      testID={testID}
      numberOfLines={numberOfLines}
      style={[theme.typography[variant], { color: theme.colors.textPrimary }, style]}
    >
      {children}
    </Text>
  );
}

export function SubtitleText({
  children,
  small = false,
  style,
  numberOfLines,
}: {
  children: React.ReactNode;
  small?: boolean;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
}) {
  const { theme } = useTheme();
  return (
    <Text
      numberOfLines={numberOfLines}
      style={[
        small ? theme.typography.subtitleSmall : theme.typography.subtitle,
        { color: theme.colors.textSecondary },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

export function BodyText({
  children,
  variant = 'body',
  muted = false,
  style,
  numberOfLines,
}: {
  children: React.ReactNode;
  variant?: 'body' | 'bodyMedium' | 'bodyStrong' | 'caption' | 'numericBody';
  muted?: boolean;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
}) {
  const { theme } = useTheme();
  return (
    <Text
      numberOfLines={numberOfLines}
      style={[
        theme.typography[variant],
        { color: muted ? theme.colors.textSecondary : theme.colors.textPrimary },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

export function AppButton({
  title,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  style,
  testID,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const { theme } = useTheme();
  const bg =
    variant === 'primary'
      ? theme.colors.primary
      : variant === 'secondary'
      ? theme.colors.accent
      : variant === 'danger'
      ? theme.colors.error
      : 'transparent';

  const borderColor =
    variant === 'outline'
      ? theme.colors.border
      : variant === 'ghost'
      ? 'transparent'
      : bg;

  const textColor =
    variant === 'outline' || variant === 'ghost'
      ? theme.colors.textPrimary
      : theme.colors.onPrimary;

  return (
    <Pressable
      testID={testID}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        {
          minHeight: theme.dimensions.buttonHeight,
          borderRadius: theme.radii.md,
          backgroundColor: pressed && variant === 'primary' ? theme.colors.primaryActive : bg,
          borderWidth: variant === 'outline' ? 1 : 0,
          borderColor,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: theme.spacing.md,
          opacity: disabled ? 0.5 : pressed ? 0.88 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={textColor} />
      ) : (
        <Text style={[theme.typography.subtitle, { color: textColor }]}>{title}</Text>
      )}
    </Pressable>
  );
}

export function StatusBadge({
  label,
  tone = 'info',
}: {
  label: string;
  tone?: 'success' | 'warning' | 'error' | 'info' | 'neutral';
}) {
  const { theme } = useTheme();
  const map = {
    success: { bg: theme.colors.successSoft, fg: theme.colors.success },
    warning: { bg: theme.colors.warningSoft, fg: theme.colors.warning },
    error: { bg: theme.colors.errorSoft, fg: theme.colors.error },
    info: { bg: theme.colors.infoSoft, fg: theme.colors.info },
    neutral: { bg: theme.colors.secondaryBackground, fg: theme.colors.textSecondary },
  }[tone];

  return (
    <View
      style={{
        backgroundColor: map.bg,
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: theme.radii.full,
        alignSelf: 'flex-start',
      }}
    >
      <Text style={[theme.typography.subtitleSmall, { color: map.fg }]}>{label}</Text>
    </View>
  );
}

export function ProgressBar({
  progress,
  color,
  height = 8,
}: {
  progress: number;
  color?: string;
  height?: number;
}) {
  const { theme } = useTheme();
  const clamped = Math.max(0, Math.min(100, progress));
  return (
    <View
      style={{
        height,
        borderRadius: theme.radii.full,
        backgroundColor: theme.colors.secondaryBackground,
        overflow: 'hidden',
      }}
    >
      <View
        style={{
          height,
          width: `${clamped}%`,
          borderRadius: theme.radii.full,
          backgroundColor: color || theme.colors.primary,
        }}
      />
    </View>
  );
}

export function FormField({
  label,
  error,
  style,
  ...inputProps
}: TextInputProps & {
  label: string;
  error?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { theme } = useTheme();
  return (
    <View style={[{ marginBottom: theme.spacing.sm }, style]}>
      <SubtitleText small style={{ marginBottom: 6 }}>
        {label}
      </SubtitleText>
      <TextInput
        placeholderTextColor={theme.colors.textSecondary}
        {...inputProps}
        style={[
          theme.typography.body,
          {
            minHeight: theme.dimensions.inputHeight,
            backgroundColor: theme.colors.secondaryBackground,
            borderWidth: 1,
            borderColor: error ? theme.colors.error : theme.colors.border,
            borderRadius: theme.radii.md,
            paddingHorizontal: theme.spacing.sm,
            paddingVertical: 10,
            color: theme.colors.textPrimary,
          },
          inputProps.multiline && { minHeight: 88, textAlignVertical: 'top' },
        ]}
      />
      {error ? (
        <BodyText variant="caption" style={{ color: theme.colors.error, marginTop: 4 }}>
          {error}
        </BodyText>
      ) : null}
    </View>
  );
}

export function EmptyState({
  title,
  description,
  actionTitle,
  onAction,
}: {
  title: string;
  description: string;
  actionTitle?: string;
  onAction?: () => void;
}) {
  const { theme } = useTheme();
  return (
    <AppCard style={{ alignItems: 'center', paddingVertical: theme.spacing.xl }}>
      <TitleText variant="cardTitle" style={{ textAlign: 'center', marginBottom: 6 }}>
        {title}
      </TitleText>
      <BodyText muted style={{ textAlign: 'center', marginBottom: actionTitle ? theme.spacing.md : 0 }}>
        {description}
      </BodyText>
      {actionTitle && onAction ? <AppButton title={actionTitle} onPress={onAction} /> : null}
    </AppCard>
  );
}

export function LoadingState({ label = 'Loading...' }: { label?: string }) {
  const { theme } = useTheme();
  return (
    <View style={styles.centerBox}>
      <ActivityIndicator size="large" color={theme.colors.primary} />
      <BodyText muted style={{ marginTop: theme.spacing.sm }}>
        {label}
      </BodyText>
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { theme } = useTheme();
  return (
    <AppCard style={{ borderColor: theme.colors.error }}>
      <TitleText variant="cardTitle" style={{ color: theme.colors.error, marginBottom: 4 }}>
        Unable to load data
      </TitleText>
      <BodyText muted style={{ marginBottom: onRetry ? theme.spacing.sm : 0 }}>
        {message}
      </BodyText>
      {onRetry ? <AppButton title="Retry" variant="outline" onPress={onRetry} /> : null}
    </AppCard>
  );
}

const styles = StyleSheet.create({
  centerBox: {
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
