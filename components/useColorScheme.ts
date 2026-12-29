import { useColorScheme as useColorSchemeCore } from 'react-native';

import { useOptionalThemePreference } from '@/context/ThemeContext';

export const useColorScheme = (): 'light' | 'dark' => {
  const theme = useOptionalThemePreference();
  const coreScheme = useColorSchemeCore();
  if (theme) {
    return theme.resolvedScheme;
  }
  return coreScheme === 'dark' ? 'dark' : 'light';
};
