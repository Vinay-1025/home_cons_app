import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import {
  FileText,
  HardHat,
  LogOut,
  Moon,
  Package,
  RefreshCw,
  Search,
  Settings,
  Sun,
  Users,
} from 'lucide-react-native';
import React, { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AppButton,
  AppCard,
  BodyText,
  EmptyState,
  LoadingState,
  StatusBadge,
  SubtitleText,
  TitleText,
} from '../../components/ui';
import { apiClient, extractApiError } from '../../services/api';
import { API_ENDPOINTS } from '../../services/endpoints';
import { logoutThunk } from '../../store/authSlice';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { triggerSyncThunk } from '../../store/networkSlice';
import { clearProjectData } from '../../store/projectSlice';
import { useTheme } from '../../theme/ThemeProvider';
import { formatCurrency, formatShortDate, statusLabel } from '../../utils/format';

type MoreSection = 'menu' | 'materials' | 'workers' | 'documents' | 'reports' | 'settings';

export default function MoreHubScreen() {
  const { theme, mode, preference, setPreference } = useTheme();
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user);
  const activeProjectId = useAppSelector((s) => s.auth.activeProjectId);
  const revision = useAppSelector((s) => s.projectData.revision);
  const { pendingSyncCount, isSyncing } = useAppSelector((s) => s.network);
  const [view, setView] = useState<MoreSection>('menu');
  const [reportMsg, setReportMsg] = useState<string | null>(null);

  const materialsQuery = useQuery({
    queryKey: ['materials', activeProjectId, revision],
    enabled: Boolean(activeProjectId) && view === 'materials',
    queryFn: async () => {
      const res = await apiClient.get(API_ENDPOINTS.projects.materials(activeProjectId!));
      return res.data.data;
    },
  });

  const workersQuery = useQuery({
    queryKey: ['workers', activeProjectId, revision],
    enabled: Boolean(activeProjectId) && view === 'workers',
    queryFn: async () => {
      const res = await apiClient.get(API_ENDPOINTS.projects.workers(activeProjectId!));
      return res.data.data;
    },
  });

  const documentsQuery = useQuery({
    queryKey: ['documents', activeProjectId, revision],
    enabled: Boolean(activeProjectId) && view === 'documents',
    queryFn: async () => {
      const res = await apiClient.get(API_ENDPOINTS.projects.documents(activeProjectId!));
      return res.data.data;
    },
  });

  const handlePreviewReport = async (reportType: string) => {
    if (!activeProjectId) return;
    try {
      const res = await apiClient.get(API_ENDPOINTS.projects.report(activeProjectId, reportType));
      const rep = res.data.data;
      setReportMsg(`${rep.title}: ${rep.rows.length} rows generated.`);
    } catch (err) {
      setReportMsg(extractApiError(err));
    }
  };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <View style={styles.innerContainer}>
        <View style={styles.header}>
          <View style={{ flex: 1, paddingRight: 8 }}>
            <TitleText variant="pageTitle">
              {view === 'menu' ? 'More & Tools' : statusLabel(view)}
            </TitleText>
            <SubtitleText small numberOfLines={1}>
              {user?.email}
            </SubtitleText>
          </View>
          {view !== 'menu' ? (
            <AppButton
              title="Back"
              variant="outline"
              onPress={() => setView('menu')}
              style={{ minHeight: 40, paddingHorizontal: 14 }}
            />
          ) : null}
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.innerContainer}>
        {view === 'menu' ? (
          <View style={{ gap: 10 }}>
            {[
              {
                key: 'materials' as const,
                title: 'Materials & Inventory',
                subtitle: 'Stock tracking, wastage & supplier price comparison',
                icon: Package,
                color: theme.colors.primary,
              },
              {
                key: 'workers' as const,
                title: 'Workers & Attendance',
                subtitle: 'Worker directory, daily wages & pending wage balances',
                icon: Users,
                color: theme.colors.accent,
              },
              {
                key: 'documents' as const,
                title: 'Documents & Receipts',
                subtitle: 'Protected Cloudinary files with signed time-limited URLs',
                icon: FileText,
                color: theme.colors.success,
              },
              {
                key: 'reports' as const,
                title: 'Reports & Export Center',
                subtitle: 'Overall, section, daily, weekly, stoppage & completion reports',
                icon: HardHat,
                color: theme.colors.warning,
              },
              {
                key: 'settings' as const,
                title: 'Settings, Theme & Sync',
                subtitle: 'Light / Dark / System theme, offline queue & account',
                icon: Settings,
                color: theme.colors.textSecondary,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <AppCard key={item.key} onPress={() => setView(item.key)}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <View
                      style={[
                        styles.iconWrap,
                        { backgroundColor: `${item.color}1F`, borderRadius: theme.radii.md },
                      ]}
                    >
                      <Icon size={20} color={item.color} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <TitleText variant="cardTitle">{item.title}</TitleText>
                      <BodyText variant="caption" muted>
                        {item.subtitle}
                      </BodyText>
                    </View>
                  </View>
                </AppCard>
              );
            })}

            <AppCard onPress={() => router.push('/modals/search' as never)}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View
                  style={[
                    styles.iconWrap,
                    { backgroundColor: theme.colors.infoSoft, borderRadius: theme.radii.md },
                  ]}
                >
                  <Search size={20} color={theme.colors.info} />
                </View>
                <View style={{ flex: 1 }}>
                  <TitleText variant="cardTitle">Global Project Search</TitleText>
                  <BodyText variant="caption" muted>
                    Search sections, logs, purchases, workers, documents & photos
                  </BodyText>
                </View>
              </View>
            </AppCard>
          </View>
        ) : view === 'materials' ? (
          materialsQuery.isLoading ? (
            <LoadingState />
          ) : (
            <View style={{ gap: 12 }}>
              <AppButton
                title="+ Record Material Purchase"
                onPress={() => router.push('/modals/add-purchase' as never)}
              />
              <TitleText variant="sectionTitle">Supplier Price Comparison</TitleText>
              {(materialsQuery.data?.priceComparison ?? []).length === 0 ? (
                <EmptyState
                  title="No purchase price history yet"
                  description="Record purchases to compare unit prices across suppliers."
                />
              ) : (
                materialsQuery.data.priceComparison.map(
                  (
                    p: {
                      displayName: string;
                      _id: { supplierName?: string };
                      avgUnitPrice: number;
                      minUnitPrice: number;
                      maxUnitPrice: number;
                      unit: string;
                    },
                    i: number
                  ) => (
                    <AppCard key={`${p.displayName}-${i}`}>
                      <TitleText variant="cardTitle">{p.displayName}</TitleText>
                      <BodyText variant="caption" muted>
                        Supplier: {p._id.supplierName || 'General'} • Unit: {p.unit}
                      </BodyText>
                      <BodyText variant="bodyMedium" style={{ marginTop: 4 }}>
                        Avg: {formatCurrency(p.avgUnitPrice)} (Min {formatCurrency(p.minUnitPrice)} – Max{' '}
                        {formatCurrency(p.maxUnitPrice)})
                      </BodyText>
                    </AppCard>
                  )
                )
              )}
            </View>
          )
        ) : view === 'workers' ? (
          workersQuery.isLoading ? (
            <LoadingState />
          ) : (
            <View style={{ gap: 10 }}>
              <AppButton
                title="+ Record Attendance / Add Worker"
                onPress={() => router.push('/modals/add-attendance' as never)}
              />
              {(workersQuery.data ?? []).length === 0 ? (
                <EmptyState
                  title="No workers in directory"
                  description="Add workers and log daily attendance without duplicate profiles across sections."
                />
              ) : (
                workersQuery.data.map(
                  (w: {
                    _id: string;
                    name: string;
                    workCategory: string;
                    dailyWage: number;
                    daysWorked: number;
                    totalEarned: number;
                    pendingWages: number;
                    isActive: boolean;
                  }) => (
                    <AppCard key={w._id}>
                      <View style={styles.rowBetween}>
                        <TitleText variant="cardTitle">{w.name}</TitleText>
                        <StatusBadge
                          label={w.isActive ? 'Active' : 'Inactive'}
                          tone={w.isActive ? 'success' : 'neutral'}
                        />
                      </View>
                      <BodyText variant="caption" muted>
                        {w.workCategory} • Wage: {formatCurrency(w.dailyWage)}/day • {w.daysWorked}{' '}
                        days worked
                      </BodyText>
                      <View style={[styles.rowBetween, { marginTop: 6 }]}>
                        <BodyText variant="caption">
                          Earned: {formatCurrency(w.totalEarned)}
                        </BodyText>
                        <BodyText
                          variant="caption"
                          style={{
                            color: w.pendingWages > 0 ? theme.colors.error : theme.colors.success,
                          }}
                        >
                          Pending: {formatCurrency(w.pendingWages)}
                        </BodyText>
                      </View>
                    </AppCard>
                  )
                )
              )}
            </View>
          )
        ) : view === 'documents' ? (
          documentsQuery.isLoading ? (
            <LoadingState />
          ) : (
            <View style={{ gap: 10 }}>
              <AppButton
                title="+ Upload Document / Receipt"
                onPress={() => router.push('/modals/upload-evidence' as never)}
              />
              {(documentsQuery.data ?? []).length === 0 ? (
                <EmptyState
                  title="No documents uploaded"
                  description="Receipts, agreements, approvals, and site plans are stored privately in Cloudinary."
                />
              ) : (
                documentsQuery.data.map(
                  (d: {
                    _id: string;
                    title: string;
                    category: string;
                    documentDate?: string;
                    signedUrl?: string;
                  }) => (
                    <AppCard
                      key={d._id}
                      onPress={() => {
                        if (d.signedUrl) void Linking.openURL(d.signedUrl);
                      }}
                    >
                      <View style={styles.rowBetween}>
                        <TitleText variant="cardTitle">{d.title}</TitleText>
                        <StatusBadge label={statusLabel(d.category)} tone="info" />
                      </View>
                      <BodyText variant="caption" muted style={{ marginTop: 4 }}>
                        {formatShortDate(d.documentDate)} • Tap to view via signed Cloudinary URL
                      </BodyText>
                    </AppCard>
                  )
                )
              )}
            </View>
          )
        ) : view === 'reports' ? (
          <View style={{ gap: 10 }}>
            {reportMsg ? (
              <AppCard style={{ backgroundColor: theme.colors.infoSoft }}>
                <BodyText>{reportMsg}</BodyText>
              </AppCard>
            ) : null}
            {[
              'overall',
              'section',
              'daily_work',
              'weekly',
              'monthly',
              'work_stoppage',
              'labour',
              'material_purchase',
              'supplier',
              'expense',
              'cash_flow',
              'outstanding_payment',
              'budget_variance',
              'completion',
            ].map((rt) => (
              <AppCard key={rt} onPress={() => void handlePreviewReport(rt)}>
                <View style={styles.rowBetween}>
                  <TitleText variant="cardTitle">{statusLabel(rt)} Report</TitleText>
                  <StatusBadge label="Generate" tone="info" />
                </View>
              </AppCard>
            ))}
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            <AppCard>
              <TitleText variant="cardTitle" style={{ marginBottom: 8 }}>
                Appearance
              </TitleText>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {(['light', 'dark', 'system'] as const).map((pref) => (
                  <AppButton
                    key={pref}
                    title={statusLabel(pref)}
                    variant={preference === pref ? 'primary' : 'outline'}
                    onPress={() => void setPreference(pref)}
                    style={{ flex: 1, minHeight: 40 }}
                  />
                ))}
              </View>
              <BodyText variant="caption" muted style={{ marginTop: 8 }}>
                Active theme: {statusLabel(mode)}
              </BodyText>
            </AppCard>

            <AppCard>
              <TitleText variant="cardTitle" style={{ marginBottom: 6 }}>
                Offline Sync Queue
              </TitleText>
              <BodyText muted style={{ marginBottom: 10 }}>
                Pending items waiting for sync: {pendingSyncCount}
              </BodyText>
              <AppButton
                title={isSyncing ? 'Syncing...' : 'Sync Now'}
                variant="secondary"
                disabled={!activeProjectId || isSyncing}
                onPress={() => activeProjectId && void dispatch(triggerSyncThunk(activeProjectId))}
              />
            </AppCard>

            <AppCard>
              <TitleText variant="cardTitle" style={{ marginBottom: 8 }}>
                Project Management
              </TitleText>
              <AppButton
                title="Create or Switch Project"
                variant="outline"
                onPress={() => router.push('/modals/create-project' as never)}
              />
            </AppCard>

            <AppButton
              title="Sign Out"
              variant="danger"
              onPress={async () => {
                await dispatch(logoutThunk());
                dispatch(clearProjectData());
                router.replace('/(auth)/login');
              }}
            />
          </View>
        )}
        </View>
      </ScrollView>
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
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  scroll: {
    padding: 16,
    paddingBottom: 40,
  },
  iconWrap: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
});
