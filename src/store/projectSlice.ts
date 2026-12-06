import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import { apiClient } from '../services/api';
import { API_ENDPOINTS } from '../services/endpoints';

export interface ProjectSummary {
  _id: string;
  name: string;
  location?: string;
  status: string;
  currency: string;
  totalBudget: number;
  areaSqFt?: number;
}

export interface SectionRecord {
  _id: string;
  name: string;
  description?: string;
  parentSectionId?: string | null;
  color?: string;
  order: number;
  status: string;
  progress: number;
  estimatedBudget: number;
  spentAmount?: number;
  startDate?: string;
  expectedCompletionDate?: string;
  isArchived: boolean;
}

export interface ProjectDataState {
  projects: ProjectSummary[];
  sections: SectionRecord[];
  dashboard: Record<string, any> | null;
  financeOverview: Record<string, any> | null;
  purchases: any[];
  expenses: any[];
  payments: any[];
  transactions: any[];
  suppliers: any[];
  budgets: any[];
  workers: any[];
  materialsData: { materials: any[]; priceComparison: any[] } | null;
  documents: any[];
  notifications: any[];
  timelineEvents: any[];
  analytics: Record<string, any> | null;
  loadingProjects: boolean;
  loadingDashboard: boolean;
  lastError: string | null;
  revision: number; // incremented on every mutation for immediate UI consistency
}

const initialState: ProjectDataState = {
  projects: [],
  sections: [],
  dashboard: null,
  financeOverview: null,
  purchases: [],
  expenses: [],
  payments: [],
  transactions: [],
  suppliers: [],
  budgets: [],
  workers: [],
  materialsData: null,
  documents: [],
  notifications: [],
  timelineEvents: [],
  analytics: null,
  loadingProjects: false,
  loadingDashboard: false,
  lastError: null,
  revision: 0,
};

export const fetchProjectsThunk = createAsyncThunk('projectData/fetchProjects', async () => {
  const res = await apiClient.get(API_ENDPOINTS.projects.list);
  return res.data.data as ProjectSummary[];
});

export const fetchDashboardThunk = createAsyncThunk(
  'projectData/fetchDashboard',
  async (projectId: string) => {
    const res = await apiClient.get(API_ENDPOINTS.projects.dashboard(projectId));
    return res.data.data;
  }
);

export const fetchSectionsThunk = createAsyncThunk(
  'projectData/fetchSections',
  async ({ projectId, includeArchived = false }: { projectId: string; includeArchived?: boolean }) => {
    const res = await apiClient.get(
      `${API_ENDPOINTS.projects.sections(projectId)}?includeArchived=${includeArchived}`
    );
    return res.data.data as SectionRecord[];
  }
);

export const fetchFinanceSnapshotThunk = createAsyncThunk(
  'projectData/fetchFinanceSnapshot',
  async (projectId: string) => {
    const [overview, purchases, expenses, payments, transactions, suppliers, budgets] =
      await Promise.all([
        apiClient.get(API_ENDPOINTS.projects.financeOverview(projectId)),
        apiClient.get(API_ENDPOINTS.projects.purchases(projectId)),
        apiClient.get(API_ENDPOINTS.projects.expenses(projectId)),
        apiClient.get(API_ENDPOINTS.projects.payments(projectId)),
        apiClient.get(API_ENDPOINTS.projects.transactions(projectId)),
        apiClient.get(API_ENDPOINTS.projects.suppliers(projectId)),
        apiClient.get(API_ENDPOINTS.projects.budgets(projectId)),
      ]);
    return {
      financeOverview: overview.data.data,
      purchases: purchases.data.data.items,
      expenses: expenses.data.data.items,
      payments: payments.data.data,
      transactions: transactions.data.data.items,
      suppliers: suppliers.data.data,
      budgets: budgets.data.data,
    };
  }
);

export const fetchProjectAuxiliaryThunk = createAsyncThunk(
  'projectData/fetchAuxiliary',
  async (projectId: string) => {
    const [workers, materials, documents, notifications] = await Promise.all([
      apiClient.get(API_ENDPOINTS.projects.workers(projectId)),
      apiClient.get(API_ENDPOINTS.projects.materials(projectId)),
      apiClient.get(API_ENDPOINTS.projects.documents(projectId)),
      apiClient.get(API_ENDPOINTS.projects.notifications(projectId)),
    ]);
    return {
      workers: workers.data.data,
      materialsData: materials.data.data,
      documents: documents.data.data,
      notifications: notifications.data.data,
    };
  }
);

/**
 * Refreshes all core project slices immediately after any mutation so every tab updates at once.
 */
export const refreshAllProjectDataThunk = createAsyncThunk(
  'projectData/refreshAll',
  async (projectId: string, { dispatch }) => {
    await Promise.all([
      dispatch(fetchDashboardThunk(projectId)),
      dispatch(fetchSectionsThunk({ projectId })),
      dispatch(fetchFinanceSnapshotThunk(projectId)),
      dispatch(fetchProjectAuxiliaryThunk(projectId)),
    ]);
  }
);

const projectDataSlice = createSlice({
  name: 'projectData',
  initialState,
  reducers: {
    addProjectOptimistic(state, action: PayloadAction<ProjectSummary>) {
      state.projects = [action.payload, ...state.projects.filter((p) => p._id !== action.payload._id)];
      state.revision += 1;
    },
    addSectionOptimistic(state, action: PayloadAction<SectionRecord>) {
      state.sections = [...state.sections, action.payload];
      if (state.dashboard?.sections) {
        state.dashboard.sections = [...state.dashboard.sections, { ...action.payload, spentAmount: 0 }];
      }
      state.revision += 1;
    },
    addWorkLogOptimistic(state, action: PayloadAction<any>) {
      if (state.dashboard?.recentActivities) {
        state.dashboard.recentActivities = [action.payload, ...state.dashboard.recentActivities];
      }
      if (state.dashboard?.todaysWork) {
        state.dashboard.todaysWork = [action.payload, ...state.dashboard.todaysWork];
      }
      state.revision += 1;
    },
    addPurchaseOptimistic(state, action: PayloadAction<any>) {
      state.purchases = [action.payload, ...state.purchases];
      if (state.dashboard?.latestPurchases) {
        state.dashboard.latestPurchases = [action.payload, ...state.dashboard.latestPurchases];
      }
      state.revision += 1;
    },
    addExpenseOptimistic(state, action: PayloadAction<any>) {
      state.expenses = [action.payload, ...state.expenses];
      state.revision += 1;
    },
    addPaymentOptimistic(state, action: PayloadAction<any>) {
      state.payments = [action.payload, ...state.payments];
      if (state.dashboard?.recentPayments) {
        state.dashboard.recentPayments = [action.payload, ...state.dashboard.recentPayments];
      }
      state.revision += 1;
    },
    addWorkerOptimistic(state, action: PayloadAction<any>) {
      state.workers = [...state.workers, action.payload];
      state.revision += 1;
    },
    addBudgetOptimistic(state, action: PayloadAction<any>) {
      state.budgets = [...state.budgets, action.payload];
      state.revision += 1;
    },
    addStoppageOptimistic(state, action: PayloadAction<any>) {
      if (state.dashboard?.stoppageAlerts) {
        state.dashboard.stoppageAlerts = [action.payload, ...state.dashboard.stoppageAlerts];
      }
      state.revision += 1;
    },
    bumpRevision(state) {
      state.revision += 1;
    },
    clearProjectData() {
      return initialState;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchProjectsThunk.pending, (state) => {
        state.loadingProjects = true;
      })
      .addCase(fetchProjectsThunk.fulfilled, (state, action) => {
        state.loadingProjects = false;
        state.projects = action.payload;
      })
      .addCase(fetchProjectsThunk.rejected, (state, action) => {
        state.loadingProjects = false;
        state.lastError = action.error.message ?? 'Failed to load projects';
      })
      .addCase(fetchDashboardThunk.pending, (state) => {
        state.loadingDashboard = true;
      })
      .addCase(fetchDashboardThunk.fulfilled, (state, action) => {
        state.loadingDashboard = false;
        state.dashboard = action.payload;
        if (action.payload?.financials) {
          state.financeOverview = action.payload.financials;
        }
        if (action.payload?.sections) {
          state.sections = action.payload.sections;
        }
      })
      .addCase(fetchDashboardThunk.rejected, (state, action) => {
        state.loadingDashboard = false;
        state.lastError = action.error.message ?? 'Failed to load dashboard';
      })
      .addCase(fetchSectionsThunk.fulfilled, (state, action) => {
        state.sections = action.payload;
      })
      .addCase(fetchFinanceSnapshotThunk.fulfilled, (state, action) => {
        state.financeOverview = action.payload.financeOverview;
        state.purchases = action.payload.purchases;
        state.expenses = action.payload.expenses;
        state.payments = action.payload.payments;
        state.transactions = action.payload.transactions;
        state.suppliers = action.payload.suppliers;
        state.budgets = action.payload.budgets;
      })
      .addCase(fetchProjectAuxiliaryThunk.fulfilled, (state, action) => {
        state.workers = action.payload.workers;
        state.materialsData = action.payload.materialsData;
        state.documents = action.payload.documents;
        state.notifications = action.payload.notifications;
      });
  },
});

export const {
  addProjectOptimistic,
  addSectionOptimistic,
  addWorkLogOptimistic,
  addPurchaseOptimistic,
  addExpenseOptimistic,
  addPaymentOptimistic,
  addWorkerOptimistic,
  addBudgetOptimistic,
  addStoppageOptimistic,
  bumpRevision,
  clearProjectData,
} = projectDataSlice.actions;

export default projectDataSlice.reducer;
