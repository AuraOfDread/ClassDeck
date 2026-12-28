import { Ionicons } from '@expo/vector-icons';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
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

import { InlineBanner, PrimaryButton, usePalette } from '@/components/AcademicUI';
import { MaterialCard } from '@/components/MaterialCard';
import { useAuth } from '@/context/AuthContext';
import { useBookmarks } from '@/context/BookmarksContext';
import { getCachedMaterialIds, openOrDownloadMaterial } from '@/lib/fileCache';
import { MATERIAL_CATEGORIES, confirmAction } from '@/lib/format';
import {
  MATERIAL_SELECT_COLUMNS,
  canDeleteMaterial,
  canPinMaterial,
  deleteMaterial,
  sortMaterialsPinnedFirst,
  toggleMaterialPin,
} from '@/lib/materials';
import { supabase } from '@/lib/supabase';
import type { Material, MaterialCategory, Subject } from '@/types/database';

type CategoryFilter = 'all' | MaterialCategory;

export default function SubjectDetailScreen() {
  const palette = usePalette();
  const router = useRouter();
  const { profile } = useAuth();
  const { isBookmarked, togglingIds, toggleBookmark } = useBookmarks();
  const params = useLocalSearchParams<{ id?: string | string[] }>();

  const subjectId = Array.isArray(params.id) ? params.id[0] : params.id;

  const [subject, setSubject] = useState<Subject | null>(null);
  const [courseCode, setCourseCode] = useState<string | null>(null);
  const [yearName, setYearName] = useState<string | null>(null);
  const [batchName, setBatchName] = useState<string | null>(null);
  const [materials, setMaterials] = useState<Material[]>([]);

  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [cachedIds, setCachedIds] = useState<Set<string>>(() => new Set());
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [pinningId, setPinningId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [actionBanner, setActionBanner] = useState<{
    tone: 'error' | 'success';
    message: string;
  } | null>(null);

  const loadSubject = useCallback(
    async (isRefresh = false) => {
      if (!subjectId) {
        setErrorMessage('Invalid subject ID.');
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
        const [subjRes, matRes] = await Promise.all([
          supabase
            .from('subjects')
            .select('id, course_id, year_id, batch_id, code, name, faculty_uid, created_at')
            .eq('id', subjectId)
            .maybeSingle(),
          supabase
            .from('materials')
            .select(MATERIAL_SELECT_COLUMNS)
            .eq('subject_id', subjectId)
            .order('is_pinned', { ascending: false })
            .order('created_at', { ascending: false }),
        ]);

        if (subjRes.error) {
          throw new Error(subjRes.error.message);
        }
        if (matRes.error) {
          throw new Error(matRes.error.message);
        }

        const loadedSubject = (subjRes.data as Subject | null) ?? null;
        setSubject(loadedSubject);

        if (loadedSubject) {
          const [courseRes, yearRes, batchRes] = await Promise.all([
            loadedSubject.course_id
              ? supabase
                  .from('courses')
                  .select('code')
                  .eq('id', loadedSubject.course_id)
                  .maybeSingle()
              : Promise.resolve({ data: null, error: null }),
            supabase
              .from('academic_years')
              .select('name')
              .eq('id', loadedSubject.year_id)
              .maybeSingle(),
            loadedSubject.batch_id
              ? supabase
                  .from('batches')
                  .select('name')
                  .eq('id', loadedSubject.batch_id)
                  .maybeSingle()
              : Promise.resolve({ data: null, error: null }),
          ]);

          setCourseCode(courseRes.data && 'code' in courseRes.data ? courseRes.data.code : null);
          setYearName(yearRes.data && 'name' in yearRes.data ? yearRes.data.name : null);
          setBatchName(
            loadedSubject.batch_id
              ? batchRes.data && 'name' in batchRes.data
                ? batchRes.data.name
                : null
              : 'All Batches'
          );
        } else {
          setCourseCode(null);
          setYearName(null);
          setBatchName(null);
        }

        const loadedMaterials = sortMaterialsPinnedFirst((matRes.data as Material[] | null) ?? []);
        setMaterials(loadedMaterials);
        setCachedIds(getCachedMaterialIds(loadedMaterials));
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : 'Unable to load subject materials.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [subjectId]
  );

  useFocusEffect(
    useCallback(() => {
      loadSubject(false);
    }, [loadSubject])
  );

  const filteredMaterials = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matched = materials.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) {
        return false;
      }
      if (!q) {
        return true;
      }
      const haystack = `${item.title} ${item.description ?? ''} ${item.file_name}`.toLowerCase();
      return haystack.includes(q);
    });
    return sortMaterialsPinnedFirst(matched);
  }, [categoryFilter, materials, searchQuery]);

  const totalDownloads = useMemo(
    () => materials.reduce((sum, item) => sum + (item.download_count ?? 0), 0),
    [materials]
  );

  const handleToggleBookmark = async (materialId: string) => {
    setActionBanner(null);
    const res = await toggleBookmark(materialId);
    if (res.error) {
      setActionBanner({ tone: 'error', message: res.error });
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
          ? `"${material.title}" pinned as exam-important.`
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

  const canUpload = profile?.role === 'faculty' || profile?.role === 'admin';

  return (
    <>
      <Stack.Screen
        options={{
          title: subject ? subject.code : 'Subject',
        }}
      />

      <ScrollView
        style={[styles.flex, { backgroundColor: palette.background }]}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadSubject(true)}
            tintColor={palette.primary}
            colors={[palette.primary]}
          />
        }>
        <View style={styles.container}>
          {loading ? (
            <View
              style={[
                styles.stateCard,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}>
              <ActivityIndicator size="small" color={palette.primary} />
              <Text style={[styles.stateText, { color: palette.textMuted }]}>
                Loading subject materials...
              </Text>
            </View>
          ) : errorMessage ? (
            <View style={styles.listGap}>
              <InlineBanner tone="error" message={errorMessage} />
              <PrimaryButton
                label="Retry"
                icon="refresh-outline"
                variant="secondary"
                onPress={() => loadSubject(false)}
              />
            </View>
          ) : !subject ? (
            <View
              style={[
                styles.stateCard,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}>
              <Ionicons name="alert-circle-outline" size={28} color={palette.textMuted} />
              <Text style={[styles.emptyTitle, { color: palette.text }]}>Subject not found</Text>
              <Text style={[styles.emptySubtitle, { color: palette.textMuted }]}>
                This subject may have been removed or you may not have access to it.
              </Text>
              <View style={styles.buttonWrap}>
                <PrimaryButton
                  label="Back to Dashboard"
                  icon="grid-outline"
                  variant="secondary"
                  onPress={() => router.replace('/(tabs)' as Href)}
                />
              </View>
            </View>
          ) : (
            <>
              <View
                style={[
                  styles.headerCard,
                  {
                    backgroundColor: palette.surface,
                    borderColor: palette.border,
                    shadowColor: palette.shadow,
                  },
                ]}>
                <View style={styles.headerTopRow}>
                  <View style={[styles.codePill, { backgroundColor: palette.primarySoft }]}>
                    <Text style={[styles.codePillText, { color: palette.primary }]}>
                      {subject.code}
                    </Text>
                  </View>

                  <View style={styles.headerMetaPills}>
                    {courseCode ? (
                      <View style={[styles.metaPill, { backgroundColor: palette.accentSoft }]}>
                        <Text style={[styles.metaPillText, { color: palette.accent }]}>
                          {courseCode}
                        </Text>
                      </View>
                    ) : null}
                    {yearName ? (
                      <View style={[styles.metaPill, { backgroundColor: palette.surfaceMuted }]}>
                        <Text style={[styles.metaPillText, { color: palette.textSecondary }]}>
                          {yearName}
                        </Text>
                      </View>
                    ) : null}
                    {batchName ? (
                      <View style={[styles.metaPill, { backgroundColor: palette.surfaceMuted }]}>
                        <Text style={[styles.metaPillText, { color: palette.textSecondary }]}>
                          {batchName}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </View>

                <Text style={[styles.subjectTitle, { color: palette.text }]}>{subject.name}</Text>

                <View style={styles.summaryRow}>
                  <View style={styles.summaryItem}>
                    <Ionicons name="documents-outline" size={15} color={palette.primary} />
                    <Text style={[styles.summaryText, { color: palette.textSecondary }]}>
                      {materials.length} {materials.length === 1 ? 'material' : 'materials'}
                    </Text>
                  </View>
                  <View style={styles.summaryItem}>
                    <Ionicons name="arrow-down-circle-outline" size={15} color={palette.accent} />
                    <Text style={[styles.summaryText, { color: palette.textSecondary }]}>
                      {totalDownloads} {totalDownloads === 1 ? 'download' : 'downloads'}
                    </Text>
                  </View>
                  {canUpload ? (
                    <Pressable
                      onPress={() => router.push('/(tabs)/upload' as Href)}
                      style={[styles.quickUploadBtn, { backgroundColor: palette.primarySoft }]}>
                      <Ionicons name="cloud-upload-outline" size={14} color={palette.primary} />
                      <Text style={[styles.quickUploadText, { color: palette.primary }]}>
                        Upload
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>

              {actionBanner ? (
                <InlineBanner tone={actionBanner.tone} message={actionBanner.message} />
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
                  placeholder="Search within this subject..."
                  placeholderTextColor={palette.textMuted}
                  style={[styles.searchInput, { color: palette.text }]}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                {searchQuery.length > 0 ? (
                  <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
                    <Ionicons name="close-circle" size={18} color={palette.textMuted} />
                  </Pressable>
                ) : null}
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipsRow}>
                <Pressable
                  onPress={() => setCategoryFilter('all')}
                  style={[
                    styles.chip,
                    {
                      backgroundColor:
                        categoryFilter === 'all' ? palette.primary : palette.surface,
                      borderColor: categoryFilter === 'all' ? palette.primary : palette.border,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.chipText,
                      {
                        color:
                          categoryFilter === 'all' ? palette.primaryText : palette.textSecondary,
                      },
                    ]}>
                    All
                  </Text>
                </Pressable>
                {MATERIAL_CATEGORIES.map((cat) => {
                  const active = categoryFilter === cat.value;
                  return (
                    <Pressable
                      key={cat.value}
                      onPress={() => setCategoryFilter(cat.value)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? palette.primary : palette.surface,
                          borderColor: active ? palette.primary : palette.border,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.chipText,
                          { color: active ? palette.primaryText : palette.textSecondary },
                        ]}>
                        {cat.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {filteredMaterials.length === 0 ? (
                <View
                  style={[
                    styles.stateCard,
                    { backgroundColor: palette.surface, borderColor: palette.border },
                  ]}>
                  <Ionicons name="folder-open-outline" size={28} color={palette.textMuted} />
                  <Text style={[styles.emptyTitle, { color: palette.text }]}>
                    {materials.length === 0 ? 'No materials yet' : 'No matching materials'}
                  </Text>
                  <Text style={[styles.emptySubtitle, { color: palette.textMuted }]}>
                    {materials.length === 0
                      ? 'Study notes, lab manuals, and question papers for this subject will appear here.'
                      : 'Try clearing your search or switching the category filter.'}
                  </Text>
                </View>
              ) : (
                <View style={styles.listGap}>
                  {filteredMaterials.map((item) => (
                    <MaterialCard
                      key={item.id}
                      material={item}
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
            </>
          )}
        </View>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 32 },
  container: {
    width: '100%',
    maxWidth: 920,
    alignSelf: 'center',
    gap: 14,
  },
  headerCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 18,
    gap: 12,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 16,
    elevation: 2,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  codePill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  codePillText: { fontSize: 12, fontWeight: '800', letterSpacing: 0.4 },
  headerMetaPills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  metaPill: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  metaPillText: { fontSize: 12, fontWeight: '600' },
  subjectTitle: { fontSize: 22, fontWeight: '700', letterSpacing: -0.4, lineHeight: 28 },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 14,
    paddingTop: 2,
  },
  summaryItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  summaryText: { fontSize: 13, fontWeight: '600' },
  quickUploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    marginLeft: 'auto',
  },
  quickUploadText: { fontSize: 12, fontWeight: '700' },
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
  chipsRow: { gap: 8, paddingVertical: 2 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1 },
  chipText: { fontSize: 13, fontWeight: '600' },
  stateCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 28,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  stateText: { fontSize: 13, fontWeight: '500' },
  emptyTitle: { fontSize: 16, fontWeight: '700', textAlign: 'center' },
  emptySubtitle: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    maxWidth: 360,
  },
  buttonWrap: { width: '100%', maxWidth: 260, marginTop: 6 },
  listGap: { gap: 12 },
});
