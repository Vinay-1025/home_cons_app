import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, CheckCircle2, Plus, RotateCcw, X } from 'lucide-react-native';
import React, { useState } from 'react';
import { Image, Linking, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { QuickActionsSheet } from '../../components/QuickActionsSheet';
import {
  AppButton,
  AppCard,
  BodyText,
  EmptyState,
  ErrorState,
  FormField,
  LoadingState,
  ProgressBar,
  StatusBadge,
  SubtitleText,
  TitleText,
} from '../../components/ui';
import { apiClient, extractApiError } from '../../services/api';
import { API_ENDPOINTS } from '../../services/endpoints';
import { useAuthStore } from '../../store/authStore';
import { useTheme } from '../../theme/ThemeProvider';
import { formatCurrency, formatShortDate, statusLabel } from '../../utils/format';

const SECTION_TABS = [
  'Overview',
  'Daily Work',
  'Tasks',
  'Materials',
  'Labour',
  'Expenses',
  'Photos',
  'Documents',
  'Summary',
] as const;

type SectionTab = (typeof SECTION_TABS)[number];

export default function SectionDetailScreen() {
  const { sectionId } = useLocalSearchParams<{ sectionId: string }>();
  const { theme } = useTheme();
  const queryClient = useQueryClient();
  const activeProjectId = useAuthStore((s) => s.activeProjectId);

  const [activeTab, setActiveTab] = useState<SectionTab>('Overview');
  const [quickActionsVisible, setQuickActionsVisible] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [reopenModalOpen, setReopenModalOpen] = useState(false);
  const [reopenReason, setReopenReason] = useState('');
  const [previewPhotoUrl, setPreviewPhotoUrl] = useState<string | null>(null);

  const overviewQuery = useQuery({
    queryKey: ['section-overview', activeProjectId, sectionId],
    enabled: Boolean(activeProjectId && sectionId),
    queryFn: async () => {
      const res = await apiClient.get(
        API_ENDPOINTS.projects.sectionOverview(activeProjectId!, sectionId!)
      );
      return res.data.data;
    },
  });

  const tabsQuery = useQuery({
    queryKey: ['section-tabs', activeProjectId, sectionId],
    enabled: Boolean(activeProjectId && sectionId),
    queryFn: async () => {
      const res = await apiClient.get(
        API_ENDPOINTS.projects.sectionTabs(activeProjectId!, sectionId!)
      );
      return res.data.data;
    },
  });

  const photosQuery = useQuery({
    queryKey: ['section-photos', activeProjectId, sectionId],
    enabled: Boolean(activeProjectId && sectionId && activeTab === 'Photos'),
    queryFn: async () => {
      const res = await apiClient.get(
        `${API_ENDPOINTS.projects.attachmentsList(activeProjectId!)}?sectionId=${sectionId}&onlyPhotos=true`
      );
      return res.data.data;
    },
  });

  const createTaskMutation = useMutation({
    mutationFn: async (title: string) => {
      await apiClient.post(API_ENDPOINTS.projects.sectionTasks(activeProjectId!, sectionId!), {
        title,
        status: 'todo',
      });
    },
    onSuccess: () => {
      setNewTaskTitle('');
      void queryClient.invalidateQueries({ queryKey: ['section-tabs', activeProjectId, sectionId] });
      void queryClient.invalidateQueries({
        queryKey: ['section-overview', activeProjectId, sectionId],
      });
    },
  });

  const toggleTaskMutation = useMutation({
    mutationFn: async ({ taskId, nextStatus }: { taskId: string; nextStatus: string }) => {
      await apiClient.patch(
        API_ENDPOINTS.projects.sectionTaskDetail(activeProjectId!, sectionId!, taskId),
        { status: nextStatus }
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['section-tabs', activeProjectId, sectionId] });
      void queryClient.invalidateQueries({
        queryKey: ['section-overview', activeProjectId, sectionId],
      });
      void queryClient.invalidateQueries({ queryKey: ['sections', activeProjectId] });
    },
  });

  const reopenMutation = useMutation({
    mutationFn: async () => {
      await apiClient.post(API_ENDPOINTS.projects.sectionReopen(activeProjectId!, sectionId!), {
        reason: reopenReason.trim() || 'Additional work required',
      });
    },
    onSuccess: () => {
      setReopenModalOpen(false);
      setReopenReason('');
      void queryClient.invalidateQueries({
        queryKey: ['section-overview', activeProjectId, sectionId],
      });
      void queryClient.invalidateQueries({ queryKey: ['section-tabs', activeProjectId, sectionId] });
      void queryClient.invalidateQueries({ queryKey: ['sections', activeProjectId] });
    },
  });

  const overview = overviewQuery.data;
  const tabsData = tabsQuery.data;
  const section = overview?.section;
  const metrics = overview?.metrics;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }}>
      {/* Top Bar */}
      <View style={[styles.topBar, { borderBottomColor: theme.colors.border }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <ArrowLeft size={20} color={theme.colors.textPrimary} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <TitleText variant="sectionTitle" numberOfLines={1}>
            {section?.name || 'Section Detail'}
          </TitleText>
          {section ? (
            <SubtitleText small>
              {statusLabel(section.status)} • {section.progress}% complete
            </SubtitleText>
          ) : null}
        </View>
        <Pressable
          onPress={() => setQuickActionsVisible(true)}
          style={[styles.addBtn, { backgroundColor: theme.colors.primary }]}
        >
          <Plus size={18} color={theme.colors.onPrimary} />
        </Pressable>
      </View>

      {/* 9 Section Tabs */}
      <View style={{ borderBottomWidth: 1, borderBottomColor: theme.colors.border }}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabBar}
        >
          {SECTION_TABS.map((t) => {
            const active = activeTab === t;
            return (
              <Pressable
                key={t}
                onPress={() => setActiveTab(t)}
                style={[
                  styles.tabItem,
                  active && { borderBottomColor: theme.colors.primary, borderBottomWidth: 2 },
                ]}
              >
                <SubtitleText
                  small
                  style={{ color: active ? theme.colors.primary : theme.colors.textSecondary }}
                >
                  {t}
                </SubtitleText>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {overviewQuery.isLoading ? (
          <LoadingState label="Loading section details..." />
        ) : overviewQuery.isError ? (
          <ErrorState
            message={extractApiError(overviewQuery.error)}
            onRetry={() => void overviewQuery.refetch()}
          />
        ) : section && metrics ? (
          activeTab === 'Overview' ? (
            <View style={{ gap: 12 }}>
              <AppCard>
                <View style={styles.rowBetween}>
                  <StatusBadge
                    label={statusLabel(section.status)}
                    tone={
                      section.status === 'completed'
                        ? 'success'
                        : section.status === 'in_progress'
                        ? 'info'
                        : 'neutral'
                    }
                  />
                  <BodyText variant="numericBody">{section.progress}%</BodyText>
                </View>
                {section.description ? (
                  <BodyText style={{ marginTop: 8 }}>{section.description}</BodyText>
                ) : null}
                <View style={{ marginTop: 10 }}>
                  <ProgressBar
                    progress={section.progress}
                    color={section.color || theme.colors.primary}
                  />
                </View>
                <View style={{ gap: 4, marginTop: 12 }}>
                  <BodyText variant="caption" muted>
                    Start Date: {formatShortDate(section.startDate)}
                  </BodyText>
                  <BodyText variant="caption" muted>
                    Expected Completion: {formatShortDate(section.expectedCompletionDate)}
                  </BodyText>
                  {section.actualCompletionDate ? (
                    <BodyText variant="caption" style={{ color: theme.colors.success }}>
                      Actual Completion: {formatShortDate(section.actualCompletionDate)}
                    </BodyText>
                  ) : null}
                </View>
              </AppCard>

              <View style={styles.kpiGrid}>
                <AppCard style={styles.kpiCard}>
                  <SubtitleText small>Budget</SubtitleText>
                  <TitleText variant="cardTitle">{formatCurrency(metrics.budget)}</TitleText>
                </AppCard>
                <AppCard style={styles.kpiCard}>
                  <SubtitleText small>Expenses Incurred</SubtitleText>
                  <TitleText variant="cardTitle" style={{ color: theme.colors.primary }}>
                    {formatCurrency(metrics.expensesIncurred)}
                  </TitleText>
                </AppCard>
                <AppCard style={styles.kpiCard}>
                  <SubtitleText small>Pending Payments</SubtitleText>
                  <TitleText variant="cardTitle" style={{ color: theme.colors.error }}>
                    {formatCurrency(metrics.pendingPayments)}
                  </TitleText>
                </AppCard>
                <AppCard style={styles.kpiCard}>
                  <SubtitleText small>Remaining Budget</SubtitleText>
                  <TitleText variant="cardTitle">{formatCurrency(metrics.remainingBudget)}</TitleText>
                </AppCard>
                <AppCard style={styles.kpiCard}>
                  <SubtitleText small>Workdays</SubtitleText>
                  <TitleText variant="cardTitle">{metrics.workdaysCount} days</TitleText>
                </AppCard>
                <AppCard style={styles.kpiCard}>
                  <SubtitleText small>Stopped Days</SubtitleText>
                  <TitleText variant="cardTitle" style={{ color: theme.colors.warning }}>
                    {metrics.stoppedDaysCount} days
                  </TitleText>
                </AppCard>
              </View>

              {section.status !== 'completed' ? (
                <AppButton
                  title="Mark Section Completed"
                  onPress={() =>
                    router.push(`/modals/complete-section?sectionId=${section._id}` as never)
                  }
                />
              ) : (
                <AppButton
                  title="Reopen Completed Section"
                  variant="outline"
                  onPress={() => setReopenModalOpen(true)}
                />
              )}
            </View>
          ) : activeTab === 'Daily Work' ? (
            <View style={{ gap: 10 }}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <AppButton
                  title="+ Add Daily Work"
                  onPress={() =>
                    router.push(`/modals/add-work-log?sectionId=${section._id}` as never)
                  }
                  style={{ flex: 1 }}
                />
                <AppButton
                  title="Work Stopped"
                  variant="outline"
                  onPress={() =>
                    router.push(`/modals/mark-stoppage?sectionId=${section._id}` as never)
                  }
                  style={{ flex: 1 }}
                />
              </View>

              {(tabsData?.stoppages ?? []).map(
                (st: { _id: string; date: string; reason: string; description?: string }) => (
                  <AppCard
                    key={st._id}
                    style={{
                      backgroundColor: theme.colors.warningSoft,
                      borderColor: theme.colors.warning,
                    }}
                  >
                    <View style={styles.rowBetween}>
                      <StatusBadge label={`STOPPED: ${statusLabel(st.reason)}`} tone="warning" />
                      <BodyText variant="caption">{formatShortDate(st.date)}</BodyText>
                    </View>
                    {st.description ? (
                      <BodyText style={{ marginTop: 6 }}>{st.description}</BodyText>
                    ) : null}
                  </AppCard>
                )
              )}

              {(tabsData?.workLogs ?? []).length === 0 ? (
                <EmptyState
                  title="No daily work logged for this section"
                  description="Record daily activities, worker counts, progress, and site photos."
                />
              ) : (
                tabsData.workLogs.map(
                  (log: {
                    _id: string;
                    workDate: string;
                    title: string;
                    category?: string;
                    description?: string;
                    quantityCompleted?: number;
                    measurementUnit?: string;
                    progressPercentage?: number;
                    nextDayPlan?: string;
                  }) => (
                    <AppCard key={log._id}>
                      <View style={styles.rowBetween}>
                        <TitleText variant="cardTitle" style={{ flex: 1 }}>
                          {log.title}
                        </TitleText>
                        <BodyText variant="caption" muted>
                          {formatShortDate(log.workDate)}
                        </BodyText>
                      </View>
                      {log.category ? (
                        <SubtitleText small style={{ marginTop: 2 }}>
                          {log.category}
                        </SubtitleText>
                      ) : null}
                      {log.description ? (
                        <BodyText style={{ marginTop: 6 }}>{log.description}</BodyText>
                      ) : null}
                      <View style={[styles.rowBetween, { marginTop: 8 }]}>
                        {log.quantityCompleted ? (
                          <BodyText variant="caption" muted>
                            Qty: {log.quantityCompleted} {log.measurementUnit || ''}
                          </BodyText>
                        ) : <View />}
                        {typeof log.progressPercentage === 'number' ? (
                          <StatusBadge label={`${log.progressPercentage}%`} tone="info" />
                        ) : null}
                      </View>
                    </AppCard>
                  )
                )
              )}
            </View>
          ) : activeTab === 'Tasks' ? (
            <View style={{ gap: 10 }}>
              <AppCard>
                <FormField
                  label="Add Section Subtask"
                  placeholder="e.g. Waterproofing coat 1"
                  value={newTaskTitle}
                  onChangeText={setNewTaskTitle}
                />
                <AppButton
                  title="Add Task"
                  loading={createTaskMutation.isPending}
                  disabled={newTaskTitle.trim().length === 0}
                  onPress={() => createTaskMutation.mutate(newTaskTitle.trim())}
                />
              </AppCard>
              {(tabsData?.tasks ?? []).length === 0 ? (
                <EmptyState
                  title="No tasks yet"
                  description="Break this section into actionable subtasks to auto-calculate progress."
                />
              ) : (
                tabsData.tasks.map(
                  (task: { _id: string; title: string; status: string; priority: string }) => (
                    <AppCard
                      key={task._id}
                      onPress={() =>
                        toggleTaskMutation.mutate({
                          taskId: task._id,
                          nextStatus: task.status === 'completed' ? 'todo' : 'completed',
                        })
                      }
                    >
                      <View style={styles.rowBetween}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                          <CheckCircle2
                            size={20}
                            color={
                              task.status === 'completed'
                                ? theme.colors.success
                                : theme.colors.textSecondary
                            }
                          />
                          <BodyText
                            variant="bodyStrong"
                            style={
                              task.status === 'completed'
                                ? { textDecorationLine: 'line-through', opacity: 0.65 }
                                : undefined
                            }
                          >
                            {task.title}
                          </BodyText>
                        </View>
                        <StatusBadge
                          label={statusLabel(task.status)}
                          tone={task.status === 'completed' ? 'success' : 'neutral'}
                        />
                      </View>
                    </AppCard>
                  )
                )
              )}
            </View>
          ) : activeTab === 'Materials' ? (
            <View style={{ gap: 10 }}>
              <AppButton
                title="+ Add Purchase to Section"
                onPress={() =>
                  router.push(`/modals/add-purchase?sectionId=${section._id}` as never)
                }
              />
              {(tabsData?.purchases ?? []).length === 0 ? (
                <EmptyState
                  title="No purchases for this section"
                  description="Material purchases linked to this section appear here."
                />
              ) : (
                tabsData.purchases.map(
                  (p: {
                    _id: string;
                    purchaseDate: string;
                    supplierName?: string;
                    totalAmount: number;
                    pendingAmount: number;
                    items: Array<{ materialName: string; quantity: number; unit: string }>;
                  }) => (
                    <AppCard key={p._id}>
                      <TitleText variant="cardTitle">
                        {p.items.map((i) => `${i.materialName} (${i.quantity} ${i.unit})`).join(', ')}
                      </TitleText>
                      <BodyText variant="caption" muted>
                        {p.supplierName || 'Supplier'} • {formatShortDate(p.purchaseDate)}
                      </BodyText>
                      <View style={[styles.rowBetween, { marginTop: 6 }]}>
                        <BodyText variant="numericBody">{formatCurrency(p.totalAmount)}</BodyText>
                        {p.pendingAmount > 0 ? (
                          <BodyText variant="caption" style={{ color: theme.colors.error }}>
                            Due: {formatCurrency(p.pendingAmount)}
                          </BodyText>
                        ) : (
                          <StatusBadge label="Paid" tone="success" />
                        )}
                      </View>
                    </AppCard>
                  )
                )
              )}
            </View>
          ) : activeTab === 'Labour' ? (
            <View style={{ gap: 10 }}>
              <AppButton
                title="+ Record Attendance"
                onPress={() =>
                  router.push(`/modals/add-attendance?sectionId=${section._id}` as never)
                }
              />
              {(tabsData?.attendance ?? []).length === 0 ? (
                <EmptyState
                  title="No labour records for this section"
                  description="Attendance entries assigned to this section will appear here."
                />
              ) : (
                tabsData.attendance.map(
                  (a: {
                    _id: string;
                    date: string;
                    attendanceType: string;
                    finalWage: number;
                    workerId?: { name: string; workCategory: string };
                  }) => (
                    <AppCard key={a._id}>
                      <View style={styles.rowBetween}>
                        <TitleText variant="cardTitle">{a.workerId?.name || 'Worker'}</TitleText>
                        <BodyText variant="numericBody">{formatCurrency(a.finalWage)}</BodyText>
                      </View>
                      <BodyText variant="caption" muted>
                        {a.workerId?.workCategory} • {formatShortDate(a.date)} •{' '}
                        {statusLabel(a.attendanceType)}
                      </BodyText>
                    </AppCard>
                  )
                )
              )}
            </View>
          ) : activeTab === 'Expenses' ? (
            <View style={{ gap: 10 }}>
              <AppButton
                title="+ Add Section Expense"
                onPress={() =>
                  router.push(`/modals/add-expense?sectionId=${section._id}` as never)
                }
              />
              {(tabsData?.expenses ?? []).length === 0 ? (
                <EmptyState
                  title="No direct expenses for this section"
                  description="Direct expenses (contractor, equipment rental, permits, transport) appear here."
                />
              ) : (
                tabsData.expenses.map(
                  (e: { _id: string; title: string; date: string; category: string; amount: number }) => (
                    <AppCard key={e._id}>
                      <View style={styles.rowBetween}>
                        <TitleText variant="cardTitle">{e.title}</TitleText>
                        <BodyText variant="numericBody">{formatCurrency(e.amount)}</BodyText>
                      </View>
                      <BodyText variant="caption" muted>
                        {statusLabel(e.category)} • {formatShortDate(e.date)}
                      </BodyText>
                    </AppCard>
                  )
                )
              )}
            </View>
          ) : activeTab === 'Photos' ? (
            <View style={{ gap: 10 }}>
              <AppButton
                title="+ Upload Section Photos"
                onPress={() =>
                  router.push(`/modals/upload-evidence?sectionId=${section._id}` as never)
                }
              />
              {photosQuery.isLoading ? (
                <LoadingState />
              ) : (photosQuery.data?.length ?? 0) === 0 ? (
                <EmptyState
                  title="No photos uploaded for this section"
                  description="Capture before, during, and after photos stored securely in Cloudinary."
                />
              ) : (
                <View style={styles.photoGrid}>
                  {photosQuery.data.map(
                    (att: {
                      _id: string;
                      signedUrl: string;
                      thumbnailUrl?: string;
                      caption?: string;
                      photoStage: string;
                      capturedAt: string;
                    }) => (
                      <Pressable
                        key={att._id}
                        onPress={() => setPreviewPhotoUrl(att.signedUrl)}
                        style={[
                          styles.photoCard,
                          {
                            backgroundColor: theme.colors.card,
                            borderColor: theme.colors.border,
                          },
                        ]}
                      >
                        <Image
                          source={{ uri: att.thumbnailUrl || att.signedUrl }}
                          style={styles.photoImg}
                          resizeMode="cover"
                        />
                        <View style={{ padding: 8 }}>
                          <StatusBadge label={statusLabel(att.photoStage)} tone="info" />
                          <BodyText variant="caption" numberOfLines={1} style={{ marginTop: 4 }}>
                            {att.caption || formatShortDate(att.capturedAt)}
                          </BodyText>
                        </View>
                      </Pressable>
                    )
                  )}
                </View>
              )}
            </View>
          ) : activeTab === 'Documents' ? (
            <View style={{ gap: 10 }}>
              <AppButton
                title="+ Upload Document"
                onPress={() =>
                  router.push(`/modals/upload-evidence?sectionId=${section._id}` as never)
                }
              />
              {(tabsData?.documents ?? []).length === 0 ? (
                <EmptyState
                  title="No section documents"
                  description="Invoices, approvals, and agreements linked to this section appear here."
                />
              ) : (
                tabsData.documents.map((doc: { _id: string; title: string; category: string }) => (
                  <AppCard key={doc._id}>
                    <TitleText variant="cardTitle">{doc.title}</TitleText>
                    <SubtitleText small>{statusLabel(doc.category)}</SubtitleText>
                  </AppCard>
                ))
              )}
            </View>
          ) : (
            <View style={{ gap: 10 }}>
              {(tabsData?.summaries ?? []).length === 0 ? (
                <EmptyState
                  title="Section not completed yet"
                  description="Complete this section to generate an auditable financial and timeline completion summary."
                  actionTitle="Complete Section"
                  onAction={() =>
                    router.push(`/modals/complete-section?sectionId=${section._id}` as never)
                  }
                />
              ) : (
                tabsData.summaries.map(
                  (sum: {
                    _id: string;
                    actualCompletionDate: string;
                    totalDurationDays: number;
                    totalWorkingDays: number;
                    totalStoppedDays: number;
                    totalMaterialExpense: number;
                    totalLabourExpense: number;
                    otherExpense: number;
                    totalSectionCost: number;
                    originalBudget: number;
                    budgetVariance: number;
                    finalDescription?: string;
                    finalObservations?: string;
                    reopenedAt?: string;
                    reopenReason?: string;
                  }) => (
                    <AppCard key={sum._id}>
                      <View style={styles.rowBetween}>
                        <TitleText variant="cardTitle">Completion Summary</TitleText>
                        <StatusBadge
                          label={sum.reopenedAt ? 'Reopened Later' : 'Completed'}
                          tone={sum.reopenedAt ? 'warning' : 'success'}
                        />
                      </View>
                      <BodyText variant="caption" muted style={{ marginTop: 4 }}>
                        Completed: {formatShortDate(sum.actualCompletionDate)} • Duration:{' '}
                        {sum.totalDurationDays}d ({sum.totalWorkingDays} work /{' '}
                        {sum.totalStoppedDays} stopped)
                      </BodyText>
                      <View style={{ gap: 4, marginTop: 10 }}>
                        <BodyText>Materials: {formatCurrency(sum.totalMaterialExpense)}</BodyText>
                        <BodyText>Labour: {formatCurrency(sum.totalLabourExpense)}</BodyText>
                        <BodyText>Other: {formatCurrency(sum.otherExpense)}</BodyText>
                        <BodyText variant="bodyStrong">
                          Total Section Cost: {formatCurrency(sum.totalSectionCost)} (Budget:{' '}
                          {formatCurrency(sum.originalBudget)})
                        </BodyText>
                        <BodyText
                          style={{
                            color:
                              sum.budgetVariance >= 0 ? theme.colors.success : theme.colors.error,
                          }}
                        >
                          Budget Variance: {formatCurrency(sum.budgetVariance)}
                        </BodyText>
                      </View>
                      {sum.finalDescription ? (
                        <BodyText style={{ marginTop: 8 }}>{sum.finalDescription}</BodyText>
                      ) : null}
                      {sum.reopenReason ? (
                        <BodyText variant="caption" style={{ color: theme.colors.warning, marginTop: 6 }}>
                          Reopen audit note: {sum.reopenReason}
                        </BodyText>
                      ) : null}
                    </AppCard>
                  )
                )
              )}
              {section.status === 'completed' ? (
                <AppButton
                  title="Reopen Section (Preserves History)"
                  variant="outline"
                  onPress={() => setReopenModalOpen(true)}
                />
              ) : null}
            </View>
          )
        ) : null}
      </ScrollView>

      {/* Reopen Modal */}
      <Modal
        visible={reopenModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setReopenModalOpen(false)}
      >
        <View style={[styles.modalBackdrop, { backgroundColor: theme.colors.overlay }]}>
          <AppCard style={{ width: '90%' }}>
            <TitleText variant="sectionTitle" style={{ marginBottom: 6 }}>
              Reopen Section
            </TitleText>
            <BodyText muted style={{ marginBottom: 12 }}>
              All existing daily logs, purchases, and completion summaries are preserved in the audit
              trail.
            </BodyText>
            <FormField
              label="Reason for reopening"
              placeholder="e.g. Additional waterproofing touch-up"
              value={reopenReason}
              onChangeText={setReopenReason}
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <AppButton
                title="Cancel"
                variant="outline"
                onPress={() => setReopenModalOpen(false)}
                style={{ flex: 1 }}
              />
              <AppButton
                title="Reopen"
                loading={reopenMutation.isPending}
                onPress={() => reopenMutation.mutate()}
                style={{ flex: 1 }}
              />
            </View>
          </AppCard>
        </View>
      </Modal>

      {/* Full-Screen Photo Preview Modal */}
      <Modal
        visible={Boolean(previewPhotoUrl)}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewPhotoUrl(null)}
      >
        <View style={[styles.previewBackdrop, { backgroundColor: 'rgba(0,0,0,0.92)' }]}>
          <Pressable
            onPress={() => setPreviewPhotoUrl(null)}
            style={styles.previewClose}
          >
            <X size={26} color="#FFFFFF" />
          </Pressable>
          {previewPhotoUrl ? (
            <Image source={{ uri: previewPhotoUrl }} style={styles.fullImg} resizeMode="contain" />
          ) : null}
        </View>
      </Modal>

      <QuickActionsSheet
        visible={quickActionsVisible}
        onClose={() => setQuickActionsVisible(false)}
        sectionId={sectionId}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 10,
  },
  backBtn: {
    padding: 8,
  },
  addBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBar: {
    paddingHorizontal: 12,
    gap: 16,
  },
  tabItem: {
    paddingVertical: 12,
  },
  scroll: {
    padding: 16,
    paddingBottom: 40,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  kpiCard: {
    width: '48.4%',
    padding: 12,
  },
  photoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  photoCard: {
    width: '48.4%',
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  photoImg: {
    width: '100%',
    height: 130,
  },
  modalBackdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  previewBackdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewClose: {
    position: 'absolute',
    top: 48,
    right: 20,
    zIndex: 10,
    padding: 10,
  },
  fullImg: {
    width: '100%',
    height: '80%',
  },
});
