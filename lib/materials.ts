import type { DocumentPickerAsset } from 'expo-document-picker';
import { File } from 'expo-file-system';
import { Platform } from 'react-native';

import { removeCachedMaterial } from '@/lib/fileCache';
import { guessMimeType, MATERIAL_CATEGORIES, sanitizeFileName } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { Material, MaterialCategory } from '@/types/database';

export const STUDY_MATERIALS_BUCKET = 'study-materials';

export const ALLOWED_DOCUMENT_MIME_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
  'image/png',
  'image/jpeg',
];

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
  onProgress?.('Preparing file...');

  const sanitizedName = sanitizeFileName(asset.name);
  const filePath = `${subjectId}/${Date.now()}_${sanitizedName}`;
  const contentType = guessMimeType(asset.name, asset.mimeType);
  const fileBuffer = await readAssetBytes(asset);
  const fileSizeBytes = fileBuffer.byteLength;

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
    })
    .select(
      'id, subject_id, uploaded_by, title, description, category, unit_number, file_url, file_path, file_name, file_type, file_size_bytes, download_count, created_at'
    )
    .single();

  if (insertError) {
    // Attempt to remove orphaned file from storage when DB insert fails.
    await supabase.storage.from(STUDY_MATERIALS_BUCKET).remove([filePath]).catch(() => {});
    throw new Error(`Failed to save material record: ${insertError.message}`);
  }

  const inserted = insertedRow as Material;

  // Automatically create a batch-targeted notification; never fail the upload if this errors.
  try {
    const { data: subjectRow } = await supabase
      .from('subjects')
      .select('code, name, year_id, batch_id')
      .eq('id', subjectId)
      .maybeSingle();

    if (subjectRow) {
      const categoryLabel =
        MATERIAL_CATEGORIES.find((c) => c.value === category)?.label ?? 'Material';

      await supabase.from('notifications').insert({
        title: `New ${categoryLabel} in ${subjectRow.code}`,
        body: `${inserted.title} was uploaded for ${subjectRow.name}`,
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
    .select(
      'id, subject_id, uploaded_by, title, description, category, unit_number, file_url, file_path, file_name, file_type, file_size_bytes, download_count, created_at'
    )
    .single();

  if (error) {
    throw new Error(`Failed to update material: ${error.message}`);
  }

  return data as Material;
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
