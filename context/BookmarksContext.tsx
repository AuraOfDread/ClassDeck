import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';

interface BookmarksContextValue {
  bookmarkedIds: Set<string>;
  togglingIds: Set<string>;
  loading: boolean;
  isBookmarked: (materialId: string) => boolean;
  toggleBookmark: (materialId: string) => Promise<{ bookmarked: boolean; error: string | null }>;
  refreshBookmarks: () => Promise<void>;
}

const BookmarksContext = createContext<BookmarksContextValue | undefined>(undefined);

export function BookmarksProvider({ children }: { children: ReactNode }) {
  const { user, profile } = useAuth();
  const activeUid = profile?.firebase_uid ?? user?.uid ?? null;

  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(() => new Set());
  const [togglingIds, setTogglingIds] = useState<Set<string>>(() => new Set());
  const [loading, setLoading] = useState(false);

  const bookmarkedRef = useRef<Set<string>>(bookmarkedIds);
  const requestIdRef = useRef(0);

  useEffect(() => {
    bookmarkedRef.current = bookmarkedIds;
  }, [bookmarkedIds]);

  const refreshBookmarks = useCallback(async () => {
    if (!activeUid) {
      setBookmarkedIds(new Set());
      setLoading(false);
      return;
    }

    const requestId = ++requestIdRef.current;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('bookmarks')
        .select('material_id')
        .eq('user_uid', activeUid);

      if (requestId !== requestIdRef.current) {
        return;
      }

      if (!error && data) {
        const nextSet = new Set<string>(data.map((row) => row.material_id));
        setBookmarkedIds(nextSet);
        bookmarkedRef.current = nextSet;
      }
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [activeUid]);

  useEffect(() => {
    refreshBookmarks();
  }, [refreshBookmarks]);

  const isBookmarked = useCallback(
    (materialId: string) => bookmarkedIds.has(materialId),
    [bookmarkedIds]
  );

  const toggleBookmark = useCallback(
    async (materialId: string): Promise<{ bookmarked: boolean; error: string | null }> => {
      if (!activeUid) {
        return { bookmarked: false, error: 'You must be signed in to save bookmarks.' };
      }

      const wasBookmarked = bookmarkedRef.current.has(materialId);
      const nextBookmarked = !wasBookmarked;

      // Optimistic update so Dashboard, Subject Detail, and Bookmarks stay instantly in sync.
      setBookmarkedIds((prev) => {
        const next = new Set(prev);
        if (nextBookmarked) {
          next.add(materialId);
        } else {
          next.delete(materialId);
        }
        bookmarkedRef.current = next;
        return next;
      });

      setTogglingIds((prev) => {
        const next = new Set(prev);
        next.add(materialId);
        return next;
      });

      try {
        if (nextBookmarked) {
          const { error } = await supabase.from('bookmarks').insert({
            user_uid: activeUid,
            material_id: materialId,
          });
          // Ignore unique violation if already bookmarked in another tab/session.
          if (error && error.code !== '23505') {
            throw error;
          }
        } else {
          const { error } = await supabase
            .from('bookmarks')
            .delete()
            .eq('user_uid', activeUid)
            .eq('material_id', materialId);
          if (error) {
            throw error;
          }
        }

        return { bookmarked: nextBookmarked, error: null };
      } catch (err) {
        // Roll back optimistic state on failure.
        setBookmarkedIds((prev) => {
          const reverted = new Set(prev);
          if (wasBookmarked) {
            reverted.add(materialId);
          } else {
            reverted.delete(materialId);
          }
          bookmarkedRef.current = reverted;
          return reverted;
        });

        const message =
          err instanceof Error
            ? err.message
            : typeof err === 'object' && err !== null && 'message' in err
              ? String((err as { message: unknown }).message)
              : 'Could not update bookmark.';

        return { bookmarked: wasBookmarked, error: message };
      } finally {
        setTogglingIds((prev) => {
          const next = new Set(prev);
          next.delete(materialId);
          return next;
        });
      }
    },
    [activeUid]
  );

  const value = useMemo<BookmarksContextValue>(
    () => ({
      bookmarkedIds,
      togglingIds,
      loading,
      isBookmarked,
      toggleBookmark,
      refreshBookmarks,
    }),
    [bookmarkedIds, togglingIds, loading, isBookmarked, toggleBookmark, refreshBookmarks]
  );

  return <BookmarksContext.Provider value={value}>{children}</BookmarksContext.Provider>;
}

export function useBookmarks(): BookmarksContextValue {
  const ctx = useContext(BookmarksContext);
  if (!ctx) {
    throw new Error('useBookmarks must be used within a BookmarksProvider.');
  }
  return ctx;
}
