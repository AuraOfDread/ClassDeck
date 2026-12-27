import type { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { Alert, Platform } from 'react-native';

import type { AppPalette } from '@/constants/Colors';
import type { MaterialCategory } from '@/types/database';

type IconName = ComponentProps<typeof Ionicons>['name'];

export const MATERIAL_CATEGORIES: { value: MaterialCategory; label: string }[] = [
  { value: 'notes', label: 'Notes' },
  { value: 'lab_manual', label: 'Lab Manual' },
  { value: 'question_paper', label: 'Question Paper' },
  { value: 'syllabus', label: 'Syllabus' },
  { value: 'slides', label: 'Slides' },
];

export function getCategoryMeta(
  category: MaterialCategory,
  palette: AppPalette
): { label: string; icon: IconName; color: string; bg: string } {
  switch (category) {
    case 'lab_manual':
      return {
        label: 'Lab Manual',
        icon: 'flask-outline',
        color: palette.roleFaculty,
        bg: palette.roleFacultySoft,
      };
    case 'question_paper':
      return {
        label: 'Question Paper',
        icon: 'help-circle-outline',
        color: palette.warning,
        bg: palette.warningSoft,
      };
    case 'syllabus':
      return {
        label: 'Syllabus',
        icon: 'list-outline',
        color: palette.roleAdmin,
        bg: palette.roleAdminSoft,
      };
    case 'slides':
      return {
        label: 'Slides',
        icon: 'easel-outline',
        color: palette.accent,
        bg: palette.accentSoft,
      };
    case 'notes':
    default:
      return {
        label: 'Notes',
        icon: 'document-text-outline',
        color: palette.primary,
        bg: palette.primarySoft,
      };
  }
}

export function formatFileSize(bytes?: number | null): string {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes) || bytes < 0) {
    return '—';
  }
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)} KB`;
  }
  const mb = kb / 1024;
  if (mb < 1024) {
    return `${mb.toFixed(mb < 10 ? 1 : 1)} MB`;
  }
  return `${(mb / 1024).toFixed(2)} GB`;
}

export function formatUploadDate(iso?: string | null): string {
  if (!iso) {
    return '—';
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  try {
    return date.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export function sanitizeFileName(rawName: string): string {
  const trimmed = rawName.trim();
  const base = trimmed || 'document';
  const lastDot = base.lastIndexOf('.');
  const namePart = lastDot > 0 ? base.slice(0, lastDot) : base;
  const extPart = lastDot > 0 ? base.slice(lastDot) : '';

  const safeName = namePart
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 80);

  const safeExt = extPart.replace(/[^a-zA-Z0-9.]/g, '').slice(0, 12).toLowerCase();

  return `${safeName || 'file'}${safeExt}`;
}

export function getFileExtension(fileName?: string | null): string {
  if (!fileName) {
    return '';
  }
  const clean = fileName.split('?')[0].split('#')[0];
  const idx = clean.lastIndexOf('.');
  if (idx <= 0 || idx === clean.length - 1) {
    return '';
  }
  return clean.slice(idx + 1).toLowerCase();
}

export function getFileTypeLabel(fileType?: string | null, fileName?: string | null): string {
  const ext = getFileExtension(fileName);
  if (ext) {
    return ext === 'jpeg' ? 'JPG' : ext.toUpperCase();
  }

  const normalized = (fileType ?? '').toLowerCase();
  if (normalized.includes('pdf')) return 'PDF';
  if (normalized.includes('presentation') || normalized.includes('powerpoint')) return 'PPTX';
  if (normalized.includes('wordprocessing') || normalized.includes('msword')) return 'DOCX';
  if (normalized.includes('png')) return 'PNG';
  if (normalized.includes('jpeg') || normalized.includes('jpg')) return 'JPG';
  return 'FILE';
}

export function guessMimeType(fileName: string, provided?: string | null): string {
  if (provided && provided.trim() && provided !== 'application/octet-stream') {
    return provided.trim();
  }
  switch (getFileExtension(fileName)) {
    case 'pdf':
      return 'application/pdf';
    case 'pptx':
      return 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
    case 'ppt':
      return 'application/vnd.ms-powerpoint';
    case 'docx':
      return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    case 'doc':
      return 'application/msword';
    case 'png':
      return 'image/png';
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg';
    default:
      return 'application/octet-stream';
  }
}

export function confirmAction(
  title: string,
  message: string,
  confirmLabel = 'Delete'
): Promise<boolean> {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && typeof window.confirm === 'function') {
      return Promise.resolve(window.confirm(`${title}\n\n${message}`));
    }
    return Promise.resolve(true);
  }

  return new Promise((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
        { text: confirmLabel, style: 'destructive', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) }
    );
  });
}
