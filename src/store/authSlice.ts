import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import { apiClient, clearAuthTokens, getAccessToken, saveAuthTokens } from '../services/api';
import { API_ENDPOINTS } from '../services/endpoints';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  themePreference: 'light' | 'dark' | 'system';
}

export interface AuthState {
  user: AuthUser | null;
  activeProjectId: string | null;
  isHydrated: boolean;
  isAuthenticated: boolean;
}

const ACTIVE_PROJECT_KEY = 'buildledger:active_project_id';

const initialState: AuthState = {
  user: null,
  activeProjectId: null,
  isHydrated: false,
  isAuthenticated: false,
};

export const hydrateAuthThunk = createAsyncThunk('auth/hydrate', async () => {
  const [token, savedProjectId] = await Promise.all([
    getAccessToken(),
    AsyncStorage.getItem(ACTIVE_PROJECT_KEY),
  ]);
  if (!token) {
    return { user: null, activeProjectId: savedProjectId, isAuthenticated: false };
  }
  try {
    const res = await apiClient.get(API_ENDPOINTS.auth.me);
    return {
      user: res.data.data as AuthUser,
      activeProjectId: savedProjectId,
      isAuthenticated: true,
    };
  } catch {
    await clearAuthTokens();
    return { user: null, activeProjectId: savedProjectId, isAuthenticated: false };
  }
});

export const loginThunk = createAsyncThunk(
  'auth/login',
  async ({ email, password }: { email: string; password: string }) => {
    const res = await apiClient.post(API_ENDPOINTS.auth.login, { email, password });
    const { user, accessToken, refreshToken } = res.data.data;
    await saveAuthTokens(accessToken, refreshToken);
    return user as AuthUser;
  }
);

export const registerThunk = createAsyncThunk(
  'auth/register',
  async ({
    name,
    email,
    password,
    phone,
  }: {
    name: string;
    email: string;
    password: string;
    phone?: string;
  }) => {
    const res = await apiClient.post(API_ENDPOINTS.auth.register, { name, email, password, phone });
    const { user, accessToken, refreshToken } = res.data.data;
    await saveAuthTokens(accessToken, refreshToken);
    return user as AuthUser;
  }
);

export const logoutThunk = createAsyncThunk('auth/logout', async () => {
  try {
    await apiClient.post(API_ENDPOINTS.auth.logout, {});
  } catch {
    // Allow local signout offline
  }
  await clearAuthTokens();
  await AsyncStorage.removeItem(ACTIVE_PROJECT_KEY);
});

export const selectActiveProjectThunk = createAsyncThunk(
  'auth/selectActiveProject',
  async (projectId: string | null) => {
    if (projectId) {
      await AsyncStorage.setItem(ACTIVE_PROJECT_KEY, projectId);
    } else {
      await AsyncStorage.removeItem(ACTIVE_PROJECT_KEY);
    }
    return projectId;
  }
);

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    sessionExpired(state) {
      state.user = null;
      state.isAuthenticated = false;
    },
    setActiveProjectSync(state, action: PayloadAction<string | null>) {
      state.activeProjectId = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(hydrateAuthThunk.fulfilled, (state, action) => {
        state.user = action.payload.user;
        state.activeProjectId = action.payload.activeProjectId;
        state.isAuthenticated = action.payload.isAuthenticated;
        state.isHydrated = true;
      })
      .addCase(hydrateAuthThunk.rejected, (state) => {
        state.user = null;
        state.isAuthenticated = false;
        state.isHydrated = true;
      })
      .addCase(loginThunk.fulfilled, (state, action) => {
        state.user = action.payload;
        state.isAuthenticated = true;
      })
      .addCase(registerThunk.fulfilled, (state, action) => {
        state.user = action.payload;
        state.isAuthenticated = true;
      })
      .addCase(logoutThunk.fulfilled, (state) => {
        state.user = null;
        state.activeProjectId = null;
        state.isAuthenticated = false;
      })
      .addCase(selectActiveProjectThunk.fulfilled, (state, action) => {
        state.activeProjectId = action.payload;
      });
  },
});

export const { sessionExpired, setActiveProjectSync } = authSlice.actions;
export default authSlice.reducer;
