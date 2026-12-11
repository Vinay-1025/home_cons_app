import { router } from 'expo-router';
import { Archive, ArrowDown, ArrowUp, ChevronRight, RotateCcw } from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AppButton,
  AppCard,
  BodyText,
  EmptyState,
  HorizontalChipBar,
  LoadingState,
  ProgressBar,
  StatusBadge,
  SubtitleText,
  TitleText,
} from '../../components/ui';
import { apiClient } from '../../services/api';
import { API_ENDPOINTS } from '../../services/endpoints';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { syncAllProjectViews } from '../../store/mutationSync';
import { fetchSectionsThunk, SectionRecord } from '../../store/projectSlice';
import { useTheme } from '../../theme/ThemeProvider';
import { formatCurrency, formatShortDate, statusLabel } from '../../utils/format';

export default function SectionsStructureScreen() {
  const { theme } = useTheme();
  const dispatch = useAppDispatch();
  const activeProjectId = useAppSelector((s) => s.auth.activeProjectId);
  const reduxSections = useAppSelector((s) => s.projectData.sections);
  const [filter, setFilter] = useState<'active' | 'completed' | 'archived'>('active');
  const [refreshing, setRefreshing] = useState(false);

  const loadSections = async () => {
    if (!activeProjectId) return;
    setRefreshing(true);
    try {
      await dispatch(
        fetchSectionsThunk({ projectId: activeProjectId, includeArchived: filter === 'archived' })
      );
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (activeProjectId) {
      void dispatch(
        fetchSectionsThunk({ projectId: activeProjectId, includeArchived: filter === 'archived' })
      );
    }
  }, [activeProjectId, filter, dispatch]);

  const filteredSections = useMemo(() => {
    if (filter === 'archived') return reduxSections.filter((s) => s.isArchived);
    if (filter === 'completed')
      return reduxSections.filter((s) => !s.isArchived && s.status === 'completed');
    return reduxSections.filter((s) => !s.isArchived);
  }, [reduxSections, filter]);

  const topLevel = useMemo(
    () => filteredSections.filter((s) => !s.parentSectionId),
    [filteredSections]
  );

  const childrenOf = (parentId: string) =>
    filteredSections.filter((s) => s.parentSectionId === parentId);

  const moveSection = async (idx: number, delta: number) => {
    if (!activeProjectId) return;
    const targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= topLevel.length) return;
    const copy = [...topLevel];
    const [moved] = copy.splice(idx, 1);
    copy.splice(targetIdx, 0, moved);
    await apiClient.patch(API_ENDPOINTS.projects.sectionReorder(activeProjectId), {
      items: copy.map((s, i) => ({ sectionId: s._id, order: i })),
    });
    await syncAllProjectViews(activeProjectId);
  };

  const confirmArchive = (sec: SectionRecord) => {
    if (!activeProjectId) return;
    Alert.alert(
      'Archive Section',
      `Archive "${sec.name}"? All historical logs and financials remain preserved.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Archive',
          style: 'destructive',
          onPress: async () => {
            await apiClient.post(API_ENDPOINTS.projects.sectionArchive(activeProjectId, sec._id));
            await syncAllProjectViews(activeProjectId);
          },
        },
      ]
    );
  };

  const renderSectionCard = (
    sec: SectionRecord,
    idx: number,
    isChild = false,
    siblingCount = 1
  ) => (
    <AppCard
      key={sec._id}
      style={[
        styles.card,
        isChild && {
          marginLeft: 16,
          borderLeftWidth: 3,
          borderLeftColor: sec.color || theme.colors.accent,
        },
      ]}
      onPress={() => router.push(`/section/${sec._id}` as never)}
    >
      <View style={styles.cardTop}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
          <View
            style={{
              width: 12,
              height: 12,
              borderRadius: 6,
              backgroundColor: sec.color || theme.colors.primary,
            }}
          />
          <TitleText variant="cardTitle" numberOfLines={1} style={{ flex: 1 }}>
            {sec.name}
          </TitleText>
        </View>
        <StatusBadge
          label={statusLabel(sec.status)}
          tone={
            sec.status === 'completed'
              ? 'success'
              : sec.status === 'in_progress'
              ? 'info'
              : sec.status === 'on_hold'
              ? 'warning'
              : 'neutral'
          }
        />
      </View>

      {sec.description ? (
        <BodyText variant="caption" muted numberOfLines={2} style={{ marginTop: 6 }}>
          {sec.description}
        </BodyText>
      ) : null}

      <View style={{ marginTop: 10 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
          <BodyText variant="caption" muted>
            Budget: {formatCurrency(sec.estimatedBudget)}
          </BodyText>
          <BodyText variant="caption" muted>
            {sec.progress}%
          </BodyText>
        </View>
        <ProgressBar progress={sec.progress} color={sec.color || theme.colors.primary} />
      </View>

      <View style={styles.cardFooter}>
        <BodyText variant="caption" muted style={{ flex: 1 }} numberOfLines={1}>
          {sec.startDate ? `Start: ${formatShortDate(sec.startDate)}` : 'Flexible schedule'}
        </BodyText>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          {!isChild && filter === 'active' && siblingCount > 1 ? (
            <>
              <Pressable
                hitSlop={6}
                onPress={(e) => {
                  e.stopPropagation();
                  void moveSection(idx, -1);
                }}
                style={styles.smallIconBtn}
              >
                <ArrowUp size={16} color={theme.colors.textSecondary} />
              </Pressable>
              <Pressable
                hitSlop={6}
                onPress={(e) => {
                  e.stopPropagation();
                  void moveSection(idx, 1);
                }}
                style={styles.smallIconBtn}
              >
                <ArrowDown size={16} color={theme.colors.textSecondary} />
              </Pressable>
            </>
          ) : null}
          {!sec.isArchived ? (
            <Pressable
              hitSlop={6}
              onPress={(e) => {
                e.stopPropagation();
                confirmArchive(sec);
              }}
              style={styles.smallIconBtn}
            >
              <Archive size={16} color={theme.colors.textSecondary} />
            </Pressable>
          ) : (
            <View style={styles.smallIconBtn}>
              <RotateCcw size={16} color={theme.colors.accent} />
            </View>
          )}
          <ChevronRight size={18} color={theme.colors.textSecondary} />
        </View>
      </View>
    </AppCard>
  );

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <View style={styles.innerContainer}>
        <View style={styles.header}>
          <View style={{ flex: 1, paddingRight: 8 }}>
            <TitleText variant="pageTitle" numberOfLines={1}>
              Construction Structure
            </TitleText>
            <SubtitleText small numberOfLines={1}>
              User-defined sections & sub-phases
            </SubtitleText>
          </View>
          <AppButton
            title="+ Section"
            onPress={() => router.push('/modals/create-section' as never)}
            style={{ minHeight: 40, paddingHorizontal: 14 }}
          />
        </View>

        <View style={{ paddingHorizontal: 16 }}>
          <HorizontalChipBar
            options={['active', 'completed', 'archived'] as const}
            selected={filter}
            onSelect={setFilter}
            renderLabel={statusLabel}
          />
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void loadSections()}
            tintColor={theme.colors.primary}
          />
        }
      >
        <View style={styles.innerContainer}>
          {!activeProjectId ? (
            <EmptyState
              title="No active project"
              description="Create a house project from Home first."
            />
          ) : refreshing && filteredSections.length === 0 ? (
            <LoadingState label="Loading construction structure..." />
          ) : filteredSections.length === 0 ? (
            <EmptyState
              title="No sections found"
              description="Add custom sections like Basement, Ground Floor, Columns, Electrical, or Painting."
              actionTitle="Create Section"
              onAction={() => router.push('/modals/create-section' as never)}
            />
          ) : (
            <View style={{ gap: 10 }}>
              {topLevel.map((sec, idx) => (
                <React.Fragment key={sec._id}>
                  {renderSectionCard(sec, idx, false, topLevel.length)}
                  {childrenOf(sec._id).map((child, cIdx) =>
                    renderSectionCard(child, cIdx, true, childrenOf(sec._id).length)
                  )}
                </React.Fragment>
              ))}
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
    paddingBottom: 10,
  },
  scroll: {
    paddingHorizontal: 16,
    paddingBottom: 40,
  },
  card: {
    padding: 14,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
  },
  smallIconBtn: {
    minWidth: 34,
    minHeight: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
