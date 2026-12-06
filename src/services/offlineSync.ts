import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiClient } from './api';
import { API_ENDPOINTS } from './endpoints';

export type OfflineEntityType =
  | 'section'
  | 'daily_work'
  | 'stoppage'
  | 'attendance'
  | 'purchase'
  | 'expense'
  | 'payment';

export type SyncItemStatus = 'pending' | 'synced' | 'failed' | 'conflict';

export interface OfflineQueueItem {
  opId: string;
  projectId: string;
  entityType: OfflineEntityType;
  payload: Record<string, unknown>;
  status: SyncItemStatus;
  retryCount: number;
  lastError?: string;
  createdAt: string;
  updatedAt: string;
}

export interface OfflinePhotoQueueItem {
  id: string;
  projectId: string;
  sectionId?: string;
  entityType: string;
  entityId?: string;
  localUri: string;
  fileName: string;
  mimeType: string;
  caption?: string;
  photoStage: string;
  status: SyncItemStatus;
  retryCount: number;
  lastError?: string;
  createdAt: string;
}

const QUEUE_KEY = 'buildledger:offline_sync_queue';
const PHOTO_QUEUE_KEY = 'buildledger:offline_photo_queue';

export function generateClientId(prefix = 'op'): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`;
}

export async function getSyncQueue(): Promise<OfflineQueueItem[]> {
  try {
    const raw = await AsyncStorage.getItem(QUEUE_KEY);
    return raw ? (JSON.parse(raw) as OfflineQueueItem[]) : [];
  } catch {
    return [];
  }
}

async function saveSyncQueue(items: OfflineQueueItem[]): Promise<void> {
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(items));
}

export async function enqueueOfflineOperation(
  projectId: string,
  entityType: OfflineEntityType,
  payload: Record<string, unknown>
): Promise<OfflineQueueItem> {
  const opId = (payload.clientGeneratedId as string) || generateClientId(entityType);
  const now = new Date().toISOString();
  const item: OfflineQueueItem = {
    opId,
    projectId,
    entityType,
    payload: { ...payload, clientGeneratedId: opId },
    status: 'pending',
    retryCount: 0,
    createdAt: now,
    updatedAt: now,
  };
  const queue = await getSyncQueue();
  queue.push(item);
  await saveSyncQueue(queue);
  return item;
}

export async function getPhotoQueue(): Promise<OfflinePhotoQueueItem[]> {
  try {
    const raw = await AsyncStorage.getItem(PHOTO_QUEUE_KEY);
    return raw ? (JSON.parse(raw) as OfflinePhotoQueueItem[]) : [];
  } catch {
    return [];
  }
}

export async function enqueueOfflinePhoto(
  input: Omit<OfflinePhotoQueueItem, 'id' | 'status' | 'retryCount' | 'createdAt'>
): Promise<OfflinePhotoQueueItem> {
  const item: OfflinePhotoQueueItem = {
    ...input,
    id: generateClientId('photo'),
    status: 'pending',
    retryCount: 0,
    createdAt: new Date().toISOString(),
  };
  const queue = await getPhotoQueue();
  queue.push(item);
  await AsyncStorage.setItem(PHOTO_QUEUE_KEY, JSON.stringify(queue));
  return item;
}

export async function flushOfflineSyncQueue(projectId?: string): Promise<{
  synced: number;
  failed: number;
  conflicts: number;
  remaining: number;
}> {
  const queue = await getSyncQueue();
  const targets = queue.filter(
    (q) => (q.status === 'pending' || q.status === 'failed') && (!projectId || q.projectId === projectId)
  );

  if (targets.length === 0) {
    const pendingCount = queue.filter((q) => q.status === 'pending' || q.status === 'failed').length;
    return { synced: 0, failed: 0, conflicts: 0, remaining: pendingCount };
  }

  // Group by projectId
  const byProject = new Map<string, OfflineQueueItem[]>();
  for (const item of targets) {
    const arr = byProject.get(item.projectId) ?? [];
    arr.push(item);
    byProject.set(item.projectId, arr);
  }

  let synced = 0;
  let failed = 0;
  let conflicts = 0;

  for (const [projId, items] of byProject.entries()) {
    try {
      const response = await apiClient.post(API_ENDPOINTS.projects.syncBatch(projId), {
        operations: items.map((i) => ({
          opId: i.opId,
          entityType: i.entityType,
          payload: i.payload,
        })),
      });

      const results = response.data.data.results as Array<{
        opId: string;
        status: 'synced' | 'conflict' | 'failed';
        error?: string;
      }>;
      const resultMap = new Map(results.map((r) => [r.opId, r]));

      for (const item of queue) {
        const res = resultMap.get(item.opId);
        if (!res) continue;
        item.status = res.status;
        item.updatedAt = new Date().toISOString();
        if (res.status === 'synced') {
          synced += 1;
          item.lastError = undefined;
        } else if (res.status === 'conflict') {
          conflicts += 1;
          item.lastError = res.error || 'Version conflict detected';
        } else {
          failed += 1;
          item.retryCount += 1;
          item.lastError = res.error || 'Sync failed';
        }
      }
    } catch (err) {
      for (const item of items) {
        item.status = 'failed';
        item.retryCount += 1;
        item.lastError = err instanceof Error ? err.message : 'Network error';
        item.updatedAt = new Date().toISOString();
        failed += 1;
      }
    }
  }

  await saveSyncQueue(queue);
  const remaining = queue.filter((q) => q.status !== 'synced').length;
  return { synced, failed, conflicts, remaining };
}

export async function resolveOfflineItemDiscard(opId: string): Promise<void> {
  const queue = await getSyncQueue();
  const next = queue.filter((q) => q.opId !== opId);
  await saveSyncQueue(next);
}

export async function clearSyncedOperations(): Promise<void> {
  const queue = await getSyncQueue();
  const next = queue.filter((q) => q.status !== 'synced');
  await saveSyncQueue(next);
}
