import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  FormInput,
  InlineBanner,
  PrimaryButton,
  usePalette,
} from '@/components/AcademicUI';
import { useAuth } from '@/context/AuthContext';
import { useNotifications } from '@/context/NotificationsContext';
import { fetchCourses } from '@/lib/courses';
import { formatUploadDate } from '@/lib/format';
import { createNotification, fetchNotificationsForProfile } from '@/lib/notifications';
import { supabase } from '@/lib/supabase';
import type { AcademicYear, Batch, Course, Notification } from '@/types/database';

function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatUploadDate(iso);
}

export default function NotificationsScreen() {
  const palette = usePalette();
  const router = useRouter();
  const { profile } = useAuth();
  const { markAllAsRead, refreshUnreadCount } = useNotifications();

  const isStaff = profile?.role === 'faculty' || profile?.role === 'admin';

  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [previousSeenAt, setPreviousSeenAt] = useState<string | null>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [years, setYears] = useState<AcademicYear[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);

  const [showComposer, setShowComposer] = useState(false);
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annCourseId, setAnnCourseId] = useState<string | null>(null); // null = All Courses
  const [annYearId, setAnnYearId] = useState<string | null>(null); // null = All Years
  const [annBatchId, setAnnBatchId] = useState<string | null>(null); // null = All Batches
  const [posting, setPosting] = useState(false);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ tone: 'success' | 'error'; message: string } | null>(
    null
  );

  const loadFeed = useCallback(
    async (isRefresh = false, markRead = false) => {
      if (!profile) {
        setLoading(false);
        return;
      }

      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setErrorMessage(null);

      try {
        const [rows, coursesList, yearsRes, batchesRes] = await Promise.all([
          fetchNotificationsForProfile(profile),
          fetchCourses(),
          supabase
            .from('academic_years')
            .select('id, name, sort_order')
            .order('sort_order', { ascending: true })
            .order('name', { ascending: true }),
          supabase.from('batches').select('id, year_id, name').order('name', { ascending: true }),
        ]);

        if (yearsRes.error) throw new Error(yearsRes.error.message);
        if (batchesRes.error) throw new Error(batchesRes.error.message);

        setNotifications(rows);
        setCourses(coursesList);
        setYears((yearsRes.data as AcademicYear[] | null) ?? []);
        setBatches((batchesRes.data as Batch[] | null) ?? []);

        if (markRead) {
          const prevSeen = await markAllAsRead();
          setPreviousSeenAt(prevSeen);
        } else {
          await refreshUnreadCount();
        }
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : 'Unable to load notifications.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [markAllAsRead, profile, refreshUnreadCount]
  );

  useFocusEffect(
    useCallback(() => {
      loadFeed(false, true);
    }, [loadFeed])
  );

  const coursesById = useMemo(() => {
    const map: Record<string, Course> = {};
    for (const c of courses) map[c.id] = c;
    return map;
  }, [courses]);

  const yearsById = useMemo(() => {
    const map: Record<string, AcademicYear> = {};
    for (const y of years) map[y.id] = y;
    return map;
  }, [years]);

  const batchesById = useMemo(() => {
    const map: Record<string, Batch> = {};
    for (const b of batches) map[b.id] = b;
    return map;
  }, [batches]);

  const targetBatches = useMemo(
    () => (annYearId ? batches.filter((b) => b.year_id === annYearId) : []),
    [annYearId, batches]
  );

  const handlePostAnnouncement = async () => {
    if (!profile) return;
    setBanner(null);

    if (!annTitle.trim()) {
      setBanner({ tone: 'error', message: 'Please enter an announcement title.' });
      return;
    }
    if (!annBody.trim()) {
      setBanner({ tone: 'error', message: 'Please enter a message for the announcement.' });
      return;
    }

    setPosting(true);
    try {
      const created = await createNotification({
        title: annTitle.trim(),
        body: annBody.trim(),
        courseId: annCourseId,
        yearId: annYearId,
        batchId: annYearId ? annBatchId : null,
        createdBy: profile.firebase_uid,
      });

      setNotifications((prev) => [created, ...prev]);
      setAnnTitle('');
      setAnnBody('');
      setAnnCourseId(null);
      setAnnYearId(null);
      setAnnBatchId(null);
      setShowComposer(false);
      await markAllAsRead();
      setBanner({ tone: 'success', message: 'Announcement posted.' });
    } catch (err) {
      setBanner({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Could not post announcement.',
      });
    } finally {
      setPosting(false);
    }
  };

  const getAudienceLabel = (item: Notification): string => {
    const parts: string[] = [];
    if (item.course_id) {
      parts.push(coursesById[item.course_id]?.code ?? 'Course');
    }
    if (item.year_id) {
      parts.push(yearsById[item.year_id]?.name ?? 'Year');
      parts.push(item.batch_id ? (batchesById[item.batch_id]?.name ?? 'Batch') : 'All Batches');
    }
    if (parts.length === 0) {
      return 'Global · All Users';
    }
    if (!item.year_id) {
      return `${parts[0]} · All Years`;
    }
    return parts.join(' · ');
  };

  const wasUnread = (item: Notification): boolean => {
    if (!previousSeenAt) return true;
    const prevMs = new Date(previousSeenAt).getTime();
    const createdMs = new Date(item.created_at).getTime();
    return !Number.isNaN(prevMs) && !Number.isNaN(createdMs) && createdMs > prevMs;
  };

  return (
    <ScrollView
      style={[styles.flex, { backgroundColor: palette.background }]}
      contentContainerStyle={styles.scrollContent}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => loadFeed(true, true)}
          tintColor={palette.primary}
          colors={[palette.primary]}
        />
      }>
      <View style={styles.container}>
        <View style={styles.topActionsRow}>
          <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
            {isStaff
              ? 'All course alerts, material uploads, and announcements'
              : 'Alerts targeted to your course, academic year, and batch'}
          </Text>
          {isStaff ? (
            <Pressable
              onPress={() => {
                setBanner(null);
                setShowComposer((prev) => !prev);
              }}
              accessibilityRole="button"
              style={[
                styles.announceBtn,
                {
                  backgroundColor: showComposer ? palette.surfaceMuted : palette.primary,
                  borderColor: showComposer ? palette.border : palette.primary,
                },
              ]}>
              <Ionicons
                name={showComposer ? 'close-outline' : 'megaphone-outline'}
                size={16}
                color={showComposer ? palette.text : palette.primaryText}
              />
              <Text
                style={[
                  styles.announceBtnText,
                  { color: showComposer ? palette.text : palette.primaryText },
                ]}>
                {showComposer ? 'Close' : 'Announce'}
              </Text>
            </Pressable>
          ) : null}
        </View>

        {errorMessage ? <InlineBanner tone="error" message={errorMessage} /> : null}
        {banner ? <InlineBanner tone={banner.tone} message={banner.message} /> : null}

        {isStaff && showComposer ? (
          <View
            style={[
              styles.composerCard,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}>
            <Text style={[styles.composerTitle, { color: palette.text }]}>
              Post Class Announcement
            </Text>

            <FormInput
              label="Title *"
              placeholder="e.g., Lab Viva Scheduled for Friday"
              value={annTitle}
              onChangeText={setAnnTitle}
              editable={!posting}
            />

            <FormInput
              label="Message *"
              placeholder="Share timing, syllabus updates, or reminders..."
              value={annBody}
              onChangeText={setAnnBody}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
              style={styles.multiline}
              editable={!posting}
            />

            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                Target course
              </Text>
              <View style={styles.chipGrid}>
                <Pressable
                  onPress={() => setAnnCourseId(null)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor:
                        annCourseId === null ? palette.accentSoft : palette.background,
                      borderColor: annCourseId === null ? palette.accent : palette.border,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.chipText,
                      { color: annCourseId === null ? palette.accent : palette.textSecondary },
                    ]}>
                    All Courses
                  </Text>
                </Pressable>
                {courses.map((c) => {
                  const selected = annCourseId === c.id;
                  return (
                    <Pressable
                      key={c.id}
                      onPress={() => setAnnCourseId(c.id)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: selected ? palette.accentSoft : palette.background,
                          borderColor: selected ? palette.accent : palette.border,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.chipText,
                          { color: selected ? palette.accent : palette.textSecondary },
                        ]}>
                        {c.code}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                Target academic year
              </Text>
              <View style={styles.chipGrid}>
                <Pressable
                  onPress={() => {
                    setAnnYearId(null);
                    setAnnBatchId(null);
                  }}
                  style={[
                    styles.chip,
                    {
                      backgroundColor:
                        annYearId === null ? palette.primarySoft : palette.background,
                      borderColor: annYearId === null ? palette.primary : palette.border,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.chipText,
                      { color: annYearId === null ? palette.primary : palette.textSecondary },
                    ]}>
                    All Years
                  </Text>
                </Pressable>
                {years.map((y) => {
                  const selected = annYearId === y.id;
                  return (
                    <Pressable
                      key={y.id}
                      onPress={() => {
                        setAnnYearId(y.id);
                        setAnnBatchId(null);
                      }}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: selected ? palette.primarySoft : palette.background,
                          borderColor: selected ? palette.primary : palette.border,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.chipText,
                          { color: selected ? palette.primary : palette.textSecondary },
                        ]}>
                        {y.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {annYearId ? (
              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                  Target batch
                </Text>
                <View style={styles.chipGrid}>
                  <Pressable
                    onPress={() => setAnnBatchId(null)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor:
                          annBatchId === null ? palette.primarySoft : palette.background,
                        borderColor: annBatchId === null ? palette.primary : palette.border,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.chipText,
                        {
                          color: annBatchId === null ? palette.primary : palette.textSecondary,
                        },
                      ]}>
                      All Batches
                    </Text>
                  </Pressable>
                  {targetBatches.map((b) => {
                    const selected = annBatchId === b.id;
                    return (
                      <Pressable
                        key={b.id}
                        onPress={() => setAnnBatchId(b.id)}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: selected ? palette.primarySoft : palette.background,
                            borderColor: selected ? palette.primary : palette.border,
                          },
                        ]}>
                        <Text
                          style={[
                            styles.chipText,
                            { color: selected ? palette.primary : palette.textSecondary },
                          ]}>
                          {b.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}

            <PrimaryButton
              label="Send Announcement"
              icon="send-outline"
              onPress={handlePostAnnouncement}
              loading={posting}
            />
          </View>
        ) : null}

        {loading ? (
          <View
            style={[
              styles.stateCard,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}>
            <ActivityIndicator size="small" color={palette.primary} />
            <Text style={[styles.stateText, { color: palette.textMuted }]}>
              Loading notifications...
            </Text>
          </View>
        ) : notifications.length === 0 ? (
          <View
            style={[
              styles.stateCard,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}>
            <View style={[styles.emptyIconWrap, { backgroundColor: palette.primarySoft }]}>
              <Ionicons name="notifications-off-outline" size={28} color={palette.primary} />
            </View>
            <Text style={[styles.emptyTitle, { color: palette.text }]}>All caught up</Text>
            <Text style={[styles.emptySubtitle, { color: palette.textMuted }]}>
              New study material uploads and class announcements will appear here.
            </Text>
          </View>
        ) : (
          <View style={styles.listGap}>
            {notifications.map((item) => {
              const isMaterialAlert = Boolean(item.subject_id);
              const unreadHighlight = wasUnread(item);
              const canNavigate = Boolean(item.subject_id);

              return (
                <Pressable
                  key={item.id}
                  disabled={!canNavigate}
                  onPress={() => {
                    if (item.subject_id) {
                      router.push({
                        pathname: '/subject/[id]',
                        params: { id: item.subject_id },
                      } as unknown as Href);
                    }
                  }}
                  style={({ pressed }) => [
                    styles.notifCard,
                    {
                      backgroundColor: palette.surface,
                      borderColor: unreadHighlight ? palette.primary : palette.border,
                      opacity: canNavigate && pressed ? 0.88 : 1,
                    },
                  ]}>
                  <View
                    style={[
                      styles.notifIcon,
                      {
                        backgroundColor: isMaterialAlert
                          ? palette.primarySoft
                          : palette.roleFacultySoft,
                      },
                    ]}>
                    <Ionicons
                      name={isMaterialAlert ? 'document-text-outline' : 'megaphone-outline'}
                      size={20}
                      color={isMaterialAlert ? palette.primary : palette.roleFaculty}
                    />
                  </View>

                  <View style={styles.notifBody}>
                    <View style={styles.notifTopRow}>
                      <Text style={[styles.notifTitle, { color: palette.text }]} numberOfLines={2}>
                        {item.title}
                      </Text>
                      {unreadHighlight ? (
                        <View style={[styles.unreadDot, { backgroundColor: palette.primary }]} />
                      ) : null}
                    </View>

                    <Text style={[styles.notifText, { color: palette.textSecondary }]}>
                      {item.body}
                    </Text>

                    <View style={styles.notifMetaRow}>
                      <View
                        style={[styles.audiencePill, { backgroundColor: palette.surfaceMuted }]}>
                        <Text style={[styles.audienceText, { color: palette.textSecondary }]}>
                          {getAudienceLabel(item)}
                        </Text>
                      </View>
                      <Text style={[styles.timeText, { color: palette.textMuted }]}>
                        {formatRelativeTime(item.created_at)}
                      </Text>
                    </View>
                  </View>

                  {canNavigate ? (
                    <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 32 },
  container: {
    width: '100%',
    maxWidth: 820,
    alignSelf: 'center',
    gap: 14,
  },
  topActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  subtitle: { flex: 1, fontSize: 13, lineHeight: 18 },
  announceBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
  },
  announceBtnText: { fontSize: 13, fontWeight: '700' },
  composerCard: { borderRadius: 16, borderWidth: 1, padding: 16, gap: 14 },
  composerTitle: { fontSize: 16, fontWeight: '700' },
  multiline: { minHeight: 80, paddingTop: 10 },
  fieldGroup: { gap: 7 },
  fieldLabel: { fontSize: 13, fontWeight: '600' },
  chipGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 11, paddingVertical: 8, borderRadius: 10, borderWidth: 1 },
  chipText: { fontSize: 12, fontWeight: '600' },
  listGap: { gap: 10 },
  notifCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
  },
  notifIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifBody: { flex: 1, gap: 5 },
  notifTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  notifTitle: { flex: 1, fontSize: 15, fontWeight: '700', lineHeight: 20 },
  unreadDot: { width: 8, height: 8, borderRadius: 999 },
  notifText: { fontSize: 13, lineHeight: 19 },
  notifMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  audiencePill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  audienceText: { fontSize: 11, fontWeight: '600' },
  timeText: { fontSize: 11, fontWeight: '500' },
  stateCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 30,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  stateText: { fontSize: 13, fontWeight: '500' },
  emptyIconWrap: {
    width: 58,
    height: 58,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { fontSize: 17, fontWeight: '700' },
  emptySubtitle: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
    maxWidth: 340,
  },
});
