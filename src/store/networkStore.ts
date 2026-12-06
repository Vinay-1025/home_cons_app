import NetInfo from '@react-native-community/netinfo';
import { create } from 'zustand';
import { flushOfflineSyncQueue, getPhotoQueue, getSyncQueue } from '../services/offlineSync';

interface NetworkState {
  isOnline: boolean;
  pendingSyncCount: number;
  pendingPhotoCount: number;
  isSyncing: boolean;
  lastSyncSummary: string | null;
  initListener: (getProjectId: () => string | null) => () => void;
  refreshCounts: () => Promise<void>;
  triggerSync: (projectId?: string) => Promise<void>;
}

export const useNetworkStore = create<NetworkState>((set, get) => ({
  isOnline: true,
  pendingSyncCount: 0,
  pendingPhotoCount: 0,
  isSyncing: false,
  lastSyncSummary: null,

  refreshCounts: async () => {
    const [ops, photos] = await Promise.all([getSyncQueue(), getPhotoQueue()]);
    set({
      pendingSyncCount: ops.filter((o) => o.status !== 'synced').length,
      pendingPhotoCount: photos.filter((p) => p.status !== 'synced').length,
    });
  },

  triggerSync: async (projectId?: string) => {
    if (get().isSyncing || !get().isOnline) return;
    set({ isSyncing: true });
    try {
      const res = await flushOfflineSyncQueue(projectId);
      set({
        pendingSyncCount: res.remaining,
        lastSyncSummary:
          res.synced > 0 || res.failed > 0 || res.conflicts > 0
            ? `Synced ${res.synced}, failed ${res.failed}, conflicts ${res.conflicts}`
            : null,
      });
    } finally {
      set({ isSyncing: false });
      await get().refreshCounts();
    }
  },

  initListener: (getProjectId) => {
    void get().refreshCounts();
    const unsubscribe = NetInfo.addEventListener((state) => {
      const online = Boolean(state.isConnected && state.isInternetReachable !== false);
      const wasOffline = !get().isOnline;
      set({ isOnline: online });
      if (online && (wasOffline || get().pendingSyncCount > 0)) {
        const pid = getProjectId();
        if (pid) void get().triggerSync(pid);
      }
    });
    return unsubscribe;
  },
}));
