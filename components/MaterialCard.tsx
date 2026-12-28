import { Ionicons } from '@expo/vector-icons';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { usePalette } from '@/components/AcademicUI';
import {
  formatFileSize,
  formatUploadDate,
  getCategoryMeta,
  getFileTypeLabel,
} from '@/lib/format';
import type { Material } from '@/types/database';

interface MaterialCardProps {
  material: Material;
  subjectLabel?: string | null;
  onPressSubject?: () => void;
  bookmarked: boolean;
  bookmarkBusy?: boolean;
  onToggleBookmark: () => void;
  cached?: boolean;
  opening?: boolean;
  onOpen: () => void;
  canPin?: boolean;
  pinning?: boolean;
  onTogglePin?: () => void;
  canEdit?: boolean;
  onEdit?: () => void;
  canDelete?: boolean;
  deleting?: boolean;
  onDelete?: () => void;
}

export function MaterialCard({
  material,
  subjectLabel,
  onPressSubject,
  bookmarked,
  bookmarkBusy = false,
  onToggleBookmark,
  cached = false,
  opening = false,
  onOpen,
  canPin = false,
  pinning = false,
  onTogglePin,
  canEdit = false,
  onEdit,
  canDelete = false,
  deleting = false,
  onDelete,
}: MaterialCardProps) {
  const palette = usePalette();
  const category = getCategoryMeta(material.category, palette);
  const fileTypeLabel = getFileTypeLabel(material.file_type, material.file_name);
  const isWeb = Platform.OS === 'web';

  const openButtonLabel = opening
    ? isWeb
      ? 'Opening...'
      : cached
        ? 'Opening...'
        : 'Downloading...'
    : isWeb
      ? 'Open'
      : cached
        ? 'Open Offline'
        : 'Download';

  const openButtonIcon = isWeb
    ? 'open-outline'
    : cached
      ? 'document-outline'
      : 'download-outline';

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: palette.surface,
          borderColor: material.is_pinned ? palette.warning : palette.border,
          borderWidth: material.is_pinned ? 1.5 : 1,
          shadowColor: palette.shadow,
        },
      ]}>
      <View style={styles.topRow}>
        <View style={[styles.iconTile, { backgroundColor: category.bg }]}>
          <Ionicons name={category.icon} size={22} color={category.color} />
        </View>

        <View style={styles.titleBlock}>
          <View style={styles.badgesRow}>
            {material.is_pinned ? (
              <View style={[styles.pill, { backgroundColor: palette.warningSoft }]}>
                <Ionicons name="pin" size={11} color={palette.warning} />
                <Text style={[styles.pillText, { color: palette.warning }]}>Pinned</Text>
              </View>
            ) : null}

            <View style={[styles.pill, { backgroundColor: category.bg }]}>
              <Text style={[styles.pillText, { color: category.color }]}>{category.label}</Text>
            </View>

            {material.unit_number !== null && material.unit_number !== undefined ? (
              <View
                style={[
                  styles.pill,
                  { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
                ]}>
                <Text style={[styles.pillText, { color: palette.textSecondary }]}>
                  Unit {material.unit_number}
                </Text>
              </View>
            ) : null}

            {!isWeb && cached ? (
              <View style={[styles.pill, { backgroundColor: palette.accentSoft }]}>
                <Ionicons name="checkmark-circle" size={12} color={palette.accent} />
                <Text style={[styles.pillText, { color: palette.accent }]}>Offline Ready</Text>
              </View>
            ) : null}
          </View>

          <Text style={[styles.title, { color: palette.text }]} numberOfLines={2}>
            {material.title}
          </Text>

          {subjectLabel ? (
            onPressSubject ? (
              <Pressable onPress={onPressSubject} hitSlop={4} style={styles.subjectChipBtn}>
                <Ionicons name="book-outline" size={12} color={palette.primary} />
                <Text
                  style={[styles.subjectChipText, { color: palette.primary }]}
                  numberOfLines={1}>
                  {subjectLabel}
                </Text>
              </Pressable>
            ) : (
              <View style={styles.subjectChipStatic}>
                <Ionicons name="book-outline" size={12} color={palette.textMuted} />
                <Text
                  style={[styles.subjectChipText, { color: palette.textMuted }]}
                  numberOfLines={1}>
                  {subjectLabel}
                </Text>
              </View>
            )
          ) : null}
        </View>

        <Pressable
          onPress={onToggleBookmark}
          disabled={bookmarkBusy}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={bookmarked ? 'Remove bookmark' : 'Save bookmark'}
          style={({ pressed }) => [
            styles.bookmarkBtn,
            {
              backgroundColor: bookmarked ? palette.primarySoft : palette.surfaceMuted,
              borderColor: bookmarked ? palette.primary : palette.border,
              opacity: bookmarkBusy ? 0.6 : pressed ? 0.8 : 1,
            },
          ]}>
          <Ionicons
            name={bookmarked ? 'bookmark' : 'bookmark-outline'}
            size={18}
            color={bookmarked ? palette.primary : palette.textSecondary}
          />
        </Pressable>
      </View>

      {material.description ? (
        <Text style={[styles.description, { color: palette.textSecondary }]} numberOfLines={2}>
          {material.description}
        </Text>
      ) : null}

      <View
        style={[
          styles.metaBar,
          { backgroundColor: palette.background, borderColor: palette.border },
        ]}>
        <View style={[styles.typeBadge, { backgroundColor: palette.surfaceMuted }]}>
          <Text style={[styles.typeBadgeText, { color: palette.text }]}>{fileTypeLabel}</Text>
        </View>

        <View style={styles.metaItem}>
          <Ionicons name="document-outline" size={13} color={palette.textMuted} />
          <Text style={[styles.metaText, { color: palette.textMuted }]}>
            {formatFileSize(material.file_size_bytes)}
          </Text>
        </View>

        <View style={styles.metaItem}>
          <Ionicons name="calendar-outline" size={13} color={palette.textMuted} />
          <Text style={[styles.metaText, { color: palette.textMuted }]}>
            {formatUploadDate(material.created_at)}
          </Text>
        </View>

        <View style={styles.metaItem}>
          <Ionicons name="arrow-down-circle-outline" size={13} color={palette.textMuted} />
          <Text style={[styles.metaText, { color: palette.textMuted }]}>
            {material.download_count ?? 0}
          </Text>
        </View>
      </View>

      <View style={styles.actionsRow}>
        <Pressable
          onPress={onOpen}
          disabled={opening || deleting}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.openBtn,
            {
              backgroundColor:
                !isWeb && cached ? palette.accent : palette.primary,
              opacity: opening || deleting ? 0.65 : pressed ? 0.88 : 1,
            },
          ]}>
          {opening ? (
            <ActivityIndicator size="small" color={palette.primaryText} />
          ) : (
            <Ionicons name={openButtonIcon} size={17} color={palette.primaryText} />
          )}
          <Text style={[styles.openBtnText, { color: palette.primaryText }]}>
            {openButtonLabel}
          </Text>
        </Pressable>

        {canPin && onTogglePin ? (
          <Pressable
            onPress={onTogglePin}
            disabled={pinning || deleting || opening}
            accessibilityRole="button"
            accessibilityLabel={material.is_pinned ? 'Unpin material' : 'Pin material'}
            style={({ pressed }) => [
              styles.pinBtn,
              {
                backgroundColor: material.is_pinned ? palette.warningSoft : palette.surfaceMuted,
                borderColor: material.is_pinned ? palette.warning : palette.borderStrong,
                opacity: pinning || deleting || opening ? 0.6 : pressed ? 0.82 : 1,
              },
            ]}>
            {pinning ? (
              <ActivityIndicator
                size="small"
                color={material.is_pinned ? palette.warning : palette.text}
              />
            ) : (
              <Ionicons
                name={material.is_pinned ? 'pin' : 'pin-outline'}
                size={16}
                color={material.is_pinned ? palette.warning : palette.text}
              />
            )}
          </Pressable>
        ) : null}

        {canEdit && onEdit ? (
          <Pressable
            onPress={onEdit}
            disabled={deleting || opening}
            accessibilityRole="button"
            accessibilityLabel="Edit material"
            style={({ pressed }) => [
              styles.editBtn,
              {
                backgroundColor: palette.surfaceMuted,
                borderColor: palette.borderStrong,
                opacity: deleting || opening ? 0.6 : pressed ? 0.82 : 1,
              },
            ]}>
            <Ionicons name="create-outline" size={16} color={palette.text} />
            <Text style={[styles.editBtnText, { color: palette.text }]}>Edit</Text>
          </Pressable>
        ) : null}

        {canDelete && onDelete ? (
          <Pressable
            onPress={onDelete}
            disabled={deleting || opening}
            accessibilityRole="button"
            accessibilityLabel="Delete material"
            style={({ pressed }) => [
              styles.deleteBtn,
              {
                backgroundColor: palette.dangerSoft,
                borderColor: palette.danger,
                opacity: deleting || opening ? 0.6 : pressed ? 0.82 : 1,
              },
            ]}>
            {deleting ? (
              <ActivityIndicator size="small" color={palette.danger} />
            ) : (
              <>
                <Ionicons name="trash-outline" size={16} color={palette.danger} />
                <Text style={[styles.deleteBtnText, { color: palette.danger }]}>Delete</Text>
              </>
            )}
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 15,
    gap: 12,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 1,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  iconTile: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBlock: {
    flex: 1,
    gap: 5,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  pillText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 21,
  },
  subjectChipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
  },
  subjectChipStatic: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  subjectChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  bookmarkBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  description: {
    fontSize: 13,
    lineHeight: 19,
  },
  metaBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
  },
  typeBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  typeBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 12,
    fontWeight: '500',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  openBtn: {
    flex: 1,
    minWidth: 110,
    minHeight: 42,
    borderRadius: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 14,
  },
  openBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  pinBtn: {
    width: 42,
    minHeight: 42,
    borderRadius: 11,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editBtn: {
    minHeight: 42,
    borderRadius: 11,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 12,
  },
  editBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  deleteBtn: {
    minHeight: 42,
    borderRadius: 11,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 13,
  },
  deleteBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
