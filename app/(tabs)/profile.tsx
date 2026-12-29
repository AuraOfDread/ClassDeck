import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AcademicPicker } from '@/components/AcademicPicker';
import {
  FormInput,
  InlineBanner,
  PrimaryButton,
  RoleBadge,
  usePalette,
} from '@/components/AcademicUI';
import { useAuth } from '@/context/AuthContext';
import { useThemePreference, type ThemePreference } from '@/context/ThemeContext';
import {
  createCourseGroup,
  fetchCourses,
  fetchFacultyCourseIds,
  joinCourseGroup,
  leaveCourseGroup,
} from '@/lib/courses';
import { clearOfflineCache, getOfflineCacheStats, type OfflineCacheStats } from '@/lib/fileCache';
import { confirmAction, formatFileSize } from '@/lib/format';
import { getInitials, getRoleLabel } from '@/lib/profile';
import { supabase } from '@/lib/supabase';
import type { AcademicYear, Batch, Course } from '@/types/database';

export default function ProfileScreen() {
  const palette = usePalette();
  const { user, profile, refreshProfile, signOut } = useAuth();
  const { preference, resolvedScheme, setPreference } = useThemePreference();

  const role = profile?.role ?? 'student';
  const isStudent = role === 'student';
  const isFaculty = role === 'faculty';
  const isNative = Platform.OS !== 'web';

  // Shared course list
  const [courses, setCourses] = useState<Course[]>([]);
  const [loadingCourses, setLoadingCourses] = useState(false);
  const [coursesError, setCoursesError] = useState<string | null>(null);

  // Student placement state
  const [years, setYears] = useState<AcademicYear[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(
    profile?.course_id ?? null
  );
  const [selectedYearId, setSelectedYearId] = useState<string | null>(profile?.year_id ?? null);
  const [selectedBatchId, setSelectedBatchId] = useState<string | null>(profile?.batch_id ?? null);

  const [loadingYears, setLoadingYears] = useState(false);
  const [loadingBatches, setLoadingBatches] = useState(false);
  const [yearsError, setYearsError] = useState<string | null>(null);
  const [batchesError, setBatchesError] = useState<string | null>(null);

  // Faculty course groups state
  const [joinedCourseIds, setJoinedCourseIds] = useState<string[]>([]);
  const [togglingCourseId, setTogglingCourseId] = useState<string | null>(null);
  const [showCreateCourse, setShowCreateCourse] = useState(false);
  const [newCourseCode, setNewCourseCode] = useState('');
  const [newCourseName, setNewCourseName] = useState('');
  const [newCourseDesc, setNewCourseDesc] = useState('');
  const [creatingCourse, setCreatingCourse] = useState(false);

  // Offline storage state (native only)
  const [cacheStats, setCacheStats] = useState<OfflineCacheStats>({ fileCount: 0, totalBytes: 0 });
  const [clearingCache, setClearingCache] = useState(false);

  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; message: string } | null>(
    null
  );

  useEffect(() => {
    setSelectedCourseId(profile?.course_id ?? null);
    setSelectedYearId(profile?.year_id ?? null);
    setSelectedBatchId(profile?.batch_id ?? null);
  }, [profile?.batch_id, profile?.course_id, profile?.year_id]);

  const loadCoursesAndMemberships = useCallback(async () => {
    if (!isStudent && !isFaculty) return;
    setLoadingCourses(true);
    setCoursesError(null);
    try {
      const [list, joined] = await Promise.all([
        fetchCourses(),
        isFaculty && profile ? fetchFacultyCourseIds(profile.firebase_uid) : Promise.resolve([]),
      ]);
      setCourses(list);
      setJoinedCourseIds(joined);
    } catch (err) {
      setCoursesError(err instanceof Error ? err.message : 'Unable to load courses.');
      setCourses([]);
    } finally {
      setLoadingCourses(false);
    }
  }, [isFaculty, isStudent, profile]);

  const loadYears = useCallback(async () => {
    if (!isStudent) return;
    setLoadingYears(true);
    setYearsError(null);
    try {
      const { data, error } = await supabase
        .from('academic_years')
        .select('id, name, sort_order')
        .order('sort_order', { ascending: true })
        .order('name', { ascending: true });

      if (error) {
        setYearsError(error.message);
        setYears([]);
        return;
      }

      setYears((data as AcademicYear[] | null) ?? []);
    } catch (err) {
      setYearsError(err instanceof Error ? err.message : 'Unable to load academic years.');
      setYears([]);
    } finally {
      setLoadingYears(false);
    }
  }, [isStudent]);

  const loadBatches = useCallback(
    async (yearId: string) => {
      if (!isStudent) return;
      setLoadingBatches(true);
      setBatchesError(null);
      try {
        const { data, error } = await supabase
          .from('batches')
          .select('id, year_id, name')
          .eq('year_id', yearId)
          .order('name', { ascending: true });

        if (error) {
          setBatchesError(error.message);
          setBatches([]);
          return;
        }

        const list = (data as Batch[] | null) ?? [];
        setBatches(list);
        setSelectedBatchId((prev) => (prev && list.some((b) => b.id === prev) ? prev : null));
      } catch (err) {
        setBatchesError(err instanceof Error ? err.message : 'Unable to load batches.');
        setBatches([]);
      } finally {
        setLoadingBatches(false);
      }
    },
    [isStudent]
  );

  useFocusEffect(
    useCallback(() => {
      loadCoursesAndMemberships();
      if (isStudent) {
        loadYears();
      }
      if (isNative) {
        setCacheStats(getOfflineCacheStats());
      }
    }, [isNative, isStudent, loadCoursesAndMemberships, loadYears])
  );

  useEffect(() => {
    if (!isStudent || !selectedYearId) {
      setBatches([]);
      setBatchesError(null);
      return;
    }
    loadBatches(selectedYearId);
  }, [isStudent, loadBatches, selectedYearId]);

  const handleSelectCourse = (courseId: string) => {
    setFeedback(null);
    setSelectedCourseId(courseId);
  };

  const handleSelectYear = (yearId: string) => {
    setFeedback(null);
    setSelectedYearId(yearId);
    setSelectedBatchId(null);
  };

  const handleSelectBatch = (batchId: string) => {
    setFeedback(null);
    setSelectedBatchId(batchId);
  };

  const handleSavePlacement = async () => {
    if (!user || !profile || !isStudent) return;
    setFeedback(null);

    if (!selectedCourseId || !selectedYearId || !selectedBatchId) {
      setFeedback({
        tone: 'error',
        message: 'Please select your course, academic year, and batch before saving.',
      });
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          course_id: selectedCourseId,
          year_id: selectedYearId,
          batch_id: selectedBatchId,
        })
        .eq('firebase_uid', user.uid);

      if (error) {
        setFeedback({ tone: 'error', message: error.message });
        return;
      }

      await refreshProfile();
      setFeedback({ tone: 'success', message: 'Course, academic year, and batch updated.' });
    } catch (err) {
      setFeedback({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Could not update your academic placement.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleFacultyCourse = async (course: Course) => {
    if (!profile) return;
    setFeedback(null);
    const isJoined = joinedCourseIds.includes(course.id);

    setTogglingCourseId(course.id);
    try {
      if (isJoined) {
        await leaveCourseGroup(profile.firebase_uid, course.id);
        setJoinedCourseIds((prev) => prev.filter((id) => id !== course.id));
        setFeedback({ tone: 'success', message: `Left ${course.code} · ${course.name}.` });
      } else {
        await joinCourseGroup(profile.firebase_uid, course.id);
        setJoinedCourseIds((prev) => [...prev, course.id]);
        setFeedback({ tone: 'success', message: `Joined ${course.code} · ${course.name}.` });
      }
    } catch (err) {
      setFeedback({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Could not update course membership.',
      });
    } finally {
      setTogglingCourseId(null);
    }
  };

  const handleCreateCourseGroup = async () => {
    if (!profile) return;
    setFeedback(null);

    if (!newCourseCode.trim() || !newCourseName.trim()) {
      setFeedback({ tone: 'error', message: 'Course code and name are required.' });
      return;
    }

    setCreatingCourse(true);
    try {
      const created = await createCourseGroup({
        code: newCourseCode,
        name: newCourseName,
        description: newCourseDesc,
        createdBy: profile.firebase_uid,
        autoJoin: true,
      });

      setCourses((prev) =>
        [...prev, created].sort((a, b) => a.code.localeCompare(b.code))
      );
      setJoinedCourseIds((prev) => (prev.includes(created.id) ? prev : [...prev, created.id]));
      setNewCourseCode('');
      setNewCourseName('');
      setNewCourseDesc('');
      setShowCreateCourse(false);
      setFeedback({
        tone: 'success',
        message: `Created and joined ${created.code} · ${created.name}!`,
      });
    } catch (err) {
      setFeedback({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Could not create course group.',
      });
    } finally {
      setCreatingCourse(false);
    }
  };

  const handleClearOfflineCache = async () => {
    if (cacheStats.fileCount === 0) return;

    const confirmed = await confirmAction(
      'Clear offline cache?',
      `Delete ${cacheStats.fileCount} cached file(s) (${formatFileSize(cacheStats.totalBytes)}) from this device? You can re-download them anytime.`,
      'Clear Cache'
    );
    if (!confirmed) return;

    setClearingCache(true);
    try {
      const { deletedCount } = clearOfflineCache();
      setCacheStats(getOfflineCacheStats());
      setFeedback({
        tone: 'success',
        message: `Cleared ${deletedCount} offline file(s) from device storage.`,
      });
    } finally {
      setClearingCache(false);
    }
  };

  const handleSignOut = async () => {
    setFeedback(null);
    setSigningOut(true);
    try {
      await signOut();
    } catch (err) {
      setFeedback({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Failed to sign out.',
      });
    } finally {
      setSigningOut(false);
    }
  };

  const displayName = profile?.full_name || user?.displayName || 'ClassDeck User';
  const email = profile?.email || user?.email || '—';
  const hasPlacementChanges =
    isStudent &&
    (selectedCourseId !== (profile?.course_id ?? null) ||
      selectedYearId !== (profile?.year_id ?? null) ||
      selectedBatchId !== (profile?.batch_id ?? null));

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.scrollContent}>
      <View style={styles.container}>
        <View
          style={[
            styles.card,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
              shadowColor: palette.shadow,
            },
          ]}>
          <View style={styles.profileHeader}>
            <View style={[styles.avatar, { backgroundColor: palette.primarySoft }]}>
              <Text style={[styles.avatarText, { color: palette.primary }]}>
                {getInitials(displayName || email)}
              </Text>
            </View>
            <View style={styles.profileMeta}>
              <Text style={[styles.profileName, { color: palette.text }]} numberOfLines={2}>
                {displayName}
              </Text>
              <Text style={[styles.profileEmail, { color: palette.textSecondary }]} numberOfLines={1}>
                {email}
              </Text>
              <View style={styles.badgeSpacer}>
                <RoleBadge role={role} />
              </View>
            </View>
          </View>

          <View
            style={[
              styles.detailsBox,
              { backgroundColor: palette.background, borderColor: palette.border },
            ]}>
            <View style={styles.detailRow}>
              <Text style={[styles.detailLabel, { color: palette.textMuted }]}>Email</Text>
              <Text style={[styles.detailValue, { color: palette.text }]} numberOfLines={1}>
                {email}
              </Text>
            </View>
            <View style={[styles.divider, { backgroundColor: palette.border }]} />
            <View style={styles.detailRow}>
              <Text style={[styles.detailLabel, { color: palette.textMuted }]}>Role</Text>
              <Text style={[styles.detailValue, { color: palette.text }]}>
                {getRoleLabel(role)}
              </Text>
            </View>
            <View style={[styles.divider, { backgroundColor: palette.border }]} />
            <View style={styles.detailRow}>
              <Text style={[styles.detailLabel, { color: palette.textMuted }]}>Firebase UID</Text>
              <Text
                style={[styles.detailValue, styles.monoValue, { color: palette.textSecondary }]}
                numberOfLines={1}
                ellipsizeMode="middle">
                {user?.uid ?? '—'}
              </Text>
            </View>
          </View>
        </View>

        {feedback ? <InlineBanner tone={feedback.tone} message={feedback.message} /> : null}

        <View
          style={[
            styles.card,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
              shadowColor: palette.shadow,
            },
          ]}>
          <View style={styles.sectionHeader}>
            <View style={[styles.sectionIcon, { backgroundColor: palette.primarySoft }]}>
              <Ionicons
                name={resolvedScheme === 'dark' ? 'moon-outline' : 'sunny-outline'}
                size={18}
                color={palette.primary}
              />
            </View>
            <View style={styles.sectionHeaderText}>
              <Text style={[styles.sectionTitle, { color: palette.text }]}>Appearance</Text>
              <Text style={[styles.sectionSubtitle, { color: palette.textMuted }]}>
                {preference === 'system'
                  ? `Following device (${resolvedScheme === 'dark' ? 'Dark' : 'Light'})`
                  : `Locked to ${preference === 'dark' ? 'Dark' : 'Light'} mode`}
              </Text>
            </View>
          </View>

          <View
            style={[
              styles.themeSegmented,
              { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
            ]}>
            {(
              [
                { key: 'system', label: 'System', icon: 'phone-portrait-outline' },
                { key: 'light', label: 'Light', icon: 'sunny-outline' },
                { key: 'dark', label: 'Dark', icon: 'moon-outline' },
              ] as { key: ThemePreference; label: string; icon: 'phone-portrait-outline' | 'sunny-outline' | 'moon-outline' }[]
            ).map((option) => {
              const active = preference === option.key;
              return (
                <Pressable
                  key={option.key}
                  onPress={() => setPreference(option.key)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  style={({ pressed }) => [
                    styles.themeSegmentBtn,
                    active && {
                      backgroundColor: palette.surface,
                      borderColor: palette.borderStrong,
                      borderWidth: StyleSheet.hairlineWidth,
                      shadowColor: palette.shadow,
                      shadowOpacity: 0.08,
                      shadowRadius: 6,
                      shadowOffset: { width: 0, height: 2 },
                      elevation: 1,
                    },
                    !active && pressed && { opacity: 0.78 },
                  ]}>
                  <Ionicons
                    name={option.icon}
                    size={16}
                    color={active ? palette.primary : palette.textMuted}
                  />
                  <Text
                    style={[
                      styles.themeSegmentLabel,
                      { color: active ? palette.text : palette.textSecondary },
                    ]}>
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {isStudent ? (
          <View
            style={[
              styles.card,
              {
                backgroundColor: palette.surface,
                borderColor: palette.border,
                shadowColor: palette.shadow,
              },
            ]}>
            <View style={styles.sectionHeader}>
              <View style={[styles.sectionIcon, { backgroundColor: palette.primarySoft }]}>
                <Ionicons name="school-outline" size={18} color={palette.primary} />
              </View>
              <View style={styles.sectionHeaderText}>
                <Text style={[styles.sectionTitle, { color: palette.text }]}>
                  Course, Year &amp; Batch
                </Text>
                <Text style={[styles.sectionSubtitle, { color: palette.textMuted }]}>
                  Switch your course group or class assignment at any time
                </Text>
              </View>
            </View>

            <AcademicPicker
              label="Course"
              options={courses.map((c) => ({ id: c.id, label: `${c.code} · ${c.name}` }))}
              selectedId={selectedCourseId}
              onSelect={handleSelectCourse}
              loading={loadingCourses}
              error={coursesError}
              onRetry={loadCoursesAndMemberships}
              emptyText="No courses available."
              disabled={saving}
            />

            <AcademicPicker
              label="Academic year"
              options={years.map((y) => ({ id: y.id, label: y.name }))}
              selectedId={selectedYearId}
              onSelect={handleSelectYear}
              loading={loadingYears}
              error={yearsError}
              onRetry={loadYears}
              emptyText="No academic years available."
              disabled={saving}
            />

            <AcademicPicker
              label="Batch"
              options={batches.map((b) => ({ id: b.id, label: b.name }))}
              selectedId={selectedBatchId}
              onSelect={handleSelectBatch}
              loading={loadingBatches}
              error={batchesError}
              onRetry={() => {
                if (selectedYearId) {
                  loadBatches(selectedYearId);
                }
              }}
              emptyText={
                selectedYearId
                  ? 'No batches found for this year.'
                  : 'Select an academic year first.'
              }
              disabled={saving || !selectedYearId}
            />

            <PrimaryButton
              label={hasPlacementChanges ? 'Save Placement' : 'Up to date'}
              icon="save-outline"
              onPress={handleSavePlacement}
              loading={saving}
              disabled={
                !hasPlacementChanges || !selectedCourseId || !selectedYearId || !selectedBatchId
              }
            />
          </View>
        ) : isFaculty ? (
          <View
            style={[
              styles.card,
              {
                backgroundColor: palette.surface,
                borderColor: palette.border,
                shadowColor: palette.shadow,
              },
            ]}>
            <View style={styles.sectionHeader}>
              <View style={[styles.sectionIcon, { backgroundColor: palette.roleFacultySoft }]}>
                <Ionicons name="people-outline" size={18} color={palette.roleFaculty} />
              </View>
              <View style={styles.sectionHeaderText}>
                <Text style={[styles.sectionTitle, { color: palette.text }]}>
                  My Course Groups
                </Text>
                <Text style={[styles.sectionSubtitle, { color: palette.textMuted }]}>
                  Join departments you teach or create a new course group
                </Text>
              </View>
              <Pressable
                onPress={() => {
                  setFeedback(null);
                  setShowCreateCourse((prev) => !prev);
                }}
                style={[
                  styles.smallToggleBtn,
                  {
                    backgroundColor: showCreateCourse
                      ? palette.surfaceMuted
                      : palette.roleFacultySoft,
                  },
                ]}>
                <Ionicons
                  name={showCreateCourse ? 'close-outline' : 'add'}
                  size={16}
                  color={showCreateCourse ? palette.text : palette.roleFaculty}
                />
                <Text
                  style={[
                    styles.smallToggleText,
                    { color: showCreateCourse ? palette.text : palette.roleFaculty },
                  ]}>
                  {showCreateCourse ? 'Cancel' : 'New'}
                </Text>
              </Pressable>
            </View>

            {showCreateCourse ? (
              <View
                style={[
                  styles.createCourseBox,
                  { backgroundColor: palette.background, borderColor: palette.border },
                ]}>
                <FormInput
                  label="Course code *"
                  placeholder="e.g., MCA"
                  value={newCourseCode}
                  onChangeText={setNewCourseCode}
                  autoCapitalize="characters"
                  editable={!creatingCourse}
                />
                <FormInput
                  label="Course name *"
                  placeholder="e.g., Master of Computer Applications"
                  value={newCourseName}
                  onChangeText={setNewCourseName}
                  editable={!creatingCourse}
                />
                <FormInput
                  label="Description (optional)"
                  placeholder="Department or program focus..."
                  value={newCourseDesc}
                  onChangeText={setNewCourseDesc}
                  editable={!creatingCourse}
                />
                <PrimaryButton
                  label="Create & Join Course"
                  icon="add-circle-outline"
                  onPress={handleCreateCourseGroup}
                  loading={creatingCourse}
                />
              </View>
            ) : null}

            {coursesError ? <InlineBanner tone="error" message={coursesError} /> : null}

            {loadingCourses ? (
              <ActivityIndicator size="small" color={palette.primary} />
            ) : courses.length === 0 ? (
              <Text style={[styles.sectionSubtitle, { color: palette.textMuted }]}>
                No course groups exist yet. Tap New to create the first one.
              </Text>
            ) : (
              <View style={styles.courseList}>
                {courses.map((course) => {
                  const joined = joinedCourseIds.includes(course.id);
                  const busy = togglingCourseId === course.id;
                  return (
                    <View
                      key={course.id}
                      style={[
                        styles.courseRow,
                        {
                          backgroundColor: palette.background,
                          borderColor: joined ? palette.roleFaculty : palette.border,
                        },
                      ]}>
                      <View style={styles.courseInfo}>
                        <View style={styles.courseCodeRow}>
                          <Text style={[styles.courseCode, { color: palette.text }]}>
                            {course.code}
                          </Text>
                          {joined ? (
                            <View
                              style={[
                                styles.joinedPill,
                                { backgroundColor: palette.roleFacultySoft },
                              ]}>
                              <Text style={[styles.joinedText, { color: palette.roleFaculty }]}>
                                Joined
                              </Text>
                            </View>
                          ) : null}
                        </View>
                        <Text
                          style={[styles.courseName, { color: palette.textSecondary }]}
                          numberOfLines={1}>
                          {course.name}
                        </Text>
                      </View>
                      <Pressable
                        onPress={() => handleToggleFacultyCourse(course)}
                        disabled={busy}
                        style={[
                          styles.joinLeaveBtn,
                          {
                            backgroundColor: joined ? palette.surfaceMuted : palette.primary,
                            borderColor: joined ? palette.borderStrong : palette.primary,
                            opacity: busy ? 0.6 : 1,
                          },
                        ]}>
                        {busy ? (
                          <ActivityIndicator
                            size="small"
                            color={joined ? palette.text : palette.primaryText}
                          />
                        ) : (
                          <Text
                            style={[
                              styles.joinLeaveText,
                              { color: joined ? palette.text : palette.primaryText },
                            ]}>
                            {joined ? 'Leave' : 'Join'}
                          </Text>
                        )}
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        ) : (
          <View
            style={[
              styles.card,
              {
                backgroundColor: palette.surface,
                borderColor: palette.border,
                shadowColor: palette.shadow,
              },
            ]}>
            <View style={styles.sectionHeader}>
              <View style={[styles.sectionIcon, { backgroundColor: palette.roleAdminSoft }]}>
                <Ionicons name="shield-checkmark-outline" size={18} color={palette.roleAdmin} />
              </View>
              <View style={styles.sectionHeaderText}>
                <Text style={[styles.sectionTitle, { color: palette.text }]}>Admin Access</Text>
                <Text style={[styles.sectionSubtitle, { color: palette.textMuted }]}>
                  Full access across all courses, years, batches, materials, and settings.
                </Text>
              </View>
            </View>
          </View>
        )}

        {isNative ? (
          <View
            style={[
              styles.card,
              {
                backgroundColor: palette.surface,
                borderColor: palette.border,
                shadowColor: palette.shadow,
              },
            ]}>
            <View style={styles.sectionHeader}>
              <View style={[styles.sectionIcon, { backgroundColor: palette.accentSoft }]}>
                <Ionicons name="cloud-done-outline" size={18} color={palette.accent} />
              </View>
              <View style={styles.sectionHeaderText}>
                <Text style={[styles.sectionTitle, { color: palette.text }]}>
                  Offline Storage
                </Text>
                <Text style={[styles.sectionSubtitle, { color: palette.textMuted }]}>
                  Cached study materials saved on this device
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.storageStatsRow,
                { backgroundColor: palette.background, borderColor: palette.border },
              ]}>
              <View style={styles.storageStatCol}>
                <Text style={[styles.storageStatNum, { color: palette.text }]}>
                  {cacheStats.fileCount}
                </Text>
                <Text style={[styles.storageStatLabel, { color: palette.textMuted }]}>
                  Cached {cacheStats.fileCount === 1 ? 'file' : 'files'}
                </Text>
              </View>
              <View style={[styles.verticalDivider, { backgroundColor: palette.border }]} />
              <View style={styles.storageStatCol}>
                <Text style={[styles.storageStatNum, { color: palette.text }]}>
                  {formatFileSize(cacheStats.totalBytes)}
                </Text>
                <Text style={[styles.storageStatLabel, { color: palette.textMuted }]}>
                  Storage used
                </Text>
              </View>
            </View>

            <PrimaryButton
              label="Clear Offline Cache"
              icon="trash-outline"
              variant="secondary"
              onPress={handleClearOfflineCache}
              loading={clearingCache}
              disabled={cacheStats.fileCount === 0}
            />
          </View>
        ) : null}

        <View
          style={[
            styles.card,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
              shadowColor: palette.shadow,
            },
          ]}>
          <PrimaryButton
            label="Sign out"
            icon="log-out-outline"
            variant="danger"
            onPress={handleSignOut}
            loading={signingOut}
            disabled={saving}
          />
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 32 },
  container: {
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
    gap: 16,
  },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 18,
    gap: 16,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 16,
    elevation: 2,
  },
  profileHeader: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 22, fontWeight: '800', letterSpacing: -0.5 },
  profileMeta: { flex: 1, gap: 2 },
  profileName: { fontSize: 20, fontWeight: '700', letterSpacing: -0.3 },
  profileEmail: { fontSize: 13 },
  badgeSpacer: { marginTop: 6 },
  detailsBox: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
    paddingVertical: 11,
  },
  detailLabel: { fontSize: 13, fontWeight: '600' },
  detailValue: { fontSize: 13, fontWeight: '600', flexShrink: 1, textAlign: 'right' },
  monoValue: { fontFamily: 'SpaceMono', fontSize: 12, maxWidth: 190 },
  divider: { height: StyleSheet.hairlineWidth },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  sectionIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHeaderText: { flex: 1, gap: 2 },
  sectionTitle: { fontSize: 16, fontWeight: '700' },
  sectionSubtitle: { fontSize: 12, lineHeight: 17 },
  smallToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  smallToggleText: { fontSize: 12, fontWeight: '700' },
  createCourseBox: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  courseList: { gap: 10 },
  courseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 13,
    borderWidth: 1,
    padding: 12,
  },
  courseInfo: { flex: 1, gap: 2 },
  courseCodeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  courseCode: { fontSize: 15, fontWeight: '700' },
  joinedPill: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999 },
  joinedText: { fontSize: 11, fontWeight: '700' },
  courseName: { fontSize: 12 },
  joinLeaveBtn: {
    minWidth: 68,
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  joinLeaveText: { fontSize: 12, fontWeight: '700' },
  storageStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 13,
    borderWidth: 1,
    paddingVertical: 14,
  },
  storageStatCol: { flex: 1, alignItems: 'center', gap: 2 },
  storageStatNum: { fontSize: 20, fontWeight: '800' },
  storageStatLabel: { fontSize: 12, fontWeight: '600' },
  verticalDivider: { width: StyleSheet.hairlineWidth, height: 34 },
  themeSegmented: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 13,
    borderWidth: 1,
    gap: 4,
  },
  themeSegmentBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 8,
  },
  themeSegmentLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
});
