import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet } from 'react-native';

import { usePalette } from '@/components/AcademicUI';
import { useThemePreference } from '@/context/ThemeContext';

export function ThemeToggleButton() {
  const palette = usePalette();
  const { resolvedScheme, toggleQuickTheme } = useThemePreference();
  const isDark = resolvedScheme === 'dark';

  return (
    <Pressable
      onPress={toggleQuickTheme}
      accessibilityRole="button"
      accessibilityLabel={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      hitSlop={8}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: palette.surfaceMuted,
          borderColor: palette.border,
          opacity: pressed ? 0.8 : 1,
        },
      ]}>
      <Ionicons
        name={isDark ? 'sunny-outline' : 'moon-outline'}
        size={18}
        color={isDark ? palette.warning : palette.primary}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 38,
    height: 38,
    borderRadius: 11,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
