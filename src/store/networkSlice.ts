import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import { flushOfflineSyncQueue, getPhotoQueue, getSyncQueue } from '../services/offlineSync';

export interface NetworkState {
  isOnline: boolean;
  pendingSyncCount: number;
  pendingPhotoCount: number;
  isSyncing: boolean;
  lastSyncSummary: string | null;
}

const initialState: NetworkState = {
  isOnline: true,
  pendingSyncCount: 0,
  pendingPhotoCount: 0,
  isSyncing: false,
  lastSyncSummary: null,
};

export const refreshSyncCountsThunk = createAsyncThunk('network/refreshCounts', async () => {
  const [ops, photos] = await Promise.all([getSyncQueue(), getPhotoQueue()]);
  return {
    pendingSyncCount: ops.filter((o) => o.status !== 'synced').length,
    pendingPhotoCount: photos.filter((p) => p.status !== 'synced').length,
  };
});

export const triggerSyncThunk = createAsyncThunk(
  'network/triggerSync',
  async (projectId: string | undefined) => {
    const res = await flushOfflineSyncQueue(projectId);
    const [ops, photos] = await Promise.all([getSyncQueue(), getPhotoQueue()]);
    return {
      ...res,
      pendingSyncCount: ops.filter((o) => o.status !== 'synced').length,
      pendingPhotoCount: photos.filter((p) => p.status !== 'synced').length,
    };
  }
);

const networkSlice = createSlice({
  name: 'network',
  initialState,
  reducers: {
    setOnlineStatus(state, action: PayloadAction<boolean>) {
      state.isOnline = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(refreshSyncCountsThunk.fulfilled, (state, action) => {
        state.pendingSyncCount = action.payload.pendingSyncCount;
        state.pendingPhotoCount = action.payload.pendingPhotoCount;
      })
      .addCase(triggerSyncThunk.pending, (state) => {
        state.isSyncing = true;
      })
      .addCase(triggerSyncThunk.fulfilled, (state, action) => {
        state.isSyncing = false;
        state.pendingSyncCount = action.payload.pendingSyncCount;
        state.pendingPhotoCount = action.payload.pendingPhotoCount;
        state.lastSyncSummary =
          action.payload.synced > 0 || action.payload.failed > 0 || action.payload.conflicts > 0
            ? `Synced ${action.payload.synced}, failed ${action.payload.failed}, conflicts ${action.payload.conflicts}`
            : null;
      })
      .addCase(triggerSyncThunk.rejected, (state) => {
        state.isSyncing = false;
      });
  },
});

export const { setOnlineStatus } = networkSlice.actions;
export default networkSlice.reducer;
