import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { apiClient, clearAuthTokens, getAccessToken, saveAuthTokens, setOnSessionExpired } from '../services/api';
import { API_ENDPOINTS } from '../services/endpoints';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  themePreference: 'light' | 'dark' | 'system';
}

interface AuthState {
  user: AuthUser | null;
  activeProjectId: string | null;
  isHydrated: boolean;
  isAuthenticated: boolean;
  hydrate: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string, phone?: string) => Promise<void>;
  logout: () => Promise<void>;
  setActiveProjectId: (projectId: string | null) => Promise<void>;
}

const ACTIVE_PROJECT_KEY = 'buildledger:active_project_id';

export const useAuthStore = create<AuthState>((set) => {
  setOnSessionExpired(() => {
    set({ user: null, isAuthenticated: false });
  });

  return {
    user: null,
    activeProjectId: null,
    isHydrated: false,
    isAuthenticated: false,

    hydrate: async () => {
      try {
        const [token, savedProjectId] = await Promise.all([
          getAccessToken(),
          AsyncStorage.getItem(ACTIVE_PROJECT_KEY),
        ]);
        if (token) {
          const res = await apiClient.get(API_ENDPOINTS.auth.me);
          set({
            user: res.data.data,
            activeProjectId: savedProjectId,
            isAuthenticated: true,
            isHydrated: true,
          });
          return;
        }
        set({ user: null, activeProjectId: savedProjectId, isAuthenticated: false, isHydrated: true });
      } catch {
        await clearAuthTokens();
        set({ user: null, isAuthenticated: false, isHydrated: true });
      }
    },

    login: async (email, password) => {
      const res = await apiClient.post(API_ENDPOINTS.auth.login, { email, password });
      const { user, accessToken, refreshToken } = res.data.data;
      await saveAuthTokens(accessToken, refreshToken);
      set({ user, isAuthenticated: true });
    },

    register: async (name, email, password, phone) => {
      const res = await apiClient.post(API_ENDPOINTS.auth.register, { name, email, password, phone });
      const { user, accessToken, refreshToken } = res.data.data;
      await saveAuthTokens(accessToken, refreshToken);
      set({ user, isAuthenticated: true });
    },

    logout: async () => {
      try {
        await apiClient.post(API_ENDPOINTS.auth.logout, {});
      } catch {
        // Proceed with local cleanup even if offline
      }
      await clearAuthTokens();
      await AsyncStorage.removeItem(ACTIVE_PROJECT_KEY);
      set({ user: null, activeProjectId: null, isAuthenticated: false });
    },

    setActiveProjectId: async (projectId) => {
      if (projectId) {
        await AsyncStorage.setItem(ACTIVE_PROJECT_KEY, projectId);
      } else {
        await AsyncStorage.removeItem(ACTIVE_PROJECT_KEY);
      }
      set({ activeProjectId: projectId });
    },
  };
});
