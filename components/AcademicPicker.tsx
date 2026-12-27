import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { usePalette } from '@/components/AcademicUI';

export interface PickerOption {
  id: string;
  label: string;
}

interface AcademicPickerProps {
  label: string;
  options: PickerOption[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  emptyText: string;
  disabled?: boolean;
}

export function AcademicPicker({
  label,
  options,
  selectedId,
  onSelect,
  loading = false,
  error = null,
  onRetry,
  emptyText,
  disabled = false,
}: AcademicPickerProps) {
  const palette = usePalette();

  return (
    <View style={styles.section}>
      <Text style={[styles.label, { color: palette.textSecondary }]}>{label}</Text>

      {loading ? (
        <View
          style={[
            styles.stateBox,
            { backgroundColor: palette.background, borderColor: palette.border },
          ]}>
          <ActivityIndicator size="small" color={palette.primary} />
          <Text style={[styles.stateText, { color: palette.textMuted }]}>Loading options...</Text>
        </View>
      ) : error ? (
        <View
          style={[
            styles.stateBox,
            { backgroundColor: palette.dangerSoft, borderColor: palette.danger },
          ]}>
          <Ionicons name="alert-circle-outline" size={16} color={palette.danger} />
          <Text style={[styles.stateText, { color: palette.danger, flex: 1 }]}>{error}</Text>
          {onRetry ? (
            <Pressable onPress={onRetry} hitSlop={8}>
              <Text style={[styles.retryText, { color: palette.danger }]}>Retry</Text>
            </Pressable>
          ) : null}
        </View>
      ) : options.length === 0 ? (
        <View
          style={[
            styles.stateBox,
            { backgroundColor: palette.background, borderColor: palette.border },
          ]}>
          <Ionicons name="information-circle-outline" size={16} color={palette.textMuted} />
          <Text style={[styles.stateText, { color: palette.textMuted }]}>{emptyText}</Text>
        </View>
      ) : (
        <View style={styles.chipGrid}>
          {options.map((option) => {
            const selected = option.id === selectedId;
            return (
              <Pressable
                key={option.id}
                disabled={disabled}
                onPress={() => onSelect(option.id)}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                style={({ pressed }) => [
                  styles.chip,
                  {
                    backgroundColor: selected ? palette.primarySoft : palette.background,
                    borderColor: selected ? palette.primary : palette.border,
                    opacity: disabled ? 0.6 : pressed ? 0.85 : 1,
                  },
                ]}>
                <Ionicons
                  name={selected ? 'checkmark-circle' : 'ellipse-outline'}
                  size={16}
                  color={selected ? palette.primary : palette.textMuted}
                />
                <Text
                  style={[
                    styles.chipText,
                    { color: selected ? palette.primary : palette.text },
                  ]}>
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: 8,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
  },
  stateBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 46,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  stateText: {
    fontSize: 13,
    lineHeight: 18,
  },
  retryText: {
    fontSize: 13,
    fontWeight: '700',
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1.5,
  },
  chipText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
