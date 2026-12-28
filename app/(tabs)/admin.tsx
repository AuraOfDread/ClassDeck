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

import {
  FormInput,
  InlineBanner,
  PrimaryButton,
  RoleBadge,
  usePalette,
} from '@/components/AcademicUI';
import { useAuth } from '@/context/AuthContext';
import {
  createCourseGroup,
  fetchCourses,
  getFacultyInviteCode,
  updateFacultyInviteCode,
} from '@/lib/courses';
import { confirmAction } from '@/lib/format';
import { getInitials, getRoleLabel } from '@/lib/profile';
import { supabase } from '@/lib/supabase';
import type { AcademicYear, Batch, Course, Profile, Subject, UserRole } from '@/types/database';

type AdminSection = 'courses' | 'subjects' | 'structure' | 'users';
const ROLES: UserRole[] = ['student', 'faculty', 'admin'];

export default function AdminScreen() {
  const palette = usePalette();
  const router = useRouter();
  const { profile, refreshProfile } = useAuth();

  const isAdmin = profile?.role === 'admin';

  const [section, setSection] = useState<AdminSection>('courses');
  const [courses, setCourses] = useState<Course[]>([]);
  const [years, setYears] = useState<AcademicYear[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);

  const [inviteCode, setInviteCode] = useState('');
  const [savedInviteCode, setSavedInviteCode] = useState('');
  const [savingInviteCode, setSavingInviteCode] = useState(false);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [banner, setBanner] = useState<{
    tone: 'success' | 'error' | 'warning';
    message: string;
  } | null>(null);

  // Courses form state
  const [newCourseCode, setNewCourseCode] = useState('');
  const [newCourseName, setNewCourseName] = useState('');
  const [newCourseDesc, setNewCourseDesc] = useState('');
  const [creatingCourse, setCreatingCourse] = useState(false);
  const [deletingCourseId, setDeletingCourseId] = useState<string | null>(null);

  // Subjects form & filter state
  const [subjectCourseFilter, setSubjectCourseFilter] = useState<string>('all');
  const [subjectYearFilter, setSubjectYearFilter] = useState<string>('all');
  const [newSubjCourseId, setNewSubjCourseId] = useState<string | null>(null);
  const [newSubjYearId, setNewSubjYearId] = useState<string | null>(null);
  const [newSubjBatchId, setNewSubjBatchId] = useState<string | null>(null);
  const [newSubjCode, setNewSubjCode] = useState('');
  const [newSubjName, setNewSubjName] = useState('');
  const [creatingSubject, setCreatingSubject] = useState(false);
  const [deletingSubjectId, setDeletingSubjectId] = useState<string | null>(null);

  // Years & Batches form state
  const [newYearName, setNewYearName] = useState('');
  const [newYearSortOrder, setNewYearSortOrder] = useState('');
  const [creatingYear, setCreatingYear] = useState(false);
  const [batchDraftByYear, setBatchDraftByYear] = useState<Record<string, string>>({});
  const [addingBatchYearId, setAddingBatchYearId] = useState<string | null>(null);
  const [deletingYearId, setDeletingYearId] = useState<string | null>(null);
  const [deletingBatchId, setDeletingBatchId] = useState<string | null>(null);

  // Users & Roles state
  const [userSearch, setUserSearch] = useState('');
  const [editingUid, setEditingUid] = useState<string | null>(null);
  const [draftRole, setDraftRole] = useState<UserRole>('student');
  const [draftCourseId, setDraftCourseId] = useState<string | null>(null);
  const [draftYearId, setDraftYearId] = useState<string | null>(null);
  const [draftBatchId, setDraftBatchId] = useState<string | null>(null);
  const [savingUid, setSavingUid] = useState<string | null>(null);
  const [promotingUid, setPromotingUid] = useState<string | null>(null);

  const loadAll = useCallback(
    async (isRefresh = false) => {
      if (!isAdmin) {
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
        const [coursesList, currentCode, yearsRes, batchesRes, subjectsRes, profilesRes] =
          await Promise.all([
            fetchCourses(),
            getFacultyInviteCode(),
            supabase
              .from('academic_years')
              .select('id, name, sort_order')
              .order('sort_order', { ascending: true })
              .order('name', { ascending: true }),
            supabase.from('batches').select('id, year_id, name').order('name', { ascending: true }),
            supabase
              .from('subjects')
              .select('id, course_id, year_id, batch_id, code, name, faculty_uid, created_at')
              .order('code', { ascending: true }),
            supabase
              .from('profiles')
              .select('firebase_uid, email, full_name, role, course_id, year_id, batch_id, created_at')
              .order('full_name', { ascending: true }),
          ]);

        if (yearsRes.error) throw new Error(yearsRes.error.message);
        if (batchesRes.error) throw new Error(batchesRes.error.message);
        if (subjectsRes.error) throw new Error(subjectsRes.error.message);
        if (profilesRes.error) throw new Error(profilesRes.error.message);

        setCourses(coursesList);
        setInviteCode(currentCode);
        setSavedInviteCode(currentCode);

        const loadedYears = (yearsRes.data as AcademicYear[] | null) ?? [];
        setYears(loadedYears);
        setBatches((batchesRes.data as Batch[] | null) ?? []);
        setSubjects((subjectsRes.data as Subject[] | null) ?? []);
        setProfiles((profilesRes.data as Profile[] | null) ?? []);

        setNewSubjCourseId((prev) =>
          prev && coursesList.some((c) => c.id === prev) ? prev : (coursesList[0]?.id ?? null)
        );
        setNewSubjYearId((prev) =>
          prev && loadedYears.some((y) => y.id === prev) ? prev : (loadedYears[0]?.id ?? null)
        );
        const maxOrder = loadedYears.reduce((max, y) => Math.max(max, y.sort_order ?? 0), 0);
        setNewYearSortOrder((prev) => (prev.trim() ? prev : String(maxOrder + 1)));
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : 'Unable to load admin data.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [isAdmin]
  );

  useFocusEffect(
    useCallback(() => {
      loadAll(false);
    }, [loadAll])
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

  const batchesByYear = useMemo(() => {
    const map: Record<string, Batch[]> = {};
    for (const b of batches) {
      if (!map[b.year_id]) map[b.year_id] = [];
      map[b.year_id].push(b);
    }
    return map;
  }, [batches]);

  const filteredSubjects = useMemo(() => {
    return subjects.filter((s) => {
      if (subjectCourseFilter !== 'all' && s.course_id !== subjectCourseFilter) return false;
      if (subjectYearFilter !== 'all' && s.year_id !== subjectYearFilter) return false;
      return true;
    });
  }, [subjectCourseFilter, subjectYearFilter, subjects]);

  const filteredProfiles = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return profiles;
    return profiles.filter((p) => {
      const courseCode = p.course_id ? coursesById[p.course_id]?.code ?? '' : '';
      return `${p.full_name} ${p.email} ${p.role} ${courseCode}`.toLowerCase().includes(q);
    });
  }, [coursesById, profiles, userSearch]);

  // --- COURSE & SETTINGS ACTIONS ---
  const handleSaveInviteCode = async () => {
    setBanner(null);
    setSavingInviteCode(true);
    try {
      const updated = await updateFacultyInviteCode(inviteCode);
      setInviteCode(updated);
      setSavedInviteCode(updated);
      setBanner({ tone: 'success', message: `Faculty access code updated to "${updated}".` });
    } catch (err) {
      setBanner({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Could not update faculty access code.',
      });
    } finally {
      setSavingInviteCode(false);
    }
  };

  const handleCreateCourse = async () => {
    setBanner(null);
    if (!newCourseCode.trim() || !newCourseName.trim()) {
      setBanner({ tone: 'error', message: 'Both course code and name are required.' });
      return;
    }

    setCreatingCourse(true);
    try {
      const created = await createCourseGroup({
        code: newCourseCode,
        name: newCourseName,
        description: newCourseDesc,
        createdBy: profile?.firebase_uid ?? null,
        autoJoin: false,
      });

      setCourses((prev) =>
        [...prev, created].sort((a, b) => a.code.localeCompare(b.code))
      );
      setNewCourseCode('');
      setNewCourseName('');
      setNewCourseDesc('');
      if (!newSubjCourseId) setNewSubjCourseId(created.id);
      setBanner({ tone: 'success', message: `Course ${created.code} created.` });
    } catch (err) {
      setBanner({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Could not create course.',
      });
    } finally {
      setCreatingCourse(false);
    }
  };

  const handleDeleteCourse = async (course: Course) => {
    const usedBySubjects = subjects.filter((s) => s.course_id === course.id).length;
    const usedByProfiles = profiles.filter((p) => p.course_id === course.id).length;
    if (usedBySubjects > 0 || usedByProfiles > 0) {
      setBanner({
        tone: 'warning',
        message: `Cannot delete "${course.code}" while ${usedBySubjects} subject(s) and ${usedByProfiles} user(s) still reference it.`,
      });
      return;
    }

    const confirmed = await confirmAction(
      'Delete course?',
      `Permanently remove course "${course.code} · ${course.name}"?`,
      'Delete'
    );
    if (!confirmed) return;

    setBanner(null);
    setDeletingCourseId(course.id);
    try {
      const { error } = await supabase.from('courses').delete().eq('id', course.id);
      if (error) throw new Error(error.message);

      setCourses((prev) => prev.filter((c) => c.id !== course.id));
      if (newSubjCourseId === course.id) setNewSubjCourseId(null);
      if (subjectCourseFilter === course.id) setSubjectCourseFilter('all');
      setBanner({ tone: 'success', message: `Course ${course.code} deleted.` });
    } catch (err) {
      setBanner({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Could not delete course.',
      });
    } finally {
      setDeletingCourseId(null);
    }
  };

  // --- SUBJECT ACTIONS ---
  const handleCreateSubject = async () => {
    setBanner(null);
    if (!newSubjCourseId) {
      setBanner({ tone: 'error', message: 'Please select a course for the subject.' });
      return;
    }
    if (!newSubjYearId) {
      setBanner({ tone: 'error', message: 'Please select an academic year for the subject.' });
      return;
    }
    const code = newSubjCode.trim().toUpperCase();
    const name = newSubjName.trim();
    if (!code || !name) {
      setBanner({ tone: 'error', message: 'Both subject code and subject name are required.' });
      return;
    }

    setCreatingSubject(true);
    try {
      const { data, error } = await supabase
        .from('subjects')
        .insert({
          course_id: newSubjCourseId,
          year_id: newSubjYearId,
          batch_id: newSubjBatchId,
          code,
          name,
          faculty_uid: null,
        })
        .select('id, course_id, year_id, batch_id, code, name, faculty_uid, created_at')
        .single();

      if (error) throw new Error(error.message);

      setSubjects((prev) =>
        [...prev, data as Subject].sort((a, b) => a.code.localeCompare(b.code))
      );
      setNewSubjCode('');
      setNewSubjName('');
      setNewSubjBatchId(null);
      setBanner({ tone: 'success', message: `Subject ${code} added successfully.` });
    } catch (err) {
      setBanner({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Could not create subject.',
      });
    } finally {
      setCreatingSubject(false);
    }
  };

  const handleDeleteSubject = async (subject: Subject) => {
    const confirmed = await confirmAction(
      'Delete subject?',
      `Delete "${subject.code} · ${subject.name}"? Any materials linked to this subject may also be removed depending on database constraints.`,
      'Delete'
    );
    if (!confirmed) return;

    setBanner(null);
    setDeletingSubjectId(subject.id);
    try {
      const { error } = await supabase.from('subjects').delete().eq('id', subject.id);
      if (error) throw new Error(error.message);

      setSubjects((prev) => prev.filter((s) => s.id !== subject.id));
      setBanner({ tone: 'success', message: `Subject ${subject.code} deleted.` });
    } catch (err) {
      setBanner({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Could not delete subject.',
      });
    } finally {
      setDeletingSubjectId(null);
    }
  };

  // --- YEARS & BATCHES ACTIONS ---
  const handleAddYear = async () => {
    setBanner(null);
    const name = newYearName.trim();
    const orderNum = Number(newYearSortOrder.trim());
    if (!name) {
      setBanner({ tone: 'error', message: 'Please enter a name for the academic year.' });
      return;
    }
    if (!Number.isInteger(orderNum) || orderNum < 0) {
      setBanner({ tone: 'error', message: 'Sort order must be a whole number (0 or higher).' });
      return;
    }

    setCreatingYear(true);
    try {
      const { data, error } = await supabase
        .from('academic_years')
        .insert({ name, sort_order: orderNum })
        .select('id, name, sort_order')
        .single();

      if (error) throw new Error(error.message);

      const nextYears = [...years, data as AcademicYear].sort(
        (a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name)
      );
      setYears(nextYears);
      setNewYearName('');
      setNewYearSortOrder(String(orderNum + 1));
      setBanner({ tone: 'success', message: `Academic year "${name}" created.` });
    } catch (err) {
      setBanner({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Could not create academic year.',
      });
    } finally {
      setCreatingYear(false);
    }
  };

  const handleAddBatch = async (year: AcademicYear) => {
    setBanner(null);
    const name = (batchDraftByYear[year.id] ?? '').trim();
    if (!name) {
      setBanner({ tone: 'error', message: `Enter a batch name for ${year.name}.` });
      return;
    }

    setAddingBatchYearId(year.id);
    try {
      const { data, error } = await supabase
        .from('batches')
        .insert({ year_id: year.id, name })
        .select('id, year_id, name')
        .single();

      if (error) throw new Error(error.message);

      setBatches((prev) => [...prev, data as Batch].sort((a, b) => a.name.localeCompare(b.name)));
      setBatchDraftByYear((prev) => ({ ...prev, [year.id]: '' }));
      setBanner({ tone: 'success', message: `Batch "${name}" added under ${year.name}.` });
    } catch (err) {
      setBanner({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Could not add batch.',
      });
    } finally {
      setAddingBatchYearId(null);
    }
  };

  const handleDeleteBatch = async (batch: Batch) => {
    const usedBySubjects = subjects.filter((s) => s.batch_id === batch.id).length;
    const usedByProfiles = profiles.filter((p) => p.batch_id === batch.id).length;
    if (usedBySubjects > 0 || usedByProfiles > 0) {
      setBanner({
        tone: 'warning',
        message: `Cannot delete "${batch.name}" while ${usedBySubjects} subject(s) and ${usedByProfiles} user(s) still reference it.`,
      });
      return;
    }

    const confirmed = await confirmAction(
      'Delete batch?',
      `Permanently remove unused batch "${batch.name}"?`,
      'Delete'
    );
    if (!confirmed) return;

    setBanner(null);
    setDeletingBatchId(batch.id);
    try {
      const { error } = await supabase.from('batches').delete().eq('id', batch.id);
      if (error) throw new Error(error.message);

      setBatches((prev) => prev.filter((b) => b.id !== batch.id));
      setBanner({ tone: 'success', message: `Batch "${batch.name}" removed.` });
    } catch (err) {
      setBanner({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Could not delete batch.',
      });
    } finally {
      setDeletingBatchId(null);
    }
  };

  const handleDeleteYear = async (year: AcademicYear) => {
    const childBatches = (batchesByYear[year.id] ?? []).length;
    const usedBySubjects = subjects.filter((s) => s.year_id === year.id).length;
    const usedByProfiles = profiles.filter((p) => p.year_id === year.id).length;
    if (childBatches > 0 || usedBySubjects > 0 || usedByProfiles > 0) {
      setBanner({
        tone: 'warning',
        message: `Cannot delete "${year.name}" while it has ${childBatches} batch(es), ${usedBySubjects} subject(s), or ${usedByProfiles} user(s).`,
      });
      return;
    }

    const confirmed = await confirmAction(
      'Delete academic year?',
      `Permanently remove unused academic year "${year.name}"?`,
      'Delete'
    );
    if (!confirmed) return;

    setBanner(null);
    setDeletingYearId(year.id);
    try {
      const { error } = await supabase.from('academic_years').delete().eq('id', year.id);
      if (error) throw new Error(error.message);

      setYears((prev) => prev.filter((y) => y.id !== year.id));
      if (newSubjYearId === year.id) setNewSubjYearId(null);
      if (subjectYearFilter === year.id) setSubjectYearFilter('all');
      setBanner({ tone: 'success', message: `Academic year "${year.name}" removed.` });
    } catch (err) {
      setBanner({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Could not delete academic year.',
      });
    } finally {
      setDeletingYearId(null);
    }
  };

  // --- USERS & ROLES ACTIONS ---
  const openUserEditor = (userRow: Profile) => {
    if (editingUid === userRow.firebase_uid) {
      setEditingUid(null);
      return;
    }
    setBanner(null);
    setEditingUid(userRow.firebase_uid);
    setDraftRole(userRow.role);
    setDraftCourseId(userRow.course_id);
    setDraftYearId(userRow.year_id);
    setDraftBatchId(userRow.batch_id);
  };

  const handleSaveUser = async (userRow: Profile) => {
    setBanner(null);
    if (draftRole === 'student' && (!draftCourseId || !draftYearId || !draftBatchId)) {
      setBanner({
        tone: 'error',
        message: 'Students must have a Course, Academic Year, and Batch assigned.',
      });
      return;
    }

    setSavingUid(userRow.firebase_uid);
    try {
      const nextCourseId = draftRole === 'student' ? draftCourseId : null;
      const nextYearId = draftRole === 'student' ? draftYearId : null;
      const nextBatchId = draftRole === 'student' ? draftBatchId : null;

      const { error } = await supabase
        .from('profiles')
        .update({
          role: draftRole,
          course_id: nextCourseId,
          year_id: nextYearId,
          batch_id: nextBatchId,
        })
        .eq('firebase_uid', userRow.firebase_uid);

      if (error) throw new Error(error.message);

      setProfiles((prev) =>
        prev.map((p) =>
          p.firebase_uid === userRow.firebase_uid
            ? {
                ...p,
                role: draftRole,
                course_id: nextCourseId,
                year_id: nextYearId,
                batch_id: nextBatchId,
              }
            : p
        )
      );
      setEditingUid(null);
      if (userRow.firebase_uid === profile?.firebase_uid) {
        await refreshProfile();
      }
      setBanner({
        tone: 'success',
        message: `Updated ${userRow.full_name || userRow.email} to ${getRoleLabel(draftRole)}.`,
      });
    } catch (err) {
      setBanner({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Could not update user profile.',
      });
    } finally {
      setSavingUid(null);
    }
  };

  const getNextYearForStudent = (currentYearId: string | null): AcademicYear | null => {
    if (!currentYearId) return years[0] ?? null;
    const idx = years.findIndex((y) => y.id === currentYearId);
    if (idx === -1 || idx >= years.length - 1) return null;
    return years[idx + 1];
  };

  const handlePromoteStudent = async (userRow: Profile) => {
    setBanner(null);
    const nextYear = getNextYearForStudent(userRow.year_id);
    if (!nextYear) {
      setBanner({
        tone: 'warning',
        message: `${userRow.full_name || userRow.email} is already in the highest configured academic year.`,
      });
      return;
    }

    const nextYearBatches = batchesByYear[nextYear.id] ?? [];
    const currentBatchName = userRow.batch_id ? batchesById[userRow.batch_id]?.name : null;
    const matchedBatch =
      (currentBatchName
        ? nextYearBatches.find((b) => b.name.toLowerCase() === currentBatchName.toLowerCase())
        : null) ??
      nextYearBatches[0] ??
      null;

    if (!matchedBatch) {
      setBanner({
        tone: 'warning',
        message: `Please add at least one batch under "${nextYear.name}" before promoting students into it.`,
      });
      return;
    }

    const confirmed = await confirmAction(
      'Promote student?',
      `Move ${userRow.full_name || userRow.email} to ${nextYear.name} (${matchedBatch.name})?`,
      'Promote'
    );
    if (!confirmed) return;

    setPromotingUid(userRow.firebase_uid);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ year_id: nextYear.id, batch_id: matchedBatch.id })
        .eq('firebase_uid', userRow.firebase_uid);

      if (error) throw new Error(error.message);

      setProfiles((prev) =>
        prev.map((p) =>
          p.firebase_uid === userRow.firebase_uid
            ? { ...p, year_id: nextYear.id, batch_id: matchedBatch.id }
            : p
        )
      );
      if (editingUid === userRow.firebase_uid) {
        setDraftYearId(nextYear.id);
        setDraftBatchId(matchedBatch.id);
      }
      setBanner({
        tone: 'success',
        message: `Promoted ${userRow.full_name || userRow.email} to ${nextYear.name} · ${matchedBatch.name}.`,
      });
    } catch (err) {
      setBanner({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Could not promote student.',
      });
    } finally {
      setPromotingUid(null);
    }
  };

  if (!isAdmin) {
    return (
      <ScrollView style={styles.flex} contentContainerStyle={styles.restrictedScroll}>
        <View
          style={[
            styles.restrictedCard,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}>
          <View style={[styles.restrictedIcon, { backgroundColor: palette.dangerSoft }]}>
            <Ionicons name="shield-outline" size={28} color={palette.danger} />
          </View>
          <Text style={[styles.restrictedTitle, { color: palette.text }]}>Admin Access Only</Text>
          <Text style={[styles.restrictedDesc, { color: palette.textSecondary }]}>
            Managing courses, subjects, academic years, batches, settings, and user roles is
            restricted to administrators.
          </Text>
          <View style={styles.fullWidth}>
            <PrimaryButton
              label="Return to Dashboard"
              icon="grid-outline"
              onPress={() => router.replace('/(tabs)' as Href)}
            />
          </View>
        </View>
      </ScrollView>
    );
  }

  const newSubjBatches = newSubjYearId ? (batchesByYear[newSubjYearId] ?? []) : [];

  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={styles.scrollContent}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => loadAll(true)}
          tintColor={palette.primary}
          colors={[palette.primary]}
        />
      }>
      <View style={styles.container}>
        <View style={styles.headerRow}>
          <View style={styles.headerText}>
            <Text style={[styles.pageTitle, { color: palette.text }]}>Admin Console</Text>
            <Text style={[styles.pageSubtitle, { color: palette.textSecondary }]}>
              Configure courses, invite code, subjects, years, batches, and user roles.
            </Text>
          </View>
          <Pressable
            onPress={() => loadAll(true)}
            disabled={loading || refreshing}
            accessibilityRole="button"
            accessibilityLabel="Refresh admin data"
            style={[
              styles.refreshBtn,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}>
            <Ionicons name="refresh-outline" size={18} color={palette.text} />
          </Pressable>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[
            styles.segmentedControl,
            { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
          ]}>
          {(
            [
              { key: 'courses', label: 'Courses & Code', icon: 'library-outline' },
              { key: 'subjects', label: 'Subjects', icon: 'book-outline' },
              { key: 'structure', label: 'Years & Batches', icon: 'layers-outline' },
              { key: 'users', label: 'Users & Roles', icon: 'people-outline' },
            ] as const
          ).map((item) => {
            const active = section === item.key;
            return (
              <Pressable
                key={item.key}
                onPress={() => {
                  setBanner(null);
                  setSection(item.key);
                }}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                style={[
                  styles.segmentBtn,
                  active && {
                    backgroundColor: palette.surface,
                    shadowColor: palette.shadow,
                  },
                ]}>
                <Ionicons
                  name={item.icon}
                  size={15}
                  color={active ? palette.primary : palette.textMuted}
                />
                <Text
                  style={[
                    styles.segmentText,
                    { color: active ? palette.text : palette.textMuted },
                  ]}>
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {errorMessage ? <InlineBanner tone="error" message={errorMessage} /> : null}
        {banner ? <InlineBanner tone={banner.tone} message={banner.message} /> : null}

        {loading ? (
          <View
            style={[
              styles.stateCard,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}>
            <ActivityIndicator size="small" color={palette.primary} />
            <Text style={[styles.stateText, { color: palette.textMuted }]}>
              Loading academic structure...
            </Text>
          </View>
        ) : section === 'courses' ? (
          <View style={styles.sectionGap}>
            <View
              style={[
                styles.card,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}>
              <View style={styles.settingsHeader}>
                <View style={[styles.settingsIcon, { backgroundColor: palette.warningSoft }]}>
                  <Ionicons name="key-outline" size={18} color={palette.warning} />
                </View>
                <View style={styles.headerText}>
                  <Text style={[styles.cardTitle, { color: palette.text }]}>
                    Faculty Access Code
                  </Text>
                  <Text style={[styles.yearMeta, { color: palette.textMuted }]}>
                    Required during onboarding to claim the Faculty role
                  </Text>
                </View>
              </View>

              <FormInput
                label="Active invite code (`public.app_settings`)"
                icon="shield-outline"
                placeholder="FACULTY2026"
                value={inviteCode}
                onChangeText={setInviteCode}
                autoCapitalize="characters"
                autoCorrect={false}
                editable={!savingInviteCode}
              />

              <PrimaryButton
                label={
                  inviteCode.trim().toUpperCase() === savedInviteCode.trim().toUpperCase()
                    ? 'Invite Code Saved'
                    : 'Update Invite Code'
                }
                icon="save-outline"
                onPress={handleSaveInviteCode}
                loading={savingInviteCode}
                disabled={
                  inviteCode.trim().length < 4 ||
                  inviteCode.trim().toUpperCase() === savedInviteCode.trim().toUpperCase()
                }
              />
            </View>

            <View
              style={[
                styles.card,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}>
              <Text style={[styles.cardTitle, { color: palette.text }]}>Create New Course</Text>
              <View style={styles.twoColRow}>
                <View style={styles.flexSmall}>
                  <FormInput
                    label="Code *"
                    placeholder="e.g., BCA"
                    value={newCourseCode}
                    onChangeText={setNewCourseCode}
                    autoCapitalize="characters"
                    editable={!creatingCourse}
                  />
                </View>
                <View style={styles.flexLarge}>
                  <FormInput
                    label="Course name *"
                    placeholder="e.g., Bachelor of Computer Applications"
                    value={newCourseName}
                    onChangeText={setNewCourseName}
                    editable={!creatingCourse}
                  />
                </View>
              </View>
              <FormInput
                label="Description (optional)"
                placeholder="Short summary of the degree program..."
                value={newCourseDesc}
                onChangeText={setNewCourseDesc}
                editable={!creatingCourse}
              />
              <PrimaryButton
                label="Add Course"
                icon="add-circle-outline"
                onPress={handleCreateCourse}
                loading={creatingCourse}
              />
            </View>

            <View style={styles.listGap}>
              {courses.map((course) => {
                const subjCount = subjects.filter((s) => s.course_id === course.id).length;
                const userCount = profiles.filter((p) => p.course_id === course.id).length;
                return (
                  <View
                    key={course.id}
                    style={[
                      styles.itemCard,
                      { backgroundColor: palette.surface, borderColor: palette.border },
                    ]}>
                    <View style={styles.itemContent}>
                      <View style={styles.itemTopBadges}>
                        <View style={[styles.codePill, { backgroundColor: palette.accentSoft }]}>
                          <Text style={[styles.codePillText, { color: palette.accent }]}>
                            {course.code}
                          </Text>
                        </View>
                        <View style={[styles.metaBadge, { backgroundColor: palette.surfaceMuted }]}>
                          <Text style={[styles.metaBadgeText, { color: palette.textSecondary }]}>
                            {subjCount} {subjCount === 1 ? 'subject' : 'subjects'}
                          </Text>
                        </View>
                        <View style={[styles.metaBadge, { backgroundColor: palette.surfaceMuted }]}>
                          <Text style={[styles.metaBadgeText, { color: palette.textSecondary }]}>
                            {userCount} {userCount === 1 ? 'student' : 'students'}
                          </Text>
                        </View>
                      </View>
                      <Text style={[styles.itemTitle, { color: palette.text }]}>{course.name}</Text>
                      {course.description ? (
                        <Text style={[styles.yearMeta, { color: palette.textMuted }]}>
                          {course.description}
                        </Text>
                      ) : null}
                    </View>
                    <Pressable
                      onPress={() => handleDeleteCourse(course)}
                      disabled={deletingCourseId === course.id}
                      accessibilityLabel={`Delete ${course.code}`}
                      style={[styles.iconDeleteBtn, { backgroundColor: palette.dangerSoft }]}>
                      {deletingCourseId === course.id ? (
                        <ActivityIndicator size="small" color={palette.danger} />
                      ) : (
                        <Ionicons name="trash-outline" size={18} color={palette.danger} />
                      )}
                    </Pressable>
                  </View>
                );
              })}
            </View>
          </View>
        ) : section === 'subjects' ? (
          <View style={styles.sectionGap}>
            <View
              style={[
                styles.card,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}>
              <Text style={[styles.cardTitle, { color: palette.text }]}>Create New Subject</Text>

              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>Course *</Text>
                <View style={styles.chipGrid}>
                  {courses.map((c) => {
                    const selected = newSubjCourseId === c.id;
                    return (
                      <Pressable
                        key={c.id}
                        onPress={() => setNewSubjCourseId(c.id)}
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
                  Academic year *
                </Text>
                <View style={styles.chipGrid}>
                  {years.map((y) => {
                    const selected = newSubjYearId === y.id;
                    return (
                      <Pressable
                        key={y.id}
                        onPress={() => {
                          setNewSubjYearId(y.id);
                          setNewSubjBatchId(null);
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

              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                  Target batch
                </Text>
                <View style={styles.chipGrid}>
                  <Pressable
                    onPress={() => setNewSubjBatchId(null)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor:
                          newSubjBatchId === null ? palette.primarySoft : palette.background,
                        borderColor:
                          newSubjBatchId === null ? palette.primary : palette.border,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.chipText,
                        {
                          color:
                            newSubjBatchId === null ? palette.primary : palette.textSecondary,
                        },
                      ]}>
                      All Batches
                    </Text>
                  </Pressable>
                  {newSubjBatches.map((b) => {
                    const selected = newSubjBatchId === b.id;
                    return (
                      <Pressable
                        key={b.id}
                        onPress={() => setNewSubjBatchId(b.id)}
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

              <View style={styles.twoColRow}>
                <View style={styles.flexSmall}>
                  <FormInput
                    label="Code *"
                    placeholder="e.g., CS201"
                    value={newSubjCode}
                    onChangeText={setNewSubjCode}
                    autoCapitalize="characters"
                    editable={!creatingSubject}
                  />
                </View>
                <View style={styles.flexLarge}>
                  <FormInput
                    label="Subject name *"
                    placeholder="e.g., Data Structures"
                    value={newSubjName}
                    onChangeText={setNewSubjName}
                    editable={!creatingSubject}
                  />
                </View>
              </View>

              <PrimaryButton
                label="Add Subject"
                icon="add-circle-outline"
                onPress={handleCreateSubject}
                loading={creatingSubject}
              />
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterRow}>
              <Pressable
                onPress={() => setSubjectCourseFilter('all')}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor:
                      subjectCourseFilter === 'all' ? palette.accent : palette.surface,
                    borderColor:
                      subjectCourseFilter === 'all' ? palette.accent : palette.border,
                  },
                ]}>
                <Text
                  style={[
                    styles.filterChipText,
                    {
                      color:
                        subjectCourseFilter === 'all'
                          ? palette.primaryText
                          : palette.textSecondary,
                    },
                  ]}>
                  All Courses
                </Text>
              </Pressable>
              {courses.map((c) => {
                const active = subjectCourseFilter === c.id;
                return (
                  <Pressable
                    key={c.id}
                    onPress={() => setSubjectCourseFilter(c.id)}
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
                      {c.code}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterRow}>
              <Pressable
                onPress={() => setSubjectYearFilter('all')}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor:
                      subjectYearFilter === 'all' ? palette.primary : palette.surface,
                    borderColor:
                      subjectYearFilter === 'all' ? palette.primary : palette.border,
                  },
                ]}>
                <Text
                  style={[
                    styles.filterChipText,
                    {
                      color:
                        subjectYearFilter === 'all'
                          ? palette.primaryText
                          : palette.textSecondary,
                    },
                  ]}>
                  All Years ({filteredSubjects.length})
                </Text>
              </Pressable>
              {years.map((y) => {
                const active = subjectYearFilter === y.id;
                return (
                  <Pressable
                    key={y.id}
                    onPress={() => setSubjectYearFilter(y.id)}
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
                      {y.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {filteredSubjects.length === 0 ? (
              <View
                style={[
                  styles.stateCard,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}>
                <Ionicons name="book-outline" size={26} color={palette.textMuted} />
                <Text style={[styles.emptyTitle, { color: palette.text }]}>No subjects found</Text>
              </View>
            ) : (
              <View style={styles.listGap}>
                {filteredSubjects.map((subj) => {
                  const courseCode = subj.course_id ? coursesById[subj.course_id]?.code : null;
                  const yearLabel = yearsById[subj.year_id]?.name ?? 'Year';
                  const batchLabel = subj.batch_id
                    ? batchesById[subj.batch_id]?.name ?? 'Batch'
                    : 'All Batches';
                  return (
                    <View
                      key={subj.id}
                      style={[
                        styles.itemCard,
                        { backgroundColor: palette.surface, borderColor: palette.border },
                      ]}>
                      <View style={styles.itemContent}>
                        <View style={styles.itemTopBadges}>
                          <View style={[styles.codePill, { backgroundColor: palette.primarySoft }]}>
                            <Text style={[styles.codePillText, { color: palette.primary }]}>
                              {subj.code}
                            </Text>
                          </View>
                          {courseCode ? (
                            <View style={[styles.metaBadge, { backgroundColor: palette.accentSoft }]}>
                              <Text style={[styles.metaBadgeText, { color: palette.accent }]}>
                                {courseCode}
                              </Text>
                            </View>
                          ) : null}
                          <View style={[styles.metaBadge, { backgroundColor: palette.surfaceMuted }]}>
                            <Text style={[styles.metaBadgeText, { color: palette.textSecondary }]}>
                              {yearLabel}
                            </Text>
                          </View>
                          <View style={[styles.metaBadge, { backgroundColor: palette.surfaceMuted }]}>
                            <Text style={[styles.metaBadgeText, { color: palette.textSecondary }]}>
                              {batchLabel}
                            </Text>
                          </View>
                        </View>
                        <Text style={[styles.itemTitle, { color: palette.text }]}>{subj.name}</Text>
                      </View>
                      <Pressable
                        onPress={() => handleDeleteSubject(subj)}
                        disabled={deletingSubjectId === subj.id}
                        accessibilityLabel={`Delete ${subj.code}`}
                        style={[styles.iconDeleteBtn, { backgroundColor: palette.dangerSoft }]}>
                        {deletingSubjectId === subj.id ? (
                          <ActivityIndicator size="small" color={palette.danger} />
                        ) : (
                          <Ionicons name="trash-outline" size={18} color={palette.danger} />
                        )}
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        ) : section === 'structure' ? (
          <View style={styles.sectionGap}>
            <View
              style={[
                styles.card,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}>
              <Text style={[styles.cardTitle, { color: palette.text }]}>Add Academic Year</Text>
              <View style={styles.twoColRow}>
                <View style={styles.flexLarge}>
                  <FormInput
                    label="Year name *"
                    placeholder="e.g., 4th Year"
                    value={newYearName}
                    onChangeText={setNewYearName}
                    editable={!creatingYear}
                  />
                </View>
                <View style={styles.flexSmall}>
                  <FormInput
                    label="Sort order *"
                    placeholder="4"
                    value={newYearSortOrder}
                    onChangeText={(val) => setNewYearSortOrder(val.replace(/[^0-9]/g, ''))}
                    keyboardType="number-pad"
                    editable={!creatingYear}
                  />
                </View>
              </View>
              <PrimaryButton
                label="Create Year"
                icon="add-circle-outline"
                onPress={handleAddYear}
                loading={creatingYear}
              />
            </View>

            <View style={styles.listGap}>
              {years.map((year) => {
                const yearBatches = batchesByYear[year.id] ?? [];
                const isAdding = addingBatchYearId === year.id;
                return (
                  <View
                    key={year.id}
                    style={[
                      styles.card,
                      { backgroundColor: palette.surface, borderColor: palette.border },
                    ]}>
                    <View style={styles.yearHeaderRow}>
                      <View style={styles.yearTitleGroup}>
                        <View style={[styles.orderBadge, { backgroundColor: palette.primarySoft }]}>
                          <Text style={[styles.orderBadgeText, { color: palette.primary }]}>
                            #{year.sort_order}
                          </Text>
                        </View>
                        <View>
                          <Text style={[styles.yearTitle, { color: palette.text }]}>
                            {year.name}
                          </Text>
                          <Text style={[styles.yearMeta, { color: palette.textMuted }]}>
                            {yearBatches.length} {yearBatches.length === 1 ? 'batch' : 'batches'} ·{' '}
                            {subjects.filter((s) => s.year_id === year.id).length} subjects
                          </Text>
                        </View>
                      </View>
                      <Pressable
                        onPress={() => handleDeleteYear(year)}
                        disabled={deletingYearId === year.id}
                        accessibilityLabel={`Delete ${year.name}`}
                        style={[styles.iconDeleteBtn, { backgroundColor: palette.dangerSoft }]}>
                        {deletingYearId === year.id ? (
                          <ActivityIndicator size="small" color={palette.danger} />
                        ) : (
                          <Ionicons name="trash-outline" size={17} color={palette.danger} />
                        )}
                      </Pressable>
                    </View>

                    {yearBatches.length === 0 ? (
                      <Text style={[styles.yearMeta, { color: palette.textMuted }]}>
                        No batches yet. Add one below.
                      </Text>
                    ) : (
                      <View style={styles.batchChipList}>
                        {yearBatches.map((batch) => (
                          <View
                            key={batch.id}
                            style={[
                              styles.batchChip,
                              {
                                backgroundColor: palette.background,
                                borderColor: palette.border,
                              },
                            ]}>
                            <Text style={[styles.batchChipText, { color: palette.text }]}>
                              {batch.name}
                            </Text>
                            <Pressable
                              onPress={() => handleDeleteBatch(batch)}
                              disabled={deletingBatchId === batch.id}
                              hitSlop={6}
                              accessibilityLabel={`Delete batch ${batch.name}`}>
                              {deletingBatchId === batch.id ? (
                                <ActivityIndicator size="small" color={palette.danger} />
                              ) : (
                                <Ionicons name="close-circle" size={16} color={palette.textMuted} />
                              )}
                            </Pressable>
                          </View>
                        ))}
                      </View>
                    )}

                    <View style={styles.inlineAddRow}>
                      <TextInput
                        value={batchDraftByYear[year.id] ?? ''}
                        onChangeText={(val) =>
                          setBatchDraftByYear((prev) => ({ ...prev, [year.id]: val }))
                        }
                        placeholder={`New batch name for ${year.name}...`}
                        placeholderTextColor={palette.textMuted}
                        style={[
                          styles.inlineInput,
                          {
                            backgroundColor: palette.background,
                            borderColor: palette.border,
                            color: palette.text,
                          },
                        ]}
                        editable={!isAdding}
                      />
                      <Pressable
                        onPress={() => handleAddBatch(year)}
                        disabled={isAdding}
                        style={[
                          styles.inlineAddBtn,
                          { backgroundColor: palette.primary, opacity: isAdding ? 0.65 : 1 },
                        ]}>
                        {isAdding ? (
                          <ActivityIndicator size="small" color={palette.primaryText} />
                        ) : (
                          <>
                            <Ionicons name="add" size={17} color={palette.primaryText} />
                            <Text style={[styles.inlineAddBtnText, { color: palette.primaryText }]}>
                              Add
                            </Text>
                          </>
                        )}
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        ) : (
          <View style={styles.sectionGap}>
            <View
              style={[
                styles.searchBar,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}>
              <Ionicons name="search-outline" size={18} color={palette.textMuted} />
              <TextInput
                value={userSearch}
                onChangeText={setUserSearch}
                placeholder="Search users by name, email, role, or course..."
                placeholderTextColor={palette.textMuted}
                style={[styles.searchInput, { color: palette.text }]}
                autoCapitalize="none"
                autoCorrect={false}
              />
              {userSearch.length > 0 ? (
                <Pressable onPress={() => setUserSearch('')} hitSlop={8}>
                  <Ionicons name="close-circle" size={18} color={palette.textMuted} />
                </Pressable>
              ) : null}
            </View>

            <View style={styles.listGap}>
              {filteredProfiles.map((row) => {
                const isEditing = editingUid === row.firebase_uid;
                const nextYear =
                  row.role === 'student' ? getNextYearForStudent(row.year_id) : null;
                const currentCourseCode = row.course_id ? coursesById[row.course_id]?.code : null;
                const currentYearLabel = row.year_id ? yearsById[row.year_id]?.name : null;
                const currentBatchLabel = row.batch_id ? batchesById[row.batch_id]?.name : null;
                const draftBatches = draftYearId ? (batchesByYear[draftYearId] ?? []) : [];

                return (
                  <View
                    key={row.firebase_uid}
                    style={[
                      styles.card,
                      { backgroundColor: palette.surface, borderColor: palette.border },
                    ]}>
                    <View style={styles.userHeader}>
                      <View style={[styles.avatar, { backgroundColor: palette.primarySoft }]}>
                        <Text style={[styles.avatarText, { color: palette.primary }]}>
                          {getInitials(row.full_name || row.email)}
                        </Text>
                      </View>
                      <View style={styles.userMeta}>
                        <Text style={[styles.itemTitle, { color: palette.text }]} numberOfLines={1}>
                          {row.full_name || 'Unnamed User'}
                        </Text>
                        <Text
                          style={[styles.yearMeta, { color: palette.textSecondary }]}
                          numberOfLines={1}>
                          {row.email}
                        </Text>
                        <View style={styles.userBadgesRow}>
                          <RoleBadge role={row.role} />
                          {row.role === 'student' ? (
                            <View
                              style={[styles.metaBadge, { backgroundColor: palette.surfaceMuted }]}>
                              <Text style={[styles.metaBadgeText, { color: palette.textSecondary }]}>
                                {currentCourseCode ?? 'No Course'} · {currentYearLabel ?? 'No Year'}{' '}
                                · {currentBatchLabel ?? 'No Batch'}
                              </Text>
                            </View>
                          ) : null}
                        </View>
                      </View>
                    </View>

                    <View style={styles.userActionsRow}>
                      <Pressable
                        onPress={() => openUserEditor(row)}
                        style={[
                          styles.smallActionBtn,
                          {
                            backgroundColor: isEditing
                              ? palette.primarySoft
                              : palette.surfaceMuted,
                            borderColor: isEditing ? palette.primary : palette.border,
                          },
                        ]}>
                        <Ionicons
                          name={isEditing ? 'close-outline' : 'create-outline'}
                          size={15}
                          color={isEditing ? palette.primary : palette.text}
                        />
                        <Text
                          style={[
                            styles.smallActionText,
                            { color: isEditing ? palette.primary : palette.text },
                          ]}>
                          {isEditing ? 'Close' : 'Edit Role / Class'}
                        </Text>
                      </Pressable>

                      {row.role === 'student' && nextYear ? (
                        <Pressable
                          onPress={() => handlePromoteStudent(row)}
                          disabled={promotingUid === row.firebase_uid}
                          style={[
                            styles.smallActionBtn,
                            {
                              backgroundColor: palette.accentSoft,
                              borderColor: palette.accent,
                              opacity: promotingUid === row.firebase_uid ? 0.6 : 1,
                            },
                          ]}>
                          {promotingUid === row.firebase_uid ? (
                            <ActivityIndicator size="small" color={palette.accent} />
                          ) : (
                            <>
                              <Ionicons
                                name="trending-up-outline"
                                size={15}
                                color={palette.accent}
                              />
                              <Text style={[styles.smallActionText, { color: palette.accent }]}>
                                Promote to {nextYear.name}
                              </Text>
                            </>
                          )}
                        </Pressable>
                      ) : null}
                    </View>

                    {isEditing ? (
                      <View
                        style={[
                          styles.editorPanel,
                          { backgroundColor: palette.background, borderColor: palette.border },
                        ]}>
                        <View style={styles.fieldGroup}>
                          <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                            Role
                          </Text>
                          <View style={styles.chipGrid}>
                            {ROLES.map((r) => {
                              const selected = draftRole === r;
                              return (
                                <Pressable
                                  key={r}
                                  onPress={() => setDraftRole(r)}
                                  style={[
                                    styles.chip,
                                    {
                                      backgroundColor: selected
                                        ? palette.primarySoft
                                        : palette.surface,
                                      borderColor: selected ? palette.primary : palette.border,
                                    },
                                  ]}>
                                  <Text
                                    style={[
                                      styles.chipText,
                                      {
                                        color: selected
                                          ? palette.primary
                                          : palette.textSecondary,
                                      },
                                    ]}>
                                    {getRoleLabel(r)}
                                  </Text>
                                </Pressable>
                              );
                            })}
                          </View>
                        </View>

                        {draftRole === 'student' ? (
                          <>
                            <View style={styles.fieldGroup}>
                              <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                                Course
                              </Text>
                              <View style={styles.chipGrid}>
                                {courses.map((c) => {
                                  const selected = draftCourseId === c.id;
                                  return (
                                    <Pressable
                                      key={c.id}
                                      onPress={() => setDraftCourseId(c.id)}
                                      style={[
                                        styles.chip,
                                        {
                                          backgroundColor: selected
                                            ? palette.accentSoft
                                            : palette.surface,
                                          borderColor: selected ? palette.accent : palette.border,
                                        },
                                      ]}>
                                      <Text
                                        style={[
                                          styles.chipText,
                                          {
                                            color: selected
                                              ? palette.accent
                                              : palette.textSecondary,
                                          },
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
                                Academic year
                              </Text>
                              <View style={styles.chipGrid}>
                                {years.map((y) => {
                                  const selected = draftYearId === y.id;
                                  return (
                                    <Pressable
                                      key={y.id}
                                      onPress={() => {
                                        setDraftYearId(y.id);
                                        setDraftBatchId(null);
                                      }}
                                      style={[
                                        styles.chip,
                                        {
                                          backgroundColor: selected
                                            ? palette.primarySoft
                                            : palette.surface,
                                          borderColor: selected
                                            ? palette.primary
                                            : palette.border,
                                        },
                                      ]}>
                                      <Text
                                        style={[
                                          styles.chipText,
                                          {
                                            color: selected
                                              ? palette.primary
                                              : palette.textSecondary,
                                          },
                                        ]}>
                                        {y.name}
                                      </Text>
                                    </Pressable>
                                  );
                                })}
                              </View>
                            </View>

                            <View style={styles.fieldGroup}>
                              <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                                Batch
                              </Text>
                              {draftBatches.length === 0 ? (
                                <Text style={[styles.yearMeta, { color: palette.textMuted }]}>
                                  {draftYearId
                                    ? 'No batches under this year.'
                                    : 'Pick a year first.'}
                                </Text>
                              ) : (
                                <View style={styles.chipGrid}>
                                  {draftBatches.map((b) => {
                                    const selected = draftBatchId === b.id;
                                    return (
                                      <Pressable
                                        key={b.id}
                                        onPress={() => setDraftBatchId(b.id)}
                                        style={[
                                          styles.chip,
                                          {
                                            backgroundColor: selected
                                              ? palette.primarySoft
                                              : palette.surface,
                                            borderColor: selected
                                              ? palette.primary
                                              : palette.border,
                                          },
                                        ]}>
                                        <Text
                                          style={[
                                            styles.chipText,
                                            {
                                              color: selected
                                                ? palette.primary
                                                : palette.textSecondary,
                                            },
                                          ]}>
                                          {b.name}
                                        </Text>
                                      </Pressable>
                                    );
                                  })}
                                </View>
                              )}
                            </View>
                          </>
                        ) : null}

                        <PrimaryButton
                          label="Save Changes"
                          icon="save-outline"
                          onPress={() => handleSaveUser(row)}
                          loading={savingUid === row.firebase_uid}
                        />
                      </View>
                    ) : null}
                  </View>
                );
              })}
            </View>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  fullWidth: { width: '100%' },
  flexSmall: { flex: 1, minWidth: 110 },
  flexLarge: { flex: 2, minWidth: 180 },
  scrollContent: { padding: 16, paddingBottom: 36 },
  container: {
    width: '100%',
    maxWidth: 960,
    alignSelf: 'center',
    gap: 14,
  },
  restrictedScroll: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
  },
  restrictedCard: {
    width: '100%',
    maxWidth: 460,
    borderRadius: 20,
    borderWidth: 1,
    padding: 26,
    alignItems: 'center',
    gap: 12,
  },
  restrictedIcon: {
    width: 60,
    height: 60,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  restrictedTitle: { fontSize: 20, fontWeight: '700' },
  restrictedDesc: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 4,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerText: { flex: 1, gap: 2 },
  pageTitle: { fontSize: 22, fontWeight: '700', letterSpacing: -0.4 },
  pageSubtitle: { fontSize: 13 },
  refreshBtn: {
    width: 38,
    height: 38,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentedControl: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 14,
    borderWidth: 1,
    gap: 4,
  },
  segmentBtn: {
    minHeight: 40,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 1,
  },
  segmentText: { fontSize: 12, fontWeight: '700' },
  sectionGap: { gap: 14 },
  listGap: { gap: 10 },
  card: { borderRadius: 16, borderWidth: 1, padding: 16, gap: 14 },
  settingsHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  settingsIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: { fontSize: 16, fontWeight: '700' },
  fieldGroup: { gap: 7 },
  fieldLabel: { fontSize: 13, fontWeight: '600' },
  twoColRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  chipGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 11, paddingVertical: 8, borderRadius: 10, borderWidth: 1 },
  chipText: { fontSize: 13, fontWeight: '600' },
  filterRow: { gap: 8, paddingVertical: 2 },
  filterChip: { paddingHorizontal: 13, paddingVertical: 8, borderRadius: 999, borderWidth: 1 },
  filterChipText: { fontSize: 12, fontWeight: '700' },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
  },
  itemContent: { flex: 1, gap: 6 },
  itemTopBadges: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  codePill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 7 },
  codePillText: { fontSize: 11, fontWeight: '800', letterSpacing: 0.3 },
  metaBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  metaBadgeText: { fontSize: 11, fontWeight: '600' },
  itemTitle: { fontSize: 15, fontWeight: '700' },
  iconDeleteBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  yearHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  yearTitleGroup: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  orderBadge: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 9 },
  orderBadgeText: { fontSize: 13, fontWeight: '800' },
  yearTitle: { fontSize: 16, fontWeight: '700' },
  yearMeta: { fontSize: 12, marginTop: 1 },
  batchChipList: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  batchChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  batchChipText: { fontSize: 13, fontWeight: '600' },
  inlineAddRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  inlineInput: {
    flex: 1,
    minHeight: 42,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 14,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}),
  },
  inlineAddBtn: {
    minHeight: 42,
    paddingHorizontal: 14,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  inlineAddBtnText: { fontSize: 13, fontWeight: '700' },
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
  userHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 16, fontWeight: '800' },
  userMeta: { flex: 1, gap: 2 },
  userBadgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  userActionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  smallActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
  },
  smallActionText: { fontSize: 12, fontWeight: '700' },
  editorPanel: { borderRadius: 12, borderWidth: 1, padding: 13, gap: 12 },
  stateCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 28,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  stateText: { fontSize: 13, fontWeight: '500' },
  emptyTitle: { fontSize: 15, fontWeight: '700' },
});
