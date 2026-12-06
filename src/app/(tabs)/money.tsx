import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Linking, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SimpleBarChart } from '../../components/Charts';
import {
  AppButton,
  AppCard,
  BodyText,
  EmptyState,
  ErrorState,
  LoadingState,
  ProgressBar,
  StatusBadge,
  SubtitleText,
  TitleText,
} from '../../components/ui';
import { mobileEnv } from '../../config/env';
import { apiClient, extractApiError, getAccessToken } from '../../services/api';
import { API_ENDPOINTS } from '../../services/endpoints';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { fetchFinanceSnapshotThunk } from '../../store/projectSlice';
import { useTheme } from '../../theme/ThemeProvider';
import { formatCurrency, formatShortDate, statusLabel } from '../../utils/format';

type MoneyTab =
  | 'overview'
  | 'transactions'
  | 'purchases'
  | 'suppliers'
  | 'labour'
  | 'advances'
  | 'outstanding'
  | 'budgets'
  | 'reports';

const MONEY_TABS: Array<{ key: MoneyTab; label: string }> = [
  { key: 'overview', label: 'Overview' },
  { key: 'transactions', label: 'Transactions' },
  { key: 'purchases', label: 'Purchases' },
  { key: 'suppliers', label: 'Suppliers' },
  { key: 'labour', label: 'Labour' },
  { key: 'advances', label: 'Advances' },
  { key: 'outstanding', label: 'Outstanding' },
  { key: 'budgets', label: 'Budgets' },
  { key: 'reports', label: 'Reports' },
];

export default function MoneyManagementScreen() {
  const { theme } = useTheme();
  const dispatch = useAppDispatch();
  const activeProjectId = useAppSelector((s) => s.auth.activeProjectId);
  const revision = useAppSelector((s) => s.projectData.revision);

  const [tab, setTab] = useState<MoneyTab>('overview');
  const [txTypeFilter, setTxTypeFilter] = useState<string>('all');
  const [txStatusFilter, setTxStatusFilter] = useState<string>('all');
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  const overviewQuery = useQuery({
    queryKey: ['finance-overview', activeProjectId, revision],
    enabled: Boolean(activeProjectId),
    queryFn: async () => {
      const res = await apiClient.get(API_ENDPOINTS.projects.financeOverview(activeProjectId!));
      return res.data.data;
    },
  });

  const transactionsQuery = useQuery({
    queryKey: ['transactions', activeProjectId, txTypeFilter, txStatusFilter, revision],
    enabled: Boolean(activeProjectId) && tab === 'transactions',
    queryFn: async () => {
      const res = await apiClient.get(
        `${API_ENDPOINTS.projects.transactions(activeProjectId!)}?transactionType=${txTypeFilter}&paymentStatus=${txStatusFilter}`
      );
      return res.data.data.items;
    },
  });

  const purchasesQuery = useQuery({
    queryKey: ['purchases', activeProjectId, revision],
    enabled: Boolean(activeProjectId) && (tab === 'purchases' || tab === 'outstanding'),
    queryFn: async () => {
      const res = await apiClient.get(API_ENDPOINTS.projects.purchases(activeProjectId!));
      return res.data.data.items;
    },
  });

  const suppliersQuery = useQuery({
    queryKey: ['suppliers', activeProjectId, revision],
    enabled: Boolean(activeProjectId) && tab === 'suppliers',
    queryFn: async () => {
      const res = await apiClient.get(API_ENDPOINTS.projects.suppliers(activeProjectId!));
      return res.data.data;
    },
  });

  const paymentsQuery = useQuery({
    queryKey: ['payments', activeProjectId, tab, revision],
    enabled: Boolean(activeProjectId) && (tab === 'labour' || tab === 'advances'),
    queryFn: async () => {
      const query =
        tab === 'advances'
          ? '?isAdvance=true'
          : tab === 'labour'
          ? '?paidToType=worker'
          : '';
      const res = await apiClient.get(`${API_ENDPOINTS.projects.payments(activeProjectId!)}${query}`);
      return res.data.data;
    },
  });

  const budgetsQuery = useQuery({
    queryKey: ['budgets', activeProjectId, revision],
    enabled: Boolean(activeProjectId) && tab === 'budgets',
    queryFn: async () => {
      const res = await apiClient.get(API_ENDPOINTS.projects.budgets(activeProjectId!));
      return res.data.data;
    },
  });

  const currency = overviewQuery.data?.currency || 'INR';

  const handleExport = async (reportType: string, format: 'csv' | 'xlsx' | 'pdf') => {
    if (!activeProjectId) return;
    setExportStatus(`Preparing ${format.toUpperCase()}...`);
    try {
      const token = await getAccessToken();
      const url = `${mobileEnv.apiBaseUrl}${API_ENDPOINTS.projects.report(
        activeProjectId,
        reportType
      )}?format=${format}`;
      const res = await apiClient.get(
        `${API_ENDPOINTS.projects.report(activeProjectId, reportType)}?format=json`
      );
      setExportStatus(
        `${res.data.data.title} ready (${res.data.data.rows.length} rows). Opening ${format.toUpperCase()} export.`
      );
      if (token) {
        await Linking.openURL(url).catch(() => {});
      }
    } catch (err) {
      setExportStatus(extractApiError(err));
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <View style={styles.header}>
        <View>
          <TitleText variant="pageTitle">Money Management</TitleText>
          <SubtitleText small>Ledger, liabilities, cash flow & supplier dues</SubtitleText>
        </View>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          <AppButton
            title="+ Purchase"
            variant="secondary"
            onPress={() => router.push('/modals/add-purchase' as never)}
            style={{ minHeight: 38, paddingHorizontal: 10 }}
          />
          <AppButton
            title="+ Pay"
            onPress={() => router.push('/modals/add-expense' as never)}
            style={{ minHeight: 38, paddingHorizontal: 10 }}
          />
        </View>
      </View>

      {/* Sub-navigation */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabStrip}
      >
        {MONEY_TABS.map((t) => {
          const active = tab === t.key;
          return (
            <Pressable
              key={t.key}
              onPress={() => setTab(t.key)}
              style={[
                styles.tabPill,
                {
                  backgroundColor: active ? theme.colors.primary : theme.colors.secondaryBackground,
                  borderColor: active ? theme.colors.primary : theme.colors.border,
                },
              ]}
            >
              <SubtitleText
                small
                style={{ color: active ? theme.colors.onPrimary : theme.colors.textSecondary }}
              >
                {t.label}
              </SubtitleText>
            </Pressable>
          );
        })}
      </ScrollView>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={overviewQuery.isRefetching}
            onRefresh={() => void overviewQuery.refetch()}
            tintColor={theme.colors.primary}
          />
        }
      >
        {!activeProjectId ? (
          <EmptyState
            title="No active project"
            description="Create a project from Home to track finances."
          />
        ) : overviewQuery.isLoading ? (
          <LoadingState label="Calculating financial ledger..." />
        ) : overviewQuery.isError ? (
          <ErrorState
            message={extractApiError(overviewQuery.error)}
            onRetry={() => void overviewQuery.refetch()}
          />
        ) : tab === 'overview' && overviewQuery.data ? (
          <View style={{ gap: 12 }}>
            <View style={styles.kpiGrid}>
              <AppCard style={styles.kpiCard}>
                <SubtitleText small>Expenses Incurred</SubtitleText>
                <TitleText variant="metricValue" style={{ color: theme.colors.primary }}>
                  {formatCurrency(overviewQuery.data.totalExpensesIncurred, currency)}
                </TitleText>
                <BodyText variant="caption" muted>
                  Total liability booked
                </BodyText>
              </AppCard>
              <AppCard style={styles.kpiCard}>
                <SubtitleText small>Money Paid (Cash)</SubtitleText>
                <TitleText variant="metricValue" style={{ color: theme.colors.success }}>
                  {formatCurrency(overviewQuery.data.totalMoneyPaid, currency)}
                </TitleText>
                <BodyText variant="caption" muted>
                  Actual cash outflow
                </BodyText>
              </AppCard>
              <AppCard style={styles.kpiCard}>
                <SubtitleText small>Pending Payments</SubtitleText>
                <TitleText variant="metricValue" style={{ color: theme.colors.error }}>
                  {formatCurrency(overviewQuery.data.pendingPayments, currency)}
                </TitleText>
                <BodyText variant="caption" muted>
                  Suppliers + Labour + Bills
                </BodyText>
              </AppCard>
              <AppCard style={styles.kpiCard}>
                <SubtitleText small>Remaining Budget</SubtitleText>
                <TitleText variant="metricValue">
                  {formatCurrency(overviewQuery.data.remainingBudget, currency)}
                </TitleText>
                <BodyText variant="caption" muted>
                  Of {formatCurrency(overviewQuery.data.totalBudget, currency)}
                </BodyText>
              </AppCard>
            </View>

            <AppCard>
              <TitleText variant="cardTitle" style={{ marginBottom: 8 }}>
                Cost Breakdown
              </TitleText>
              <View style={{ gap: 8 }}>
                <View style={styles.rowBetween}>
                  <BodyText>Materials</BodyText>
                  <BodyText variant="numericBody">
                    {formatCurrency(overviewQuery.data.totalMaterialCost, currency)}
                  </BodyText>
                </View>
                <View style={styles.rowBetween}>
                  <BodyText>Labour Wages</BodyText>
                  <BodyText variant="numericBody">
                    {formatCurrency(overviewQuery.data.totalLabourCost, currency)}
                  </BodyText>
                </View>
                <View style={styles.rowBetween}>
                  <BodyText>Contractor Costs</BodyText>
                  <BodyText variant="numericBody">
                    {formatCurrency(overviewQuery.data.contractorCost, currency)}
                  </BodyText>
                </View>
                <View style={styles.rowBetween}>
                  <BodyText>Other Expenses</BodyText>
                  <BodyText variant="numericBody">
                    {formatCurrency(overviewQuery.data.otherExpenses, currency)}
                  </BodyText>
                </View>
                <View style={styles.rowBetween}>
                  <BodyText>Advances Issued</BodyText>
                  <BodyText variant="numericBody">
                    {formatCurrency(overviewQuery.data.totalAdvances, currency)}
                  </BodyText>
                </View>
              </View>
              <View style={{ marginTop: 12 }}>
                <BodyText variant="caption" muted style={{ marginBottom: 4 }}>
                  Budget utilization ({overviewQuery.data.budgetUtilizationPercent}%)
                </BodyText>
                <ProgressBar progress={overviewQuery.data.budgetUtilizationPercent} />
              </View>
            </AppCard>

            <AppCard>
              <TitleText variant="cardTitle" style={{ marginBottom: 10 }}>
                Monthly Expenses vs Cash Paid
              </TitleText>
              <SimpleBarChart
                data={overviewQuery.data.monthlyExpenditure.map(
                  (m: { month: string; expenses: number; payments: number }) => ({
                    label: m.month,
                    value: m.expenses,
                    secondaryValue: m.payments,
                  })
                )}
                primaryLabel="Expenses Incurred"
                secondaryLabel="Payments Made"
              />
            </AppCard>
          </View>
        ) : tab === 'transactions' ? (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {['all', 'expense', 'payment', 'advance', 'refund', 'credit', 'adjustment'].map(
                  (t) => (
                    <Pressable
                      key={t}
                      onPress={() => setTxTypeFilter(t)}
                      style={[
                        styles.filterChip,
                        {
                          backgroundColor:
                            txTypeFilter === t
                              ? theme.colors.primary
                              : theme.colors.secondaryBackground,
                        },
                      ]}
                    >
                      <BodyText
                        variant="caption"
                        style={{
                          color:
                            txTypeFilter === t
                              ? theme.colors.onPrimary
                              : theme.colors.textSecondary,
                        }}
                      >
                        {statusLabel(t)}
                      </BodyText>
                    </Pressable>
                  )
                )}
              </View>
            </ScrollView>

            {transactionsQuery.isLoading ? (
              <LoadingState />
            ) : (transactionsQuery.data?.length ?? 0) === 0 ? (
              <EmptyState
                title="No ledger transactions"
                description="Purchases, expenses, and payments appear here with full audit separation."
              />
            ) : (
              <View style={{ gap: 8 }}>
                {transactionsQuery.data.map(
                  (tx: {
                    _id: string;
                    transactionDate: string;
                    transactionType: string;
                    category: string;
                    amount: number;
                    paymentMethod: string;
                    partyName?: string;
                    paymentStatus: string;
                    notes?: string;
                  }) => (
                    <AppCard key={tx._id} style={{ padding: 12 }}>
                      <View style={styles.rowBetween}>
                        <StatusBadge
                          label={statusLabel(tx.transactionType)}
                          tone={
                            tx.transactionType === 'payment'
                              ? 'success'
                              : tx.transactionType === 'expense'
                              ? 'warning'
                              : 'info'
                          }
                        />
                        <BodyText variant="numericBody">
                          {formatCurrency(tx.amount, currency)}
                        </BodyText>
                      </View>
                      <BodyText variant="bodyStrong" style={{ marginTop: 6 }}>
                        {tx.partyName || statusLabel(tx.category)}
                      </BodyText>
                      <BodyText variant="caption" muted>
                        {formatShortDate(tx.transactionDate)} • {statusLabel(tx.paymentMethod)} •{' '}
                        {statusLabel(tx.paymentStatus)}
                      </BodyText>
                      {tx.notes ? (
                        <BodyText variant="caption" muted numberOfLines={2} style={{ marginTop: 2 }}>
                          {tx.notes}
                        </BodyText>
                      ) : null}
                    </AppCard>
                  )
                )}
              </View>
            )}
          </>
        ) : tab === 'purchases' || tab === 'outstanding' ? (
          purchasesQuery.isLoading ? (
            <LoadingState />
          ) : (
            <View style={{ gap: 10 }}>
              {(purchasesQuery.data ?? [])
                .filter((p: { pendingAmount: number }) =>
                  tab === 'outstanding' ? p.pendingAmount > 0 : true
                )
                .map(
                  (p: {
                    _id: string;
                    purchaseDate: string;
                    invoiceNumber?: string;
                    supplierName?: string;
                    totalAmount: number;
                    amountPaid: number;
                    pendingAmount: number;
                    paymentStatus: string;
                    items: Array<{ materialName: string; quantity: number; unit: string }>;
                  }) => (
                    <AppCard key={p._id}>
                      <View style={styles.rowBetween}>
                        <TitleText variant="cardTitle" style={{ flex: 1 }}>
                          {p.items.map((i) => `${i.materialName} (${i.quantity} ${i.unit})`).join(', ')}
                        </TitleText>
                        <StatusBadge
                          label={statusLabel(p.paymentStatus)}
                          tone={
                            p.paymentStatus === 'paid'
                              ? 'success'
                              : p.paymentStatus === 'partially_paid'
                              ? 'warning'
                              : 'error'
                          }
                        />
                      </View>
                      <BodyText variant="caption" muted style={{ marginTop: 4 }}>
                        {p.supplierName || 'Supplier'} • {formatShortDate(p.purchaseDate)}
                        {p.invoiceNumber ? ` • #${p.invoiceNumber}` : ''}
                      </BodyText>
                      <View style={[styles.rowBetween, { marginTop: 10 }]}>
                        <BodyText variant="caption">
                          Total: {formatCurrency(p.totalAmount, currency)}
                        </BodyText>
                        <BodyText variant="caption" style={{ color: theme.colors.success }}>
                          Paid: {formatCurrency(p.amountPaid, currency)}
                        </BodyText>
                        <BodyText
                          variant="caption"
                          style={{
                            color: p.pendingAmount > 0 ? theme.colors.error : theme.colors.textSecondary,
                          }}
                        >
                          Due: {formatCurrency(p.pendingAmount, currency)}
                        </BodyText>
                      </View>
                      {p.pendingAmount > 0 ? (
                        <AppButton
                          title="Record Payment Against Purchase"
                          variant="outline"
                          onPress={() =>
                            router.push(`/modals/add-expense?purchaseId=${p._id}` as never)
                          }
                          style={{ marginTop: 10, minHeight: 40 }}
                        />
                      ) : null}
                    </AppCard>
                  )
                )}
            </View>
          )
        ) : tab === 'suppliers' ? (
          suppliersQuery.isLoading ? (
            <LoadingState />
          ) : (suppliersQuery.data?.length ?? 0) === 0 ? (
            <EmptyState
              title="No suppliers yet"
              description="Add suppliers when recording purchases to track outstanding balances."
            />
          ) : (
            <View style={{ gap: 10 }}>
              {suppliersQuery.data.map(
                (sup: {
                  _id: string;
                  name: string;
                  phone?: string;
                  purchaseCount: number;
                  totalPurchased: number;
                  totalPaid: number;
                  outstandingBalance: number;
                }) => (
                  <AppCard key={sup._id}>
                    <View style={styles.rowBetween}>
                      <TitleText variant="cardTitle">{sup.name}</TitleText>
                      <BodyText variant="caption" muted>
                        {sup.purchaseCount} orders
                      </BodyText>
                    </View>
                    {sup.phone ? (
                      <BodyText variant="caption" muted>
                        {sup.phone}
                      </BodyText>
                    ) : null}
                    <View style={[styles.rowBetween, { marginTop: 8 }]}>
                      <BodyText variant="caption">
                        Billed: {formatCurrency(sup.totalPurchased, currency)}
                      </BodyText>
                      <BodyText variant="caption" style={{ color: theme.colors.success }}>
                        Paid: {formatCurrency(sup.totalPaid, currency)}
                      </BodyText>
                      <BodyText
                        variant="caption"
                        style={{
                          color:
                            sup.outstandingBalance > 0
                              ? theme.colors.error
                              : theme.colors.textSecondary,
                        }}
                      >
                        Due: {formatCurrency(sup.outstandingBalance, currency)}
                      </BodyText>
                    </View>
                  </AppCard>
                )
              )}
            </View>
          )
        ) : tab === 'labour' || tab === 'advances' ? (
          paymentsQuery.isLoading ? (
            <LoadingState />
          ) : (paymentsQuery.data?.length ?? 0) === 0 ? (
            <EmptyState
              title={tab === 'advances' ? 'No advances recorded' : 'No labour payments yet'}
              description="Record wage payments or advances using + Pay."
            />
          ) : (
            <View style={{ gap: 8 }}>
              {paymentsQuery.data.map(
                (p: {
                  _id: string;
                  paymentDate: string;
                  amount: number;
                  paymentMethod: string;
                  partyName?: string;
                  notes?: string;
                }) => (
                  <AppCard key={p._id} style={{ padding: 12 }}>
                    <View style={styles.rowBetween}>
                      <BodyText variant="bodyStrong">{p.partyName || 'Payment'}</BodyText>
                      <BodyText variant="numericBody" style={{ color: theme.colors.success }}>
                        {formatCurrency(p.amount, currency)}
                      </BodyText>
                    </View>
                    <BodyText variant="caption" muted>
                      {formatShortDate(p.paymentDate)} • {statusLabel(p.paymentMethod)}
                    </BodyText>
                  </AppCard>
                )
              )}
            </View>
          )
        ) : tab === 'budgets' ? (
          budgetsQuery.isLoading ? (
            <LoadingState />
          ) : (
            <View style={{ gap: 10 }}>
              <AppButton
                title="+ Add Budget Allocation"
                onPress={() => router.push('/modals/add-budget' as never)}
              />
              <AppCard>
                <TitleText variant="cardTitle" style={{ marginBottom: 6 }}>
                  Project Budget Allocation
                </TitleText>
                <BodyText>
                  Total Project Budget: {formatCurrency(overviewQuery.data?.totalBudget ?? 0, currency)}
                </BodyText>
                <BodyText muted style={{ marginTop: 4 }}>
                  Utilized: {overviewQuery.data?.budgetUtilizationPercent ?? 0}%
                </BodyText>
                {(budgetsQuery.data ?? []).map(
                  (b: { _id: string; category?: string; allocatedAmount: number; sectionId?: { name: string } }) => (
                    <View key={b._id} style={[styles.rowBetween, { marginTop: 10 }]}>
                      <BodyText>{b.sectionId?.name || b.category || 'Allocation'}</BodyText>
                      <BodyText variant="numericBody">{formatCurrency(b.allocatedAmount, currency)}</BodyText>
                    </View>
                  )
                )}
              </AppCard>
            </View>
          )
        ) : (
          <View style={{ gap: 10 }}>
            {exportStatus ? (
              <AppCard style={{ backgroundColor: theme.colors.infoSoft }}>
                <BodyText>{exportStatus}</BodyText>
              </AppCard>
            ) : null}
            {[
              { key: 'expense', title: 'Expense Report' },
              { key: 'cash_flow', title: 'Cash Flow Report' },
              { key: 'outstanding_payment', title: 'Outstanding Payments Report' },
              { key: 'material_purchase', title: 'Material Purchase Report' },
              { key: 'supplier', title: 'Supplier Balance Report' },
              { key: 'budget_variance', title: 'Budget Variance Report' },
            ].map((rep) => (
              <AppCard key={rep.key}>
                <TitleText variant="cardTitle" style={{ marginBottom: 8 }}>
                  {rep.title}
                </TitleText>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {(['csv', 'xlsx', 'pdf'] as const).map((fmt) => (
                    <AppButton
                      key={fmt}
                      title={fmt.toUpperCase()}
                      variant="outline"
                      onPress={() => void handleExport(rep.key, fmt)}
                      style={{ flex: 1, minHeight: 38 }}
                    />
                  ))}
                </View>
              </AppCard>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  tabStrip: {
    paddingHorizontal: 16,
    gap: 8,
    paddingBottom: 10,
  },
  tabPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  scroll: {
    padding: 16,
    paddingBottom: 40,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  kpiCard: {
    width: '48.4%',
    padding: 14,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
});
