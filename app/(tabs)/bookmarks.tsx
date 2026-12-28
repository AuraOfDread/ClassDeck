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

import { InlineBanner, PrimaryButton, usePalette } from '@/components/AcademicUI';
import { MaterialCard } from '@/components/MaterialCard';
import { useAuth } from '@/context/AuthContext';
import { useBookmarks } from '@/context/BookmarksContext';
import { getCachedMaterialIds, openOrDownloadMaterial } from '@/lib/fileCache';
import { confirmAction } from '@/lib/format';
import {
  canDeleteMaterial,
  canPinMaterial,
  deleteMaterial,
  toggleMaterialPin,
} from '@/lib/materials';
import { supabase } from '@/lib/supabase';
import type { BookmarkWithMaterial, Material } from '@/types/database';

export default function BookmarksScreen() {
  const palette = usePalette();
  const router = useRouter();
  const { profile } = useAuth();
  const { bookmarkedIds, togglingIds, toggleBookmark, refreshBookmarks } = useBookmarks();

  const [bookmarks, setBookmarks] = useState<BookmarkWithMaterial[]>([]);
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

  const loadBookmarks = useCallback(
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
        const [{ data, error }] = await Promise.all([
          supabase
            .from('bookmarks')
            .select(
              `
              id,
              user_uid,
              material_id,
              created_at,
              materials (
                id,
                subject_id,
                uploaded_by,
                title,
                description,
                category,
                unit_number,
                file_url,
                file_path,
                file_name,
                file_type,
                file_size_bytes,
                download_count,
                is_pinned,
                created_at,
                subjects (
                  id,
                  course_id,
                  year_id,
                  batch_id,
                  code,
                  name
                )
              )
            `
            )
            .eq('user_uid', profile.firebase_uid)
            .order('created_at', { ascending: false }),
          refreshBookmarks(),
        ]);

        if (error) {
          throw new Error(error.message);
        }

        const rows = ((data as BookmarkWithMaterial[] | null) ?? []).filter(
          (row) => row.materials !== null
        );
        setBookmarks(rows);
        setCachedIds(getCachedMaterialIds(rows.map((row) => row.materials!).filter(Boolean)));
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : 'Unable to load bookmarks.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [profile, refreshBookmarks]
  );

  useFocusEffect(
    useCallback(() => {
      loadBookmarks(false);
    }, [loadBookmarks])
  );

  const visibleBookmarks = useMemo(
    () => bookmarks.filter((row) => row.materials && bookmarkedIds.has(row.materials.id)),
    [bookmarkedIds, bookmarks]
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
      setBookmarks((prev) =>
        prev.map((row) =>
          row.materials && row.materials.id === material.id
            ? { ...row, materials: { ...row.materials, is_pinned: nextPinned } }
            : row
        )
      );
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
        setBookmarks((prev) =>
          prev.map((row) =>
            row.materials && row.materials.id === material.id
              ? {
                  ...row,
                  materials: {
                    ...row.materials,
                    download_count:
                      result.downloadCount !== null
                        ? result.downloadCount
                        : (row.materials.download_count ?? 0) + 1,
                  },
                }
              : row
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
      setBookmarks((prev) => prev.filter((row) => row.materials?.id !== material.id));
      setCachedIds((prev) => {
        const next = new Set(prev);
        next.delete(material.id);
        return next;
      });
      await refreshBookmarks();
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

  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={styles.scrollContent}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => loadBookmarks(true)}
          tintColor={palette.primary}
          colors={[palette.primary]}
        />
      }>
      <View style={styles.container}>
        <View style={styles.headerRow}>
          <View style={styles.headerText}>
            <Text style={[styles.title, { color: palette.text }]}>Saved Bookmarks</Text>
            <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
              {visibleBookmarks.length}{' '}
              {visibleBookmarks.length === 1 ? 'material' : 'materials'} pinned for quick access
            </Text>
          </View>
          <Pressable
            onPress={() => loadBookmarks(true)}
            disabled={loading || refreshing}
            accessibilityRole="button"
            accessibilityLabel="Refresh bookmarks"
            style={[
              styles.refreshBtn,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}>
            <Ionicons name="refresh-outline" size={18} color={palette.text} />
          </Pressable>
        </View>

        {errorMessage ? <InlineBanner tone="error" message={errorMessage} /> : null}
        {actionBanner ? (
          <InlineBanner tone={actionBanner.tone} message={actionBanner.message} />
        ) : null}

        {loading ? (
          <View
            style={[
              styles.stateCard,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}>
            <ActivityIndicator size="small" color={palette.primary} />
            <Text style={[styles.stateText, { color: palette.textMuted }]}>
              Loading saved bookmarks...
            </Text>
          </View>
        ) : visibleBookmarks.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              {
                backgroundColor: palette.surface,
                borderColor: palette.border,
                shadowColor: palette.shadow,
              },
            ]}>
            <View style={[styles.emptyIconWrap, { backgroundColor: palette.primarySoft }]}>
              <Ionicons name="bookmark-outline" size={30} color={palette.primary} />
            </View>
            <Text style={[styles.emptyTitle, { color: palette.text }]}>No bookmarks yet</Text>
            <Text style={[styles.emptySubtitle, { color: palette.textSecondary }]}>
              Tap the bookmark icon on any lecture note, lab manual, or question paper to pin it
              here for fast revision.
            </Text>
            <View style={styles.emptyAction}>
              <PrimaryButton
                label="Browse Subjects"
                icon="grid-outline"
                variant="secondary"
                onPress={() => router.replace('/(tabs)' as Href)}
              />
            </View>
          </View>
        ) : (
          <View style={styles.listGap}>
            {visibleBookmarks.map((row) => {
              const material = row.materials!;
              const subjectLabel = material.subjects
                ? `${material.subjects.code} · ${material.subjects.name}`
                : null;

              return (
                <MaterialCard
                  key={row.id}
                  material={material}
                  subjectLabel={subjectLabel}
                  onPressSubject={() =>
                    router.push({
                      pathname: '/subject/[id]',
                      params: { id: material.subject_id },
                    } as unknown as Href)
                  }
                  bookmarked
                  bookmarkBusy={togglingIds.has(material.id)}
                  onToggleBookmark={() => handleToggleBookmark(material.id)}
                  cached={cachedIds.has(material.id)}
                  opening={openingId === material.id}
                  onOpen={() => handleOpenMaterial(material)}
                  canPin={canPinMaterial(material, profile?.role, profile?.firebase_uid)}
                  pinning={pinningId === material.id}
                  onTogglePin={() => handleTogglePin(material)}
                  canDelete={canDeleteMaterial(material, profile?.role, profile?.firebase_uid)}
                  deleting={deletingId === material.id}
                  onDelete={() => handleDeleteMaterial(material)}
                />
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
  scrollContent: { flexGrow: 1, padding: 16, paddingBottom: 32 },
  container: {
    width: '100%',
    maxWidth: 920,
    alignSelf: 'center',
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerText: { flex: 1, gap: 2 },
  title: { fontSize: 22, fontWeight: '700', letterSpacing: -0.4 },
  subtitle: { fontSize: 13 },
  refreshBtn: {
    width: 38,
    height: 38,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stateCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 28,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  stateText: { fontSize: 13, fontWeight: '500' },
  emptyCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 28,
    alignItems: 'center',
    gap: 12,
    marginTop: 12,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 16,
    elevation: 2,
  },
  emptyIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { fontSize: 19, fontWeight: '700', textAlign: 'center' },
  emptySubtitle: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    maxWidth: 380,
  },
  emptyAction: { width: '100%', maxWidth: 230, marginTop: 6 },
  listGap: { gap: 12 },
});
