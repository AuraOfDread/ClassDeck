import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import { supabase } from '@/lib/supabase';
import type { Notification, Profile } from '@/types/database';

function getSeenKey(userUid: string): string {
  return `classdeck_notifications_last_seen_${userUid}`;
}

export async function getLastSeenTimestamp(userUid: string): Promise<string | null> {
  const key = getSeenKey(userUid);
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage.getItem(key);
      }
      return null;
    }
    return await AsyncStorage.getItem(key);
  } catch {
    return null;
  }
}

export async function setLastSeenTimestamp(userUid: string, isoTimestamp?: string): Promise<string> {
  const value = isoTimestamp ?? new Date().toISOString();
  const key = getSeenKey(userUid);
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(key, value);
      }
    } else {
      await AsyncStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage write issues; notifications still display normally.
  }
  return value;
}

export function isNotificationVisibleToProfile(
  notification: Pick<Notification, 'year_id' | 'batch_id'>,
  profile: Pick<Profile, 'role' | 'year_id' | 'batch_id'>
): boolean {
  if (profile.role === 'faculty' || profile.role === 'admin') {
    return true;
  }
  if (!notification.year_id) {
    return true;
  }
  if (!profile.year_id || notification.year_id !== profile.year_id) {
    return false;
  }
  if (!notification.batch_id) {
    return true;
  }
  return notification.batch_id === profile.batch_id;
}

export async function fetchNotificationsForProfile(profile: Profile): Promise<Notification[]> {
  let query = supabase
    .from('notifications')
    .select(
      'id, title, body, year_id, batch_id, subject_id, material_id, created_by, created_at'
    )
    .order('created_at', { ascending: false })
    .limit(100);

  if (profile.role === 'student') {
    if (profile.year_id && profile.batch_id) {
      query = query.or(
        `year_id.is.null,and(year_id.eq.${profile.year_id},batch_id.is.null),and(year_id.eq.${profile.year_id},batch_id.eq.${profile.batch_id})`
      );
    } else if (profile.year_id) {
      query = query.or(
        `year_id.is.null,and(year_id.eq.${profile.year_id},batch_id.is.null)`
      );
    } else {
      query = query.is('year_id', null);
    }
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(error.message);
  }

  const rows = (data as Notification[] | null) ?? [];
  return rows.filter((item) => isNotificationVisibleToProfile(item, profile));
}

export function countUnreadNotifications(
  notifications: Pick<Notification, 'created_at'>[],
  lastSeenIso: string | null
): number {
  if (!lastSeenIso) {
    return notifications.length;
  }
  const seenMs = new Date(lastSeenIso).getTime();
  if (Number.isNaN(seenMs)) {
    return notifications.length;
  }
  return notifications.filter((item) => {
    const createdMs = new Date(item.created_at).getTime();
    return !Number.isNaN(createdMs) && createdMs > seenMs;
  }).length;
}

export interface CreateAnnouncementInput {
  title: string;
  body: string;
  yearId?: string | null;
  batchId?: string | null;
  subjectId?: string | null;
  materialId?: string | null;
  createdBy: string;
}

export async function createNotification(input: CreateAnnouncementInput): Promise<Notification> {
  const { data, error } = await supabase
    .from('notifications')
    .insert({
      title: input.title.trim(),
      body: input.body.trim(),
      year_id: input.yearId ?? null,
      batch_id: input.yearId ? (input.batchId ?? null) : null,
      subject_id: input.subjectId ?? null,
      material_id: input.materialId ?? null,
      created_by: input.createdBy,
    })
    .select(
      'id, title, body, year_id, batch_id, subject_id, material_id, created_by, created_at'
    )
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data as Notification;
}
