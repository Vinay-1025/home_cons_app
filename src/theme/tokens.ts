import { Platform } from 'react-native';

export type ThemeMode = 'light' | 'dark';
export type ThemePreference = ThemeMode | 'system';

export const brandColors = {
  primary: '#EE8E46',
  primaryHover: '#D97A34',
  primaryActive: '#C46B29',
  primarySoftLight: '#FDF1E7',
  primarySoftDark: '#332419',
  accent: '#4E8BC3',
  accentHover: '#3D78AE',
  accentSoftLight: '#EAF2FA',
  accentSoftDark: '#1C2B3A',
} as const;

export const semanticColors = {
  success: '#16A36A',
  successSoftLight: '#E8F7F0',
  successSoftDark: '#133124',
  warning: '#E5A13A',
  warningSoftLight: '#FDF5E6',
  warningSoftDark: '#332814',
  error: '#DC5353',
  errorSoftLight: '#FCECEC',
  errorSoftDark: '#361A1C',
  info: '#4E8BC3',
  infoSoftLight: '#EAF2FA',
  infoSoftDark: '#1C2B3A',
} as const;

/**
 * Authoritative section color palette derived strictly from the design-system tokens.
 */
export const sectionColorOptions = [
  brandColors.primary,
  brandColors.accent,
  semanticColors.success,
  semanticColors.warning,
  semanticColors.error,
  brandColors.primaryActive,
  brandColors.accentHover,
] as const;

export const lightPalette = {
  mode: 'light' as const,
  background: '#FFFFFF',
  secondaryBackground: '#F7F8FA',
  card: '#FFFFFF',
  textPrimary: '#20252D',
  textSecondary: '#697586',
  border: '#E5E7EB',
  primary: brandColors.primary,
  primaryHover: brandColors.primaryHover,
  primaryActive: brandColors.primaryActive,
  primarySoft: brandColors.primarySoftLight,
  accent: brandColors.accent,
  accentHover: brandColors.accentHover,
  accentSoft: brandColors.accentSoftLight,
  success: semanticColors.success,
  successSoft: semanticColors.successSoftLight,
  warning: semanticColors.warning,
  warningSoft: semanticColors.warningSoftLight,
  error: semanticColors.error,
  errorSoft: semanticColors.errorSoftLight,
  info: semanticColors.info,
  infoSoft: semanticColors.infoSoftLight,
  onPrimary: '#FFFFFF',
  overlay: 'rgba(21, 25, 31, 0.52)',
};

export const darkPalette = {
  mode: 'dark' as const,
  background: '#15191F',
  secondaryBackground: '#1C222B',
  card: '#202731',
  textPrimary: '#F4F6F8',
  textSecondary: '#A7B0BE',
  border: '#343D49',
  primary: brandColors.primary,
  primaryHover: brandColors.primaryHover,
  primaryActive: brandColors.primaryActive,
  primarySoft: brandColors.primarySoftDark,
  accent: brandColors.accent,
  accentHover: brandColors.accentHover,
  accentSoft: brandColors.accentSoftDark,
  success: semanticColors.success,
  successSoft: semanticColors.successSoftDark,
  warning: semanticColors.warning,
  warningSoft: semanticColors.warningSoftDark,
  error: semanticColors.error,
  errorSoft: semanticColors.errorSoftDark,
  info: semanticColors.info,
  infoSoft: semanticColors.infoSoftDark,
  onPrimary: '#FFFFFF',
  overlay: 'rgba(0, 0, 0, 0.72)',
};

export type AppColors = typeof lightPalette | typeof darkPalette;

/**
 * Distinct font families per design requirement:
 * - Title fonts: Outfit
 * - Subtitle fonts: Plus Jakarta Sans
 * - Body / UI / Rest: Inter
 */
export const fontFamilies = {
  titleBold: 'Outfit_700Bold',
  titleSemiBold: 'Outfit_600SemiBold',
  subtitleSemiBold: 'PlusJakartaSans_600SemiBold',
  subtitleMedium: 'PlusJakartaSans_500Medium',
  bodyRegular: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemiBold: 'Inter_600SemiBold',
} as const;

export const typography = {
  pageTitle: {
    fontFamily: fontFamilies.titleBold,
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.3,
  },
  sectionTitle: {
    fontFamily: fontFamilies.titleSemiBold,
    fontSize: 19,
    lineHeight: 25,
    letterSpacing: -0.2,
  },
  cardTitle: {
    fontFamily: fontFamilies.titleSemiBold,
    fontSize: 16,
    lineHeight: 22,
  },
  subtitle: {
    fontFamily: fontFamilies.subtitleSemiBold,
    fontSize: 14,
    lineHeight: 20,
  },
  subtitleSmall: {
    fontFamily: fontFamilies.subtitleMedium,
    fontSize: 12,
    lineHeight: 16,
  },
  body: {
    fontFamily: fontFamilies.bodyRegular,
    fontSize: 14,
    lineHeight: 20,
  },
  bodyMedium: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 14,
    lineHeight: 20,
  },
  bodyStrong: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 14,
    lineHeight: 20,
  },
  caption: {
    fontFamily: fontFamilies.bodyRegular,
    fontSize: 12,
    lineHeight: 16,
  },
  metricValue: {
    fontFamily: fontFamilies.titleBold,
    fontSize: 20,
    lineHeight: 26,
    fontVariant: ['tabular-nums'] as const,
  },
  numericBody: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 14,
    lineHeight: 20,
    fontVariant: ['tabular-nums'] as const,
  },
};

export const spacing = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
} as const;

export const radii = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  full: 9999,
} as const;

export const shadows = {
  card: Platform.select({
    ios: {
      shadowColor: '#20252D',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.06,
      shadowRadius: 8,
    },
    android: { elevation: 2 },
    default: {
      shadowColor: '#20252D',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.06,
      shadowRadius: 8,
    },
  }),
};

export const dimensions = {
  touchTargetMin: 44,
  buttonHeight: 48,
  inputHeight: 46,
  tabBarHeight: 64,
} as const;

export interface AppTheme {
  colors: AppColors;
  typography: typeof typography;
  fontFamilies: typeof fontFamilies;
  spacing: typeof spacing;
  radii: typeof radii;
  shadows: typeof shadows;
  dimensions: typeof dimensions;
}

export function buildTheme(mode: ThemeMode): AppTheme {
  return {
    colors: mode === 'dark' ? darkPalette : lightPalette,
    typography,
    fontFamilies,
    spacing,
    radii,
    shadows,
    dimensions,
  };
}
