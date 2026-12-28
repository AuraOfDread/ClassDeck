import type { DocumentPickerAsset } from 'expo-document-picker';
import { File } from 'expo-file-system';
import { Platform } from 'react-native';

import { removeCachedMaterial } from '@/lib/fileCache';
import { formatFileSize, guessMimeType, MATERIAL_CATEGORIES, sanitizeFileName } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { Material, MaterialCategory } from '@/types/database';

export const STUDY_MATERIALS_BUCKET = 'study-materials';
export const MAX_UPLOAD_SIZE_BYTES = 20 * 1024 * 1024; // 20 MB
export const MAX_UPLOAD_SIZE_LABEL = '20 MB';

export const MATERIAL_SELECT_COLUMNS =
  'id, subject_id, uploaded_by, title, description, category, unit_number, file_url, file_path, file_name, file_type, file_size_bytes, download_count, is_pinned, created_at';

export const ALLOWED_DOCUMENT_MIME_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
  'image/png',
  'image/jpeg',
];

export function validateFileSizeLimit(bytes?: number | null): string | null {
  if (bytes !== null && bytes !== undefined && bytes > MAX_UPLOAD_SIZE_BYTES) {
    return `File is ${formatFileSize(bytes)}. Maximum allowed upload size is ${MAX_UPLOAD_SIZE_LABEL}.`;
  }
  return null;
}

export function sortMaterialsPinnedFirst<T extends Pick<Material, 'is_pinned' | 'created_at'>>(
  items: T[]
): T[] {
  return [...items].sort((a, b) => {
    const pinDiff = Number(Boolean(b.is_pinned)) - Number(Boolean(a.is_pinned));
    if (pinDiff !== 0) {
      return pinDiff;
    }
    const aTime = a.created_at ? new Date(a.created_at).getTime() : 0;
    const bTime = b.created_at ? new Date(b.created_at).getTime() : 0;
    return bTime - aTime;
  });
}

async function readAssetBytes(asset: DocumentPickerAsset): Promise<ArrayBuffer> {
  if (Platform.OS === 'web') {
    if (asset.file) {
      const buffer = await asset.file.arrayBuffer();
      if (buffer.byteLength === 0) {
        throw new Error('The selected file is empty (0 bytes).');
      }
      return buffer;
    }

    const response = await fetch(asset.uri);
    if (!response.ok) {
      throw new Error(`Could not read selected file (HTTP ${response.status}).`);
    }
    const buffer = await response.arrayBuffer();
    if (buffer.byteLength === 0) {
      throw new Error('The selected file is empty (0 bytes).');
    }
    return buffer;
  }

  const nativeFile = new File(asset.uri);
  const bytes = await nativeFile.bytes();
  if (bytes.byteLength > 0) {
    return bytes.byteOffset === 0 && bytes.byteLength === bytes.buffer.byteLength
      ? bytes.buffer
      : bytes.slice().buffer;
  }

  // Fallback read via fetch for providers that don't expose bytes through File handle.
  const response = await fetch(asset.uri);
  if (!response.ok) {
    throw new Error('Could not read the selected file on this device.');
  }
  const buffer = await response.arrayBuffer();
  if (buffer.byteLength === 0) {
    throw new Error('The selected file appears to be empty (0 bytes). Please pick another file.');
  }
  return buffer;
}

export interface UploadMaterialInput {
  subjectId: string;
  uploadedBy: string;
  title: string;
  description?: string | null;
  category: MaterialCategory;
  unitNumber?: number | null;
  asset: DocumentPickerAsset;
  onProgress?: (stage: string) => void;
}

export async function uploadMaterial({
  subjectId,
  uploadedBy,
  title,
  description,
  category,
  unitNumber,
  asset,
  onProgress,
}: UploadMaterialInput): Promise<Material> {
  const preCheckError = validateFileSizeLimit(asset.size);
  if (preCheckError) {
    throw new Error(preCheckError);
  }

  onProgress?.('Preparing file...');

  const sanitizedName = sanitizeFileName(asset.name);
  const filePath = `${subjectId}/${Date.now()}_${sanitizedName}`;
  const contentType = guessMimeType(asset.name, asset.mimeType);
  const fileBuffer = await readAssetBytes(asset);
  const fileSizeBytes = fileBuffer.byteLength;

  const sizeError = validateFileSizeLimit(fileSizeBytes);
  if (sizeError) {
    throw new Error(sizeError);
  }

  onProgress?.('Uploading to storage...');

  const { error: uploadError } = await supabase.storage
    .from(STUDY_MATERIALS_BUCKET)
    .upload(filePath, fileBuffer, {
      contentType,
      upsert: false,
    });

  if (uploadError) {
    throw new Error(`Storage upload failed: ${uploadError.message}`);
  }

  const { data: publicUrlData } = supabase.storage
    .from(STUDY_MATERIALS_BUCKET)
    .getPublicUrl(filePath);

  const publicUrl = publicUrlData.publicUrl;

  onProgress?.('Saving material details...');

  const { data: insertedRow, error: insertError } = await supabase
    .from('materials')
    .insert({
      subject_id: subjectId,
      uploaded_by: uploadedBy,
      title: title.trim(),
      description: description?.trim() ? description.trim() : null,
      category,
      unit_number: unitNumber ?? null,
      file_url: publicUrl,
      file_path: filePath,
      file_name: asset.name,
      file_type: contentType,
      file_size_bytes: fileSizeBytes,
      download_count: 0,
      is_pinned: false,
    })
    .select(MATERIAL_SELECT_COLUMNS)
    .single();

  if (insertError) {
    await supabase.storage.from(STUDY_MATERIALS_BUCKET).remove([filePath]).catch(() => {});
    throw new Error(`Failed to save material record: ${insertError.message}`);
  }

  const inserted = insertedRow as Material;

  // Automatically create a course/year/batch-targeted notification; never fail the upload.
  try {
    const { data: subjectRow } = await supabase
      .from('subjects')
      .select('code, name, course_id, year_id, batch_id')
      .eq('id', subjectId)
      .maybeSingle();

    if (subjectRow) {
      const categoryLabel =
        MATERIAL_CATEGORIES.find((c) => c.value === category)?.label ?? 'Material';

      await supabase.from('notifications').insert({
        title: `New ${categoryLabel} in ${subjectRow.code}`,
        body: `${inserted.title} was uploaded for ${subjectRow.name}`,
        course_id: subjectRow.course_id,
        year_id: subjectRow.year_id,
        batch_id: subjectRow.batch_id,
        subject_id: subjectId,
        material_id: inserted.id,
        created_by: uploadedBy,
      });
    }
  } catch {
    // Notification creation is best-effort so uploads always succeed cleanly.
  }

  return inserted;
}

export interface UpdateMaterialMetadataInput {
  id: string;
  title: string;
  description?: string | null;
  category: MaterialCategory;
  unitNumber?: number | null;
}

export async function updateMaterialMetadata({
  id,
  title,
  description,
  category,
  unitNumber,
}: UpdateMaterialMetadataInput): Promise<Material> {
  const { data, error } = await supabase
    .from('materials')
    .update({
      title: title.trim(),
      description: description?.trim() ? description.trim() : null,
      category,
      unit_number: unitNumber ?? null,
    })
    .eq('id', id)
    .select(MATERIAL_SELECT_COLUMNS)
    .single();

  if (error) {
    throw new Error(`Failed to update material: ${error.message}`);
  }

  return data as Material;
}

export async function toggleMaterialPin(materialId: string, nextPinned: boolean): Promise<boolean> {
  const { error } = await supabase
    .from('materials')
    .update({ is_pinned: nextPinned })
    .eq('id', materialId);

  if (error) {
    throw new Error(`Could not update pin status: ${error.message}`);
  }

  return nextPinned;
}

export async function deleteMaterial(
  material: Pick<Material, 'id' | 'file_path' | 'file_name'>
): Promise<void> {
  if (material.file_path) {
    const { error: storageError } = await supabase.storage
      .from(STUDY_MATERIALS_BUCKET)
      .remove([material.file_path]);

    if (storageError) {
      throw new Error(`Could not delete file from storage: ${storageError.message}`);
    }
  }

  const { error: dbError } = await supabase.from('materials').delete().eq('id', material.id);

  if (dbError) {
    throw new Error(`Could not delete material record: ${dbError.message}`);
  }

  removeCachedMaterial(material.id, material.file_name);
}

export function canDeleteMaterial(
  material: Pick<Material, 'uploaded_by'>,
  role: string | undefined,
  firebaseUid: string | undefined
): boolean {
  if (!role || !firebaseUid) {
    return false;
  }
  if (role === 'admin') {
    return true;
  }
  return role === 'faculty' && material.uploaded_by === firebaseUid;
}

export const canPinMaterial = canDeleteMaterial;
