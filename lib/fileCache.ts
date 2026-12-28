import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Linking, Platform } from 'react-native';

import { guessMimeType, sanitizeFileName } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { Material } from '@/types/database';

const CACHE_SUBDIR = 'classdeck-materials';

function getCacheDirectory(): Directory {
  const dir = new Directory(Paths.cache, CACHE_SUBDIR);
  if (!dir.exists) {
    dir.create({ intermediates: true, idempotent: true });
  }
  return dir;
}

function getLocalFileName(materialId: string, fileName: string): string {
  const safeId = materialId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48);
  const safeName = sanitizeFileName(fileName || 'material');
  return `${safeId}_${safeName}`;
}

function getCachedFileHandle(materialId: string, fileName: string): File | null {
  if (Platform.OS === 'web') {
    return null;
  }
  try {
    const dir = new Directory(Paths.cache, CACHE_SUBDIR);
    return new File(dir, getLocalFileName(materialId, fileName));
  } catch {
    return null;
  }
}

export function isMaterialCached(materialId: string, fileName: string): boolean {
  if (Platform.OS === 'web') {
    return false;
  }
  try {
    const file = getCachedFileHandle(materialId, fileName);
    return Boolean(file && file.exists && file.size > 0);
  } catch {
    return false;
  }
}

export function getCachedMaterialIds(
  materials: Pick<Material, 'id' | 'file_name'>[]
): Set<string> {
  const cached = new Set<string>();
  if (Platform.OS === 'web') {
    return cached;
  }
  for (const item of materials) {
    if (isMaterialCached(item.id, item.file_name)) {
      cached.add(item.id);
    }
  }
  return cached;
}

export function removeCachedMaterial(materialId: string, fileName: string): void {
  if (Platform.OS === 'web') {
    return;
  }
  try {
    const file = getCachedFileHandle(materialId, fileName);
    if (file && file.exists) {
      file.delete();
    }
  } catch {
    // Ignore local cache cleanup errors.
  }
}

export interface OfflineCacheStats {
  fileCount: number;
  totalBytes: number;
}

export function getOfflineCacheStats(): OfflineCacheStats {
  if (Platform.OS === 'web') {
    return { fileCount: 0, totalBytes: 0 };
  }
  try {
    const dir = new Directory(Paths.cache, CACHE_SUBDIR);
    if (!dir.exists) {
      return { fileCount: 0, totalBytes: 0 };
    }
    const entries = dir.list();
    let fileCount = 0;
    let totalBytes = 0;
    for (const entry of entries) {
      if (entry instanceof File && entry.exists) {
        fileCount += 1;
        totalBytes += entry.size > 0 ? entry.size : 0;
      }
    }
    return { fileCount, totalBytes };
  } catch {
    return { fileCount: 0, totalBytes: 0 };
  }
}

export function clearOfflineCache(): { deletedCount: number } {
  if (Platform.OS === 'web') {
    return { deletedCount: 0 };
  }
  try {
    const dir = new Directory(Paths.cache, CACHE_SUBDIR);
    if (!dir.exists) {
      return { deletedCount: 0 };
    }
    const entries = dir.list();
    let deletedCount = 0;
    for (const entry of entries) {
      if (entry instanceof File && entry.exists) {
        entry.delete();
        deletedCount += 1;
      }
    }
    return { deletedCount };
  } catch {
    return { deletedCount: 0 };
  }
}

export async function incrementDownloadCount(materialId: string): Promise<number | null> {
  try {
    const { data: currentRow, error: fetchError } = await supabase
      .from('materials')
      .select('download_count')
      .eq('id', materialId)
      .maybeSingle();

    if (fetchError) {
      return null;
    }

    const nextCount = ((currentRow?.download_count as number | undefined) ?? 0) + 1;

    const { error: updateError } = await supabase
      .from('materials')
      .update({ download_count: nextCount })
      .eq('id', materialId);

    if (updateError) {
      return null;
    }

    return nextCount;
  } catch {
    return null;
  }
}

export interface OpenMaterialResult {
  status: 'opened' | 'downloaded' | 'opened_cached';
  cached: boolean;
  incremented: boolean;
  downloadCount: number | null;
  localUri?: string;
}

export async function openOrDownloadMaterial(
  material: Pick<Material, 'id' | 'title' | 'file_url' | 'file_name' | 'file_type'>
): Promise<OpenMaterialResult> {
  if (!material.file_url) {
    throw new Error('This material does not have a valid download URL.');
  }

  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && typeof window.open === 'function') {
      window.open(material.file_url, '_blank', 'noopener,noreferrer');
    } else {
      await Linking.openURL(material.file_url);
    }

    const nextCount = await incrementDownloadCount(material.id);
    return {
      status: 'opened',
      cached: false,
      incremented: true,
      downloadCount: nextCount,
    };
  }

  const cacheDir = getCacheDirectory();
  const destination = new File(cacheDir, getLocalFileName(material.id, material.file_name));
  const alreadyCached = destination.exists && destination.size > 0;

  let localFile = destination;
  let nextCount: number | null = null;

  if (!alreadyCached) {
    localFile = await File.downloadFileAsync(material.file_url, destination, {
      idempotent: true,
    });
    if (!localFile.exists || localFile.size <= 0) {
      throw new Error('Downloaded file could not be verified on device.');
    }
    nextCount = await incrementDownloadCount(material.id);
  }

  const sharingAvailable = await Sharing.isAvailableAsync();
  if (sharingAvailable) {
    const resolvedMime = guessMimeType(material.file_name, material.file_type);
    const shareOptions =
      resolvedMime !== 'application/octet-stream'
        ? { dialogTitle: material.title, mimeType: resolvedMime }
        : { dialogTitle: material.title };

    await Sharing.shareAsync(localFile.uri, shareOptions);
  } else {
    await Linking.openURL(material.file_url);
  }

  return {
    status: alreadyCached ? 'opened_cached' : 'downloaded',
    cached: true,
    incremented: !alreadyCached,
    downloadCount: nextCount,
    localUri: localFile.uri,
  };
}
