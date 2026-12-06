import { QueryClient } from '@tanstack/react-query';
import { store } from './index';
import { refreshAllProjectDataThunk } from './projectSlice';

let sharedQueryClient: QueryClient | null = null;

export function registerQueryClient(qc: QueryClient) {
  sharedQueryClient = qc;
}

/**
 * Immediately reconciles Redux Toolkit store and invalidates React Query views
 * after any create/update/delete/complete/payment mutation.
 */
export async function syncAllProjectViews(projectId: string | null) {
  if (projectId) {
    void store.dispatch(refreshAllProjectDataThunk(projectId));
  }
  if (sharedQueryClient) {
    await sharedQueryClient.invalidateQueries();
  }
}
