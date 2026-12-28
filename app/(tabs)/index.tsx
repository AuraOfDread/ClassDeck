import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { InlineBanner, RoleBadge, usePalette } from '@/components/AcademicUI';
import { MaterialCard } from '@/components/MaterialCard';
import { useAuth } from '@/context/AuthContext';
import { useBookmarks } from '@/context/BookmarksContext';
import { useNotifications } from '@/context/NotificationsContext';
import { fetchCourses, fetchFacultyCourseIds } from '@/lib/courses';
import { getCachedMaterialIds, openOrDownloadMaterial } from '@/lib/fileCache';
import { confirmAction } from '@/lib/format';
import {
  MATERIAL_SELECT_COLUMNS,
  canDeleteMaterial,
  canPinMaterial,
  deleteMaterial,
  sortMaterialsPinnedFirst,
  toggleMaterialPin,
} from '@/lib/materials';
import { supabase } from '@/lib/supabase';
import type { AcademicYear, Batch, Course, Material, Subject } from '@/types/database';

export default function DashboardScreen() {
  const palette = usePalette();
  const router = useRouter();
  const { user, profile } = useAuth();
  const { isBookmarked, togglingIds, toggleBookmark } = useBookmarks();
  const { refreshUnreadCount } = useNotifications();

  const role = profile?.role ?? 'student';
  const isStudent = role === 'student';
  const isFaculty = role === 'faculty';
  const isAdmin = role === 'admin';
  const isStaff = isFaculty || isAdmin;

  const [courses, setCourses] = useState<Course[]>([]);
  const [joinedCourseIds, setJoinedCourseIds] = useState<string[]>([]);
  const [years, setYears] = useState<AcademicYear[]>([]);
  const [batchesById, setBatchesById] = useState<Record<string, Batch>>({});
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);

  const [selectedCourseId, setSelectedCourseId] = useState<string>('joined_or_all');
  const [selectedYearId, setSelectedYearId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [cachedIds, setCachedIds] = useState<Set<string>>(() => new Set());
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [pinningId, setPinningId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [actionBanner, setActionBanner] = useState<{
    tone: 'error' | 'success' | 'info';
    message: string;
  } | null>(null);

  const loadDashboard = useCallback(
    async (isRefresh = false) => {
      if (!profile) {
        return;
      }

      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setErrorMessage(null);

      try {
        const [coursesList, yearsRes, batchesRes, facultyCourseIds] = await Promise.all([
          fetchCourses(),
          supabase
            .from('academic_years')
            .select('id, name, sort_order')
            .order('sort_order', { ascending: true })
            .order('name', { ascending: true }),
          supabase.from('batches').select('id, year_id, name'),
          profile.role === 'faculty'
            ? fetchFacultyCourseIds(profile.firebase_uid)
            : Promise.resolve([] as string[]),
        ]);

        if (yearsRes.error) {
          throw new Error(yearsRes.error.message);
        }
        if (batchesRes.error) {
          throw new Error(batchesRes.error.message);
        }

        setCourses(coursesList);
        setJoinedCourseIds(facultyCourseIds);
        setYears((yearsRes.data as AcademicYear[] | null) ?? []);

        const batchMap: Record<string, Batch> = {};
        for (const b of (batchesRes.data as Batch[] | null) ?? []) {
          batchMap[b.id] = b;
        }
        setBatchesById(batchMap);

        let subjectsList: Subject[] = [];

        if (profile.role === 'student') {
          if (profile.course_id && profile.year_id && profile.batch_id) {
            const { data: studentSubjects, error: subjError } = await supabase
              .from('subjects')
              .select('id, course_id, year_id, batch_id, code, name, faculty_uid, created_at')
              .eq('course_id', profile.course_id)
              .eq('year_id', profile.year_id)
              .or(`batch_id.is.null,batch_id.eq.${profile.batch_id}`)
              .order('code', { ascending: true });

            if (subjError) {
              throw new Error(subjError.message);
            }
            subjectsList = (studentSubjects as Subject[] | null) ?? [];
          }
        } else {
          const { data: allSubjects, error: subjError } = await supabase
            .from('subjects')
            .select('id, course_id, year_id, batch_id, code, name, faculty_uid, created_at')
            .order('code', { ascending: true });

          if (subjError) {
            throw new Error(subjError.message);
          }
          subjectsList = (allSubjects as Subject[] | null) ?? [];
        }

        setSubjects(subjectsList);

        let materialsList: Material[] = [];
        if (profile.role === 'student') {
          const subjectIds = subjectsList.map((s) => s.id);
          if (subjectIds.length > 0) {
            const { data: matData, error: matError } = await supabase
              .from('materials')
              .select(MATERIAL_SELECT_COLUMNS)
              .in('subject_id', subjectIds)
              .order('is_pinned', { ascending: false })
              .order('created_at', { ascending: false });

            if (matError) {
              throw new Error(matError.message);
            }
            materialsList = sortMaterialsPinnedFirst((matData as Material[] | null) ?? []);
          }
        } else {
          const { data: matData, error: matError } = await supabase
            .from('materials')
            .select(MATERIAL_SELECT_COLUMNS)
            .order('is_pinned', { ascending: false })
            .order('created_at', { ascending: false });

          if (matError) {
            throw new Error(matError.message);
          }
          materialsList = sortMaterialsPinnedFirst((matData as Material[] | null) ?? []);
        }

        setMaterials(materialsList);
        setCachedIds(getCachedMaterialIds(materialsList));
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : 'Unable to load dashboard data.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [profile]
  );

  useFocusEffect(
    useCallback(() => {
      loadDashboard(false);
      refreshUnreadCount();
    }, [loadDashboard, refreshUnreadCount])
  );

  const coursesById = useMemo(() => {
    const map: Record<string, Course> = {};
    for (const c of courses) {
      map[c.id] = c;
    }
    return map;
  }, [courses]);

  const yearsById = useMemo(() => {
    const map: Record<string, AcademicYear> = {};
    for (const y of years) {
      map[y.id] = y;
    }
    return map;
  }, [years]);

  const subjectsById = useMemo(() => {
    const map: Record<string, Subject> = {};
    for (const s of subjects) {
      map[s.id] = s;
    }
    return map;
  }, [subjects]);

  const joinedCourses = useMemo(
    () => courses.filter((c) => joinedCourseIds.includes(c.id)),
    [courses, joinedCourseIds]
  );

  const joinedCourseSet = useMemo(() => new Set(joinedCourseIds), [joinedCourseIds]);

  const materialCountBySubject = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const m of materials) {
      counts[m.subject_id] = (counts[m.subject_id] ?? 0) + 1;
    }
    return counts;
  }, [materials]);

  const filteredSubjects = useMemo(() => {
    if (isStudent) {
      return subjects;
    }

    return subjects.filter((s) => {
      if (selectedYearId !== 'all' && s.year_id !== selectedYearId) {
        return false;
      }

      if (selectedCourseId === 'all') {
        return true;
      }
      if (selectedCourseId === 'joined_or_all') {
        if (isFaculty && joinedCourseSet.size > 0) {
          return Boolean(s.course_id && joinedCourseSet.has(s.course_id));
        }
        return true;
      }
      return s.course_id === selectedCourseId;
    });
  }, [isFaculty, isStudent, joinedCourseSet, selectedCourseId, selectedYearId, subjects]);

  const scopedMaterials = useMemo(() => {
    if (isStudent) {
      return materials;
    }
    const allowedSubjectIds = new Set(filteredSubjects.map((s) => s.id));
    return materials.filter((m) => allowedSubjectIds.has(m.subject_id));
  }, [filteredSubjects, isStudent, materials]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const searchResults = useMemo(() => {
    if (!normalizedQuery) {
      return [];
    }
    return scopedMaterials.filter((m) => {
      const subject = subjectsById[m.subject_id];
      const haystack = [
        m.title,
        m.description ?? '',
        m.file_name,
        subject?.name ?? '',
        subject?.code ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [normalizedQuery, scopedMaterials, subjectsById]);

  const recentUploads = useMemo(() => scopedMaterials.slice(0, 6), [scopedMaterials]);

  const staffStats = useMemo(() => {
    const totalDownloads = scopedMaterials.reduce(
      (sum, item) => sum + (item.download_count ?? 0),
      0
    );
    return {
      subjects: filteredSubjects.length,
      materials: scopedMaterials.length,
      downloads: totalDownloads,
    };
  }, [filteredSubjects.length, scopedMaterials]);

  const handleOpenSubject = (subjectId: string) => {
    router.push({ pathname: '/subject/[id]', params: { id: subjectId } } as unknown as Href);
  };

  const handleToggleBookmark = async (materialId: string) => {
    setActionBanner(null);
    const result = await toggleBookmark(materialId);
    if (result.error) {
      setActionBanner({ tone: 'error', message: result.error });
    }
  };

  const handleTogglePin = async (material: Material) => {
    setActionBanner(null);
    setPinningId(material.id);
    try {
      const nextPinned = !material.is_pinned;
      await toggleMaterialPin(material.id, nextPinned);
      setMaterials((prev) =>
        sortMaterialsPinnedFirst(
          prev.map((item) =>
            item.id === material.id ? { ...item, is_pinned: nextPinned } : item
          )
        )
      );
      setActionBanner({
        tone: 'success',
        message: nextPinned
          ? `"${material.title}" pinned to the top.`
          : `"${material.title}" unpinned.`,
      });
    } catch (err) {
      setActionBanner({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Could not update pin status.',
      });
    } finally {
      setPinningId(null);
    }
  };

  const handleOpenMaterial = async (material: Material) => {
    setActionBanner(null);
    setOpeningId(material.id);
    try {
      const result = await openOrDownloadMaterial(material);
      if (result.cached) {
        setCachedIds((prev) => {
          const next = new Set(prev);
          next.add(material.id);
          return next;
        });
      }
      if (result.incremented) {
        setMaterials((prev) =>
          prev.map((item) =>
            item.id === material.id
              ? {
                  ...item,
                  download_count:
                    result.downloadCount !== null
                      ? result.downloadCount
                      : (item.download_count ?? 0) + 1,
                }
              : item
          )
        );
      }
    } catch (err) {
      setActionBanner({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Unable to open material.',
      });
    } finally {
      setOpeningId(null);
    }
  };

  const handleDeleteMaterial = async (material: Material) => {
    const confirmed = await confirmAction(
      'Delete material?',
      `Remove "${material.title}" from storage and the database? This cannot be undone.`,
      'Delete'
    );
    if (!confirmed) {
      return;
    }

    setActionBanner(null);
    setDeletingId(material.id);
    try {
      await deleteMaterial(material);
      setMaterials((prev) => prev.filter((item) => item.id !== material.id));
      setCachedIds((prev) => {
        const next = new Set(prev);
        next.delete(material.id);
        return next;
      });
      setActionBanner({ tone: 'success', message: `"${material.title}" deleted.` });
    } catch (err) {
      setActionBanner({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Could not delete material.',
      });
    } finally {
      setDeletingId(null);
    }
  };

  const displayName =
    profile?.full_name?.trim() || user?.displayName || user?.email?.split('@')[0] || 'Scholar';
  const studentCourseCode = profile?.course_id ? coursesById[profile.course_id]?.code : null;
  const studentYearName = profile?.year_id ? yearsById[profile.year_id]?.name : null;
  const studentBatchName = profile?.batch_id ? batchesById[profile.batch_id]?.name : null;

  const formatSubjectLabel = (subjectId: string) => {
    const subj = subjectsById[subjectId];
    if (!subj) return null;
    const courseCode = subj.course_id ? coursesById[subj.course_id]?.code : null;
    return courseCode ? `${courseCode} · ${subj.code} · ${subj.name}` : `${subj.code} · ${subj.name}`;
  };

  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={styles.scrollContent}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            loadDashboard(true);
            refreshUnreadCount();
          }}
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
          <View style={styles.welcomeRow}>
            <View style={styles.welcomeTextCol}>
              <Text style={[styles.greeting, { color: palette.textMuted }]}>Welcome back</Text>
              <Text style={[styles.name, { color: palette.text }]} numberOfLines={2}>
                {displayName}
              </Text>
              <View style={styles.badgeRow}>
                <RoleBadge role={role} />
                {isStudent ? (
                  <View
                    style={[
                      styles.placementPill,
                      { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
                    ]}>
                    <Ionicons name="school-outline" size={13} color={palette.textSecondary} />
                    <Text style={[styles.placementText, { color: palette.textSecondary }]}>
                      {studentCourseCode ?? 'Course'} · {studentYearName ?? 'Year'} ·{' '}
                      {studentBatchName ?? 'Batch'}
                    </Text>
                  </View>
                ) : null}
              </View>
            </View>

            <Pressable
              onPress={() => {
                loadDashboard(true);
                refreshUnreadCount();
              }}
              disabled={loading || refreshing}
              accessibilityRole="button"
              accessibilityLabel="Refresh dashboard"
              style={({ pressed }) => [
                styles.refreshIconBtn,
                {
                  backgroundColor: palette.surfaceMuted,
                  borderColor: palette.border,
                  opacity: loading || refreshing ? 0.55 : pressed ? 0.8 : 1,
                },
              ]}>
              <Ionicons name="refresh-outline" size={18} color={palette.text} />
            </Pressable>
          </View>
        </View>

        {errorMessage ? <InlineBanner tone="error" message={errorMessage} /> : null}
        {actionBanner ? (
          <InlineBanner tone={actionBanner.tone} message={actionBanner.message} />
        ) : null}

        {isFaculty ? (
          <View
            style={[
              styles.myCoursesCard,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}>
            <View style={styles.myCoursesHeader}>
              <View style={styles.myCoursesTitleRow}>
                <Ionicons name="people-outline" size={17} color={palette.roleFaculty} />
                <Text style={[styles.myCoursesTitle, { color: palette.text }]}>My Courses</Text>
              </View>
              <Pressable
                onPress={() => router.push('/(tabs)/profile' as Href)}
                style={[styles.manageCoursesBtn, { backgroundColor: palette.surfaceMuted }]}>
                <Text style={[styles.manageCoursesText, { color: palette.primary }]}>
                  {joinedCourses.length === 0 ? 'Join Courses' : 'Manage'}
                </Text>
                <Ionicons name="chevron-forward" size={14} color={palette.primary} />
              </Pressable>
            </View>

            {joinedCourses.length === 0 ? (
              <Text style={[styles.myCoursesHint, { color: palette.textMuted }]}>
                You haven&apos;t joined any Course Groups yet. Showing all courses until you join
                one in Profile.
              </Text>
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterChipsRow}>
                <Pressable
                  onPress={() => setSelectedCourseId('joined_or_all')}
                  style={[
                    styles.filterChip,
                    {
                      backgroundColor:
                        selectedCourseId === 'joined_or_all' ? palette.primary : palette.background,
                      borderColor:
                        selectedCourseId === 'joined_or_all' ? palette.primary : palette.border,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.filterChipText,
                      {
                        color:
                          selectedCourseId === 'joined_or_all'
                            ? palette.primaryText
                            : palette.textSecondary,
                      },
                    ]}>
                    My Groups ({joinedCourses.length})
                  </Text>
                </Pressable>
                {joinedCourses.map((course) => {
                  const active = selectedCourseId === course.id;
                  return (
                    <Pressable
                      key={course.id}
                      onPress={() => setSelectedCourseId(course.id)}
                      style={[
                        styles.filterChip,
                        {
                          backgroundColor: active ? palette.primary : palette.background,
                          borderColor: active ? palette.primary : palette.border,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.filterChipText,
                          { color: active ? palette.primaryText : palette.textSecondary },
                        ]}>
                        {course.code}
                      </Text>
                    </Pressable>
                  );
                })}
                <Pressable
                  onPress={() => setSelectedCourseId('all')}
                  style={[
                    styles.filterChip,
                    {
                      backgroundColor:
                        selectedCourseId === 'all' ? palette.primary : palette.background,
                      borderColor: selectedCourseId === 'all' ? palette.primary : palette.border,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.filterChipText,
                      {
                        color:
                          selectedCourseId === 'all' ? palette.primaryText : palette.textSecondary,
                      },
                    ]}>
                    All Courses
                  </Text>
                </Pressable>
              </ScrollView>
            )}
          </View>
        ) : null}

        {isStaff ? (
          <>
            <View style={styles.statsRow}>
              <View
                style={[
                  styles.statCard,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}>
                <View style={[styles.statIcon, { backgroundColor: palette.primarySoft }]}>
                  <Ionicons name="book-outline" size={17} color={palette.primary} />
                </View>
                <Text style={[styles.statValue, { color: palette.text }]}>
                  {loading ? '—' : staffStats.subjects}
                </Text>
                <Text style={[styles.statLabel, { color: palette.textMuted }]}>Subjects</Text>
              </View>

              <View
                style={[
                  styles.statCard,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}>
                <View style={[styles.statIcon, { backgroundColor: palette.roleFacultySoft }]}>
                  <Ionicons name="documents-outline" size={17} color={palette.roleFaculty} />
                </View>
                <Text style={[styles.statValue, { color: palette.text }]}>
                  {loading ? '—' : staffStats.materials}
                </Text>
                <Text style={[styles.statLabel, { color: palette.textMuted }]}>Materials</Text>
              </View>

              <View
                style={[
                  styles.statCard,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}>
                <View style={[styles.statIcon, { backgroundColor: palette.roleAdminSoft }]}>
                  <Ionicons name="arrow-down-circle-outline" size={17} color={palette.roleAdmin} />
                </View>
                <Text style={[styles.statValue, { color: palette.text }]}>
                  {loading ? '—' : staffStats.downloads}
                </Text>
                <Text style={[styles.statLabel, { color: palette.textMuted }]}>Downloads</Text>
              </View>
            </View>

            <Pressable
              onPress={() => router.push('/(tabs)/upload' as Href)}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.uploadCta,
                {
                  backgroundColor: palette.primary,
                  opacity: pressed ? 0.9 : 1,
                },
              ]}>
              <Ionicons name="cloud-upload-outline" size={20} color={palette.primaryText} />
              <Text style={[styles.uploadCtaText, { color: palette.primaryText }]}>
                Upload New Study Material
              </Text>
              <Ionicons name="arrow-forward" size={18} color={palette.primaryText} />
            </Pressable>
          </>
        ) : null}

        <View
          style={[
            styles.searchBar,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}>
          <Ionicons name="search-outline" size={18} color={palette.textMuted} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder={
              isStudent
                ? 'Search notes, manuals, filenames...'
                : 'Search materials by title, description, or filename...'
            }
            placeholderTextColor={palette.textMuted}
            style={[styles.searchInput, { color: palette.text }]}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {searchQuery.length > 0 ? (
            <Pressable
              onPress={() => setSearchQuery('')}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Clear search">
              <Ionicons name="close-circle" size={18} color={palette.textMuted} />
            </Pressable>
          ) : null}
        </View>

        {isAdmin && courses.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterChipsRow}>
            <Pressable
              onPress={() => setSelectedCourseId('joined_or_all')}
              style={[
                styles.filterChip,
                {
                  backgroundColor:
                    selectedCourseId === 'joined_or_all' || selectedCourseId === 'all'
                      ? palette.accent
                      : palette.surface,
                  borderColor:
                    selectedCourseId === 'joined_or_all' || selectedCourseId === 'all'
                      ? palette.accent
                      : palette.border,
                },
              ]}>
              <Text
                style={[
                  styles.filterChipText,
                  {
                    color:
                      selectedCourseId === 'joined_or_all' || selectedCourseId === 'all'
                        ? palette.primaryText
                        : palette.textSecondary,
                  },
                ]}>
                All Courses
              </Text>
            </Pressable>
            {courses.map((course) => {
              const active = selectedCourseId === course.id;
              return (
                <Pressable
                  key={course.id}
                  onPress={() => setSelectedCourseId(course.id)}
                  style={[
                    styles.filterChip,
                    {
                      backgroundColor: active ? palette.accent : palette.surface,
                      borderColor: active ? palette.accent : palette.border,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.filterChipText,
                      { color: active ? palette.primaryText : palette.textSecondary },
                    ]}>
                    {course.code}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}

        {isStaff && years.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterChipsRow}>
            <Pressable
              onPress={() => setSelectedYearId('all')}
              style={[
                styles.filterChip,
                {
                  backgroundColor: selectedYearId === 'all' ? palette.primary : palette.surface,
                  borderColor: selectedYearId === 'all' ? palette.primary : palette.border,
                },
              ]}>
              <Text
                style={[
                  styles.filterChipText,
                  {
                    color: selectedYearId === 'all' ? palette.primaryText : palette.textSecondary,
                  },
                ]}>
                All Years
              </Text>
            </Pressable>
            {years.map((year) => {
              const active = selectedYearId === year.id;
              return (
                <Pressable
                  key={year.id}
                  onPress={() => setSelectedYearId(year.id)}
                  style={[
                    styles.filterChip,
                    {
                      backgroundColor: active ? palette.primary : palette.surface,
                      borderColor: active ? palette.primary : palette.border,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.filterChipText,
                      { color: active ? palette.primaryText : palette.textSecondary },
                    ]}>
                    {year.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}

        {loading ? (
          <View
            style={[
              styles.loadingCard,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}>
            <ActivityIndicator size="small" color={palette.primary} />
            <Text style={[styles.loadingText, { color: palette.textMuted }]}>
              Loading subjects and study materials...
            </Text>
          </View>
        ) : normalizedQuery ? (
          <View style={styles.sectionBlock}>
            <Text style={[styles.sectionTitle, { color: palette.textSecondary }]}>
              Search Results ({searchResults.length})
            </Text>
            {searchResults.length === 0 ? (
              <View
                style={[
                  styles.emptyBox,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}>
                <Ionicons name="search-outline" size={26} color={palette.textMuted} />
                <Text style={[styles.emptyTitle, { color: palette.text }]}>
                  No matching materials
                </Text>
                <Text style={[styles.emptySubtitle, { color: palette.textMuted }]}>
                  Try a different title, keyword, or filename.
                </Text>
              </View>
            ) : (
              <View style={styles.listGap}>
                {searchResults.map((item) => (
                  <MaterialCard
                    key={item.id}
                    material={item}
                    subjectLabel={formatSubjectLabel(item.subject_id)}
                    onPressSubject={() => handleOpenSubject(item.subject_id)}
                    bookmarked={isBookmarked(item.id)}
                    bookmarkBusy={togglingIds.has(item.id)}
                    onToggleBookmark={() => handleToggleBookmark(item.id)}
                    cached={cachedIds.has(item.id)}
                    opening={openingId === item.id}
                    onOpen={() => handleOpenMaterial(item)}
                    canPin={canPinMaterial(item, profile?.role, profile?.firebase_uid)}
                    pinning={pinningId === item.id}
                    onTogglePin={() => handleTogglePin(item)}
                    canDelete={canDeleteMaterial(item, profile?.role, profile?.firebase_uid)}
                    deleting={deletingId === item.id}
                    onDelete={() => handleDeleteMaterial(item)}
                  />
                ))}
              </View>
            )}
          </View>
        ) : (
          <>
            <View style={styles.sectionBlock}>
              <Text style={[styles.sectionTitle, { color: palette.textSecondary }]}>
                {isStudent ? 'Your Subjects' : 'Subjects'} ({filteredSubjects.length})
              </Text>

              {filteredSubjects.length === 0 ? (
                <View
                  style={[
                    styles.emptyBox,
                    { backgroundColor: palette.surface, borderColor: palette.border },
                  ]}>
                  <Ionicons name="book-outline" size={26} color={palette.textMuted} />
                  <Text style={[styles.emptyTitle, { color: palette.text }]}>
                    No subjects available yet
                  </Text>
                  <Text style={[styles.emptySubtitle, { color: palette.textMuted }]}>
                    {isStudent
                      ? 'Subjects assigned to your course, year, and batch will appear here.'
                      : 'No subjects match the selected course and year filters.'}
                  </Text>
                </View>
              ) : (
                <View style={styles.subjectsGrid}>
                  {filteredSubjects.map((subject) => {
                    const count = materialCountBySubject[subject.id] ?? 0;
                    const batchLabel = subject.batch_id
                      ? batchesById[subject.batch_id]?.name ?? 'Batch'
                      : 'All Batches';
                    const yearLabel = yearsById[subject.year_id]?.name;
                    const courseCode = subject.course_id
                      ? coursesById[subject.course_id]?.code
                      : null;

                    return (
                      <Pressable
                        key={subject.id}
                        onPress={() => handleOpenSubject(subject.id)}
                        accessibilityRole="button"
                        style={({ pressed }) => [
                          styles.subjectCard,
                          {
                            backgroundColor: palette.surface,
                            borderColor: palette.border,
                            shadowColor: palette.shadow,
                            opacity: pressed ? 0.88 : 1,
                          },
                        ]}>
                        <View style={styles.subjectTopRow}>
                          <View style={styles.subjectPillsLeft}>
                            <View
                              style={[styles.codePill, { backgroundColor: palette.primarySoft }]}>
                              <Text style={[styles.codePillText, { color: palette.primary }]}>
                                {subject.code}
                              </Text>
                            </View>
                            {courseCode ? (
                              <View
                                style={[
                                  styles.courseMiniPill,
                                  { backgroundColor: palette.accentSoft },
                                ]}>
                                <Text style={[styles.courseMiniText, { color: palette.accent }]}>
                                  {courseCode}
                                </Text>
                              </View>
                            ) : null}
                          </View>
                          <Ionicons name="chevron-forward" size={17} color={palette.textMuted} />
                        </View>

                        <Text style={[styles.subjectName, { color: palette.text }]} numberOfLines={2}>
                          {subject.name}
                        </Text>

                        <View style={styles.subjectMetaRow}>
                          <View
                            style={[styles.countBadge, { backgroundColor: palette.surfaceMuted }]}>
                            <Ionicons
                              name="documents-outline"
                              size={12}
                              color={palette.textSecondary}
                            />
                            <Text style={[styles.countBadgeText, { color: palette.textSecondary }]}>
                              {count} {count === 1 ? 'file' : 'files'}
                            </Text>
                          </View>

                          {isStaff ? (
                            <Text
                              style={[styles.subjectSubMeta, { color: palette.textMuted }]}
                              numberOfLines={1}>
                              {yearLabel ? `${yearLabel} · ` : ''}
                              {batchLabel}
                            </Text>
                          ) : null}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>

            <View style={styles.sectionBlock}>
              <Text style={[styles.sectionTitle, { color: palette.textSecondary }]}>
                Recent &amp; Pinned Uploads
              </Text>

              {recentUploads.length === 0 ? (
                <View
                  style={[
                    styles.emptyBox,
                    { backgroundColor: palette.surface, borderColor: palette.border },
                  ]}>
                  <Ionicons name="folder-open-outline" size={26} color={palette.textMuted} />
                  <Text style={[styles.emptyTitle, { color: palette.text }]}>
                    No study materials uploaded yet
                  </Text>
                  <Text style={[styles.emptySubtitle, { color: palette.textMuted }]}>
                    {isStaff
                      ? 'Use Upload New Study Material above to publish the first file.'
                      : 'Check back soon once your faculty uploads notes or lab manuals.'}
                  </Text>
                </View>
              ) : (
                <View style={styles.listGap}>
                  {recentUploads.map((item) => (
                    <MaterialCard
                      key={item.id}
                      material={item}
                      subjectLabel={formatSubjectLabel(item.subject_id)}
                      onPressSubject={() => handleOpenSubject(item.subject_id)}
                      bookmarked={isBookmarked(item.id)}
                      bookmarkBusy={togglingIds.has(item.id)}
                      onToggleBookmark={() => handleToggleBookmark(item.id)}
                      cached={cachedIds.has(item.id)}
                      opening={openingId === item.id}
                      onOpen={() => handleOpenMaterial(item)}
                      canPin={canPinMaterial(item, profile?.role, profile?.firebase_uid)}
                      pinning={pinningId === item.id}
                      onTogglePin={() => handleTogglePin(item)}
                      canDelete={canDeleteMaterial(item, profile?.role, profile?.firebase_uid)}
                      deleting={deletingId === item.id}
                      onDelete={() => handleDeleteMaterial(item)}
                    />
                  ))}
                </View>
              )}
            </View>
          </>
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
    maxWidth: 960,
    alignSelf: 'center',
    gap: 16,
  },
  welcomeCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 18,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 16,
    elevation: 2,
  },
  welcomeRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  welcomeTextCol: { flex: 1, gap: 3 },
  greeting: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  name: { fontSize: 24, fontWeight: '700', letterSpacing: -0.5 },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginTop: 7,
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
  placementText: { fontSize: 12, fontWeight: '600' },
  refreshIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  myCoursesCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  myCoursesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  myCoursesTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  myCoursesTitle: { fontSize: 15, fontWeight: '700' },
  manageCoursesBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  manageCoursesText: { fontSize: 12, fontWeight: '700' },
  myCoursesHint: { fontSize: 12, lineHeight: 18 },
  statsRow: { flexDirection: 'row', gap: 10 },
  statCard: {
    flex: 1,
    borderRadius: 15,
    borderWidth: 1,
    padding: 13,
    gap: 6,
  },
  statIcon: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statValue: { fontSize: 22, fontWeight: '800', letterSpacing: -0.5 },
  statLabel: { fontSize: 12, fontWeight: '600' },
  uploadCta: {
    minHeight: 48,
    borderRadius: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    paddingHorizontal: 16,
  },
  uploadCtaText: { fontSize: 15, fontWeight: '700' },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 46,
    borderRadius: 13,
    borderWidth: 1,
    paddingHorizontal: 13,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: Platform.OS === 'ios' ? 11 : 9,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}),
  },
  filterChipsRow: { gap: 8, paddingVertical: 2 },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  filterChipText: { fontSize: 13, fontWeight: '600' },
  loadingCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 28,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: { fontSize: 13, fontWeight: '500' },
  sectionBlock: { gap: 10 },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    paddingHorizontal: 2,
  },
  subjectsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  subjectCard: {
    width: Platform.OS === 'web' ? '48.8%' : '100%',
    flexGrow: 1,
    minWidth: Platform.OS === 'web' ? 240 : undefined,
    borderRadius: 16,
    borderWidth: 1,
    padding: 15,
    gap: 10,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 1,
  },
  subjectTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  subjectPillsLeft: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  codePill: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 8 },
  codePillText: { fontSize: 12, fontWeight: '800', letterSpacing: 0.4 },
  courseMiniPill: { paddingHorizontal: 7, paddingVertical: 3, borderRadius: 999 },
  courseMiniText: { fontSize: 11, fontWeight: '700' },
  subjectName: { fontSize: 16, fontWeight: '700', lineHeight: 21 },
  subjectMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  countBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  countBadgeText: { fontSize: 12, fontWeight: '600' },
  subjectSubMeta: { fontSize: 12, fontWeight: '500' },
  listGap: { gap: 12 },
  emptyBox: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 26,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  emptyTitle: { fontSize: 16, fontWeight: '700', textAlign: 'center' },
  emptySubtitle: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    maxWidth: 360,
  },
});
