import Constants from 'expo-constants';

export type AppEnvironment = 'development' | 'staging' | 'production';

interface MobileEnvConfig {
  appEnv: AppEnvironment;
  apiBaseUrl: string;
  apiTimeout: number;
  uploadBaseUrl: string;
}

const PRESETS: Record<AppEnvironment, Omit<MobileEnvConfig, 'appEnv'>> = {
  development: {
    apiBaseUrl: 'http://localhost:4500/api/v1',
    apiTimeout: 15000,
    uploadBaseUrl: 'http://localhost:4500/api/v1',
  },
  staging: {
    apiBaseUrl: 'https://staging-api.buildledger.example.com/api/v1',
    apiTimeout: 20000,
    uploadBaseUrl: 'https://staging-api.buildledger.example.com/api/v1',
  },
  production: {
    apiBaseUrl: 'https://api.buildledger.example.com/api/v1',
    apiTimeout: 20000,
    uploadBaseUrl: 'https://api.buildledger.example.com/api/v1',
  },
};

function resolveAppEnv(): AppEnvironment {
  const raw =
    process.env.EXPO_PUBLIC_APP_ENV ||
    (Constants.expoConfig?.extra?.appEnv as string | undefined) ||
    'development';
  if (raw === 'staging' || raw === 'production') return raw;
  return 'development';
}

const appEnv = resolveAppEnv();
const preset = PRESETS[appEnv];

export const mobileEnv: MobileEnvConfig = {
  appEnv,
  apiBaseUrl: process.env.EXPO_PUBLIC_API_BASE_URL || preset.apiBaseUrl,
  apiTimeout: Number(process.env.EXPO_PUBLIC_API_TIMEOUT) || preset.apiTimeout,
  uploadBaseUrl: process.env.EXPO_PUBLIC_UPLOAD_BASE_URL || preset.uploadBaseUrl,
};
