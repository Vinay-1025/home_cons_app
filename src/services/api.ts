import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { mobileEnv } from '../config/env';
import { API_ENDPOINTS } from './endpoints';

const ACCESS_TOKEN_KEY = 'buildledger_access_token';
const REFRESH_TOKEN_KEY = 'buildledger_refresh_token';

// SecureStore is native iOS/Android; on web fallback cleanly to sessionStorage/memory
const memoryFallback = new Map<string, string>();

export async function getStoredToken(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage.getItem(key);
      }
    } catch {
      // ignore storage errors
    }
    return memoryFallback.get(key) ?? null;
  }
  return SecureStore.getItemAsync(key);
}

export async function setStoredToken(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    memoryFallback.set(key, value);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(key, value);
      }
    } catch {
      // ignore storage errors
    }
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

export async function deleteStoredToken(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    memoryFallback.delete(key);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(key);
      }
    } catch {
      // ignore storage errors
    }
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

export async function saveAuthTokens(accessToken: string, refreshToken: string): Promise<void> {
  await Promise.all([
    setStoredToken(ACCESS_TOKEN_KEY, accessToken),
    setStoredToken(REFRESH_TOKEN_KEY, refreshToken),
  ]);
}

export async function clearAuthTokens(): Promise<void> {
  await Promise.all([
    deleteStoredToken(ACCESS_TOKEN_KEY),
    deleteStoredToken(REFRESH_TOKEN_KEY),
  ]);
}

export async function getAccessToken(): Promise<string | null> {
  return getStoredToken(ACCESS_TOKEN_KEY);
}

export async function getRefreshToken(): Promise<string | null> {
  return getStoredToken(REFRESH_TOKEN_KEY);
}

export const apiClient = axios.create({
  baseURL: mobileEnv.apiBaseUrl,
  timeout: mobileEnv.apiTimeout,
  headers: { 'Content-Type': 'application/json' },
});

let isRefreshing = false;
let pendingQueue: Array<{ resolve: (token: string) => void; reject: (err: unknown) => void }> = [];

function flushQueue(error: unknown, token: string | null) {
  for (const item of pendingQueue) {
    if (error || !token) {
      item.reject(error);
    } else {
      item.resolve(token);
    }
  }
  pendingQueue = [];
}

let onSessionExpiredHandler: (() => void) | null = null;
export function setOnSessionExpired(handler: () => void) {
  onSessionExpiredHandler = handler;
}

apiClient.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
  const token = await getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    if (
      error.response?.status === 401 &&
      original &&
      !original._retry &&
      !original.url?.includes('/auth/login') &&
      !original.url?.includes('/auth/refresh')
    ) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          pendingQueue.push({
            resolve: (token: string) => {
              original.headers.Authorization = `Bearer ${token}`;
              resolve(apiClient(original));
            },
            reject,
          });
        });
      }

      original._retry = true;
      isRefreshing = true;

      try {
        const refreshToken = await getRefreshToken();
        if (!refreshToken) {
          await clearAuthTokens();
          onSessionExpiredHandler?.();
          return Promise.reject(error);
        }
        const res = await axios.post(`${mobileEnv.apiBaseUrl}${API_ENDPOINTS.auth.refresh}`, {
          refreshToken,
        });
        const { accessToken, refreshToken: newRefreshToken } = res.data.data;
        await saveAuthTokens(accessToken, newRefreshToken);
        flushQueue(null, accessToken);
        original.headers.Authorization = `Bearer ${accessToken}`;
        return apiClient(original);
      } catch (refreshError) {
        flushQueue(refreshError, null);
        await clearAuthTokens();
        onSessionExpiredHandler?.();
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }
    return Promise.reject(error);
  }
);

export function extractApiError(error: unknown, fallback = 'Something went wrong'): string {
  if (axios.isAxiosError(error)) {
    const serverMsg = (error.response?.data as { error?: { message?: string } })?.error?.message;
    if (serverMsg) return serverMsg;
    if (!error.response) return 'Network unreachable. Changes can be saved offline.';
  }
  if (error instanceof Error) return error.message;
  return fallback;
}
