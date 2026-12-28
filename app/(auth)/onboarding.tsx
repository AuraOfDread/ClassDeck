import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AcademicPicker } from '@/components/AcademicPicker';
import {
  AuthShell,
  FormInput,
  InlineBanner,
  PrimaryButton,
  usePalette,
} from '@/components/AcademicUI';
import { useAuth } from '@/context/AuthContext';
import { fetchCourses, getFacultyInviteCode } from '@/lib/courses';
import { getRoleDescription, getRoleMeta } from '@/lib/profile';
import { supabase } from '@/lib/supabase';
import type { AcademicYear, Batch, Course, UserRole } from '@/types/database';

const ROLES: UserRole[] = ['student', 'faculty', 'admin'];

export default function OnboardingScreen() {
  const palette = usePalette();
  const { user, profile, profileError, refreshProfile, signOut } = useAuth();

  const [fullName, setFullName] = useState(profile?.full_name ?? user?.displayName ?? '');
  const [role, setRole] = useState<UserRole>(profile?.role ?? 'student');
  const [facultyAccessCode, setFacultyAccessCode] = useState('');

  const [courses, setCourses] = useState<Course[]>([]);
  const [years, setYears] = useState<AcademicYear[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(
    profile?.course_id ?? null
  );
  const [selectedYearId, setSelectedYearId] = useState<string | null>(profile?.year_id ?? null);
  const [selectedBatchId, setSelectedBatchId] = useState<string | null>(profile?.batch_id ?? null);

  const [loadingCourses, setLoadingCourses] = useState(false);
  const [loadingYears, setLoadingYears] = useState(false);
  const [loadingBatches, setLoadingBatches] = useState(false);
  const [coursesError, setCoursesError] = useState<string | null>(null);
  const [yearsError, setYearsError] = useState<string | null>(null);
  const [batchesError, setBatchesError] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [retryingProfile, setRetryingProfile] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setFullName((current) => current || profile.full_name || '');
      setRole(profile.role);
      setSelectedCourseId((current) => current ?? profile.course_id);
      setSelectedYearId((current) => current ?? profile.year_id);
      setSelectedBatchId((current) => current ?? profile.batch_id);
    }
  }, [profile]);

  const loadCourses = useCallback(async () => {
    setLoadingCourses(true);
    setCoursesError(null);
    try {
      const list = await fetchCourses();
      setCourses(list);
    } catch (err) {
      setCoursesError(err instanceof Error ? err.message : 'Could not load courses.');
      setCourses([]);
    } finally {
      setLoadingCourses(false);
    }
  }, []);

  const loadAcademicYears = useCallback(async () => {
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
      setYearsError(err instanceof Error ? err.message : 'Could not load academic years.');
      setYears([]);
    } finally {
      setLoadingYears(false);
    }
  }, []);

  const loadBatchesForYear = useCallback(async (yearId: string) => {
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
      setBatchesError(err instanceof Error ? err.message : 'Could not load batches.');
      setBatches([]);
    } finally {
      setLoadingBatches(false);
    }
  }, []);

  useEffect(() => {
    loadCourses();
    loadAcademicYears();
  }, [loadAcademicYears, loadCourses]);

  useEffect(() => {
    if (role !== 'student' || !selectedYearId) {
      setBatches([]);
      setBatchesError(null);
      return;
    }
    loadBatchesForYear(selectedYearId);
  }, [loadBatchesForYear, role, selectedYearId]);

  const handleSelectYear = (yearId: string) => {
    setSelectedYearId(yearId);
    setSelectedBatchId(null);
  };

  const handleRetryProfile = async () => {
    setRetryingProfile(true);
    setErrorMessage(null);
    try {
      await refreshProfile();
    } finally {
      setRetryingProfile(false);
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    setErrorMessage(null);
    try {
      await signOut();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to sign out.');
    } finally {
      setSigningOut(false);
    }
  };

  const handleSaveProfile = async () => {
    setErrorMessage(null);

    if (!user) {
      setErrorMessage('Your session expired. Please sign in again.');
      return;
    }

    const trimmedName = fullName.trim();
    if (!trimmedName) {
      setErrorMessage('Please enter your full name.');
      return;
    }

    if (role === 'student') {
      if (!selectedCourseId) {
        setErrorMessage('Please select your course (e.g., BCA, BBA, BCom).');
        return;
      }
      if (!selectedYearId) {
        setErrorMessage('Please select your academic year.');
        return;
      }
      if (!selectedBatchId) {
        setErrorMessage('Please select your batch.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (role === 'faculty') {
        const enteredCode = facultyAccessCode.trim();
        if (!enteredCode) {
          setErrorMessage('Please enter the Faculty Access Code to continue as faculty.');
          setSubmitting(false);
          return;
        }
        const expectedCode = await getFacultyInviteCode();
        if (enteredCode.toUpperCase() !== expectedCode.toUpperCase()) {
          setErrorMessage('Invalid Faculty Access Code. Please verify the code and try again.');
          setSubmitting(false);
          return;
        }
      }

      const { error } = await supabase.from('profiles').upsert(
        {
          firebase_uid: user.uid,
          email: user.email ?? '',
          full_name: trimmedName,
          role,
          course_id: role === 'student' ? selectedCourseId : null,
          year_id: role === 'student' ? selectedYearId : null,
          batch_id: role === 'student' ? selectedBatchId : null,
        },
        { onConflict: 'firebase_uid' }
      );

      if (error) {
        setErrorMessage(error.message);
        return;
      }

      const updated = await refreshProfile();
      if (!updated) {
        setErrorMessage(
          'Profile saved, but could not reload it yet. Please check your Supabase permissions and retry.'
        );
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not save your profile.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Set up your profile"
      subtitle="Choose your role and academic group so ClassDeck shows the right subjects and materials."
      icon="id-card-outline"
      footer={
        <Pressable
          onPress={handleSignOut}
          disabled={signingOut || submitting}
          style={styles.signOutLink}
          accessibilityRole="button">
          <Ionicons name="log-out-outline" size={16} color={palette.textMuted} />
          <Text style={[styles.signOutText, { color: palette.textMuted }]}>
            {signingOut ? 'Signing out...' : 'Sign out and use another account'}
          </Text>
        </Pressable>
      }>
      {profileError ? (
        <View style={styles.retryWrap}>
          <InlineBanner
            tone="warning"
            message={`Couldn't load an existing profile: ${profileError}`}
          />
          <PrimaryButton
            label="Retry loading profile"
            variant="secondary"
            icon="refresh-outline"
            onPress={handleRetryProfile}
            loading={retryingProfile}
          />
        </View>
      ) : null}

      {errorMessage ? <InlineBanner tone="error" message={errorMessage} /> : null}

      <FormInput
        label="Full name"
        icon="person-outline"
        placeholder="e.g., Aanya Sharma"
        value={fullName}
        onChangeText={setFullName}
        autoCapitalize="words"
        autoComplete="name"
        textContentType="name"
        editable={!submitting}
      />

      <View style={styles.roleSection}>
        <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>Select role</Text>
        <View style={styles.roleList}>
          {ROLES.map((item) => {
            const meta = getRoleMeta(item, palette);
            const selected = role === item;
            return (
              <Pressable
                key={item}
                onPress={() => {
                  setErrorMessage(null);
                  setRole(item);
                }}
                disabled={submitting}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                style={({ pressed }) => [
                  styles.roleCard,
                  {
                    backgroundColor: selected ? meta.bg : palette.background,
                    borderColor: selected ? meta.color : palette.border,
                    opacity: submitting ? 0.6 : pressed ? 0.9 : 1,
                  },
                ]}>
                <View style={[styles.roleIconCircle, { backgroundColor: palette.surface }]}>
                  <Ionicons name={meta.icon} size={18} color={meta.color} />
                </View>
                <View style={styles.roleTextCol}>
                  <Text style={[styles.roleTitle, { color: palette.text }]}>{meta.label}</Text>
                  <Text style={[styles.roleDesc, { color: palette.textMuted }]}>
                    {getRoleDescription(item)}
                  </Text>
                </View>
                <Ionicons
                  name={selected ? 'radio-button-on' : 'radio-button-off'}
                  size={20}
                  color={selected ? meta.color : palette.textMuted}
                />
              </Pressable>
            );
          })}
        </View>
      </View>

      {role === 'student' ? (
        <>
          <AcademicPicker
            label="Course"
            options={courses.map((c) => ({ id: c.id, label: `${c.code} · ${c.name}` }))}
            selectedId={selectedCourseId}
            onSelect={(id) => {
              setErrorMessage(null);
              setSelectedCourseId(id);
            }}
            loading={loadingCourses}
            error={coursesError}
            onRetry={loadCourses}
            emptyText="No courses found in Supabase yet."
            disabled={submitting}
          />

          <AcademicPicker
            label="Academic year"
            options={years.map((y) => ({ id: y.id, label: y.name }))}
            selectedId={selectedYearId}
            onSelect={handleSelectYear}
            loading={loadingYears}
            error={yearsError}
            onRetry={loadAcademicYears}
            emptyText="No academic years found in Supabase yet."
            disabled={submitting}
          />

          <AcademicPicker
            label="Batch"
            options={batches.map((b) => ({ id: b.id, label: b.name }))}
            selectedId={selectedBatchId}
            onSelect={setSelectedBatchId}
            loading={loadingBatches}
            error={batchesError}
            onRetry={() => {
              if (selectedYearId) {
                loadBatchesForYear(selectedYearId);
              }
            }}
            emptyText={
              selectedYearId
                ? 'No batches found for the selected academic year.'
                : 'Select an academic year first to view batches.'
            }
            disabled={submitting || !selectedYearId}
          />
        </>
      ) : role === 'faculty' ? (
        <View style={styles.facultyCodeWrap}>
          <FormInput
            label="Faculty Access Code"
            icon="key-outline"
            placeholder="Enter faculty invite code"
            value={facultyAccessCode}
            onChangeText={(val) => {
              setErrorMessage(null);
              setFacultyAccessCode(val);
            }}
            autoCapitalize="characters"
            autoCorrect={false}
            editable={!submitting}
          />
          <Text style={[styles.demoHint, { color: palette.textMuted }]}>
            Demo code: FACULTY2026
          </Text>
          <InlineBanner
            tone="info"
            message="After onboarding, you can join or create Course Groups (BCA, BBA, BCom, etc.) from Profile or your Dashboard."
          />
        </View>
      ) : (
        <InlineBanner
          tone="info"
          message="Admin mode is enabled for demo testing with full access across ClassDeck."
        />
      )}

      <PrimaryButton
        label="Complete setup"
        icon="checkmark-circle-outline"
        onPress={handleSaveProfile}
        loading={submitting}
      />
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  retryWrap: {
    gap: 10,
  },
  roleSection: {
    gap: 8,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  roleList: {
    gap: 10,
  },
  roleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  roleIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleTextCol: {
    flex: 1,
    gap: 2,
  },
  roleTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  roleDesc: {
    fontSize: 12,
    lineHeight: 16,
  },
  facultyCodeWrap: {
    gap: 8,
  },
  demoHint: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: -2,
    marginLeft: 2,
  },
  signOutLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
  },
  signOutText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
