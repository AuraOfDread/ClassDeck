import { Ionicons } from '@expo/vector-icons';
import { useRouter, type Href } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { PrimaryButton, RoleBadge, usePalette } from '@/components/AcademicUI';
import { useAuth } from '@/context/AuthContext';

const PLANNED_STEPS = [
  'Select Academic Year, Batch, and Subject',
  'Attach PDFs, slides, or documents with metadata',
  'Publish directly to Supabase Storage & PostgreSQL',
];

export default function UploadScreen() {
  const palette = usePalette();
  const router = useRouter();
  const { profile } = useAuth();

  const role = profile?.role ?? 'student';
  const canUpload = role === 'faculty' || role === 'admin';

  if (!canUpload) {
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
          <View style={[styles.iconWrap, { backgroundColor: palette.dangerSoft }]}>
            <Ionicons name="lock-closed-outline" size={28} color={palette.danger} />
          </View>
          <Text style={[styles.title, { color: palette.text }]}>Faculty & Admin Only</Text>
          <Text style={[styles.description, { color: palette.textSecondary }]}>
            Uploading study materials is restricted to faculty and administrator accounts.
          </Text>
          <View style={styles.actionWrap}>
            <PrimaryButton
              label="Return to Dashboard"
              icon="grid-outline"
              onPress={() => router.replace('/(tabs)' as Href)}
            />
          </View>
        </View>
      </ScrollView>
    );
  }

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
        <View style={[styles.iconWrap, { backgroundColor: palette.roleFacultySoft }]}>
          <Ionicons name="cloud-upload-outline" size={30} color={palette.roleFaculty} />
        </View>

        <View style={styles.badgeRow}>
          <RoleBadge role={role} />
          <View style={[styles.phasePill, { backgroundColor: palette.surfaceMuted }]}>
            <Text style={[styles.phasePillText, { color: palette.textSecondary }]}>
              Coming in Phase 2
            </Text>
          </View>
        </View>

        <Text style={[styles.title, { color: palette.text }]}>Upload Study Materials</Text>
        <Text style={[styles.description, { color: palette.textSecondary }]}>
          You have contributor access. In Phase 2, this screen will let you publish notes, problem
          sets, and slides straight to students.
        </Text>

        <View
          style={[
            styles.featureList,
            { backgroundColor: palette.background, borderColor: palette.border },
          ]}>
          {PLANNED_STEPS.map((step, index) => (
            <View key={step} style={styles.featureRow}>
              <View style={[styles.stepBadge, { backgroundColor: palette.roleFacultySoft }]}>
                <Text style={[styles.stepNum, { color: palette.roleFaculty }]}>{index + 1}</Text>
              </View>
              <Text style={[styles.featureText, { color: palette.textSecondary }]}>{step}</Text>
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
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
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
    maxWidth: 420,
  },
  featureList: {
    width: '100%',
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 12,
    marginTop: 4,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepBadge: {
    width: 24,
    height: 24,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNum: {
    fontSize: 12,
    fontWeight: '700',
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
