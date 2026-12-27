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
import { getRoleDescription, getRoleMeta } from '@/lib/profile';
import { supabase } from '@/lib/supabase';
import type { AcademicYear, Batch, UserRole } from '@/types/database';

const ROLES: UserRole[] = ['student', 'faculty', 'admin'];

export default function OnboardingScreen() {
  const palette = usePalette();
  const { user, profile, profileError, refreshProfile, signOut } = useAuth();

  const [fullName, setFullName] = useState(profile?.full_name ?? user?.displayName ?? '');
  const [role, setRole] = useState<UserRole>(profile?.role ?? 'student');
  const [years, setYears] = useState<AcademicYear[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [selectedYearId, setSelectedYearId] = useState<string | null>(profile?.year_id ?? null);
  const [selectedBatchId, setSelectedBatchId] = useState<string | null>(profile?.batch_id ?? null);

  const [loadingYears, setLoadingYears] = useState(false);
  const [loadingBatches, setLoadingBatches] = useState(false);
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
      setSelectedYearId((current) => current ?? profile.year_id);
      setSelectedBatchId((current) => current ?? profile.batch_id);
    }
  }, [profile]);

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

      const list = (data as AcademicYear[] | null) ?? [];
      setYears(list);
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
    loadAcademicYears();
  }, [loadAcademicYears]);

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

    if (role === 'student' && !selectedYearId) {
      setErrorMessage('Please select your academic year.');
      return;
    }

    if (role === 'student' && !selectedBatchId) {
      setErrorMessage('Please select your batch.');
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.from('profiles').upsert(
        {
          firebase_uid: user.uid,
          email: user.email ?? '',
          full_name: trimmedName,
          role,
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
      subtitle="Tell us your name and role so ClassDeck can tailor your study materials."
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
                onPress={() => setRole(item)}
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
      ) : (
        <InlineBanner
          tone="info"
          message={
            role === 'faculty'
              ? 'Faculty accounts can access all academic years and batches and unlock the Upload tab.'
              : 'Admin mode is enabled for demo testing with full access across ClassDeck.'
          }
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
