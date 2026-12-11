import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { CalendarDays, ChevronLeft, ChevronRight, X } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { SimpleBarChart } from '../../components/Charts';
import {
  AppCard,
  BodyText,
  EmptyState,
  ErrorState,
  HorizontalChipBar,
  LoadingState,
  ProgressBar,
  StatusBadge,
  SubtitleText,
  TitleText,
  TwoColGrid,
} from '../../components/ui';
import { apiClient, extractApiError } from '../../services/api';
import { API_ENDPOINTS } from '../../services/endpoints';
import { useAppSelector } from '../../store/hooks';
import { useTheme } from '../../theme/ThemeProvider';
import { formatCurrency, formatShortDate, statusLabel } from '../../utils/format';

type InsightMode = 'grid' | 'timeline' | 'calendar' | 'analytics';
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export default function ProjectInsightsScreen() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const activeProjectId = useAppSelector((s) => s.auth.activeProjectId);
  const revision = useAppSelector((s) => s.projectData.revision);

  const [mode, setMode] = useState<InsightMode>('grid');
  const [gridStatusFilter, setGridStatusFilter] = useState<string>('all');
  const [gridSortBy, setGridSortBy] = useState<'order' | 'progress' | 'budget' | 'spent'>('order');
  const [timelineEventFilter, setTimelineEventFilter] = useState<string>('all');
  const [monthOffset, setMonthOffset] = useState(0);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const currentMonthStr = useMemo(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + monthOffset);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }, [monthOffset]);

  const gridQuery = useQuery({
    queryKey: ['insights-grid', activeProjectId, gridStatusFilter, gridSortBy, revision],
    enabled: Boolean(activeProjectId) && mode === 'grid',
    queryFn: async () => {
      const res = await apiClient.get(
        `${API_ENDPOINTS.projects.insightsGrid(activeProjectId!)}?status=${gridStatusFilter}&sortBy=${gridSortBy}`
      );
      return res.data.data;
    },
  });

  const timelineQuery = useQuery({
    queryKey: ['insights-timeline', activeProjectId, timelineEventFilter, revision],
    enabled: Boolean(activeProjectId) && mode === 'timeline',
    queryFn: async () => {
      const res = await apiClient.get(
        `${API_ENDPOINTS.projects.insightsTimeline(activeProjectId!)}?eventType=${timelineEventFilter}`
      );
      return res.data.data;
    },
  });

  const calendarQuery = useQuery({
    queryKey: ['insights-calendar', activeProjectId, currentMonthStr, revision],
    enabled: Boolean(activeProjectId) && mode === 'calendar',
    queryFn: async () => {
      const res = await apiClient.get(
        `${API_ENDPOINTS.projects.insightsCalendar(activeProjectId!)}?month=${currentMonthStr}`
      );
      return res.data.data as Array<{
        date: string;
        dayStatus: 'working' | 'partial' | 'stopped' | 'empty';
        workCount: number;
        stoppageCount: number;
        purchaseCount: number;
        paymentCount: number;
        milestoneCount: number;
        completionCount: number;
      }>;
    },
  });

  const dateDetailsQuery = useQuery({
    queryKey: ['insights-calendar-date', activeProjectId, selectedDate],
    enabled: Boolean(activeProjectId) && Boolean(selectedDate),
    queryFn: async () => {
      const res = await apiClient.get(
        API_ENDPOINTS.projects.insightsCalendarDate(activeProjectId!, selectedDate!)
      );
      return res.data.data;
    },
  });

  const analyticsQuery = useQuery({
    queryKey: ['insights-analytics', activeProjectId, revision],
    enabled: Boolean(activeProjectId) && mode === 'analytics',
    queryFn: async () => {
      const res = await apiClient.get(API_ENDPOINTS.projects.insightsAnalytics(activeProjectId!));
      return res.data.data;
    },
  });

  const { leadingBlanks, calendarDays } = useMemo(() => {
    const [yr, mo] = currentMonthStr.split('-').map(Number);
    const firstDow = new Date(yr, mo - 1, 1).getDay();
    const totalDays = new Date(yr, mo, 0).getDate();
    const map = new Map((calendarQuery.data ?? []).map((d) => [d.date, d]));
    const days = Array.from({ length: totalDays }, (_, i) => {
      const day = String(i + 1).padStart(2, '0');
      const dateStr = `${currentMonthStr}-${day}`;
      return (
        map.get(dateStr) ?? {
          date: dateStr,
          dayStatus: 'empty' as const,
          workCount: 0,
          stoppageCount: 0,
          purchaseCount: 0,
          paymentCount: 0,
          milestoneCount: 0,
          completionCount: 0,
        }
      );
    });
    return { leadingBlanks: Array.from({ length: firstDow }, (_, i) => i), calendarDays: days };
  }, [currentMonthStr, calendarQuery.data]);

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <View style={styles.innerContainer}>
        <View style={styles.header}>
          <TitleText variant="pageTitle">Project Insights</TitleText>
          <SubtitleText small>Grid, timeline, calendar & live analytics</SubtitleText>
        </View>

        <View style={styles.switcherRow}>
          {(['grid', 'timeline', 'calendar', 'analytics'] as const).map((m) => {
            const active = mode === m;
            return (
              <Pressable
                key={m}
                onPress={() => setMode(m)}
                style={[
                  styles.switchBtn,
                  {
                    backgroundColor: active
                      ? theme.colors.primary
                      : theme.colors.secondaryBackground,
                    borderColor: active ? theme.colors.primary : theme.colors.border,
                  },
                ]}
              >
                <SubtitleText
                  small
                  numberOfLines={1}
                  style={{ color: active ? theme.colors.onPrimary : theme.colors.textSecondary }}
                >
                  {statusLabel(m)}
                </SubtitleText>
              </Pressable>
            );
          })}
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.innerContainer}>
          {!activeProjectId ? (
            <EmptyState
              title="No active project"
              description="Create or select a house project from Home."
            />
          ) : mode === 'grid' ? (
            <>
              <HorizontalChipBar
                options={['all', 'not_started', 'in_progress', 'completed'] as const}
                selected={gridStatusFilter}
                onSelect={setGridStatusFilter}
                renderLabel={statusLabel}
                accentColor={theme.colors.accent}
              />
              <HorizontalChipBar
                options={['order', 'progress', 'budget', 'spent'] as const}
                selected={gridSortBy}
                onSelect={setGridSortBy}
                renderLabel={(s) => `Sort: ${statusLabel(s)}`}
              />

              {gridQuery.isLoading ? (
                <LoadingState />
              ) : gridQuery.isError ? (
                <ErrorState
                  message={extractApiError(gridQuery.error)}
                  onRetry={() => void gridQuery.refetch()}
                />
              ) : (gridQuery.data?.length ?? 0) === 0 ? (
                <EmptyState
                  title="No sections to display"
                  description="Create construction sections to inspect them here."
                />
              ) : (
                <View style={{ gap: 10 }}>
                  {gridQuery.data.map(
                    (sec: {
                      _id: string;
                      name: string;
                      status: string;
                      progress: number;
                      estimatedBudget: number;
                      spentAmount: number;
                      startDate?: string;
                      expectedCompletionDate?: string;
                      color?: string;
                    }) => (
                      <AppCard
                        key={sec._id}
                        onPress={() => router.push(`/section/${sec._id}` as never)}
                      >
                        <View style={styles.rowBetween}>
                          <TitleText variant="cardTitle" style={{ flex: 1 }} numberOfLines={1}>
                            {sec.name}
                          </TitleText>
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
                        <View style={{ marginVertical: 8 }}>
                          <ProgressBar
                            progress={sec.progress}
                            color={sec.color || theme.colors.primary}
                          />
                        </View>
                        <View style={styles.rowBetween}>
                          <BodyText variant="caption" muted>
                            Budget: {formatCurrency(sec.estimatedBudget)}
                          </BodyText>
                          <BodyText variant="caption" muted>
                            Spent: {formatCurrency(sec.spentAmount)}
                          </BodyText>
                          <BodyText variant="caption" muted>
                            {sec.progress}%
                          </BodyText>
                        </View>
                        <BodyText variant="caption" muted style={{ marginTop: 4 }}>
                          Start: {formatShortDate(sec.startDate)} • Target:{' '}
                          {formatShortDate(sec.expectedCompletionDate)}
                        </BodyText>
                      </AppCard>
                    )
                  )}
                </View>
              )}
            </>
          ) : mode === 'timeline' ? (
            <>
              <HorizontalChipBar
                options={[
                  'all',
                  'daily_activity',
                  'work_stoppage',
                  'material_delivery',
                  'labour_activity',
                  'milestone',
                  'completion',
                ]}
                selected={timelineEventFilter}
                onSelect={setTimelineEventFilter}
                renderLabel={statusLabel}
              />

              {timelineQuery.isLoading ? (
                <LoadingState />
              ) : timelineQuery.isError ? (
                <ErrorState
                  message={extractApiError(timelineQuery.error)}
                  onRetry={() => void timelineQuery.refetch()}
                />
              ) : (timelineQuery.data?.length ?? 0) === 0 ? (
                <EmptyState
                  title="No timeline events yet"
                  description="Daily logs, material deliveries, stoppages, and completions will appear chronologically here."
                />
              ) : (
                <View style={{ gap: 10 }}>
                  {timelineQuery.data.map(
                    (ev: {
                      id: string;
                      eventType: string;
                      date: string;
                      title: string;
                      subtitle?: string;
                      sectionName?: string;
                      amount?: number;
                    }) => (
                      <AppCard key={ev.id}>
                        <View style={styles.rowBetween}>
                          <StatusBadge
                            label={statusLabel(ev.eventType)}
                            tone={
                              ev.eventType === 'work_stoppage'
                                ? 'warning'
                                : ev.eventType === 'completion'
                                ? 'success'
                                : 'info'
                            }
                          />
                          <BodyText variant="caption" muted>
                            {formatShortDate(ev.date)}
                          </BodyText>
                        </View>
                        <TitleText variant="cardTitle" style={{ marginTop: 6 }}>
                          {ev.title}
                        </TitleText>
                        {ev.subtitle ? (
                          <BodyText variant="caption" muted style={{ marginTop: 2 }}>
                            {ev.subtitle}
                          </BodyText>
                        ) : null}
                        <View style={[styles.rowBetween, { marginTop: 6 }]}>
                          <BodyText variant="caption" muted>
                            {ev.sectionName || 'Project'}
                          </BodyText>
                          {typeof ev.amount === 'number' ? (
                            <BodyText variant="numericBody">{formatCurrency(ev.amount)}</BodyText>
                          ) : null}
                        </View>
                      </AppCard>
                    )
                  )}
                </View>
              )}
            </>
          ) : mode === 'calendar' ? (
            <AppCard style={{ marginBottom: 12 }}>
              <View style={styles.rowBetween}>
                <Pressable
                  onPress={() => setMonthOffset((m) => m - 1)}
                  hitSlop={8}
                  style={styles.calNavBtn}
                >
                  <ChevronLeft size={20} color={theme.colors.textPrimary} />
                </Pressable>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <CalendarDays size={18} color={theme.colors.primary} />
                  <TitleText variant="cardTitle">{currentMonthStr}</TitleText>
                </View>
                <Pressable
                  onPress={() => setMonthOffset((m) => m + 1)}
                  hitSlop={8}
                  style={styles.calNavBtn}
                >
                  <ChevronRight size={20} color={theme.colors.textPrimary} />
                </Pressable>
              </View>

              <View style={styles.legendRow}>
                <View style={styles.legendItem}>
                  <View style={[styles.dot, { backgroundColor: theme.colors.success }]} />
                  <BodyText variant="caption">Working</BodyText>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.dot, { backgroundColor: theme.colors.info }]} />
                  <BodyText variant="caption">Partial</BodyText>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.dot, { backgroundColor: theme.colors.error }]} />
                  <BodyText variant="caption">Stopped</BodyText>
                </View>
              </View>

              {/* 7-column weekday header */}
              <View style={styles.calRowGrid}>
                {WEEKDAYS.map((wd) => (
                  <View key={wd} style={styles.calCellOuter}>
                    <BodyText variant="caption" muted style={{ textAlign: 'center' }}>
                      {wd}
                    </BodyText>
                  </View>
                ))}
              </View>

              {calendarQuery.isLoading ? (
                <LoadingState />
              ) : (
                <View style={styles.calRowGrid}>
                  {leadingBlanks.map((b) => (
                    <View key={`blank-${b}`} style={styles.calCellOuter} />
                  ))}
                  {calendarDays.map((d) => {
                    const dayNum = Number(d.date.slice(8));
                    const dotColor =
                      d.dayStatus === 'working'
                        ? theme.colors.success
                        : d.dayStatus === 'partial'
                        ? theme.colors.info
                        : d.dayStatus === 'stopped'
                        ? theme.colors.error
                        : 'transparent';
                    return (
                      <View key={d.date} style={styles.calCellOuter}>
                        <Pressable
                          onPress={() => setSelectedDate(d.date)}
                          style={[
                            styles.calCellInner,
                            {
                              backgroundColor: theme.colors.secondaryBackground,
                              borderColor:
                                selectedDate === d.date ? theme.colors.primary : theme.colors.border,
                            },
                          ]}
                        >
                          <BodyText variant="bodyMedium">{dayNum}</BodyText>
                          <View style={[styles.dot, { backgroundColor: dotColor, marginTop: 3 }]} />
                          {d.purchaseCount + d.paymentCount > 0 ? (
                            <BodyText
                              variant="caption"
                              style={{ fontSize: 9, color: theme.colors.primary, lineHeight: 11 }}
                            >
                              ₹
                            </BodyText>
                          ) : null}
                        </Pressable>
                      </View>
                    );
                  })}
                </View>
              )}
            </AppCard>
          ) : analyticsQuery.isLoading ? (
            <LoadingState label="Computing project analytics..." />
          ) : analyticsQuery.isError ? (
            <ErrorState
              message={extractApiError(analyticsQuery.error)}
              onRetry={() => void analyticsQuery.refetch()}
            />
          ) : analyticsQuery.data ? (
            <View style={{ gap: 12 }}>
              <TwoColGrid>
                <AppCard style={{ minHeight: 100, justifyContent: 'space-between' }}>
                  <SubtitleText small>Project Progress</SubtitleText>
                  <TitleText variant="metricValue" style={{ color: theme.colors.primary }}>
                    {analyticsQuery.data.totalProjectProgress}%
                  </TitleText>
                  <BodyText variant="caption" muted>
                    Work: {analyticsQuery.data.workingDaysCount}d • Stop:{' '}
                    {analyticsQuery.data.stoppedDaysCount}d
                  </BodyText>
                </AppCard>
                <AppCard style={{ minHeight: 100, justifyContent: 'space-between' }}>
                  <SubtitleText small>Cost / Sq. Ft.</SubtitleText>
                  <TitleText variant="metricValue" numberOfLines={1}>
                    {analyticsQuery.data.costPerSqFt !== null
                      ? formatCurrency(analyticsQuery.data.costPerSqFt)
                      : 'Set area'}
                  </TitleText>
                  <BodyText variant="caption" muted numberOfLines={1}>
                    Var: {formatCurrency(analyticsQuery.data.financialSummary.remainingBudget)}
                  </BodyText>
                </AppCard>
              </TwoColGrid>

              <AppCard>
                <TitleText variant="cardTitle" style={{ marginBottom: 10 }}>
                  Section Budget vs Spent
                </TitleText>
                <SimpleBarChart
                  data={analyticsQuery.data.sectionProgress.map(
                    (s: { name: string; estimatedBudget: number; spentAmount: number }) => ({
                      label: s.name,
                      value: s.spentAmount,
                      secondaryValue: s.estimatedBudget,
                    })
                  )}
                  primaryLabel="Spent"
                  secondaryLabel="Budget"
                  emptyLabel="Add sections with budgets to compare expenditure"
                />
              </AppCard>

              <AppCard>
                <TitleText variant="cardTitle" style={{ marginBottom: 10 }}>
                  Monthly Spending Trend
                </TitleText>
                <SimpleBarChart
                  data={analyticsQuery.data.monthlySpending.map(
                    (m: { month: string; expenses: number; payments: number }) => ({
                      label: m.month,
                      value: m.expenses,
                      secondaryValue: m.payments,
                    })
                  )}
                  primaryLabel="Expenses"
                  secondaryLabel="Cash Paid"
                  emptyLabel="No monthly transactions recorded yet"
                />
              </AppCard>

              <AppCard>
                <TitleText variant="cardTitle" style={{ marginBottom: 10 }}>
                  Material vs Labour Cost Trends
                </TitleText>
                <SimpleBarChart
                  data={analyticsQuery.data.materialCostTrends.map(
                    (m: { month: string; cost: number }) => {
                      const lab = analyticsQuery.data.labourCostTrends.find(
                        (l: { month: string }) => l.month === m.month
                      );
                      return {
                        label: m.month,
                        value: m.cost,
                        secondaryValue: lab?.cost ?? 0,
                      };
                    }
                  )}
                  primaryLabel="Materials"
                  secondaryLabel="Labour"
                  emptyLabel="Record material purchases and worker attendance to view trends"
                />
              </AppCard>

              <AppCard>
                <TitleText variant="cardTitle" style={{ marginBottom: 8 }}>
                  Upcoming Deadlines
                </TitleText>
                {analyticsQuery.data.upcomingDeadlines.length === 0 ? (
                  <BodyText muted>No upcoming deadlines scheduled.</BodyText>
                ) : (
                  analyticsQuery.data.upcomingDeadlines.map(
                    (d: { id: string; title: string; targetDate: string }) => (
                      <View key={d.id} style={[styles.rowBetween, { paddingVertical: 6 }]}>
                        <BodyText style={{ flex: 1, paddingRight: 8 }} numberOfLines={1}>
                          {d.title}
                        </BodyText>
                        <BodyText variant="caption" muted>
                          {formatShortDate(d.targetDate)}
                        </BodyText>
                      </View>
                    )
                  )
                )}
              </AppCard>
            </View>
          ) : null}
        </View>
      </ScrollView>

      <Modal
        visible={Boolean(selectedDate)}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedDate(null)}
      >
        <View style={[styles.modalBackdrop, { backgroundColor: theme.colors.overlay }]}>
          <View
            style={[
              styles.modalBody,
              {
                backgroundColor: theme.colors.card,
                paddingBottom: Math.max(24, insets.bottom + 12),
              },
            ]}
          >
            <View style={styles.rowBetween}>
              <TitleText variant="sectionTitle">
                {selectedDate ? formatShortDate(selectedDate) : ''}
              </TitleText>
              <Pressable onPress={() => setSelectedDate(null)} hitSlop={8} style={{ padding: 8 }}>
                <X size={20} color={theme.colors.textSecondary} />
              </Pressable>
            </View>
            <ScrollView style={{ maxHeight: 420, marginTop: 10 }}>
              {dateDetailsQuery.isLoading ? (
                <LoadingState />
              ) : dateDetailsQuery.data ? (
                <View style={{ gap: 10 }}>
                  <SubtitleText>
                    Work Logs ({dateDetailsQuery.data.workLogs.length})
                  </SubtitleText>
                  {dateDetailsQuery.data.workLogs.map(
                    (w: { _id: string; title: string; sectionId?: { name: string } }) => (
                      <BodyText key={w._id}>
                        • {w.title} ({w.sectionId?.name})
                      </BodyText>
                    )
                  )}
                  <SubtitleText>
                    Stoppages ({dateDetailsQuery.data.stoppages.length})
                  </SubtitleText>
                  {dateDetailsQuery.data.stoppages.map((s: { _id: string; reason: string }) => (
                    <BodyText key={s._id} style={{ color: theme.colors.warning }}>
                      • {statusLabel(s.reason)}
                    </BodyText>
                  ))}
                  <SubtitleText>
                    Purchases ({dateDetailsQuery.data.purchases.length})
                  </SubtitleText>
                  {dateDetailsQuery.data.purchases.map(
                    (p: { _id: string; totalAmount: number; supplierName?: string }) => (
                      <BodyText key={p._id}>
                        • {p.supplierName || 'Supplier'}: {formatCurrency(p.totalAmount)}
                      </BodyText>
                    )
                  )}
                  <SubtitleText>
                    Payments ({dateDetailsQuery.data.payments.length})
                  </SubtitleText>
                  {dateDetailsQuery.data.payments.map(
                    (p: { _id: string; amount: number; partyName?: string }) => (
                      <BodyText key={p._id}>
                        • Paid {p.partyName || 'Party'}: {formatCurrency(p.amount)}
                      </BodyText>
                    )
                  )}
                </View>
              ) : null}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  innerContainer: {
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  switcherRow: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  switchBtn: {
    flex: 1,
    minHeight: 38,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderRadius: 10,
    borderWidth: 1,
  },
  scroll: {
    paddingHorizontal: 16,
    paddingBottom: 40,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  calNavBtn: {
    minWidth: 40,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  legendRow: {
    flexDirection: 'row',
    gap: 16,
    justifyContent: 'center',
    marginVertical: 10,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  calRowGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  calCellOuter: {
    width: '14.285%',
    padding: 2,
  },
  calCellInner: {
    minHeight: 48,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalBody: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
  },
});
