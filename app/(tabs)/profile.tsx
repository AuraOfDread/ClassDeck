import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { AcademicPicker } from '@/components/AcademicPicker';
import { InlineBanner, PrimaryButton, RoleBadge, usePalette } from '@/components/AcademicUI';
import { useAuth } from '@/context/AuthContext';
import { getInitials, getRoleLabel } from '@/lib/profile';
import { supabase } from '@/lib/supabase';
import type { AcademicYear, Batch } from '@/types/database';

export default function ProfileScreen() {
  const palette = usePalette();
  const { user, profile, refreshProfile, signOut } = useAuth();

  const isStudent = profile?.role === 'student';

  const [years, setYears] = useState<AcademicYear[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [selectedYearId, setSelectedYearId] = useState<string | null>(profile?.year_id ?? null);
  const [selectedBatchId, setSelectedBatchId] = useState<string | null>(profile?.batch_id ?? null);

  const [loadingYears, setLoadingYears] = useState(false);
  const [loadingBatches, setLoadingBatches] = useState(false);
  const [yearsError, setYearsError] = useState<string | null>(null);
  const [batchesError, setBatchesError] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; message: string } | null>(
    null
  );

  useEffect(() => {
    setSelectedYearId(profile?.year_id ?? null);
    setSelectedBatchId(profile?.batch_id ?? null);
  }, [profile?.batch_id, profile?.year_id]);

  const loadYears = useCallback(async () => {
    if (!isStudent) {
      return;
    }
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
      if (!isStudent) {
        return;
      }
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

  useEffect(() => {
    if (isStudent) {
      loadYears();
    }
  }, [isStudent, loadYears]);

  useEffect(() => {
    if (!isStudent || !selectedYearId) {
      setBatches([]);
      setBatchesError(null);
      return;
    }
    loadBatches(selectedYearId);
  }, [isStudent, loadBatches, selectedYearId]);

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
    if (!user || !profile || !isStudent) {
      return;
    }
    setFeedback(null);

    if (!selectedYearId || !selectedBatchId) {
      setFeedback({
        tone: 'error',
        message: 'Please select both an academic year and a batch before saving.',
      });
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          year_id: selectedYearId,
          batch_id: selectedBatchId,
        })
        .eq('firebase_uid', user.uid);

      if (error) {
        setFeedback({ tone: 'error', message: error.message });
        return;
      }

      await refreshProfile();
      setFeedback({ tone: 'success', message: 'Academic year and batch updated.' });
    } catch (err) {
      setFeedback({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Could not update your academic placement.',
      });
    } finally {
      setSaving(false);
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
  const role = profile?.role ?? 'student';
  const hasPlacementChanges =
    isStudent &&
    (selectedYearId !== (profile?.year_id ?? null) ||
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
                  Academic Year & Batch
                </Text>
                <Text style={[styles.sectionSubtitle, { color: palette.textMuted }]}>
                  Switch your class assignment at any time
                </Text>
              </View>
            </View>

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
              label={hasPlacementChanges ? 'Save Year & Batch' : 'Up to date'}
              icon="save-outline"
              onPress={handleSavePlacement}
              loading={saving}
              disabled={!hasPlacementChanges || !selectedYearId || !selectedBatchId}
            />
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
              <View
                style={[
                  styles.sectionIcon,
                  {
                    backgroundColor:
                      role === 'admin' ? palette.roleAdminSoft : palette.roleFacultySoft,
                  },
                ]}>
                <Ionicons
                  name={role === 'admin' ? 'shield-checkmark-outline' : 'easel-outline'}
                  size={18}
                  color={role === 'admin' ? palette.roleAdmin : palette.roleFaculty}
                />
              </View>
              <View style={styles.sectionHeaderText}>
                <Text style={[styles.sectionTitle, { color: palette.text }]}>
                  {getRoleLabel(role)} Access
                </Text>
                <Text style={[styles.sectionSubtitle, { color: palette.textMuted }]}>
                  {role === 'admin'
                    ? 'Admin role is active for demo testing with access to all tabs.'
                    : 'Faculty accounts are not locked to a single year or batch and can access the Upload tab.'}
                </Text>
              </View>
            </View>
          </View>
        )}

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
  flex: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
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
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  profileMeta: {
    flex: 1,
    gap: 2,
  },
  profileName: {
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  profileEmail: {
    fontSize: 13,
  },
  badgeSpacer: {
    marginTop: 6,
  },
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
  detailLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  detailValue: {
    fontSize: 13,
    fontWeight: '600',
    flexShrink: 1,
    textAlign: 'right',
  },
  monoValue: {
    fontFamily: 'SpaceMono',
    fontSize: 12,
    maxWidth: 190,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  sectionIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHeaderText: {
    flex: 1,
    gap: 2,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  sectionSubtitle: {
    fontSize: 12,
    lineHeight: 17,
  },
});
