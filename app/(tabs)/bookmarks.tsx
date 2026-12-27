import { Ionicons } from '@expo/vector-icons';
import { useRouter, type Href } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { PrimaryButton, usePalette } from '@/components/AcademicUI';

const PLANNED_ITEMS = [
  'Pin lecture PDFs, slide decks, and handouts',
  'Organize saved items across subjects and exams',
  'Quick offline-friendly access across mobile and web',
];

export default function BookmarksScreen() {
  const palette = usePalette();
  const router = useRouter();

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.scrollContent}>
      <View
        style={[
          styles.card,
          {
            backgroundColor: palette.surface,
            borderColor: palette.border,
            shadowColor: palette.shadow,
          },
        ]}>
        <View style={[styles.iconWrap, { backgroundColor: palette.primarySoft }]}>
          <Ionicons name="bookmark-outline" size={30} color={palette.primary} />
        </View>

        <View style={[styles.phasePill, { backgroundColor: palette.surfaceMuted }]}>
          <Text style={[styles.phasePillText, { color: palette.textSecondary }]}>
            Coming in Phase 2
          </Text>
        </View>

        <Text style={[styles.title, { color: palette.text }]}>Your Saved Bookmarks</Text>
        <Text style={[styles.description, { color: palette.textSecondary }]}>
          Bookmark important study materials so you can jump straight back to them before lectures
          and exams.
        </Text>

        <View
          style={[
            styles.featureList,
            { backgroundColor: palette.background, borderColor: palette.border },
          ]}>
          {PLANNED_ITEMS.map((item) => (
            <View key={item} style={styles.featureRow}>
              <Ionicons name="checkmark-circle-outline" size={17} color={palette.primary} />
              <Text style={[styles.featureText, { color: palette.textSecondary }]}>{item}</Text>
            </View>
          ))}
        </View>

        <View style={styles.actionWrap}>
          <PrimaryButton
            label="Back to Dashboard"
            icon="grid-outline"
            variant="secondary"
            onPress={() => router.replace('/(tabs)' as Href)}
          />
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  card: {
    width: '100%',
    maxWidth: 520,
    borderRadius: 20,
    borderWidth: 1,
    padding: 26,
    alignItems: 'center',
    gap: 14,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.05,
    shadowRadius: 18,
    elevation: 2,
  },
  iconWrap: {
    width: 64,
    height: 64,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  phasePill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  phasePillText: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
    letterSpacing: -0.4,
  },
  description: {
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
    maxWidth: 400,
  },
  featureList: {
    width: '100%',
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 10,
    marginTop: 4,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  featureText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
  },
  actionWrap: {
    width: '100%',
    marginTop: 6,
  },
});
