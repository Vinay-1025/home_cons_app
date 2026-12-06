import { router } from 'expo-router';
import {
  Bell,
  CloudOff,
  Moon,
  Plus,
  RefreshCw,
  Search,
  Sun,
} from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SimpleBarChart } from '../../components/Charts';
import { QuickActionsSheet } from '../../components/QuickActionsSheet';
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
import { selectActiveProjectThunk } from '../../store/authSlice';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { triggerSyncThunk } from '../../store/networkSlice';
import {
  fetchDashboardThunk,
  fetchProjectsThunk,
  refreshAllProjectDataThunk,
} from '../../store/projectSlice';
import { useTheme } from '../../theme/ThemeProvider';
import { formatCurrency, formatShortDate, statusLabel } from '../../utils/format';

export default function HomeDashboardScreen() {
  const { theme, mode, toggleTheme } = useTheme();
  const dispatch = useAppDispatch();
  const activeProjectId = useAppSelector((s) => s.auth.activeProjectId);
  const isAuthenticated = useAppSelector((s) => s.auth.isAuthenticated);
  const { isOnline, pendingSyncCount, isSyncing } = useAppSelector((s) => s.network);
  const { projects, dashboard, notifications, loadingProjects, loadingDashboard, lastError } =
    useAppSelector((s) => s.projectData);
  const [quickActionsVisible, setQuickActionsVisible] = useState(false);

  useEffect(() => {
    if (isAuthenticated) {
      void dispatch(fetchProjectsThunk());
    }
  }, [dispatch, isAuthenticated]);

  useEffect(() => {
    if (!activeProjectId && projects.length > 0) {
      void dispatch(selectActiveProjectThunk(projects[0]._id));
    }
  }, [activeProjectId, projects, dispatch]);

  useEffect(() => {
    if (isAuthenticated && activeProjectId) {
      void dispatch(refreshAllProjectDataThunk(activeProjectId));
    }
  }, [activeProjectId, isAuthenticated, dispatch]);

  const unreadCount = notifications.filter((n: { isRead: boolean }) => !n.isRead).length;
  const dash = dashboard;
  const currency = dash?.project?.currency || 'INR';

  const handleRefresh = () => {
    void dispatch(fetchProjectsThunk());
    if (activeProjectId) void dispatch(refreshAllProjectDataThunk(activeProjectId));
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={loadingDashboard}
            onRefresh={handleRefresh}
            tintColor={theme.colors.primary}
          />
        }
      >
        {/* Header */}
        <View style={styles.headerRow}>
          <Pressable
            style={{ flex: 1 }}
            onPress={() => router.push('/modals/create-project' as never)}
          >
            <TitleText variant="pageTitle" numberOfLines={1}>
              {dash?.project?.name || 'BuildLedger'}
            </TitleText>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 }}>
              {dash?.project?.location ? (
                <SubtitleText small numberOfLines={1}>
                  {dash.project.location}
                </SubtitleText>
              ) : null}
              {dash?.project?.status ? (
                <StatusBadge label={statusLabel(dash.project.status)} tone="info" />
              ) : null}
            </View>
          </Pressable>

          <View style={styles.headerIcons}>
            <Pressable
              onPress={() => router.push('/modals/search' as never)}
              style={[styles.iconBtn, { backgroundColor: theme.colors.secondaryBackground }]}
            >
              <Search size={18} color={theme.colors.textPrimary} />
            </Pressable>
            <Pressable
              onPress={toggleTheme}
              style={[styles.iconBtn, { backgroundColor: theme.colors.secondaryBackground }]}
            >
              {mode === 'dark' ? (
                <Sun size={18} color={theme.colors.primary} />
              ) : (
                <Moon size={18} color={theme.colors.textPrimary} />
              )}
            </Pressable>
            <Pressable
              onPress={() => router.push('/modals/notifications' as never)}
              style={[styles.iconBtn, { backgroundColor: theme.colors.secondaryBackground }]}
            >
              <Bell size={18} color={theme.colors.textPrimary} />
              {unreadCount > 0 ? (
                <View style={[styles.badgeDot, { backgroundColor: theme.colors.error }]} />
              ) : null}
            </Pressable>
          </View>
        </View>

        {/* Offline / Sync Banner */}
        {!isOnline || pendingSyncCount > 0 ? (
          <AppCard
            style={{
              marginBottom: 14,
              backgroundColor: isOnline ? theme.colors.infoSoft : theme.colors.warningSoft,
              borderColor: isOnline ? theme.colors.info : theme.colors.warning,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
              <CloudOff size={18} color={isOnline ? theme.colors.info : theme.colors.warning} />
              <BodyText variant="bodyMedium">
                {!isOnline
                  ? `Offline mode (${pendingSyncCount} queued)`
                  : `${pendingSyncCount} offline record(s) ready to sync`}
              </BodyText>
            </View>
            {isOnline && activeProjectId && !isSyncing ? (
              <Pressable
                onPress={() => void dispatch(triggerSyncThunk(activeProjectId))}
                style={{ padding: 6 }}
              >
                <RefreshCw size={18} color={theme.colors.info} />
              </Pressable>
            ) : null}
          </AppCard>
        ) : null}

        {loadingProjects && projects.length === 0 ? (
          <LoadingState label="Loading your projects..." />
        ) : !activeProjectId || projects.length === 0 ? (
          <EmptyState
            title="Start your house construction project"
            description="Create your project to build custom construction sections, track daily work, manage workers, and monitor every rupee spent."
            actionTitle="Create House Project"
            onAction={() => router.push('/modals/create-project' as never)}
          />
        ) : loadingDashboard && !dash ? (
          <LoadingState label="Loading project dashboard..." />
        ) : lastError && !dash ? (
          <ErrorState message={lastError} onRetry={handleRefresh} />
        ) : dash ? (
          <>
            {/* Overview KPI Cards */}
            <View style={styles.kpiGrid}>
              <AppCard style={styles.kpiCard}>
                <SubtitleText small>Total Budget</SubtitleText>
                <TitleText variant="metricValue" style={{ marginTop: 4 }}>
                  {formatCurrency(dash.financials.totalBudget, currency)}
                </TitleText>
                <BodyText variant="caption" muted>
                  Remaining: {formatCurrency(dash.financials.remainingBudget, currency)}
                </BodyText>
              </AppCard>

              <AppCard style={styles.kpiCard}>
                <SubtitleText small>Expenses Incurred</SubtitleText>
                <TitleText variant="metricValue" style={{ marginTop: 4, color: theme.colors.primary }}>
                  {formatCurrency(dash.financials.totalExpensesIncurred, currency)}
                </TitleText>
                <BodyText variant="caption" muted>
                  {dash.financials.budgetUtilizationPercent}% utilized
                </BodyText>
              </AppCard>

              <AppCard style={styles.kpiCard}>
                <SubtitleText small>Cash Paid</SubtitleText>
                <TitleText variant="metricValue" style={{ marginTop: 4, color: theme.colors.success }}>
                  {formatCurrency(dash.financials.totalMoneyPaid, currency)}
                </TitleText>
                <BodyText variant="caption" muted>
                  Advances: {formatCurrency(dash.financials.totalAdvances, currency)}
                </BodyText>
              </AppCard>

              <AppCard style={styles.kpiCard}>
                <SubtitleText small>Outstanding</SubtitleText>
                <TitleText
                  variant="metricValue"
                  style={{
                    marginTop: 4,
                    color:
                      dash.financials.pendingPayments > 0 ? theme.colors.error : theme.colors.success,
                  }}
                >
                  {formatCurrency(dash.financials.pendingPayments, currency)}
                </TitleText>
                <BodyText variant="caption" muted>
                  Overall Progress: {dash.overallProgress}%
                </BodyText>
              </AppCard>
            </View>

            {/* Quick Action Bar */}
            <View style={styles.quickRow}>
              <AppButton
                title="+ Quick Action"
                onPress={() => setQuickActionsVisible(true)}
                style={{ flex: 1 }}
              />
              <AppButton
                title="+ Section"
                variant="outline"
                onPress={() => router.push('/modals/create-section' as never)}
                style={{ flex: 0.7 }}
              />
            </View>

            {/* Work Stoppage Alerts */}
            {dash.stoppageAlerts?.length > 0 ? (
              <AppCard
                style={{
                  marginBottom: 16,
                  backgroundColor: theme.colors.warningSoft,
                  borderColor: theme.colors.warning,
                }}
              >
                <SubtitleText style={{ color: theme.colors.warning, marginBottom: 6 }}>
                  Recent Work Stoppage Alerts
                </SubtitleText>
                {dash.stoppageAlerts.map(
                  (st: { _id: string; date: string; reason: string; sectionId?: { name: string } }) => (
                    <BodyText key={st._id} variant="bodyMedium" style={{ marginBottom: 2 }}>
                      • {formatShortDate(st.date)} — {st.sectionId?.name || 'Entire Project'} (
                      {statusLabel(st.reason)})
                    </BodyText>
                  )
                )}
              </AppCard>
            ) : null}

            {/* Construction Section Grid */}
            <View style={styles.sectionHeaderRow}>
              <TitleText variant="sectionTitle">Construction Sections</TitleText>
              <Pressable onPress={() => router.push('/(tabs)/sections')}>
                <BodyText variant="bodyMedium" style={{ color: theme.colors.primary }}>
                  Manage all
                </BodyText>
              </Pressable>
            </View>

            {dash.sections.length === 0 ? (
              <EmptyState
                title="No construction sections yet"
                description="Create your own sections like Basement, Ground Floor, Columns, or Electrical."
                actionTitle="Create First Section"
                onAction={() => router.push('/modals/create-section' as never)}
              />
            ) : (
              <View style={styles.sectionGrid}>
                {dash.sections.slice(0, 6).map(
                  (sec: {
                    _id: string;
                    name: string;
                    status: string;
                    progress: number;
                    estimatedBudget: number;
                    spentAmount?: number;
                    color?: string;
                  }) => (
                    <AppCard
                      key={sec._id}
                      style={styles.sectionGridCard}
                      onPress={() => router.push(`/section/${sec._id}` as never)}
                    >
                      <View
                        style={{
                          flexDirection: 'row',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          marginBottom: 6,
                        }}
                      >
                        <View
                          style={{
                            width: 10,
                            height: 10,
                            borderRadius: 5,
                            backgroundColor: sec.color || theme.colors.primary,
                          }}
                        />
                        <StatusBadge
                          label={statusLabel(sec.status)}
                          tone={
                            sec.status === 'completed'
                              ? 'success'
                              : sec.status === 'in_progress'
                              ? 'info'
                              : 'neutral'
                          }
                        />
                      </View>
                      <TitleText variant="cardTitle" numberOfLines={1}>
                        {sec.name}
                      </TitleText>
                      <BodyText variant="caption" muted style={{ marginVertical: 4 }}>
                        {formatCurrency(sec.spentAmount ?? 0, currency)} /{' '}
                        {formatCurrency(sec.estimatedBudget, currency)}
                      </BodyText>
                      <ProgressBar
                        progress={sec.progress}
                        color={sec.color || theme.colors.primary}
                      />
                      <BodyText variant="caption" muted style={{ marginTop: 4 }}>
                        {sec.progress}% complete
                      </BodyText>
                    </AppCard>
                  )
                )}
              </View>
            )}

            {/* Today's Work & Recent Activities */}
            <View style={[styles.sectionHeaderRow, { marginTop: 18 }]}>
              <TitleText variant="sectionTitle">Today's Work & Recent Diary</TitleText>
              <Pressable onPress={() => router.push('/modals/add-work-log' as never)}>
                <BodyText variant="bodyMedium" style={{ color: theme.colors.primary }}>
                  + Log work
                </BodyText>
              </Pressable>
            </View>
            <AppCard style={{ marginBottom: 16 }}>
              {dash.recentActivities.length === 0 ? (
                <BodyText muted>
                  No daily work logged yet. Tap "+ Log work" to begin your site diary.
                </BodyText>
              ) : (
                dash.recentActivities.slice(0, 5).map(
                  (log: {
                    _id: string;
                    workDate: string;
                    title: string;
                    sectionId?: { _id: string; name: string };
                  }) => (
                    <Pressable
                      key={log._id}
                      onPress={() =>
                        log.sectionId?._id
                          ? router.push(`/section/${log.sectionId._id}` as never)
                          : undefined
                      }
                      style={[styles.listRow, { borderBottomColor: theme.colors.border }]}
                    >
                      <View style={{ flex: 1 }}>
                        <BodyText variant="bodyStrong">{log.title}</BodyText>
                        <BodyText variant="caption" muted>
                          {log.sectionId?.name || 'Section'} • {formatShortDate(log.workDate)}
                        </BodyText>
                      </View>
                    </Pressable>
                  )
                )
              )}
            </AppCard>

            {/* Progress Chart */}
            <TitleText variant="sectionTitle" style={{ marginBottom: 10 }}>
              Section Progress Overview
            </TitleText>
            <AppCard style={{ marginBottom: 16 }}>
              <SimpleBarChart
                data={dash.sections.slice(0, 6).map((s: { name: string; progress: number }) => ({
                  label: s.name,
                  value: s.progress,
                }))}
                primaryLabel="Progress (%)"
                emptyLabel="Add sections to visualize progress"
              />
            </AppCard>

            {/* Latest Purchases */}
            <TitleText variant="sectionTitle" style={{ marginBottom: 10 }}>
              Latest Purchases
            </TitleText>
            <AppCard style={{ marginBottom: 16 }}>
              {dash.latestPurchases.length === 0 ? (
                <BodyText muted>No material purchases recorded yet.</BodyText>
              ) : (
                dash.latestPurchases.map(
                  (p: {
                    _id: string;
                    purchaseDate: string;
                    supplierName?: string;
                    totalAmount: number;
                    pendingAmount: number;
                    items: Array<{ materialName: string }>;
                  }) => (
                    <View
                      key={p._id}
                      style={[styles.listRow, { borderBottomColor: theme.colors.border }]}
                    >
                      <View style={{ flex: 1 }}>
                        <BodyText variant="bodyStrong">
                          {p.items.map((i) => i.materialName).join(', ')}
                        </BodyText>
                        <BodyText variant="caption" muted>
                          {p.supplierName || 'Supplier'} • {formatShortDate(p.purchaseDate)}
                        </BodyText>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <BodyText variant="numericBody">
                          {formatCurrency(p.totalAmount, currency)}
                        </BodyText>
                        {p.pendingAmount > 0 ? (
                          <BodyText variant="caption" style={{ color: theme.colors.error }}>
                            Due {formatCurrency(p.pendingAmount, currency)}
                          </BodyText>
                        ) : null}
                      </View>
                    </View>
                  )
                )
              )}
            </AppCard>

            {/* Upcoming Milestones */}
            <TitleText variant="sectionTitle" style={{ marginBottom: 10 }}>
              Upcoming Milestones
            </TitleText>
            <AppCard style={{ marginBottom: 24 }}>
              {dash.upcomingMilestones.length === 0 ? (
                <BodyText muted>No upcoming milestones scheduled.</BodyText>
              ) : (
                dash.upcomingMilestones.map(
                  (m: { _id: string; title: string; targetDate: string; status: string }) => (
                    <View
                      key={m._id}
                      style={[styles.listRow, { borderBottomColor: theme.colors.border }]}
                    >
                      <View style={{ flex: 1 }}>
                        <BodyText variant="bodyStrong">{m.title}</BodyText>
                        <BodyText variant="caption" muted>
                          Target: {formatShortDate(m.targetDate)}
                        </BodyText>
                      </View>
                      <StatusBadge label={statusLabel(m.status)} tone="info" />
                    </View>
                  )
                )
              )}
            </AppCard>
          </>
        ) : null}
      </ScrollView>

      {/* Floating Quick Action Button */}
      <Pressable
        onPress={() => setQuickActionsVisible(true)}
        style={[styles.fab, { backgroundColor: theme.colors.primary }, theme.shadows.card]}
      >
        <Plus size={24} color={theme.colors.onPrimary} />
      </Pressable>

      <QuickActionsSheet
        visible={quickActionsVisible}
        onClose={() => setQuickActionsVisible(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    padding: 16,
    paddingBottom: 90,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
    gap: 10,
  },
  headerIcons: {
    flexDirection: 'row',
    gap: 8,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeDot: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 14,
  },
  kpiCard: {
    width: '48.4%',
    padding: 14,
  },
  quickRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  sectionGridCard: {
    width: '48.4%',
    padding: 14,
  },
  listRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  fab: {
    position: 'absolute',
    right: 18,
    bottom: 18,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
