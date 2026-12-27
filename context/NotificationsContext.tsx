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
import {
  countUnreadNotifications,
  fetchNotificationsForProfile,
  getLastSeenTimestamp,
  setLastSeenTimestamp,
} from '@/lib/notifications';

interface NotificationsContextValue {
  unreadCount: number;
  lastSeenAt: string | null;
  refreshUnreadCount: () => Promise<void>;
  markAllAsRead: () => Promise<string | null>;
}

const NotificationsContext = createContext<NotificationsContextValue | undefined>(undefined);

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { profile } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);
  const [lastSeenAt, setLastSeenAt] = useState<string | null>(null);
  const requestIdRef = useRef(0);

  const refreshUnreadCount = useCallback(async () => {
    if (!profile) {
      setUnreadCount(0);
      setLastSeenAt(null);
      return;
    }

    const requestId = ++requestIdRef.current;
    try {
      const [seen, rows] = await Promise.all([
        getLastSeenTimestamp(profile.firebase_uid),
        fetchNotificationsForProfile(profile),
      ]);

      if (requestId !== requestIdRef.current) {
        return;
      }

      setLastSeenAt(seen);
      setUnreadCount(countUnreadNotifications(rows, seen));
    } catch {
      // Keep previous badge count when offline/unreachable.
    }
  }, [profile]);

  const markAllAsRead = useCallback(async (): Promise<string | null> => {
    if (!profile) {
      return null;
    }
    const previousSeen = await getLastSeenTimestamp(profile.firebase_uid);
    const nowIso = new Date().toISOString();
    await setLastSeenTimestamp(profile.firebase_uid, nowIso);
    setLastSeenAt(nowIso);
    setUnreadCount(0);
    return previousSeen;
  }, [profile]);

  useEffect(() => {
    refreshUnreadCount();
  }, [refreshUnreadCount]);

  const value = useMemo<NotificationsContextValue>(
    () => ({
      unreadCount,
      lastSeenAt,
      refreshUnreadCount,
      markAllAsRead,
    }),
    [unreadCount, lastSeenAt, refreshUnreadCount, markAllAsRead]
  );

  return (
    <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>
  );
}

export function useNotifications(): NotificationsContextValue {
  const ctx = useContext(NotificationsContext);
  if (!ctx) {
    throw new Error('useNotifications must be used within a NotificationsProvider.');
  }
  return ctx;
}
