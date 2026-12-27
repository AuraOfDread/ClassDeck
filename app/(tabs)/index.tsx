import { Ionicons } from '@expo/vector-icons';
import { useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useState, type ComponentProps } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { InlineBanner, RoleBadge, usePalette } from '@/components/AcademicUI';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';

type IconName = ComponentProps<typeof Ionicons>['name'];

export default function DashboardScreen() {
  const palette = usePalette();
  const router = useRouter();
  const { user, profile } = useAuth();

  const [subjectCount, setSubjectCount] = useState<number | null>(null);
  const [yearName, setYearName] = useState<string | null>(null);
  const [batchName, setBatchName] = useState<string | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);

  const loadDashboardSummary = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoadingSummary(true);
      }
      setConnectionError(null);

      try {
        const subjectPromise = supabase
          .from('subjects')
          .select('id', { count: 'exact', head: true });

        const yearPromise =
          profile?.role === 'student' && profile.year_id
            ? supabase
                .from('academic_years')
                .select('name')
                .eq('id', profile.year_id)
                .maybeSingle()
            : Promise.resolve({ data: null, error: null });

        const batchPromise =
          profile?.role === 'student' && profile.batch_id
            ? supabase
                .from('batches')
                .select('name')
                .eq('id', profile.batch_id)
                .maybeSingle()
            : Promise.resolve({ data: null, error: null });

        const [subjectsRes, yearRes, batchRes] = await Promise.all([
          subjectPromise,
          yearPromise,
          batchPromise,
        ]);

        if (subjectsRes.error) {
          setConnectionError(subjectsRes.error.message);
          setSubjectCount(null);
        } else {
          setSubjectCount(subjectsRes.count ?? 0);
        }

        if (yearRes.data && 'name' in yearRes.data) {
          setYearName(yearRes.data.name);
        } else {
          setYearName(null);
        }

        if (batchRes.data && 'name' in batchRes.data) {
          setBatchName(batchRes.data.name);
        } else {
          setBatchName(null);
        }
      } catch (err) {
        setConnectionError(
          err instanceof Error ? err.message : 'Unable to connect to Supabase.'
        );
        setSubjectCount(null);
      } finally {
        setLoadingSummary(false);
        setRefreshing(false);
      }
    },
    [profile?.batch_id, profile?.role, profile?.year_id]
  );

  useEffect(() => {
    loadDashboardSummary(false);
  }, [loadDashboardSummary]);

  const displayName =
    profile?.full_name?.trim() || user?.displayName || user?.email?.split('@')[0] || 'Scholar';
  const role = profile?.role ?? 'student';
  const canUpload = role === 'faculty' || role === 'admin';
  const isConnected = !loadingSummary && !connectionError && subjectCount !== null;

  const quickActions: {
    key: string;
    title: string;
    subtitle: string;
    icon: IconName;
    tint: string;
    bg: string;
    href: Href;
  }[] = [
    {
      key: 'bookmarks',
      title: 'Saved Bookmarks',
      subtitle: 'Pinned PDFs & notes (Phase 2)',
      icon: 'bookmark-outline',
      tint: palette.primary,
      bg: palette.primarySoft,
      href: '/(tabs)/bookmarks' as Href,
    },
    ...(canUpload
      ? [
          {
            key: 'upload',
            title: 'Upload Materials',
            subtitle: 'Publish to year & batch (Phase 2)',
            icon: 'cloud-upload-outline' as IconName,
            tint: palette.roleFaculty,
            bg: palette.roleFacultySoft,
            href: '/(tabs)/upload' as Href,
          },
        ]
      : []),
    {
      key: 'profile',
      title: 'Account & Placement',
      subtitle:
        role === 'student' ? 'Manage your year & batch' : 'View account & demo role',
      icon: 'person-circle-outline',
      tint: palette.roleAdmin,
      bg: palette.roleAdminSoft,
      href: '/(tabs)/profile' as Href,
    },
  ];

  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={styles.scrollContent}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => loadDashboardSummary(true)}
          tintColor={palette.primary}
          colors={[palette.primary]}
        />
      }>
      <View style={styles.container}>
        <View
          style={[
            styles.welcomeCard,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
              shadowColor: palette.shadow,
            },
          ]}>
          <View style={styles.welcomeHeader}>
            <View style={styles.welcomeTextCol}>
              <Text style={[styles.greeting, { color: palette.textMuted }]}>Welcome back</Text>
              <Text style={[styles.name, { color: palette.text }]} numberOfLines={2}>
                {displayName}
              </Text>
              <View style={styles.badgeRow}>
                <RoleBadge role={role} />
                {role === 'student' ? (
                  <View
                    style={[
                      styles.placementPill,
                      { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
                    ]}>
                    <Ionicons name="calendar-outline" size={13} color={palette.textSecondary} />
                    <Text style={[styles.placementText, { color: palette.textSecondary }]}>
                      {yearName ?? 'Year pending'} · {batchName ?? 'Batch pending'}
                    </Text>
                  </View>
                ) : null}
              </View>
            </View>
            <View style={[styles.heroIconWrap, { backgroundColor: palette.primarySoft }]}>
              <Ionicons name="school-outline" size={28} color={palette.primary} />
            </View>
          </View>
        </View>

        <View
          style={[
            styles.card,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
              shadowColor: palette.shadow,
            },
          ]}>
          <View style={styles.cardHeader}>
            <View style={styles.cardTitleGroup}>
              <View style={[styles.cardIconWrap, { backgroundColor: palette.accentSoft }]}>
                <Ionicons name="server-outline" size={18} color={palette.accent} />
              </View>
              <View>
                <Text style={[styles.cardTitle, { color: palette.text }]}>
                  Supabase Connection
                </Text>
                <Text style={[styles.cardSubtitle, { color: palette.textMuted }]}>
                  PostgreSQL · public.subjects
                </Text>
              </View>
            </View>

            <Pressable
              onPress={() => loadDashboardSummary(true)}
              disabled={loadingSummary || refreshing}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Refresh Supabase summary"
              style={({ pressed }) => [
                styles.refreshBtn,
                {
                  backgroundColor: palette.surfaceMuted,
                  borderColor: palette.border,
                  opacity: loadingSummary || refreshing ? 0.55 : pressed ? 0.8 : 1,
                },
              ]}>
              <Ionicons name="refresh-outline" size={16} color={palette.text} />
            </Pressable>
          </View>

          {connectionError ? (
            <View style={styles.statusErrorWrap}>
              <InlineBanner tone="error" message={connectionError} />
            </View>
          ) : null}

          <View
            style={[
              styles.metricRow,
              { backgroundColor: palette.background, borderColor: palette.border },
            ]}>
            <View style={styles.metricLeft}>
              <View style={styles.statusPillRow}>
                <View
                  style={[
                    styles.statusDot,
                    {
                      backgroundColor: loadingSummary
                        ? palette.warning
                        : isConnected
                          ? palette.accent
                          : palette.danger,
                    },
                  ]}
                />
                <Text
                  style={[
                    styles.statusLabel,
                    {
                      color: loadingSummary
                        ? palette.warning
                        : isConnected
                          ? palette.accent
                          : palette.danger,
                    },
                  ]}>
                  {loadingSummary
                    ? 'Checking database...'
                    : isConnected
                      ? 'Connected'
                      : 'Connection issue'}
                </Text>
              </View>
              <Text style={[styles.metricCaption, { color: palette.textMuted }]}>
                Total subjects available in PostgreSQL
              </Text>
            </View>

            <View style={styles.metricRight}>
              {loadingSummary ? (
                <ActivityIndicator size="small" color={palette.primary} />
              ) : (
                <Text style={[styles.metricNumber, { color: palette.text }]}>
                  {subjectCount !== null ? subjectCount : '—'}
                </Text>
              )}
              <Text style={[styles.metricUnit, { color: palette.textMuted }]}>
                {subjectCount === 1 ? 'subject' : 'subjects'}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.sectionBlock}>
          <Text style={[styles.sectionHeading, { color: palette.textSecondary }]}>
            Workspace
          </Text>
          <View style={styles.actionGrid}>
            {quickActions.map((action) => (
              <Pressable
                key={action.key}
                onPress={() => router.push(action.href)}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.actionCard,
                  {
                    backgroundColor: palette.surface,
                    borderColor: palette.border,
                    shadowColor: palette.shadow,
                    opacity: pressed ? 0.88 : 1,
                  },
                ]}>
                <View style={[styles.actionIconWrap, { backgroundColor: action.bg }]}>
                  <Ionicons name={action.icon} size={20} color={action.tint} />
                </View>
                <View style={styles.actionTextCol}>
                  <Text style={[styles.actionTitle, { color: palette.text }]}>{action.title}</Text>
                  <Text style={[styles.actionSubtitle, { color: palette.textMuted }]}>
                    {action.subtitle}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
              </Pressable>
            ))}
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  container: {
    width: '100%',
    maxWidth: 920,
    alignSelf: 'center',
    gap: 16,
  },
  welcomeCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 20,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 16,
    elevation: 2,
  },
  welcomeHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 14,
  },
  welcomeTextCol: {
    flex: 1,
    gap: 4,
  },
  greeting: {
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  name: {
    fontSize: 26,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  placementPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  placementText: {
    fontSize: 12,
    fontWeight: '600',
  },
  heroIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 18,
    gap: 14,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 16,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  cardTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  cardIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  cardSubtitle: {
    fontSize: 12,
    marginTop: 1,
  },
  refreshBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusErrorWrap: {
    marginTop: 2,
  },
  metricRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  metricLeft: {
    flex: 1,
    gap: 4,
  },
  statusPillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 999,
  },
  statusLabel: {
    fontSize: 14,
    fontWeight: '700',
  },
  metricCaption: {
    fontSize: 12,
    lineHeight: 17,
  },
  metricRight: {
    alignItems: 'flex-end',
    minWidth: 68,
  },
  metricNumber: {
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.8,
  },
  metricUnit: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  sectionBlock: {
    gap: 10,
  },
  sectionHeading: {
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    paddingHorizontal: 4,
  },
  actionGrid: {
    gap: 10,
  },
  actionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 1,
  },
  actionIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionTextCol: {
    flex: 1,
    gap: 2,
  },
  actionTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  actionSubtitle: {
    fontSize: 13,
  },
});
