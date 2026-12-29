import { Ionicons } from '@expo/vector-icons';
import {
  DarkTheme,
  DefaultTheme,
  Stack,
  ThemeProvider,
  useRootNavigationState,
  useRouter,
  useSegments,
  type Href,
} from 'expo-router';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import 'react-native-reanimated';

import Colors from '@/constants/Colors';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { BookmarksProvider } from '@/context/BookmarksContext';
import { NotificationsProvider } from '@/context/NotificationsContext';
import { ThemePreferenceProvider, useThemePreference } from '@/context/ThemeContext';
import { isProfileComplete } from '@/lib/profile';

export {
  // Catch any errors thrown by the Layout component.
  ErrorBoundary,
} from 'expo-router';

export const unstable_settings = {
  anchor: '(tabs)',
};

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
  });

  useEffect(() => {
    if (fontError) {
      throw fontError;
    }
  }, [fontError]);

  if (!fontsLoaded) {
    return null;
  }

  return (
    <ThemePreferenceProvider>
      <AuthProvider>
        <BookmarksProvider>
          <NotificationsProvider>
            <RootLayoutNav />
          </NotificationsProvider>
        </BookmarksProvider>
      </AuthProvider>
    </ThemePreferenceProvider>
  );
}

function RootLayoutNav() {
  const { resolvedScheme } = useThemePreference();
  const palette = Colors[resolvedScheme];
  const { user, profile, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const navigationState = useRootNavigationState();

  const navigationTheme = useMemo(() => {
    const base = resolvedScheme === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: palette.primary,
        background: palette.background,
        card: palette.surface,
        text: palette.text,
        border: palette.border,
        notification: palette.danger,
      },
    };
  }, [palette, resolvedScheme]);

  useEffect(() => {
    if (!loading) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [loading]);

  const profileReady = isProfileComplete(profile);

  useEffect(() => {
    if (loading || !navigationState?.key) {
      return;
    }

    const firstSegment = segments[0] as string | undefined;
    const secondSegment = segments[1] as string | undefined;
    const inAuthGroup = firstSegment === '(auth)';

    if (!user) {
      if (!inAuthGroup || secondSegment === 'onboarding') {
        router.replace('/(auth)/login' as Href);
      }
      return;
    }

    if (!profileReady) {
      if (!inAuthGroup || secondSegment !== 'onboarding') {
        router.replace('/(auth)/onboarding' as Href);
      }
      return;
    }

    if (inAuthGroup) {
      router.replace('/(tabs)' as Href);
    }
  }, [loading, navigationState?.key, profileReady, router, segments, user]);

  return (
    <ThemeProvider value={navigationTheme}>
      <StatusBar style={resolvedScheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        <Stack.Screen
          name="subject/[id]"
          options={{
            headerShown: true,
            title: 'Subject',
            headerStyle: { backgroundColor: palette.surface },
            headerTintColor: palette.text,
            headerShadowVisible: false,
            headerBackButtonDisplayMode: 'minimal',
          }}
        />
        <Stack.Screen
          name="notifications"
          options={{
            headerShown: true,
            title: 'Notifications',
            headerStyle: { backgroundColor: palette.surface },
            headerTintColor: palette.text,
            headerShadowVisible: false,
            headerBackButtonDisplayMode: 'minimal',
          }}
        />
        <Stack.Screen name="modal" options={{ presentation: 'modal', headerShown: true }} />
        <Stack.Screen name="+not-found" />
      </Stack>

      {loading ? (
        <View
          style={[
            StyleSheet.absoluteFill,
            styles.loadingOverlay,
            { backgroundColor: palette.background },
          ]}>
          <View style={[styles.loadingIconWrap, { backgroundColor: palette.primarySoft }]}>
            <Ionicons name="library-outline" size={28} color={palette.primary} />
          </View>
          <Text style={[styles.loadingBrand, { color: palette.text }]}>ClassDeck</Text>
          <ActivityIndicator size="small" color={palette.primary} style={styles.loadingSpinner} />
          <Text style={[styles.loadingLabel, { color: palette.textMuted }]}>
            Loading your workspace...
          </Text>
        </View>
      ) : null}
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  loadingOverlay: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  loadingIconWrap: {
    width: 60,
    height: 60,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  loadingBrand: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  loadingSpinner: {
    marginTop: 18,
  },
  loadingLabel: {
    marginTop: 10,
    fontSize: 13,
    fontWeight: '500',
  },
});
